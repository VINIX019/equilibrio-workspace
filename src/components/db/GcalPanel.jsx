import { useEffect, useState } from 'react';
import { useStore } from '../../store.js';
import Popover from '../Popover.jsx';
import { getToken, isConnected, listCalendars, syncDatabase, disconnect, unlinkDatabase, sharedWith } from '../../gcal.js';

export function summary(s) {
  const parts = [];
  if (s.baixados) parts.push(`${s.baixados} baixado(s)`);
  if (s.atualizados) parts.push(`${s.atualizados} atualizado(s)`);
  if (s.enviados) parts.push(`${s.enviados} enviado(s)`);
  if (s.removidos) parts.push(`${s.removidos} removido(s)`);
  if (s.corrigidos) parts.push(`${s.corrigidos} cópia(s) de outro banco corrigida(s)`);
  return parts.length ? parts.join(', ') : 'Tudo em dia';
}

// Painel de conexão de um banco de dados com uma agenda do Google.
export default function GcalPanel({ anchor, onClose, db }) {
  const st = useStore.getState();
  const [connected, setConnected] = useState(isConnected());
  const [calendars, setCalendars] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [unlink, setUnlink] = useState(null); // { removeImported, deleteCreated }
  const cfg = db.gcal || {};
  const dateProps = db.schema.filter((p) => p.type === 'date');
  const shared = sharedWith(db.id);

  const run = async (fn) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ error: true, text: e.message }); }
    setBusy(false);
  };

  const connect = () => run(async () => {
    await getToken(true);
    setConnected(true);
    setCalendars(await listCalendars());
  });

  useEffect(() => {
    if (connected && !calendars) run(async () => setCalendars(await listCalendars()));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setCfg = (patch) => st.updateDb(db.id, (d) => ({ gcal: { ...(d.gcal || {}), ...patch } }));

  return (
    <Popover anchor={anchor} onClose={onClose} className="menu gcal-pop">
      <div className="menu-header">Google Agenda · {db.title || 'Sem título'}</div>

      {!connected ? (
        <div className="gcal-section">
          <p className="gcal-help">Entre com sua conta Google para ligar este banco a uma agenda.</p>
          <div className="picker-row">
            <button className="btn primary" disabled={busy} onClick={connect}>{busy ? 'Conectando…' : 'Conectar com Google'}</button>
          </div>
        </div>
      ) : (
        <div className="gcal-section">
          <label className="gcal-label">Agenda</label>
          <select value={cfg.calendarId || ''} onChange={(e) => {
            const c = calendars?.find((x) => x.id === e.target.value);
            setCfg({ calendarId: e.target.value || null, calendarName: c?.name, lastSync: 0 });
          }}>
            <option value="">— escolha —</option>
            {cfg.calendarId && !calendars?.some((c) => c.id === cfg.calendarId) && <option value={cfg.calendarId}>{cfg.calendarName || cfg.calendarId}</option>}
            {(calendars || []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.primary ? ' (principal)' : ''}</option>)}
          </select>
          {shared.length > 0 && (
            <div className="gcal-warn">
              ⚠ Esta agenda também está ligada a: <b>{shared.map((d) => d.title || 'Sem título').join(', ')}</b>.
              Cada evento fica só no banco que o criou ou importou primeiro. Para separar melhor, crie uma agenda
              própria no Google para cada banco.
            </div>
          )}
          {dateProps.length > 1 && (
            <>
              <label className="gcal-label">Propriedade de data</label>
              <select value={cfg.dateProp || dateProps[0].id} onChange={(e) => setCfg({ dateProp: e.target.value })}>
                {dateProps.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </>
          )}
          <div className="picker-row">
            <button className="btn primary" disabled={busy || !cfg.calendarId} onClick={() => run(async () => {
              const s = await syncDatabase(db.id);
              setMsg({ text: summary(s) });
            })}>{busy ? 'Sincronizando…' : '↻ Sincronizar agora'}</button>
            <button className="btn-ghost small" onClick={() => { disconnect(); setConnected(false); }}>Sair da conta</button>
          </div>
          {cfg.calendarId && (
            <label className="menu-item">
              <input type="checkbox" checked={!!cfg.auto} onChange={(e) => setCfg({ auto: e.target.checked })} />
              <span className="menu-label">Sincronizar automaticamente a cada 5 min</span>
            </label>
          )}
          {cfg.lastSync > 0 && <div className="muted small pad">Última sincronização: {new Date(cfg.lastSync).toLocaleString('pt-BR')}</div>}
        </div>
      )}

      {cfg.calendarId && (
        <div className="gcal-section">
          {!unlink ? (
            <button className="btn-ghost small danger" onClick={() => setUnlink({ removeImported: true, deleteCreated: false })}>Desvincular este banco da agenda…</button>
          ) : (
            <div className="gcal-unlink">
              <b>Desvincular {db.title || 'este banco'}</b>
              <label><input type="checkbox" checked={unlink.removeImported} onChange={(e) => setUnlink({ ...unlink, removeImported: e.target.checked })} />
                Remover deste banco os itens que vieram do Google (vão para a lixeira; nada é apagado no Google)</label>
              <label><input type="checkbox" checked={unlink.deleteCreated} disabled={!connected} onChange={(e) => setUnlink({ ...unlink, deleteCreated: e.target.checked })} />
                Apagar no Google os eventos que este banco criou{!connected ? ' (conecte primeiro)' : ''}</label>
              <div className="picker-row">
                <button className="btn danger-btn" disabled={busy} onClick={() => run(async () => {
                  const s = await unlinkDatabase(db.id, unlink);
                  setUnlink(null);
                  setMsg({ text: `Desvinculado. ${s.removidosApp} item(ns) removido(s) daqui, ${s.apagadosGoogle} evento(s) apagado(s) no Google.` });
                })}>Desvincular</button>
                <button className="btn-ghost small" onClick={() => setUnlink(null)}>Cancelar</button>
              </div>
            </div>
          )}
        </div>
      )}
      {msg && <div className={`gcal-msg ${msg.error ? 'danger' : ''}`}>{msg.text}</div>}
    </Popover>
  );
}

// Sincronização automática em segundo plano para bancos com "auto" ligado (só enquanto conectado).
let autoTimer = null;
export function startAutoSync() {
  if (autoTimer) return;
  autoTimer = setInterval(async () => {
    if (!isConnected()) return;
    const dbs = Object.values(useStore.getState().pages).filter((p) => p.isDb && !p.trashed && p.gcal?.auto && p.gcal?.calendarId);
    for (const db of dbs) {
      try { await syncDatabase(db.id); } catch (e) { console.warn('Sincronização automática falhou:', e.message); }
    }
  }, 5 * 60 * 1000);
}
