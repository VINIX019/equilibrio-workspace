import { useLayoutEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { useStore } from '../../store.js';
import { setCaret } from './caret.js';

// Campo de texto rico baseado em contentEditable que não perde o cursor ao re-renderizar.
const Editable = forwardRef(function Editable(
  { html, onChange, onInput, blockId, placeholder, className = '', tag: Tag = 'div', plain = false, ...rest },
  fwd,
) {
  const ref = useRef(null);
  useImperativeHandle(fwd, () => ref.current);
  const focus = useStore((s) => (s.focus?.id === blockId ? s.focus : null));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.innerHTML !== (html || '') && document.activeElement !== el) el.innerHTML = html || '';
  }, [html]);

  useLayoutEffect(() => {
    if (!focus || !ref.current) return;
    const el = ref.current;
    if (el.innerHTML !== (html || '')) el.innerHTML = html || '';
    setCaret(el, focus.pos);
    useStore.setState({ focus: null });
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Tag
      ref={ref}
      className={`editable ${className}`}
      contentEditable={plain ? 'plaintext-only' : true}
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      data-editable={blockId}
      onInput={(e) => {
        const v = e.currentTarget.innerHTML;
        onChange?.(v === '<br>' ? '' : v);
        onInput?.(e);
      }}
      onClick={(e) => {
        const a = e.target.closest?.('a');
        if (a && (e.ctrlKey || e.metaKey || !e.currentTarget.isContentEditable)) { e.preventDefault(); window.open(a.href, '_blank'); }
      }}
      {...rest}
    />
  );
});

export default Editable;

// Foca o campo editável vizinho (navegação com setas entre blocos).
export function focusNeighbor(el, dir, pos) {
  const root = el.closest('.page-body') || document;
  const all = [...root.querySelectorAll('[data-editable]')].filter((n) => !n.closest('.db-view') || n.closest('.db-view') === el.closest('.db-view'));
  const i = all.indexOf(el);
  const target = all[i + dir];
  if (target) { setCaret(target, pos ?? (dir < 0 ? 'end' : 'start')); return true; }
  return false;
}
