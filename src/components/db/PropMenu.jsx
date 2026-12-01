import { useState } from 'react';
import { useStore } from '../../store.js';
import { PROP_TYPES, uid, propIcon } from '../../model.js';
import Popover from '../Popover.jsx';

// Menu de configuração de uma propriedade (coluna).
export default function PropMenu({ anchor, onClose, db, prop, view }) {
  const { updateDb, updateView } = useStore.getState();
  const [name, setName] = useState(prop.name);
  const [formula, setFormula] = useState(prop.formula || '');
  const [typeOpen, setTypeOpen] = useState(false);

  const patchProp = (patch) => updateDb(db.id, (d) => ({ schema: d.schema.map((p) => (p.id === prop.id ? { ...p, ...patch } : p)) }));
  const commitName = () => { if (name.trim() && name !== prop.name) patchProp({ name: name.trim() }); };

  const changeType = (type) => {
    const patch = { type };
    if (['select', 'multi_select', 'status'].includes(type) && !prop.options) patch.options = [];
    if (type === 'formula' && !prop.formula) patch.formula = '0';
    patchProp(patch);
    setTypeOpen(false);
  };

  const isTitle = prop.type === 'title';

  return (
    <Popover anchor={anchor} onClose={() => { commitName(); onClose(); }} className="menu prop-menu">
      <input className="op-search" autoFocus value={name} onChange={(e) => setName(e.target.value)}
        onBlur={commitName} onKeyDown={(e) => { if (e.key === 'Enter') { commitName(); onClose(); } }} />
      {!isTitle && (
        <>
          <button className="menu-item" onClick={() => setTypeOpen(!typeOpen)}>
            <span className="menu-icon">{propIcon(prop.type)}</span>
            <span className="menu-label">Tipo: {PROP_TYPES.find((t) => t.type === prop.type)?.label}</span>
            <span className="menu-right">▸</span>
          </button>
          {typeOpen && (
            <div className="submenu">
              {PROP_TYPES.map((t) => (
                <button key={t.type} className={`menu-item ${t.type === prop.type ? 'active' : ''}`} onClick={() => changeType(t.type)}>
                  <span className="menu-icon">{t.icon}</span><span className="menu-label">{t.label}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {prop.type === 'formula' && (
        <div className="formula-edit">
          <div className="menu-header">Fórmula</div>
          <textarea value={formula} onChange={(e) => setFormula(e.target.value)} rows={3} spellCheck={false} />
          <div className="formula-help">
            Use <code>prop("Nome")</code>, <code>checkedCount()</code>, <code>checkboxCount()</code>, <code>round(x, 2)</code>,
            <code>min</code>, <code>max</code>, <code>se(cond, a, b)</code>, <code>hoje()</code>, <code>diasEntre(a, b)</code>.
          </div>
          <div className="picker-row">
            <select value={prop.format || 'number'} onChange={(e) => patchProp({ format: e.target.value })}>
              <option value="number">Número</option>
              <option value="percent">Porcentagem</option>
              <option value="progress">Barra de progresso</option>
              <option value="text">Texto</option>
            </select>
            <button className="btn primary" onClick={() => patchProp({ formula })}>Salvar fórmula</button>
          </div>
        </div>
      )}
      <div className="menu-sep" />
      <button className="menu-item" onClick={() => { updateView(db.id, view.id, { sort: { prop: prop.id, dir: 'asc' } }); onClose(); }}>
        <span className="menu-icon">↑</span><span className="menu-label">Ordenar crescente</span>
      </button>
      <button className="menu-item" onClick={() => { updateView(db.id, view.id, { sort: { prop: prop.id, dir: 'desc' } }); onClose(); }}>
        <span className="menu-icon">↓</span><span className="menu-label">Ordenar decrescente</span>
      </button>
      {!isTitle && (
        <>
          <button className="menu-item" onClick={() => { updateView(db.id, view.id, (v) => ({ hidden: [...(v.hidden || []), prop.id] })); onClose(); }}>
            <span className="menu-icon">👁</span><span className="menu-label">Ocultar nesta visualização</span>
          </button>
          <button className="menu-item" onClick={() => {
            const copy = { ...structuredClone(prop), id: uid(), name: `${prop.name} (cópia)` };
            updateDb(db.id, (d) => { const i = d.schema.findIndex((p) => p.id === prop.id); const s = d.schema.slice(); s.splice(i + 1, 0, copy); return { schema: s }; });
            onClose();
          }}>
            <span className="menu-icon">⧉</span><span className="menu-label">Duplicar propriedade</span>
          </button>
          <button className="menu-item danger" onClick={() => {
            if (!confirm(`Excluir a propriedade "${prop.name}"? Os valores dela serão perdidos.`)) return;
            updateDb(db.id, (d) => ({ schema: d.schema.filter((p) => p.id !== prop.id) }));
            onClose();
          }}>
            <span className="menu-icon">🗑</span><span className="menu-label">Excluir propriedade</span>
          </button>
        </>
      )}
    </Popover>
  );
}

export function addProperty(db, type = 'text') {
  const { updateDb } = useStore.getState();
  const label = PROP_TYPES.find((t) => t.type === type)?.label || 'Propriedade';
  let name = label; let n = 2;
  while (db.schema.some((p) => p.name === name)) name = `${label} ${n++}`;
  const p = { id: uid(), name, type };
  if (['select', 'multi_select', 'status'].includes(type)) p.options = [];
  if (type === 'formula') { p.formula = '0'; p.format = 'number'; }
  updateDb(db.id, (d) => ({ schema: [...d.schema, p] }));
  return p.id;
}
