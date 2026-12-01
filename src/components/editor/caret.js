// Utilitários de cursor/seleção para blocos contentEditable.

export function caretOffset(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !el.contains(sel.anchorNode)) return 0;
  const r = sel.getRangeAt(0).cloneRange();
  r.selectNodeContents(el);
  r.setEnd(sel.anchorNode, sel.anchorOffset);
  return r.toString().length;
}

export function setCaret(el, pos = 'end') {
  if (!el) return;
  el.focus();
  const sel = getSelection();
  const range = document.createRange();
  if (pos === 'start') { range.setStart(el, 0); range.collapse(true); }
  else if (pos === 'end' || typeof pos !== 'number') { range.selectNodeContents(el); range.collapse(false); }
  else {
    let remaining = pos;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node; let placed = false;
    while ((node = walker.nextNode())) {
      if (remaining <= node.length) { range.setStart(node, remaining); placed = true; break; }
      remaining -= node.length;
    }
    if (!placed) { range.selectNodeContents(el); range.collapse(false); } else range.collapse(true);
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

export const isCaretAtStart = (el) => {
  const sel = getSelection();
  return sel.isCollapsed && caretOffset(el) === 0;
};
export const isCaretAtEnd = (el) => {
  const sel = getSelection();
  return sel.isCollapsed && caretOffset(el) >= (el.textContent || '').length;
};

// Remove e retorna o HTML depois do cursor.
export function extractAfterCaret(el) {
  const sel = getSelection();
  if (!sel.rangeCount) return '';
  const r = sel.getRangeAt(0);
  r.deleteContents();
  const after = document.createRange();
  after.setStart(r.endContainer, r.endOffset);
  after.setEnd(el, el.childNodes.length);
  const frag = after.extractContents();
  const d = document.createElement('div');
  d.appendChild(frag);
  return cleanHtml(d.innerHTML);
}

export function cleanHtml(html) {
  if (!html) return '';
  if (html === '<br>' || /^(<br\s*\/?>|\s)*$/.test(html)) return '';
  return html;
}

export function caretRect() {
  const sel = getSelection();
  if (!sel.rangeCount) return null;
  const r = sel.getRangeAt(0).cloneRange();
  r.collapse(true);
  const rects = r.getClientRects();
  if (rects.length) return rects[0];
  const n = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
  return n?.getBoundingClientRect() || null;
}

// Texto imediatamente antes do cursor (dentro do mesmo nó de texto).
export function textBeforeCaret() {
  const sel = getSelection();
  if (!sel.rangeCount) return '';
  const n = sel.anchorNode;
  if (n?.nodeType !== 3) return '';
  return n.textContent.slice(0, sel.anchorOffset);
}

// Apaga n caracteres antes do cursor.
export function deleteBeforeCaret(n) {
  const sel = getSelection();
  const node = sel.anchorNode;
  if (node?.nodeType !== 3) return;
  const off = sel.anchorOffset;
  node.textContent = node.textContent.slice(0, off - n) + node.textContent.slice(off);
  const r = document.createRange();
  r.setStart(node, off - n);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}
