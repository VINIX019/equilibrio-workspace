import { useEffect, useRef } from 'react';
import Popover from '../Popover.jsx';
import { BLOCK_TYPES } from '../../model.js';

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterCommands(query) {
  const q = norm(query || '');
  if (!q) return BLOCK_TYPES;
  return BLOCK_TYPES.filter((b) => norm(`${b.label} ${b.keys} ${b.type}`).includes(q));
}

export default function SlashMenu({ rect, items, index, onChoose, onClose, setIndex }) {
  const listRef = useRef(null);
  useEffect(() => {
    listRef.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }, [index]);
  return (
    <Popover anchor={rect} onClose={onClose} className="slash-menu">
      <div className="menu-header">{items.length ? 'Blocos' : 'Nenhum resultado'}</div>
      <div ref={listRef} className="slash-list">
        {items.map((it, i) => (
          <button key={it.type} className={`slash-item ${i === index ? 'active' : ''}`}
            onMouseEnter={() => setIndex(i)}
            onMouseDown={(e) => { e.preventDefault(); onChoose(it.type); }}>
            <span className="slash-icon">{it.icon}</span>
            <span>
              <div className="slash-label">{it.label}</div>
              <div className="slash-hint">{it.hint}</div>
            </span>
          </button>
        ))}
      </div>
    </Popover>
  );
}
