import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Popover genérico posicionado próximo a um elemento/retângulo, fecha ao clicar fora ou Esc.
export default function Popover({ anchor, onClose, children, className = '', placement = 'bottom', offset = 4 }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999 });

  useLayoutEffect(() => {
    const r = anchor?.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor;
    if (!r || !ref.current) return;
    const el = ref.current.getBoundingClientRect();
    let top = placement === 'top' ? r.top - el.height - offset : r.bottom + offset;
    let left = placement === 'right' ? r.right + offset : r.left;
    if (placement === 'right') top = r.top;
    if (top + el.height > innerHeight - 8) top = Math.max(8, (r.top ?? 0) - el.height - offset);
    if (left + el.width > innerWidth - 8) left = Math.max(8, innerWidth - el.width - 8);
    setPos({ top: Math.max(8, top), left: Math.max(8, left) });
  }, [anchor, placement, offset]);

  useEffect(() => {
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.('.popover')) onClose?.();
    };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose?.(); } };
    const t = setTimeout(() => document.addEventListener('mousedown', down), 0);
    document.addEventListener('keydown', key, true);
    return () => { clearTimeout(t); document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key, true); };
  }, [onClose]);

  return createPortal(
    <div ref={ref} className={`popover ${className}`} style={{ top: pos.top, left: pos.left }} onMouseDown={(e) => e.stopPropagation()}>
      {children}
    </div>,
    document.body,
  );
}

export function Menu({ items, onClose, anchor, placement }) {
  return (
    <Popover anchor={anchor} onClose={onClose} className="menu" placement={placement}>
      {items.filter(Boolean).map((it, i) =>
        it === '-' ? <div key={i} className="menu-sep" /> :
        it.header ? <div key={i} className="menu-header">{it.header}</div> : (
          <button key={i} className={`menu-item ${it.danger ? 'danger' : ''} ${it.active ? 'active' : ''}`}
            onClick={() => { it.onClick?.(); if (!it.keepOpen) onClose?.(); }}>
            <span className="menu-icon">{it.icon}</span>
            <span className="menu-label">{it.label}</span>
            {it.right && <span className="menu-right">{it.right}</span>}
          </button>
        ))}
    </Popover>
  );
}

// Hook simples: [anchorEl, open(e), close]
export function useAnchor() {
  const [anchor, setAnchor] = useState(null);
  return [anchor, (e) => setAnchor(e?.currentTarget || e), () => setAnchor(null)];
}
