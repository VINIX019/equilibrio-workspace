import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store.js';
import { opt, COLORS, COLOR_LABEL, propValue, fmtDate } from '../../model.js';
import Popover, { Menu } from '../Popover.jsx';

export function Chip({ option, onRemove }) {
  if (!option) return null;
  return (
    <span className={`chip chip-${option.color || 'default'}`}>
      {option.name}
      {onRemove && <button className="chip-x" onClick={(e) => { e.stopPropagation(); onRemove(); }}>×</button>}
    </span>
  );
}

export function StatusChip({ option }) {
  if (!option) return null;
  return <span className={`chip status chip-${option.color || 'default'}`}><i className="dot" />{option.name}</span>;
}

export function Progress({ value }) {
  const v = Math.max(0, Math.min(1, Number(value) || 0));
  return (
    <span className="progress-cell">
      <span className="progress"><span style={{ width: `${v * 100}%` }} className={v >= 1 ? 'full' : ''} /></span>
      <span className="progress-num">{Math.round(v * 100)}%</span>
    </span>
  );
}

export function Stars({ value, onChange, size }) {
  const [hover, setHover] = useState(0);
  const v = hover || Number(value) || 0;
  return (
    <span className={`stars ${size || ''}`} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} className={n <= v ? 'on' : ''} onMouseEnter={() => onChange && setHover(n)}
          onClick={(e) => { e.stopPropagation(); onChange?.(n === Number(value) ? 0 : n); }}>★</button>
      ))}
    </span>
  );
}

// Exibição somente leitura (cartões, calendário, galeria).
export function PropDisplay({ row, prop, schema }) {
  const v = propValue(row, prop, schema);
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return null;
  switch (prop.type) {
    case 'select': return <Chip option={prop.options?.find((o) => o.id === v)} />;
    case 'status': return <StatusChip option={prop.options?.find((o) => o.id === v)} />;
    case 'multi_select': return <span className="chips">{v.map((id) => <Chip key={id} option={prop.options?.find((o) => o.id === id)} />)}</span>;
    case 'checkbox': return v ? <span className="cb-mini">☑ {prop.name}</span> : null;
    case 'date': return <span className="muted">{fmtDate(v)}</span>;
    case 'rating': return v ? <Stars value={v} size="small" /> : null;
    case 'url': return <a href={v} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{v.replace(/^https?:\/\//, '').slice(0, 30)}</a>;
    case 'formula':
      if (prop.format === 'progress') return <Progress value={v} />;
      if (prop.format === 'percent' && typeof v === 'number') return <span>{Math.round(v * 100)}%</span>;
      return <span>{String(v)}</span>;
    case 'number': return <span>{Number(v).toLocaleString('pt-BR')}</span>;
    default: return <span>{String(v)}</span>;
  }
}

// Célula editável (tabela e painel de propriedades).
export function PropCell({ row, prop, db, onOpen }) {
  const { setProp, updatePage } = useStore.getState();
  const schema = db.schema;
  const v = propValue(row, prop, schema);
  const [anchor, setAnchor] = useState(null);

  switch (prop.type) {
    case 'title':
      return (
        <div className="cell-title">
          {row.icon && <span className="cell-icon">{row.icon}</span>}
          <TextInput value={row.title} placeholder="Sem título" onChange={(t) => updatePage(row.id, { title: t })} />
          {onOpen && <button className="open-btn" onClick={() => onOpen(row.id)}>ABRIR</button>}
        </div>
      );
    case 'text':
      return <TextInput value={v || ''} onChange={(t) => setProp(row.id, prop.id, t)} multiline />;
    case 'number':
      return <TextInput value={v ?? ''} type="number" onChange={(t) => setProp(row.id, prop.id, t === '' ? null : Number(t))} className="num" />;
    case 'url':
      return (
        <div className="cell-url">
          <TextInput value={v || ''} placeholder="" onChange={(t) => setProp(row.id, prop.id, t)} />
          {v && <a className="url-go" href={/^https?:/.test(v) ? v : `https://${v}`} target="_blank" rel="noreferrer">↗</a>}
        </div>
      );
    case 'checkbox':
      return <input type="checkbox" className="cell-check" checked={!!v} onChange={(e) => setProp(row.id, prop.id, e.target.checked)} />;
    case 'date':
      return <input type="date" className="cell-date" value={v || ''} onChange={(e) => setProp(row.id, prop.id, e.target.value || null)} />;
    case 'rating':
      return <Stars value={v} onChange={(n) => setProp(row.id, prop.id, n)} />;
    case 'formula':
      return <div className="cell-formula"><PropDisplay row={row} prop={prop} schema={schema} /></div>;
    case 'select':
    case 'status':
    case 'multi_select': {
      const multi = prop.type === 'multi_select';
      const ids = multi ? (v || []) : (v ? [v] : []);
      return (
        <div className="cell-select" onClick={(e) => setAnchor(e.currentTarget)}>
          {ids.map((id) => {
            const o = prop.options?.find((x) => x.id === id);
            return prop.type === 'status' ? <StatusChip key={id} option={o} /> : <Chip key={id} option={o} />;
          })}
          {!ids.length && <span className="cell-empty">Vazio</span>}
          {anchor && (
            <OptionPicker anchor={anchor} onClose={() => setAnchor(null)} db={db} prop={prop} selected={ids}
              onSelect={(id) => {
                if (multi) setProp(row.id, prop.id, ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
                else { setProp(row.id, prop.id, ids[0] === id ? null : id); setAnchor(null); }
              }} />
          )}
        </div>
      );
    }
    default:
      return null;
  }
}

// Input de texto que só confirma ao digitar (não perde foco em re-render).
export function TextInput({ value, onChange, multiline, className = '', ...rest }) {
  const [local, setLocal] = useState(value ?? '');
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setLocal(value ?? ''); }, [value]);
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <Tag
      className={`cell-input ${className}`}
      value={local}
      rows={1}
      onFocus={() => { focused.current = true; }}
      onBlur={() => { focused.current = false; if (local !== (value ?? '')) onChange(local); }}
      onChange={(e) => { setLocal(e.target.value); onChange(e.target.value); }}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); } }}
      {...rest}
    />
  );
}

// Seleção/criação de opções de select, status e multi-select.
export function OptionPicker({ anchor, onClose, db, prop, selected, onSelect }) {
  const [q, setQ] = useState('');
  const [editOpt, setEditOpt] = useState(null);
  const updateDb = useStore.getState().updateDb;
  const options = prop.options || [];
  const filtered = options.filter((o) => o.name.toLowerCase().includes(q.toLowerCase()));
  const exact = options.find((o) => o.name.toLowerCase() === q.trim().toLowerCase());

  const setOptions = (fn) => updateDb(db.id, (d) => ({
    schema: d.schema.map((p) => (p.id === prop.id ? { ...p, options: fn(p.options || []) } : p)),
  }));

  const create = () => {
    const name = q.trim();
    if (!name) return;
    if (exact) { onSelect(exact.id); setQ(''); return; }
    const o = opt(name, COLORS[1 + Math.floor(Math.random() * (COLORS.length - 1))]);
    setOptions((os) => [...os, o]);
    onSelect(o.id);
    setQ('');
  };

  return (
    <Popover anchor={anchor} onClose={onClose} className="option-picker">
      <input autoFocus className="op-search" placeholder="Buscar ou criar opção…" value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') create(); }} />
      <div className="menu-header">Selecione uma opção ou crie uma</div>
      <div className="op-list">
        {filtered.map((o) => (
          <div key={o.id} className={`op-item ${selected.includes(o.id) ? 'sel' : ''}`} onClick={() => onSelect(o.id)}>
            <span className="op-check">{selected.includes(o.id) ? '✓' : ''}</span>
            {prop.type === 'status' ? <StatusChip option={o} /> : <Chip option={o} />}
            <button className="op-more" onClick={(e) => { e.stopPropagation(); setEditOpt({ o, anchor: e.currentTarget }); }}>⋯</button>
          </div>
        ))}
        {q.trim() && !exact && (
          <div className="op-item create" onClick={create}>Criar <Chip option={{ name: q.trim(), color: 'gray' }} /></div>
        )}
      </div>
      {editOpt && (
        <Menu anchor={editOpt.anchor} placement="right" onClose={() => setEditOpt(null)} items={[
          { header: 'Opção' },
          { icon: '✎', label: 'Renomear', onClick: () => { const n = prompt('Novo nome:', editOpt.o.name); if (n) setOptions((os) => os.map((x) => (x.id === editOpt.o.id ? { ...x, name: n } : x))); } },
          { icon: '🗑', label: 'Excluir opção', danger: true, onClick: () => setOptions((os) => os.filter((x) => x.id !== editOpt.o.id)) },
          { icon: '↑', label: 'Mover para cima', onClick: () => setOptions((os) => { const i = os.findIndex((x) => x.id === editOpt.o.id); if (i < 1) return os; const a = os.slice(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; return a; }) },
          '-',
          { header: 'Cor' },
          ...COLORS.map((c) => ({
            icon: <span className={`swatch-box chip-${c}`} />, label: COLOR_LABEL[c], active: editOpt.o.color === c,
            onClick: () => setOptions((os) => os.map((x) => (x.id === editOpt.o.id ? { ...x, color: c } : x))),
          })),
        ]} />
      )}
    </Popover>
  );
}
