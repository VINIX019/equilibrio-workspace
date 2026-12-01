import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

// Modo offline/instalável (só na versão publicada; em desenvolvimento atrapalharia o recarregamento).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// Pede ao navegador para não apagar os dados locais (importante no iPhone).
navigator.storage?.persist?.().catch(() => {});
