import { useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../store.js';
import { newBlock, propIcon, PROP_TYPES } from '../model.js';
import BlockList from './editor/BlockList.jsx';
import DatabaseView from './db/DatabaseView.jsx';
import { PropCell } from './db/Cell.jsx';
import PropMenu, { addProperty } from './db/PropMenu.jsx';
import { IconPicker, CoverPicker, coverStyle } from './Pickers.jsx';
import { Menu } from './Popover.jsx';

export default function PageView({ pageId, peek = false }) {
  const page = useStore((s) => s.pages[pageId]);
  const parentDb = useStore((s) => (page?.dbId ? s.pages[page.dbId] : null));
  const [iconAnchor, setIconAnchor] = useState(null);
  const [coverAnchor, setCoverAnchor] = useState(null);
  const st = useStore.getState();

  if (!page) return <div className="page-missing">Página não encontrada.</div>;

  const setBlocks = (fn) => st.setBlocks(page.id, fn);
  const focusFirst = () => {
    const first = page.blocks?.[0];
    if (first && ['paragraph', 'h1', 'h2', 'h3', 'todo', 'bullet', 'numbered', 'quote', 'callout', 'toggle'].includes(first.type)) st.setFocus(first.id, 'start');
    else { const nb = newBlock(); setBlocks((bs) => [nb, ...bs]); st.setFocus(nb.id, 'start'); }
  };

  return (
    <div className={`page ${(page.fullWidth ?? page.isDb) ? 'full-width' : ''} ${peek ? 'peek' : ''}`}>
      {page.cover && (
        <div className="cover" style={coverStyle(page.cover)}>
          <div className="cover-actions">
            <button onClick={(e) => setCoverAnchor(e.currentTarget)}>Trocar capa</button>
          </div>
        </div>
      )}
      <div className="page-inner">
        <div className={`page-head ${page.cover ? 'has-cover' : ''}`}>
          {page.icon && (
            <button className={`page-icon ${page.cover ? 'over-cover' : ''}`} onClick={(e) => setIconAnchor(e.currentTarget)}>{page.icon}</button>
          )}
          <div className="page-head-actions">
            {!page.icon && <button onClick={(e) => setIconAnchor(e.currentTarget)}>☺ Adicionar ícone</button>}
            {!page.cover && <button onClick={(e) => setCoverAnchor(e.currentTarget)}>🖼 Adicionar capa</button>}
          </div>
          <Title page={page} onEnter={focusFirst} />
        </div>

        {parentDb && <RowProperties row={page} db={parentDb} />}

        <div className="page-body">
          {page.isDb ? (
            <>
              {page.blocks?.length > 0 && <BlockList pageId={page.id} blocks={page.blocks} setBlocks={setBlocks} />}
              <DatabaseView dbId={page.id} />
            </>
          ) : (
            <BlockList pageId={page.id} blocks={page.blocks || []} setBlocks={setBlocks} root />
          )}
          {!page.isDb && (
            <div className="page-tail" onClick={() => {
              const last = page.blocks?.[page.blocks.length - 1];
              if (last && last.type === 'paragraph' && !last.html) { st.setFocus(last.id, 'end'); return; }
              const nb = newBlock();
              setBlocks((bs) => [...bs, nb]);
              st.setFocus(nb.id, 'start');
            }} />
          )}
        </div>
      </div>
      {iconAnchor && <IconPicker anchor={iconAnchor} allowRemove onClose={() => setIconAnchor(null)} onPick={(em) => { st.updatePage(page.id, { icon: em }); setIconAnchor(null); }} />}
      {coverAnchor && <CoverPicker anchor={coverAnchor} onClose={() => setCoverAnchor(null)} onPick={(c) => { st.updatePage(page.id, { cover: c }); setCoverAnchor(null); }} />}
    </div>
  );
}

function Title({ page, onEnter }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (ref.current && document.activeElement !== ref.current && ref.current.textContent !== page.title) ref.current.textContent = page.title;
  }, [page.title]);
  useLayoutEffect(() => {
    // Página nova e vazia: já começa com o cursor no título
    if (!page.title && Date.now() - page.createdAt < 3000) ref.current?.focus();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <h1
      ref={ref}
      className="page-title editable no-format"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      data-placeholder="Sem título"
      onInput={(e) => useStore.getState().updatePage(page.id, { title: e.currentTarget.textContent })}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } }}
    />
  );
}

function RowProperties({ row, db }) {
  const [propMenu, setPropMenu] = useState(null);
  const [addMenu, setAddMenu] = useState(null);
  return (
    <div className="row-props">
      {db.schema.filter((p) => p.type !== 'title').map((p) => (
        <div key={p.id} className="row-prop">
          <button className="row-prop-label" onClick={(e) => setPropMenu({ prop: p, anchor: e.currentTarget })}>
            <span className="th-icon">{propIcon(p.type)}</span>{p.name}
          </button>
          <div className={`row-prop-value td-${p.type}`}><PropCell row={row} prop={p} db={db} /></div>
        </div>
      ))}
      <button className="btn-ghost add-prop" onClick={(e) => setAddMenu(e.currentTarget)}>+ Adicionar propriedade</button>
      {row.gcal?.link && !row.gcal.deleted && (
        <a className="btn-ghost add-prop gcal-link" href={row.gcal.link} target="_blank" rel="noreferrer">
          <span className="g-logo">G</span> Abrir no Google Agenda{row.gcal.time ? ` · ${row.gcal.time}` : ''}
        </a>
      )}
      {propMenu && <PropMenu anchor={propMenu.anchor} db={db} prop={propMenu.prop} view={db.views[0]} onClose={() => setPropMenu(null)} />}
      {addMenu && <Menu anchor={addMenu} onClose={() => setAddMenu(null)} items={[{ header: 'Tipo' }, ...PROP_TYPES.map((t) => ({ icon: t.icon, label: t.label, onClick: () => addProperty(db, t.type) }))]} />}
    </div>
  );
}
