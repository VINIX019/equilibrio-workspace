import { useRef, useState } from 'react';
import { useStore } from '../../store.js';
import { CALCS, calcColumn, propIcon, PROP_TYPES, toISO, todayISO } from '../../model.js';
import { Menu } from '../Popover.jsx';
import { PropCell, PropDisplay, Chip, StatusChip } from './Cell.jsx';
import PropMenu, { addProperty } from './PropMenu.jsx';
import { coverStyle } from '../Pickers.jsx';

const DEFAULT_W = { title: 240, checkbox: 110, number: 120, rating: 120, date: 150, formula: 170, url: 180 };
const colWidth = (p) => p.width || DEFAULT_W[p.type] || 160;
const visibleProps =(db, view) => db.schema.filter((p) => p.type === 'title' || !(view.hidden || []).includes(p.id));
const cardProps = (db, view) => visibleProps(db, view).filter((p) => p.type !== 'title' && !['text', 'number', 'url', 'checkbox'].includes(p.type));

function RowMenu({ row, anchor, onClose }) {
  const st = useStore.getState();
  return (
    <Menu anchor={anchor} onClose={onClose} items={[
      { icon: '↗', label: 'Abrir', onClick: () => st.setPeek(row.id) },
      { icon: '⧉', label: 'Duplicar', onClick: () => st.duplicatePage(row.id) },
      { icon: '🗑', label: 'Excluir', danger: true, onClick: () => st.trashPage(row.id) },
    ]} />
  );
}

// ---------------- Tabela ----------------
export function TableView({ db, view, rows, newRow }) {
  const st = useStore.getState();
  const props = visibleProps(db, view);
  const [propMenu, setPropMenu] = useState(null);
  const [menu, setMenu] = useState(null);
  const [rowMenu, setRowMenu] = useState(null);

  const startResize = (e, prop) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const w0 = colWidth(prop);
    const move = (ev) => {
      const w = Math.max(60, w0 + ev.clientX - x0);
      st.updateDb(db.id, (d) => ({ schema: d.schema.map((p) => (p.id === prop.id ? { ...p, width: w } : p)) }));
    };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  };

  return (
    <div className="table-wrap">
      <table className="db-table">
        <colgroup>
          <col style={{ width: 28 }} />
          {props.map((p) => <col key={p.id} style={{ width: colWidth(p) }} />)}
          <col style={{ width: 40 }} />
        </colgroup>
        <thead>
          <tr>
            <th className="row-handle-col" />
            {props.map((p) => (
              <th key={p.id} onClick={(e) => setPropMenu({ prop: p, anchor: e.currentTarget })}>
                <span className="th-inner"><span className="th-icon">{propIcon(p.type)}</span>{p.name}</span>
                {view.sort?.prop === p.id && <span className="sort-ind">{view.sort.dir === 'asc' ? '↑' : '↓'}</span>}
                <span className="resizer" onMouseDown={(e) => startResize(e, p)} onClick={(e) => e.stopPropagation()} />
              </th>
            ))}
            <th className="add-col" onClick={(e) => setMenu({
              anchor: e.currentTarget,
              items: [{ header: 'Nova propriedade' }, ...PROP_TYPES.map((t) => ({ icon: t.icon, label: t.label, onClick: () => addProperty(db, t.type) }))],
            })}>+</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="row-handle-col"><button className="row-handle" onClick={(e) => setRowMenu({ row: r, anchor: e.currentTarget })}>⋮⋮</button></td>
              {props.map((p) => (
                <td key={p.id} className={`td-${p.type}`}>
                  <PropCell row={r} prop={p} db={db} onOpen={p.type === 'title' ? (id) => st.setPeek(id) : undefined} />
                </td>
              ))}
              <td />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td />
            {props.map((p) => {
              const calc = view.calcs?.[p.id];
              const val = calcColumn(calc, p, rows, db.schema);
              return (
                <td key={p.id} className="calc-cell" onClick={(e) => setMenu({
                  anchor: e.currentTarget,
                  items: [{ header: 'Calcular' }, ...Object.entries(CALCS).map(([k, l]) => ({
                    label: l, active: (calc || 'none') === k,
                    onClick: () => st.updateView(db.id, view.id, (v) => ({ calcs: { ...v.calcs, [p.id]: k } })),
                  }))],
                })}>
                  {calc && calc !== 'none' ? <><span className="calc-label">{CALCS[calc]}</span> <b>{val}</b></> : <span className="calc-hint">Calcular ▾</span>}
                </td>
              );
            })}
            <td />
          </tr>
        </tfoot>
      </table>
      <button className="add-row" onClick={() => newRow()}>+ Novo</button>
      {propMenu && <PropMenu anchor={propMenu.anchor} db={db} prop={propMenu.prop} view={view} onClose={() => setPropMenu(null)} />}
      {menu && <Menu anchor={menu.anchor} items={menu.items} onClose={() => setMenu(null)} />}
      {rowMenu && <RowMenu {...rowMenu} onClose={() => setRowMenu(null)} />}
    </div>
  );
}

// ---------------- Card (quadro/galeria) ----------------
function Card({ row, db, view, cover, draggable, onDragStart }) {
  const st = useStore.getState();
  const props = cardProps(db, view);
  const img = cover && (row.cover || row.blocks?.find((b) => b.type === 'image' && b.src)?.src);
  return (
    <div className="card" draggable={draggable} onDragStart={onDragStart} onClick={() => st.setPeek(row.id)}>
      {cover && (
        <div className="card-cover" style={img ? (img.startsWith('data:') || img.startsWith('http') ? { backgroundImage: `url("${img}")` } : coverStyle(img)) : {}}>
          {!img && <span className="card-cover-empty">{row.icon || '🖼'}</span>}
        </div>
      )}
      <div className="card-body">
        <div className="card-title">{row.icon && !cover && <span>{row.icon} </span>}{row.title || 'Sem título'}</div>
        {props.map((p) => {
          if (p.id === view.groupBy) return null;
          return <div key={p.id} className="card-prop"><PropDisplay row={row} prop={p} schema={db.schema} /></div>;
        })}
      </div>
    </div>
  );
}

// ---------------- Quadro (kanban) ----------------
export function BoardView({ db, view, rows, newRow }) {
  const st = useStore.getState();
  const group = db.schema.find((p) => p.id === view.groupBy) || db.schema.find((p) => ['status', 'select'].includes(p.type));
  const [over, setOver] = useState(null);
  const drag = useRef(null);
  if (!group) return <div className="db-empty">Adicione uma propriedade de Seleção ou Status para usar o quadro.</div>;

  const columns = [{ id: null, name: `Sem ${group.name}`, color: 'default' }, ...(group.options || [])];
  const onDrop = (colId, beforeRow) => {
    const id = drag.current;
    if (!id) return;
    const colRows = rows.filter((r) => (r.props?.[group.id] || null) === colId && r.id !== id);
    let order;
    if (beforeRow) {
      const i = colRows.findIndex((r) => r.id === beforeRow);
      const prev = colRows[i - 1];
      const b = colRows[i].order ?? 0;
      order = prev ? ((prev.order ?? 0) + b) / 2 : b - 1;
    } else order = (colRows[colRows.length - 1]?.order ?? 0) + 1;
    st.updatePage(id, (r) => ({ order, props: { ...r.props, [group.id]: colId } }));
    drag.current = null;
    setOver(null);
  };

  return (
    <div className="board">
      {columns.map((col) => {
        const items = rows.filter((r) => (r.props?.[group.id] || null) === col.id);
        if (col.id === null && !items.length) return null;
        return (
          <div key={col.id || 'none'} className={`board-col col-${col.color} ${over === col.id ? 'over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOver(col.id); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null); }}
            onDrop={(e) => { e.preventDefault(); onDrop(col.id); }}>
            <div className="board-col-head">
              {group.type === 'status' ? <StatusChip option={col} /> : <Chip option={col} />}
              <span className="muted">{items.length}</span>
            </div>
            {items.map((r) => (
              <div key={r.id} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDrop(col.id, r.id); }}>
                <Card row={r} db={db} view={view} draggable onDragStart={() => { drag.current = r.id; }} />
              </div>
            ))}
            <button className="add-row" onClick={() => { const id = newRow(col.id ? { [group.id]: col.id } : {}); st.setPeek(id); }}>+ Novo</button>
          </div>
        );
      })}
    </div>
  );
}

// ---------------- Galeria ----------------
export function GalleryView({ db, view, rows, newRow }) {
  const st = useStore.getState();
  return (
    <div className="gallery">
      {rows.map((r) => <Card key={r.id} row={r} db={db} view={view} cover />)}
      <button className="card add-card" onClick={() => st.setPeek(newRow())}>+ Novo</button>
    </div>
  );
}

// ---------------- Lista ----------------
export function ListView({ db, view, rows, newRow }) {
  const st = useStore.getState();
  const props = cardProps(db, view);
  return (
    <div className="list-view">
      {rows.map((r) => (
        <div key={r.id} className="list-row" onClick={() => st.setPeek(r.id)}>
          <span className="list-title">{r.icon || '📄'} {r.title || 'Sem título'}</span>
          <span className="list-props">{props.map((p) => <PropDisplay key={p.id} row={r} prop={p} schema={db.schema} />)}</span>
        </div>
      ))}
      <button className="add-row" onClick={() => newRow()}>+ Novo</button>
    </div>
  );
}

// ---------------- Calendário ----------------
const WEEK = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
export function CalendarView({ db, view, rows, newRow }) {
  const st = useStore.getState();
  const dateProp = db.schema.find((p) => p.id === view.dateProp) || db.schema.find((p) => p.type === 'date');
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [over, setOver] = useState(null);
  const drag = useRef(null);
  if (!dateProp) return <div className="db-empty">Adicione uma propriedade de Data para usar o calendário.</div>;

  const start = new Date(cursor);
  start.setDate(1 - start.getDay());
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const today = todayISO();
  const byDay = {};
  rows.forEach((r) => { const v = r.props?.[dateProp.id]; if (v) (byDay[v] ||= []).push(r); });
  const shift = (n) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const lastWeekNeeded = days.slice(35).some((d) => d.getMonth() === cursor.getMonth());

  return (
    <div className="calendar">
      <div className="cal-head">
        <b>{cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b>
        <span className="cal-nav">
          <button className="btn-ghost" onClick={() => shift(-1)}>‹</button>
          <button className="btn-ghost" onClick={() => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Hoje</button>
          <button className="btn-ghost" onClick={() => shift(1)}>›</button>
        </span>
      </div>
      <div className="cal-grid">
        {WEEK.map((w) => <div key={w} className="cal-wd">{w}</div>)}
        {(lastWeekNeeded ? days : days.slice(0, 35)).map((d) => {
          const iso = toISO(d);
          const items = byDay[iso] || [];
          return (
            <div key={iso} className={`cal-day ${d.getMonth() !== cursor.getMonth() ? 'out' : ''} ${iso === today ? 'today' : ''} ${over === iso ? 'over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(iso); }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); if (drag.current) st.setProp(drag.current, dateProp.id, iso); drag.current = null; setOver(null); }}>
              <div className="cal-num">
                <button className="cal-add" title="Novo item neste dia" onClick={() => st.setPeek(newRow({ [dateProp.id]: iso }))}>+</button>
                <span>{d.getDate() === 1 && iso !== today ? d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) : d.getDate()}</span>
              </div>
              {items.map((r) => (
                <div key={r.id} className="cal-item" draggable onDragStart={() => { drag.current = r.id; }} onClick={() => st.setPeek(r.id)}>
                  {r.gcal?.time && <span className="cal-time">{r.gcal.time} </span>}
                  {r.icon && <span>{r.icon} </span>}{r.title || 'Sem título'}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
