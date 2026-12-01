import { useState } from 'react';
import Popover from './Popover.jsx';
import { EMOJIS, GRADIENTS } from '../model.js';

// Lê uma imagem e reduz para no máximo `maxW` px (economiza espaço no armazenamento local).
export function fileToDataUrl(file, maxW = 1600) {
  return new Promise((resolve, reject) => {
    const rd = new FileReader();
    rd.onerror = reject;
    rd.onload = () => {
      if (file.type === 'image/gif' || file.type === 'image/svg+xml') { resolve(rd.result); return; }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => resolve(rd.result);
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  });
}

export function pickFile(accept = 'image/*') {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.onchange = () => resolve(inp.files?.[0] || null);
    inp.click();
  });
}

export function IconPicker({ anchor, onClose, onPick, allowRemove }) {
  const [custom, setCustom] = useState('');
  return (
    <Popover anchor={anchor} onClose={onClose} className="icon-picker">
      <div className="picker-top">
        <input autoFocus placeholder="Cole ou digite um emoji…" value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) onPick(custom.trim()); }} />
        {allowRemove && <button className="btn-ghost" onClick={() => onPick('')}>Remover</button>}
      </div>
      <div className="emoji-grid">
        {EMOJIS.map((em, i) => <button key={i} onClick={() => onPick(em)}>{em}</button>)}
      </div>
    </Popover>
  );
}

export function CoverPicker({ anchor, onClose, onPick }) {
  const [url, setUrl] = useState('');
  return (
    <Popover anchor={anchor} onClose={onClose} className="cover-picker">
      <div className="menu-header">Gradientes</div>
      <div className="cover-grid">
        {GRADIENTS.map((g) => <button key={g} style={{ background: g }} onClick={() => onPick(g)} />)}
      </div>
      <div className="menu-header">Imagem</div>
      <div className="picker-row">
        <button className="btn" onClick={async () => { const f = await pickFile(); if (f) onPick(`url(${await fileToDataUrl(f, 2000)})`); }}>Enviar do computador</button>
      </div>
      <div className="picker-row">
        <input placeholder="ou cole um link de imagem…" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn" onClick={() => url && onPick(`url("${url}")`)}>Usar</button>
      </div>
      <div className="picker-row"><button className="btn-ghost danger" onClick={() => onPick(null)}>Remover capa</button></div>
    </Popover>
  );
}

// Estilo CSS de uma capa (gradiente ou imagem).
export const coverStyle = (cover) => {
  if (!cover) return {};
  if (cover.startsWith('url(')) return { backgroundImage: cover, backgroundSize: 'cover', backgroundPosition: 'center' };
  return { background: cover };
};
