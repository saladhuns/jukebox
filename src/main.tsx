import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for macOS desktop PWA / offline app shell
if (typeof window !== 'undefined' && !window.sonoreDesktop?.isElectron) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
