import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store.js';
import { VIEW_TYPES, queryRows, propIcon } from '../../model.js';
import Popover, { Menu } from '../Popover.jsx';
import { TableView, BoardView, CalendarView, GalleryView, ListView } from './Views.jsx';
import { TextInput } from './Cell.jsx';
import GcalPanel, { startAutoSync } from './GcalPanel.jsx';

startAutoSync();

const FILTER_OPS = {
  contains: 'contém', not_contains: 'não contém', is: 'é igual a', empty: 'está vazio', not_empty: 'não está vazio',
  checked: 'está marcado', unchecked: 'não está marcado',
};

export function useRows(dbId) {
  return useStore(useShallow((s) => {
    const out = [];
    for (const k in s.pages) { const p = s.pages[k]; if (p.dbId === dbId && !p.trashed) out.push(p); }
    return out;
  }));
}

export default function DatabaseView({ dbId, viewId, inline, onViewChange }) {
  const db = useStore((s) => s.pages[dbId]);
  const rows = useRows(dbId);
  const [localView, setLocalView] = useState(null);
  const [menu, setMenu] = useState(null);
  const [pop, setPop] = useState(null); // { kind, anchor }
  const [showSearch, setShowSearch] = useState(false);
  const st = useStore.getState();

  const activeId = inline ? viewId : localView;
  const view = db?.views?.find((v) => v.id === activeId) || db?.views?.[0];
  const result = useMemo(() => (db && view ? queryRows(db, rows, view) : []), [db, rows, view]);

  if (!db || db.trashed) return <div className="db-missing">Banco de dados excluído.</div>;

  const setView = (id) => (inline ? onViewChange?.(id) : setLocalView(id));
  const upd = (patch) => st.updateView(db.id, view.id, patch);

  const newRow = (props = {}) => {
    const id = st.addRow(db.id, props);
    return id;
  };

  const viewTabMenu = (v, anchor) => setMenu({
    anchor,
    items: [
      { header: 'Visualização' },
      { icon: '✎', label: 'Renomear', onClick: () => { const n = prompt('Nome da visualização:', v.name); if (n) st.updateView(db.id, v.id, { name: n }); } },
      { header: 'Tipo' },
      ...VIEW_TYPES.map((t) => ({ icon: t.icon, label: t.label, active: v.type === t.type, onClick: () => st.updateView(db.id, v.id, { type: t.type }) })),
      '-',
      { icon: '⧉', label: 'Duplicar', onClick: () => st.updateDb(db.id, (d) => ({ views: [...d.views, { ...structuredClone(v), id: Math.random().toString(36).slice(2), name: `${v.name} (cópia)` }] })) },
      db.views.length > 1 && { icon: '🗑', label: 'Excluir visualização', danger: true, onClick: () => { st.updateDb(db.id, (d) => ({ views: d.views.filter((x) => x.id !== v.id) })); setView(db.views.find((x) => x.id !== v.id).id); } },
    ],
  });

  const dateProps = db.schema.filter((p) => p.type === 'date');
  const groupProps = db.schema.filter((p) => ['select', 'status'].includes(p.type));

  return (
    <div className={`db-view ${inline ? 'inline' : 'full'}`}>
      {inline && (
        <div className="db-inline-head">
          <span className="db-inline-icon">{db.icon || '▤'}</span>
          <TextInput className="db-inline-name" value={db.title} placeholder="Sem título" onChange={(t) => st.updatePage(db.id, { title: t })} />
          <button className="btn-ghost small" title="Abrir como página" onClick={() => st.navigate(db.id)}>↗ Abrir</button>
        </div>
      )}
      <div className="db-toolbar">
        <div className="view-tabs">
          {db.views.map((v) => (
            <button key={v.id} className={`view-tab ${v.id === view.id ? 'active' : ''}`}
              onClick={(e) => (v.id === view.id ? viewTabMenu(v, e.currentTarget) : setView(v.id))}
              onContextMenu={(e) => { e.preventDefault(); viewTabMenu(v, e.currentTarget); }}>
              <span>{VIEW_TYPES.find((t) => t.type === v.type)?.icon}</span> {v.name}
            </button>
          ))}
          <button className="view-tab add" title="Adicionar visualização" onClick={(e) => setMenu({
            anchor: e.currentTarget,
            items: [{ header: 'Nova visualização' }, ...VIEW_TYPES.map((t) => ({
              icon: t.icon, label: t.label, onClick: () => {
                const id = st.addView(db.id, t.type);
                if (t.type === 'board' && groupProps[0]) st.updateView(db.id, id, { groupBy: groupProps[0].id });
                if (t.type === 'calendar' && dateProps[0]) st.updateView(db.id, id, { dateProp: dateProps[0].id });
                setView(id);
              },
            }))],
          })}>+</button>
        </div>
        <div className="db-actions">
          {showSearch || view.search ? (
            <input className="db-search" autoFocus placeholder="Buscar…" value={view.search || ''}
              onChange={(e) => upd({ search: e.target.value })} onBlur={() => !view.search && setShowSearch(false)} />
          ) : <button className="btn-ghost" title="Buscar" onClick={() => setShowSearch(true)}>🔍</button>}
          <button className={`btn-ghost ${view.filters?.length ? 'on' : ''}`} onClick={(e) => setPop({ kind: 'filter', anchor: e.currentTarget })}>
            Filtro{view.filters?.length ? ` (${view.filters.length})` : ''}
          </button>
          <button className={`btn-ghost ${view.sort ? 'on' : ''}`} onClick={(e) => setPop({ kind: 'sort', anchor: e.currentTarget })}>Ordenar</button>
          {(view.type === 'calendar' || db.gcal?.calendarId) && (
            <button className={`btn-ghost ${db.gcal?.calendarId ? 'on' : ''}`} title="Google Agenda" onClick={(e) => setPop({ kind: 'gcal', anchor: e.currentTarget })}>
              <span className="g-logo">G</span> Agenda
            </button>
          )}
          <button className="btn-ghost" onClick={(e) => setPop({ kind: 'props', anchor: e.currentTarget })}>⚙</button>
          <button className="btn primary small" onClick={() => { const id = newRow(); st.setPeek(id); }}>Novo</button>
        </div>
      </div>

      {view.type === 'table' && <TableView db={db} view={view} rows={result} newRow={newRow} />}
      {view.type === 'board' && <BoardView db={db} view={view} rows={result} newRow={newRow} />}
      {view.type === 'calendar' && <CalendarView db={db} view={view} rows={result} newRow={newRow} />}
      {view.type === 'gallery' && <GalleryView db={db} view={view} rows={result} newRow={newRow} />}
      {view.type === 'list' && <ListView db={db} view={view} rows={result} newRow={newRow} />}

      {menu && <Menu anchor={menu.anchor} items={menu.items} onClose={() => setMenu(null)} />}

      {pop?.kind === 'filter' && (
        <Popover anchor={pop.anchor} onClose={() => setPop(null)} className="menu filter-pop">
          <div className="menu-header">Filtros</div>
          {(view.filters || []).map((f, i) => {
            const set = (patch) => upd((v) => ({ filters: v.filters.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));
            return (
              <div key={i} className="filter-row">
                <select value={f.prop} onChange={(e) => set({ prop: e.target.value })}>
                  {db.schema.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <select value={f.op} onChange={(e) => set({ op: e.target.value })}>
                  {Object.entries(FILTER_OPS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
                {['contains', 'not_contains', 'is'].includes(f.op) && (
                  <input value={f.value || ''} placeholder="valor" onChange={(e) => set({ value: e.target.value })} />
                )}
                <button className="btn-ghost" onClick={() => upd((v) => ({ filters: v.filters.filter((_, k) => k !== i) }))}>×</button>
              </div>
            );
          })}
          <button className="menu-item" onClick={() => upd((v) => ({ filters: [...(v.filters || []), { prop: db.schema[0].id, op: 'contains', value: '' }] }))}>
            <span className="menu-icon">+</span><span className="menu-label">Adicionar filtro</span>
          </button>
        </Popover>
      )}

      {pop?.kind === 'gcal' && <GcalPanel anchor={pop.anchor} db={db} onClose={() => setPop(null)} />}

      {pop?.kind === 'sort' && (
        <Popover anchor={pop.anchor} onClose={() => setPop(null)} className="menu">
          <div className="menu-header">Ordenar por</div>
          <div className="filter-row">
            <select value={view.sort?.prop || ''} onChange={(e) => upd({ sort: e.target.value ? { prop: e.target.value, dir: view.sort?.dir || 'asc' } : null })}>
              <option value="">Ordem manual</option>
              {db.schema.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {view.sort && (
              <select value={view.sort.dir} onChange={(e) => upd({ sort: { ...view.sort, dir: e.target.value } })}>
                <option value="asc">Crescente</option>
                <option value="desc">Decrescente</option>
              </select>
            )}
          </div>
        </Popover>
      )}

      {pop?.kind === 'props' && (
        <Popover anchor={pop.anchor} onClose={() => setPop(null)} className="menu">
          {view.type === 'board' && (
            <>
              <div className="menu-header">Agrupar por</div>
              <div className="filter-row">
                <select value={view.groupBy || ''} onChange={(e) => upd({ groupBy: e.target.value })}>
                  <option value="">—</option>
                  {groupProps.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </>
          )}
          {view.type === 'calendar' && (
            <>
              <div className="menu-header">Mostrar calendário por</div>
              <div className="filter-row">
                <select value={view.dateProp || ''} onChange={(e) => upd({ dateProp: e.target.value })}>
                  <option value="">—</option>
                  {dateProps.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </>
          )}
          <div className="menu-header">Propriedades visíveis</div>
          <div className="prop-toggle-list">
            {db.schema.filter((p) => p.type !== 'title').map((p) => {
              const hidden = (view.hidden || []).includes(p.id);
              return (
                <label key={p.id} className="menu-item">
                  <span className="menu-icon">{propIcon(p.type)}</span>
                  <span className="menu-label">{p.name}</span>
                  <input type="checkbox" checked={!hidden} onChange={() => upd((v) => ({
                    hidden: hidden ? (v.hidden || []).filter((x) => x !== p.id) : [...(v.hidden || []), p.id],
                  }))} />
                </label>
              );
            })}
          </div>
        </Popover>
      )}
    </div>
  );
}
