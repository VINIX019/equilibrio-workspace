import { useState } from 'react';
import { fileToDataUrl, pickFile } from '../Pickers.jsx';

export default function ImageBlock({ block, onChange }) {
  const [url, setUrl] = useState('');
  const [drag, setDrag] = useState(false);

  const fromFile = async (f) => { if (f) onChange({ src: await fileToDataUrl(f) }); };

  if (!block.src) {
    return (
      <div className={`image-empty ${drag ? 'drag' : ''}`}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag(true); } }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { if (e.dataTransfer.files[0]) { e.preventDefault(); e.stopPropagation(); setDrag(false); fromFile(e.dataTransfer.files[0]); } }}>
        <span>🖼 Adicionar imagem</span>
        <button className="btn" onClick={async () => fromFile(await pickFile())}>Enviar arquivo</button>
        <input placeholder="ou cole um link…" value={url} onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && url) onChange({ src: url }); }} />
        <span className="muted">ou arraste uma imagem aqui</span>
      </div>
    );
  }
  const width = block.width || 100;
  return (
    <figure className="image-block" style={{ width: `${width}%` }}>
      <img src={block.src} alt={block.caption || ''} draggable={false} />
      <div className="image-tools">
        {[33, 50, 75, 100].map((w) => (
          <button key={w} className={w === width ? 'active' : ''} onClick={() => onChange({ width: w })}>{w}%</button>
        ))}
        <button onClick={() => onChange({ src: null })}>Trocar</button>
      </div>
      <input className="caption" placeholder="Legenda…" value={block.caption || ''} onChange={(e) => onChange({ caption: e.target.value })} />
    </figure>
  );
}
