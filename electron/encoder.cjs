const { execFile, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const MEDIA_EXT =
  /\.(mp3|wav|aiff?|aifc|ogg|oga|flac|m4a|m4b|aac|opus|wma|ac3|caf|mka|webm|mp4|m4v|mov|mkv|avi|mpe?g|wmv)$/i;
const AUDIO_DISC_FS = /^\S+ on (.+) \(cddafs\b/;

const FORMATS = {
  mp3: { ext: 'mp3', args: ['-c:a', 'libmp3lame', '-b:a', '320k', '-id3v2_version', '3'] },
  aac: { ext: 'm4a', args: ['-c:a', 'aac_at', '-b:a', '256k'] },
  alac: { ext: 'm4a', args: ['-c:a', 'alac'] },
  flac: { ext: 'flac', args: ['-c:a', 'flac'] },
};

function findFfmpeg() {
  return ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find((p) => fs.existsSync(p)) || null;
}

function safeName(name) {
  return (
    name
      .replace(/[/\\:\u0000-\u001f]/g, '-')
      .replace(/^\.+/, '')
      .trim()
      .slice(0, 120) || 'Sans titre'
  );
}

function readMounts() {
  return new Promise((resolve) => {
    execFile('/sbin/mount', (err, stdout) => resolve(err ? '' : stdout));
  });
}

async function listFiles(root, depth = 4) {
  let entries;
  try {
    entries = await fs.promises.readdir(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(root, e.name);
    if (e.isDirectory() && depth > 0) out.push(...(await listFiles(full, depth - 1)));
    else if (e.isFile() && MEDIA_EXT.test(e.name)) out.push(full);
  }
  return out;
}

const byTrack = (a, b) => a.localeCompare(b, undefined, { numeric: true });

/** macOS exposes each audio CD as a volume holding one AIFF file per track. */
async function readAudioCds(mounts) {
  const text = mounts ?? (await readMounts());
  const cds = [];
  for (const line of text.split('\n')) {
    const root = AUDIO_DISC_FS.exec(line)?.[1];
    if (!root) continue;
    const files = (await listFiles(root, 0)).sort(byTrack);
    if (files.length > 0) cds.push({ name: path.basename(root), files });
  }
  return cds;
}

async function expandPaths(paths) {
  const out = [];
  for (const p of paths) {
    const stat = await fs.promises.stat(p);
    if (stat.isDirectory()) out.push(...(await listFiles(p)).sort(byTrack));
    else if (MEDIA_EXT.test(p)) out.push(p);
  }
  return [...new Set(out)];
}

function uniquePath(dir, base, ext) {
  let candidate = path.join(dir, `${base}.${ext}`);
  for (let i = 2; fs.existsSync(candidate); i++) candidate = path.join(dir, `${base} (${i}).${ext}`);
  return candidate;
}

/** Encodes one file. Existing files are never overwritten and partial output is removed. */
async function encodeFile({ ffmpeg, input, outDir, format, tags = {}, onProgress, signal }) {
  const spec = FORMATS[format];
  if (!spec) throw new Error('Format inconnu.');
  await fs.promises.mkdir(outDir, { recursive: true });
  const output = uniquePath(outDir, safeName(path.parse(input).name), spec.ext);
  const partial = path.join(outDir, `.${path.basename(output, `.${spec.ext}`)}.partiel.${spec.ext}`);
  const meta = Object.entries(tags).flatMap(([k, v]) => ['-metadata', `${k}=${v}`]);
  const args = ['-hide_banner', '-nostdin', '-y', '-i', input, '-map', '0:a:0', '-map_metadata', '0'];
  args.push(...meta, ...spec.args, '-progress', 'pipe:1', partial);

  try {
    await new Promise((resolve, reject) => {
      const child = spawn(ffmpeg, args, { signal });
      let log = '';
      let total = 0;
      child.stderr.on('data', (d) => {
        log = (log + d).slice(-6000);
        const m = !total && /Duration: (\d+):(\d+):([\d.]+)/.exec(log);
        if (m) total = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      });
      child.stdout.on('data', (d) => {
        const m = /out_time_us=(\d+)/.exec(String(d));
        if (m && total) onProgress?.(Math.min(1, Number(m[1]) / 1e6 / total));
      });
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) return resolve();
        const noAudio = /matches no streams/.test(log);
        reject(
          new Error(noAudio ? 'Ce fichier ne contient pas de son.' : 'Fichier illisible ou protégé.')
        );
      });
    });
    await fs.promises.rename(partial, output);
    return output;
  } catch (err) {
    await fs.promises.rm(partial, { force: true });
    throw err;
  }
}

module.exports = { FORMATS, encodeFile, expandPaths, findFfmpeg, readAudioCds, safeName };
