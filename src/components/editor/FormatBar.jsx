import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { escapeHtml } from '../../model.js';

const TEXT_COLORS = [
  ['Padrão', 'inherit'], ['Cinza', '#9b9a97'], ['Marrom', '#a27763'], ['Laranja', '#d9730d'], ['Amarelo', '#cb912f'],
  ['Verde', '#4f9768'], ['Azul', '#3a8bd8'], ['Roxo', '#9a6dd7'], ['Rosa', '#d15796'], ['Vermelho', '#e0574f'],
];
const HL_COLORS = [['Sem fundo', 'transparent'], ['Amarelo', 'rgba(233,196,72,.35)'], ['Verde', 'rgba(79,151,104,.35)'], ['Azul', 'rgba(58,139,216,.35)'], ['Rosa', 'rgba(209,87,150,.35)'], ['Vermelho', 'rgba(224,87,79,.35)']];

// Barra flutuante de formatação exibida ao selecionar texto num bloco.
export default function FormatBar() {
  const [rect, setRect] = useState(null);
  const [colors, setColors] = useState(false);

  useEffect(() => {
    const onSel = () => {
      const sel = getSelection();
      if (!sel.rangeCount || sel.isCollapsed) { setRect(null); setColors(false); return; }
      const node = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
      const ed = node?.closest?.('.editable');
      if (!ed || ed.getAttribute('contenteditable') === 'plaintext-only' || ed.classList.contains('no-format')) { setRect(null); return; }
      const r = sel.getRangeAt(0).getBoundingClientRect();
      if (!r.width) { setRect(null); return; }
      setRect(r);
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []);

  if (!rect) return null;
  const run = (cmd, val) => (e) => {
    e.preventDefault();
    document.execCommand('styleWithCSS', false, cmd === 'hiliteColor' || cmd === 'foreColor');
    document.execCommand(cmd, false, val);
  };
  const code = (e) => {
    e.preventDefault();
    const t = getSelection().toString();
    document.execCommand('insertHTML', false, `<code>${escapeHtml(t)}</code>&#8203;`);
  };
  const link = (e) => {
    e.preventDefault();
    const sel = getSelection();
    const range = sel.getRangeAt(0).cloneRange();
    const url = prompt('Endereço do link (URL):', 'https://');
    if (!url) return;
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('createLink', false, url);
  };
  // no celular o iOS mostra o próprio menu acima da seleção; nossa barra vai abaixo
  const touch = matchMedia('(hover: none)').matches;
  const top = touch ? Math.min(innerHeight - 50, rect.bottom + 12) : Math.max(8, rect.top - 44);
  const left = Math.min(innerWidth - 340, Math.max(8, rect.left + rect.width / 2 - 160));

  return createPortal(
    <div className="format-bar" style={{ top, left }} onMouseDown={(e) => e.preventDefault()}>
      <button title="Negrito (Ctrl+B)" onMouseDown={run('bold')}><b>B</b></button>
      <button title="Itálico (Ctrl+I)" onMouseDown={run('italic')}><i>i</i></button>
      <button title="Sublinhado (Ctrl+U)" onMouseDown={run('underline')}><u>U</u></button>
      <button title="Tachado" onMouseDown={run('strikeThrough')}><s>S</s></button>
      <button title="Código" onMouseDown={code}>{'</>'}</button>
      <button title="Link" onMouseDown={link}>🔗</button>
      <button title="Cor" onMouseDown={(e) => { e.preventDefault(); setColors((c) => !c); }}>A▾</button>
      <button title="Limpar formatação" onMouseDown={run('removeFormat')}>⨯</button>
      {colors && (
        <div className="format-colors">
          <div className="menu-header">Cor do texto</div>
          {TEXT_COLORS.map(([n, c]) => (
            <button key={n} onMouseDown={run('foreColor', c === 'inherit' ? '#888' : c)}>
              <span className="swatch-text" style={{ color: c }}>A</span>{n}
            </button>
          ))}
          <div className="menu-header">Destaque</div>
          {HL_COLORS.map(([n, c]) => (
            <button key={n} onMouseDown={run('hiliteColor', c)}>
              <span className="swatch-text" style={{ background: c }}>A</span>{n}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
