import { useCallback, useRef, useState, memo } from 'react';
import { useStore } from '../../store.js';
import {
  newBlock, TEXT_TYPES, LIST_TYPES, BLOCK_TYPES, COLORS, COLOR_LABEL, stripHtml, uid,
} from '../../model.js';
import Editable, { focusNeighbor } from './Editable.jsx';
import SlashMenu, { filterCommands } from './SlashMenu.jsx';
import { Menu } from '../Popover.jsx';
import { IconPicker } from '../Pickers.jsx';
import {
  caretOffset, isCaretAtStart, extractAfterCaret, cleanHtml, caretRect, textBeforeCaret, deleteBeforeCaret, setCaret,
} from './caret.js';
import Widget from '../Widgets.jsx';
import DatabaseView from '../db/DatabaseView.jsx';
import ImageBlock from './ImageBlock.jsx';
import PageLink from './PageLink.jsx';

const MD = {
  '#': 'h1', '##': 'h2', '###': 'h3', '-': 'bullet', '*': 'bullet', '1.': 'numbered',
  '[]': 'todo', '[ ]': 'todo', '>': 'quote', '+': 'toggle', '!': 'callout',
};

const PLACEHOLDER = {
  paragraph: "Digite '/' para comandos", h1: 'Título 1', h2: 'Título 2', h3: 'Título 3',
  todo: 'Tarefa', bullet: 'Lista', numbered: 'Lista', toggle: 'Alternável', quote: 'Citação', callout: 'Escreva algo…', code: 'Código',
};

let dragState = null; // { block, listKey, remove }

// Lista de blocos; `setBlocks(fn)` aplica uma transformação imutável nesta lista.
export default function BlockList({ pageId, blocks, setBlocks, root = false }) {
  const listKey = useRef(uid()).current;

  const ops = {
    patch: (id, patch) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...(typeof patch === 'function' ? patch(b) : patch) } : b))),
    insertAfter: (id, nb, focus = 'start') => {
      setBlocks((bs) => {
        const i = bs.findIndex((b) => b.id === id);
        const arr = Array.isArray(nb) ? nb : [nb];
        return [...bs.slice(0, i + 1), ...arr, ...bs.slice(i + 1)];
      });
      const first = Array.isArray(nb) ? nb[nb.length - 1] : nb;
      if (focus && TEXT_TYPES.has(first.type)) useStore.getState().setFocus(first.id, focus);
    },
    insertBefore: (id, nb) => setBlocks((bs) => {
      const i = bs.findIndex((b) => b.id === id);
      return [...bs.slice(0, i), nb, ...bs.slice(i)];
    }),
    remove: (id) => setBlocks((bs) => {
      const out = bs.filter((b) => b.id !== id);
      return out.length || !root ? out : [newBlock()];
    }),
    replace: (id, nb) => setBlocks((bs) => bs.map((b) => (b.id === id ? nb : b))),
    move: (id, dir) => setBlocks((bs) => {
      const i = bs.findIndex((b) => b.id === id);
      const j = i + dir;
      if (j < 0 || j >= bs.length) return bs;
      const arr = bs.slice();
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return arr;
    }),
    prevOf: (id) => {
      const i = blocks.findIndex((b) => b.id === id);
      return i > 0 ? blocks[i - 1] : null;
    },
    nextOf: (id) => {
      const i = blocks.findIndex((b) => b.id === id);
      return blocks[i + 1] || null;
    },
    dropAt: (targetId, after) => {
      const ds = dragState;
      if (!ds || ds.block.id === targetId) return;
      const moved = ds.block;
      if (ds.listKey === listKey) {
        setBlocks((bs) => {
          const arr = bs.filter((b) => b.id !== moved.id);
          const i = arr.findIndex((b) => b.id === targetId);
          arr.splice(after ? i + 1 : i, 0, moved);
          return arr;
        });
      } else {
        ds.remove();
        setBlocks((bs) => {
          const arr = bs.slice();
          const i = arr.findIndex((b) => b.id === targetId);
          arr.splice(after ? i + 1 : i, 0, moved);
          return arr;
        });
      }
      dragState = null;
    },
    startDrag: (block) => {
      dragState = { block, listKey, remove: () => setBlocks((bs) => bs.filter((b) => b.id !== block.id)) };
    },
  };

  let num = 0;
  return (
    <div className="block-list">
      {blocks.map((b) => {
        num = b.type === 'numbered' ? num + 1 : 0;
        return <Block key={b.id} block={b} ops={ops} pageId={pageId} number={num} setListBlocks={setBlocks} />;
      })}
      {!blocks.length && (
        <div className="empty-list" onClick={() => {
          const nb = newBlock();
          setBlocks(() => [nb]);
          useStore.getState().setFocus(nb.id, 'start');
        }}>Clique para escrever…</div>
      )}
    </div>
  );
}

// eslint-disable-next-line react/display-name
const Block = memo(function Block({ block, ops, pageId, number, setListBlocks }) {
  const ref = useRef(null);
  const wrapRef = useRef(null);
  const [slash, setSlash] = useState(null); // { rect, query }
  const [slashIdx, setSlashIdx] = useState(0);
  const [menu, setMenu] = useState(null);
  const [emojiAnchor, setEmojiAnchor] = useState(null);
  const [dropPos, setDropPos] = useState(null);
  const { type } = block;
  const store = useStore.getState;

  const slashItems = slash ? filterCommands(slash.query) : [];

  const onChange = useCallback((html) => {
    ops.patch(block.id, { html });
  }, [block.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- aplicar comando do menu "/" -----
  const choose = (cmd) => {
    const el = ref.current;
    if (el && slash) deleteBeforeCaret(slash.query.length + 1);
    setSlash(null);
    const html = el ? cleanHtml(el.innerHTML) : '';
    const empty = !stripHtml(html).trim();
    const place = (nb, focusNew = true) => {
      if (empty) { ops.replace(block.id, nb); if (focusNew && TEXT_TYPES.has(nb.type)) store().setFocus(nb.id, 'end'); }
      else { ops.patch(block.id, { html }); ops.insertAfter(block.id, nb, focusNew ? 'end' : null); }
    };
    if (TEXT_TYPES.has(cmd)) {
      if (empty) { ops.patch(block.id, { ...newBlock(cmd), id: block.id, html: '' }); store().setFocus(block.id, 'start'); }
      else { ops.patch(block.id, { html }); ops.insertAfter(block.id, newBlock(cmd)); }
      return;
    }
    if (cmd === 'page') {
      const id = store().createPage({ parentId: pageId });
      place(newBlock('page', { pageId: id }), false);
      setTimeout(() => store().navigate(id), 0);
      return;
    }
    if (cmd === 'database') {
      const id = store().createDatabase({ parentId: pageId, title: '' });
      const db = store().pages[id];
      for (let i = 0; i < 3; i++) store().addRow(id);
      place(newBlock('database', { dbId: id, viewId: db.views[0].id }), false);
      return;
    }
    if (cmd === 'divider') {
      const p = newBlock();
      if (empty) { ops.replace(block.id, { ...newBlock('divider'), id: block.id }); ops.insertAfter(block.id, p); }
      else { ops.patch(block.id, { html }); ops.insertAfter(block.id, [newBlock('divider'), p]); }
      store().setFocus(p.id, 'start');
      return;
    }
    place(newBlock(cmd), false);
  };

  // ----- teclado -----
  const onKeyDown = (e) => {
    const el = ref.current;
    if (e.nativeEvent.isComposing) return;
    if (slash) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSlashIdx((i) => Math.min(i + 1, slashItems.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSlashIdx((i) => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (slashItems[slashIdx]) choose(slashItems[slashIdx].type); else setSlash(null);
        return;
      }
      if (e.key === 'Escape') { e.preventDefault(); setSlash(null); return; }
    }
    if (type === 'code') {
      if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); return; }
      if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); document.execCommand('insertText', false, '\n'); return; }
      if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); ops.insertAfter(block.id, newBlock()); return; }
    }
    if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      const text = el.textContent;
      if (!text && LIST_TYPES.has(type)) { ops.patch(block.id, { type: 'paragraph' }); store().setFocus(block.id, 'start'); return; }
      if (type === 'toggle' && block.open && block.children) {
        // Enter no título de um alternável aberto cria um filho
        const child = newBlock();
        ops.patch(block.id, (b) => ({ html: cleanHtml(el.innerHTML), children: [child, ...(b.children || [])] }));
        store().setFocus(child.id, 'start');
        return;
      }
      if (text && isCaretAtStart(el)) {
        ops.insertBefore(block.id, newBlock(LIST_TYPES.has(type) ? type : 'paragraph'));
        return;
      }
      const rest = extractAfterCaret(el);
      ops.patch(block.id, { html: cleanHtml(el.innerHTML) });
      const nextType = LIST_TYPES.has(type) ? type : 'paragraph';
      ops.insertAfter(block.id, newBlock(nextType, { html: rest, ...(nextType === 'toggle' ? { open: false } : {}) }), 'start');
      return;
    }
    if (e.key === 'Backspace' && getSelection().isCollapsed && caretOffset(el) === 0) {
      if (type !== 'paragraph') { e.preventDefault(); ops.patch(block.id, { type: 'paragraph' }); store().setFocus(block.id, 'start'); return; }
      const prev = ops.prevOf(block.id);
      const html = cleanHtml(el.innerHTML);
      if (prev && TEXT_TYPES.has(prev.type) && prev.type !== 'code') {
        e.preventDefault();
        const len = stripHtml(prev.html).length;
        ops.patch(prev.id, { html: (prev.html || '') + html });
        ops.remove(block.id);
        store().setFocus(prev.id, len);
        return;
      }
      if (!html) {
        e.preventDefault();
        if (!focusNeighbor(el, -1)) focusNeighbor(el, 1);
        ops.remove(block.id);
        return;
      }
    }
    if (e.key === 'ArrowUp' && !e.shiftKey) {
      const r = caretRect(); const b = el.getBoundingClientRect();
      if (!r || r.top - b.top < 12) { if (focusNeighbor(el, -1)) e.preventDefault(); }
    }
    if (e.key === 'ArrowDown' && !e.shiftKey) {
      const r = caretRect(); const b = el.getBoundingClientRect();
      if (!r || b.bottom - r.bottom < 12) { if (focusNeighbor(el, 1)) e.preventDefault(); }
    }
    if (e.key === 'Tab' && !e.shiftKey && LIST_TYPES.has(type)) {
      // Tab aninha o item dentro do alternável anterior, se houver
      const prev = ops.prevOf(block.id);
      e.preventDefault();
      if (prev?.type === 'toggle') {
        ops.patch(prev.id, (p) => ({ open: true, children: [...(p.children || []), { ...block, html: cleanHtml(el.innerHTML) }] }));
        ops.remove(block.id);
        store().setFocus(block.id, 'end');
      }
    }
  };

  const onInput = () => {
    const el = ref.current;
    const before = textBeforeCaret();
    // menu "/"
    const m = before.match(/(?:^|\s)\/([^\s/]{0,20})$/);
    if (m && type !== 'code') {
      setSlash({ rect: caretRect(), query: m[1] });
      setSlashIdx(0);
    } else if (slash) setSlash(null);
    // atalhos markdown
    if (type === 'paragraph') {
      const off = caretOffset(el);
      const text = el.textContent.replace(/ /g, ' ');
      const mm = text.match(/^(#{1,3}|[-*+!>]|1\.|\[ ?\]) /);
      if (mm && MD[mm[1]] && off >= mm[0].length) {
        removeLeading(el, mm[0].length);
        ops.patch(block.id, { ...newBlock(MD[mm[1]]), id: block.id, html: cleanHtml(el.innerHTML) });
        store().setFocus(block.id, off - mm[0].length);
        return;
      }
      if (text.startsWith('```')) { removeLeading(el, 3); ops.patch(block.id, { type: 'code', html: cleanHtml(el.innerHTML) }); store().setFocus(block.id, 'end'); return; }
      if (text === '---') {
        const p = newBlock();
        ops.replace(block.id, { ...newBlock('divider'), id: block.id });
        ops.insertAfter(block.id, p);
        return;
      }
    }
  };

  const onPaste = (e) => {
    const items = [...(e.clipboardData?.items || [])];
    const img = items.find((i) => i.type.startsWith('image/'));
    if (img) {
      e.preventDefault();
      const f = img.getAsFile();
      const rd = new FileReader();
      rd.onload = () => ops.insertAfter(block.id, newBlock('image', { src: rd.result }), null);
      rd.readAsDataURL(f);
      return;
    }
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    e.preventDefault();
    const lines = text.replace(/\r/g, '').split('\n');
    if (lines.length === 1 || type === 'code') { document.execCommand('insertText', false, text); return; }
    document.execCommand('insertText', false, lines[0]);
    const created = lines.slice(1).map((ln) => {
      const mm = ln.match(/^(#{1,3}|[-*]|1\.|\[ ?\]|>)\s+(.*)$/);
      if (mm) return newBlock(MD[mm[1]] || 'paragraph', { html: escapeText(mm[2]) });
      return newBlock('paragraph', { html: escapeText(ln) });
    });
    ops.patch(block.id, { html: cleanHtml(ref.current.innerHTML) });
    ops.insertAfter(block.id, created, 'end');
  };

  // ----- menu do bloco -----
  const blockMenu = (anchor) => setMenu({
    anchor,
    items: [
      { icon: '🗑', label: 'Excluir', danger: true, onClick: () => ops.remove(block.id) },
      { icon: '⧉', label: 'Duplicar', onClick: () => ops.insertAfter(block.id, cloneBlock(block), null) },
      { icon: '↑', label: 'Mover para cima', onClick: () => ops.move(block.id, -1) },
      { icon: '↓', label: 'Mover para baixo', onClick: () => ops.move(block.id, 1) },
      type === 'columns' && { icon: '⇊', label: 'Desfazer colunas', onClick: () => setListBlocks((bs) => bs.flatMap((b) => (b.id === block.id ? b.cols.flat() : [b]))) },
      type === 'columns' && block.cols.length < 4 && { icon: '+', label: 'Adicionar coluna', onClick: () => ops.patch(block.id, (b) => ({ cols: [...b.cols, [newBlock()]] })) },
      TEXT_TYPES.has(type) && '-',
      TEXT_TYPES.has(type) && { header: 'Transformar em' },
      ...(TEXT_TYPES.has(type) ? BLOCK_TYPES.filter((t) => TEXT_TYPES.has(t.type) && t.type !== type).map((t) => ({
        icon: t.icon, label: t.label,
        onClick: () => { ops.patch(block.id, { ...newBlock(t.type), id: block.id, html: block.html, children: block.children || newBlock(t.type).children }); store().setFocus(block.id, 'end'); },
      })) : []),
      TEXT_TYPES.has(type) && '-',
      TEXT_TYPES.has(type) && { header: 'Cor' },
      ...(TEXT_TYPES.has(type) ? COLORS.flatMap((c) => [
        { icon: <span className={`swatch c-${c}`}>A</span>, label: COLOR_LABEL[c], onClick: () => ops.patch(block.id, { color: c === 'default' ? null : c }) },
      ]) : []),
      ...(TEXT_TYPES.has(type) ? COLORS.slice(1).map((c) => (
        { icon: <span className={`swatch bg-${c}`}>A</span>, label: `Fundo ${COLOR_LABEL[c].toLowerCase()}`, onClick: () => ops.patch(block.id, { color: `bg-${c}` }) }
      )) : []),
    ],
  });

  // ----- drag & drop -----
  const dnd = {
    onDragOver: (e) => {
      if (!dragState || dragState.block.id === block.id) return;
      if (wrapRef.current && e.target.closest('.block') !== wrapRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      const r = wrapRef.current.getBoundingClientRect();
      setDropPos(e.clientY > r.top + r.height / 2 ? 'after' : 'before');
    },
    onDragLeave: () => setDropPos(null),
    onDrop: (e) => {
      if (!dragState) return;
      e.preventDefault();
      e.stopPropagation();
      const draggedEl = document.querySelector(`[data-block="${dragState.block.id}"]`);
      if (draggedEl && draggedEl.contains(wrapRef.current)) { setDropPos(null); return; }
      ops.dropAt(block.id, dropPos === 'after');
      setDropPos(null);
    },
  };

  // ----- conteúdo -----
  const editable = (extraClass = '', props = {}) => (
    <Editable
      ref={ref}
      blockId={block.id}
      html={block.html}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onInput={onInput}
      onPaste={onPaste}
      onBlur={() => setTimeout(() => setSlash(null), 150)}
      placeholder={PLACEHOLDER[type]}
      className={`${extraClass} ${type === 'paragraph' ? 'ph-focus' : ''}`}
      {...props}
    />
  );

  let content;
  switch (type) {
    case 'h1': case 'h2': case 'h3': content = editable(`heading ${type}`); break;
    case 'todo':
      content = (
        <div className="row-flex">
          <input type="checkbox" className="todo-check" checked={!!block.checked} onChange={(e) => ops.patch(block.id, { checked: e.target.checked })} />
          {editable(block.checked ? 'done' : '')}
        </div>
      );
      break;
    case 'bullet': content = <div className="row-flex"><span className="bullet">•</span>{editable()}</div>; break;
    case 'numbered': content = <div className="row-flex"><span className="bullet num">{number}.</span>{editable()}</div>; break;
    case 'toggle':
      content = (
        <div>
          <div className="row-flex">
            <button className={`toggle-btn ${block.open ? 'open' : ''}`} onClick={() => ops.patch(block.id, { open: !block.open })}>▶</button>
            {editable('toggle-title')}
          </div>
          {block.open && (
            <div className="toggle-children">
              <BlockList pageId={pageId} blocks={block.children || []}
                setBlocks={(fn) => setListBlocks((bs) => bs.map((b) => (b.id === block.id ? { ...b, children: fn(b.children || []) } : b)))} />
            </div>
          )}
        </div>
      );
      break;
    case 'quote': content = editable('quote'); break;
    case 'callout':
      content = (
        <div className={`callout ${block.color ? '' : 'bg-gray'}`}>
          <button className="callout-emoji" onClick={(e) => setEmojiAnchor(e.currentTarget)}>{block.emoji || '💡'}</button>
          {editable()}
          {emojiAnchor && <IconPicker anchor={emojiAnchor} onClose={() => setEmojiAnchor(null)} onPick={(em) => { ops.patch(block.id, { emoji: em }); setEmojiAnchor(null); }} />}
        </div>
      );
      break;
    case 'code': content = <div className="code-block">{editable('code', { plain: true, spellCheck: false })}</div>; break;
    case 'divider': content = <hr className="divider" />; break;
    case 'image': content = <ImageBlock block={block} onChange={(p) => ops.patch(block.id, p)} />; break;
    case 'page': content = <PageLink pageId={block.pageId} />; break;
    case 'database': content = <DatabaseView dbId={block.dbId} viewId={block.viewId} inline onViewChange={(viewId) => ops.patch(block.id, { viewId })} />; break;
    case 'columns':
      content = (
        <div className="columns" style={{ gridTemplateColumns: `repeat(${block.cols.length}, minmax(0, 1fr))` }}>
          {block.cols.map((col, ci) => (
            <div key={ci} className="column">
              <BlockList pageId={pageId} blocks={col}
                setBlocks={(fn) => setListBlocks((bs) => bs.map((b) => (b.id === block.id ? { ...b, cols: b.cols.map((c, k) => (k === ci ? fn(c) : c)) } : b)))} />
            </div>
          ))}
        </div>
      );
      break;
    default:
      if (type.startsWith('w-')) content = <Widget type={type} block={block} onChange={(p) => ops.patch(block.id, p)} />;
      else content = editable();
  }

  const colorClass = block.color && type !== 'callout' ? (block.color.startsWith('bg-') ? block.color : `c-${block.color}`) : '';
  const calloutColor = type === 'callout' && block.color ? (block.color.startsWith('bg-') ? block.color : `bg-${block.color}`) : '';

  return (
    <div
      ref={wrapRef}
      data-block={block.id}
      className={`block block-${type} ${colorClass} ${calloutColor} ${dropPos ? `drop-${dropPos}` : ''}`}
      {...dnd}
    >
      <div className="block-handle">
        <button title="Adicionar bloco abaixo" onClick={() => ops.insertAfter(block.id, newBlock())}>+</button>
        <button
          title="Arraste para mover · clique para opções"
          draggable
          onDragStart={(e) => {
            ops.startDrag(block);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', block.id);
            if (wrapRef.current) e.dataTransfer.setDragImage(wrapRef.current, 0, 0);
          }}
          onDragEnd={() => { dragState = null; }}
          onClick={(e) => blockMenu(e.currentTarget)}
        >⋮⋮</button>
      </div>
      <div className="block-content">{content}</div>
      {slash && (
        <SlashMenu rect={slash.rect} items={slashItems} index={slashIdx} setIndex={setSlashIdx}
          onChoose={choose} onClose={() => setSlash(null)} />
      )}
      {menu && <Menu anchor={menu.anchor} items={menu.items} onClose={() => setMenu(null)} />}
    </div>
  );
});

// Remove os primeiros n caracteres de texto de um elemento.
function removeLeading(el, n) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node;
  while (n > 0 && (node = walker.nextNode())) {
    const take = Math.min(n, node.length);
    node.textContent = node.textContent.slice(take);
    n -= take;
  }
}

function escapeText(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function cloneBlock(b) {
  const c = { ...structuredClone(b), id: uid() };
  if (c.children) c.children = c.children.map(cloneBlock);
  if (c.cols) c.cols = c.cols.map((col) => col.map(cloneBlock));
  return c;
}

export { setCaret };
