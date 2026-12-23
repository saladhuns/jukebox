import { GoogleGenAI } from '@google/genai';

// Tried in order: the next model is used when one is unavailable or out of quota for this key.
const MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

export class KaraokeError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

type Body = Record<string, any> | undefined;

/** The SDK hides Google's explanation in `body`, so read it from there first. */
function describeError(err: unknown): string {
  const { status, body, message } = err as { status?: number; body?: string; message?: string };
  const reason = body?.includes('API_KEY_INVALID') ? 'API_KEY_INVALID' : '';
  const detail = body && /"message":\s*"((?:[^"\\]|\\.)*)"/.exec(body)?.[1];
  return [status, reason, detail || message || String(err)].filter(Boolean).join(' ');
}

async function createWithFallback(ai: GoogleGenAI, params: Record<string, unknown>) {
  let lastError: unknown;
  for (const model of MODELS) {
    try {
      return (await ai.interactions.create({ model, ...params } as any)) as any;
    } catch (err) {
      lastError = err;
      const msg = describeError(err);
      if (!/NOT_FOUND|404|RESOURCE_EXHAUSTED|429/i.test(msg)) throw err;
    }
  }
  throw lastError;
}

const LYRICS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    language: {
      type: 'string',
      description: 'Code langue principal détecté (ex. fr, en, es).',
    },
    lines: {
      type: 'array',
      description: 'Liste chronologique des phrases chantées avec minutage précis en secondes.',
      items: {
        type: 'object',
        properties: {
          start: {
            type: 'number',
            description: 'Début de la phrase chantée en secondes.',
          },
          end: {
            type: 'number',
            description: 'Fin de la phrase chantée en secondes.',
          },
          text: {
            type: 'string',
            description: 'Texte exact chanté sur cette ligne.',
          },
          words: {
            type: 'array',
            description: 'Chaque mot chanté avec son minutage exact en secondes.',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                start: { type: 'number' },
                end: { type: 'number' },
              },
              required: ['text', 'start', 'end'],
            },
          },
        },
        required: ['start', 'end', 'text', 'words'],
      },
    },
  },
  required: ['lines'],
};

const TRANSLATE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    detectedLanguage: {
      type: 'string',
      description: 'Code langue source détecté (ex. en, es, it, de, ja, fr).',
    },
    translations: {
      type: 'array',
      description: 'Liste exacte des traductions françaises dans le même ordre que les lignes reçues.',
      items: { type: 'string' },
    },
  },
  required: ['translations'],
};

/** Google reads the public video itself: nothing is downloaded here. */
async function askAboutYouTube(id: string, ask: (media: Record<string, unknown>) => Promise<any>) {
  const video = { type: 'video', uri: `https://www.youtube.com/watch?v=${id}` };
  const processing = { type: 'static', end_offset: '600s', content_layers: ['audio'] };
  try {
    return await ask({ ...video, processing });
  } catch (err) {
    const msg = describeError(err);
    if (/API_KEY_INVALID/.test(msg)) throw err;
    if (/^403\b/.test(msg)) {
      throw new KaraokeError(
        403,
        'Google refuse l’accès : la vidéo est peut-être privée ou non répertoriée, ou votre clé n’est pas autorisée.'
      );
    }
    // The audio-only option is not documented for YouTube links: retry with the plain form.
    if (/^400\b/.test(msg)) return ask(video);
    throw err;
  }
}

async function transcribe(ai: GoogleGenAI, body: Body) {
  const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64 : '';
  const mimeType =
    typeof body?.mimeType === 'string' && body.mimeType.startsWith('audio/')
      ? body.mimeType
      : 'audio/mp3';
  const title = typeof body?.title === 'string' ? body.title.slice(0, 120) : '';
  const artist = typeof body?.artist === 'string' ? body.artist.slice(0, 120) : '';
  const durationSec =
    typeof body?.durationSec === 'number' && Number.isFinite(body.durationSec)
      ? Math.max(1, Math.min(900, body.durationSec))
      : 0;

  const youtubeId =
    typeof body?.youtubeId === 'string' && /^[\w-]{11}$/.test(body.youtubeId) ? body.youtubeId : '';

  if (!youtubeId && audioBase64.length < 100) {
    throw new KaraokeError(400, 'Audio invalide ou trop court pour la transcription.');
  }

  if (audioBase64.length > 16 * 1024 * 1024) {
    throw new KaraokeError(413, 'Le fichier audio est trop volumineux. Essayez de séparer la piste Voix ou utilisez un extrait plus court.');
  }

  const hintLines: string[] = [];
  if (title) hintLines.push(`Titre : ${title}`);
  if (artist) hintLines.push(`Artiste : ${artist}`);
  if (durationSec > 0) hintLines.push(`Durée : ${durationSec.toFixed(1)} secondes`);

  const prompt = [
    'Transcris exactement les paroles chantées dans cet audio pour un affichage karaoké synchronisé mot à mot.',
    'Respecte la langue d’origine chantée. Ne rajoute jamais de paroles inventées pendant les passages instrumentaux.',
    'Si l’audio est purement instrumental sans aucune voix chantée, retourne { "language": "none", "lines": [] }.',
    'Découpe en lignes courtes faciles à lire (4 à 10 mots maximum par ligne) et fournis les temps de début/fin précis (en secondes) pour chaque ligne ET pour chaque mot.',
    ...hintLines,
  ].join('\n');

  const ask = (media: Record<string, unknown>) => createWithFallback(ai, {
    system_instruction:
      'Tu es un ingénieur expert en synchronisation karaoké. Tu écoutes attentivement la voix chantée et produis uniquement du JSON conforme au schéma avec des horodatages chronologiques réalistes en secondes.',
    input: [
      media,
      {
        type: 'text',
        text: prompt,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: LYRICS_RESPONSE_SCHEMA,
    },
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const interaction = youtubeId
    ? await askAboutYouTube(youtubeId, ask)
    : await ask({ type: 'audio', mime_type: mimeType, data: audioBase64 });

  const rawOutput = interaction.output_text?.trim();
  if (!rawOutput) {
    throw new KaraokeError(502, 'La transcription n’a renvoyé aucun texte.');
  }

  const parsed = JSON.parse(rawOutput);
  const lines = Array.isArray(parsed?.lines) ? parsed.lines : [];
  return {
    language: typeof parsed?.language === 'string' ? parsed.language : undefined,
    lines,
  };
}

async function translate(ai: GoogleGenAI, body: Body) {
  const rawLines = Array.isArray(body?.lines) ? body.lines : [];
  const lines = rawLines
    .map((l: unknown) => (typeof l === 'string' ? l.trim().slice(0, 300) : ''))
    .slice(0, 260);
  const title = typeof body?.title === 'string' ? body.title.slice(0, 120) : '';
  const artist = typeof body?.artist === 'string' ? body.artist.slice(0, 120) : '';

  if (lines.length === 0) {
    throw new KaraokeError(400, 'Aucune ligne de paroles à traduire.');
  }

  const numbered = lines.map((line: string, i: number) => `${i + 1}. ${line}`).join('\n');
  const header = [title ? `Titre : ${title}` : '', artist ? `Artiste : ${artist}` : '']
    .filter(Boolean)
    .join(' — ');

  const prompt = [
    'Traduis fidèlement chaque ligne de paroles de chanson en français naturel, fluide et chantable.',
    `Tu DOIS retourner EXACTEMENT ${lines.length} traductions dans le tableau "translations", dans le même ordre exact (sans numéro devant chaque ligne).`,
    'Si une ligne est déjà en français ou est une onomatopée/vocalise (ex. "Oh yeah", "La la la"), garde-la naturelle.',
    header ? `Contexte : ${header}` : '',
    '',
    numbered,
  ]
    .filter((s) => s !== undefined)
    .join('\n');

  const interaction = await createWithFallback(ai, {
    system_instruction:
      'Tu es traducteur littéraire et musical spécialisé en sous-titrage karaoké vers le français. Tu respectes strictement le nombre de lignes et retournes uniquement du JSON conforme au schéma.',
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: TRANSLATE_RESPONSE_SCHEMA,
    },
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const rawOutput = interaction.output_text?.trim();
  if (!rawOutput) {
    throw new KaraokeError(502, 'La traduction n’a renvoyé aucun texte.');
  }

  const parsed = JSON.parse(rawOutput);
  const translations = Array.isArray(parsed?.translations)
    ? parsed.translations.map((t: unknown) => (typeof t === 'string' ? t.trim() : ''))
    : [];

  return {
    detectedLanguage:
      typeof parsed?.detectedLanguage === 'string' ? parsed.detectedLanguage : undefined,
    translations,
  };
}

export async function runKaraoke(
  kind: 'transcribe' | 'translate',
  body: Body,
  apiKey: string | undefined
) {
  if (!apiKey) {
    throw new KaraokeError(503, 'Clé API Gemini manquante. Ajoutez-la pour utiliser cette fonction.');
  }
  const ai = new GoogleGenAI({ apiKey });
  try {
    return await (kind === 'transcribe' ? transcribe(ai, body) : translate(ai, body));
  } catch (err) {
    if (err instanceof KaraokeError) throw err;
    const msg = describeError(err);
    if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED|\b40[13]\b/i.test(msg)) {
      throw new KaraokeError(403, 'Clé API Gemini invalide ou accès refusé. Vérifiez votre clé.');
    }
    if (/RESOURCE_EXHAUSTED|\b429\b/i.test(msg)) {
      throw new KaraokeError(429, 'Quota Gemini atteint. Réessayez plus tard ou importez un fichier .LRC.');
    }
    if (/fetch failed|ENOTFOUND|ECONN|network|connection/i.test(msg)) {
      throw new KaraokeError(502, 'Impossible de joindre Gemini. Vérifiez votre connexion Internet.');
    }
    const label = kind === 'transcribe' ? 'transcription' : 'traduction';
    throw new KaraokeError(500, `Échec de la ${label} : ${msg.slice(0, 300)}`);
  }
}
