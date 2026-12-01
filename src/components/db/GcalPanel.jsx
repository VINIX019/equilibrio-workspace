import { useEffect, useState } from 'react';
import { useStore } from '../../store.js';
import Popover from '../Popover.jsx';
import { getToken, isConnected, listCalendars, syncDatabase, disconnect } from '../../gcal.js';

export function summary(s) {
  const parts = [];
  if (s.baixados) parts.push(`${s.baixados} baixado(s)`);
  if (s.atualizados) parts.push(`${s.atualizados} atualizado(s)`);
  if (s.enviados) parts.push(`${s.enviados} enviado(s)`);
  if (s.removidos) parts.push(`${s.removidos} removido(s)`);
  return parts.length ? parts.join(', ') : 'Tudo em dia';
}

// Painel de conexão de um banco de dados com uma agenda do Google.
export default function GcalPanel({ anchor, onClose, db }) {
  const st = useStore.getState();
  const clientId = useStore((s) => s.settings.gcalClientId || '');
  const [cid, setCid] = useState(clientId);
  const [connected, setConnected] = useState(isConnected());
  const [calendars, setCalendars] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const cfg = db.gcal || {};
  const dateProps = db.schema.filter((p) => p.type === 'date');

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
      <div className="menu-header">Google Agenda</div>

      {!clientId ? (
        <div className="gcal-section">
          <p className="gcal-help">
            Para conectar, cole o <b>Client ID</b> do Google (é gratuito, feito uma única vez).
            Veja o passo a passo em <code>docs/GOOGLE_AGENDA.md</code>.
          </p>
          <div className="picker-row">
            <input placeholder="xxxxx.apps.googleusercontent.com" value={cid} onChange={(e) => setCid(e.target.value.trim())} />
          </div>
          <div className="picker-row">
            <button className="btn primary" disabled={!cid.endsWith('.apps.googleusercontent.com')} onClick={() => st.setSetting('gcalClientId', cid)}>Salvar Client ID</button>
          </div>
        </div>
      ) : !connected ? (
        <div className="gcal-section">
          <p className="gcal-help">Entre com sua conta Google para sincronizar este calendário.</p>
          <div className="picker-row">
            <button className="btn primary" disabled={busy} onClick={connect}>{busy ? 'Conectando…' : 'Conectar com Google'}</button>
            <button className="btn-ghost small" onClick={() => { st.setSetting('gcalClientId', ''); setCid(''); }}>Trocar Client ID</button>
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
            {(calendars || []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.primary ? ' (principal)' : ''}</option>)}
          </select>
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
            <button className="btn-ghost small" onClick={() => { disconnect(); setConnected(false); }}>Desconectar</button>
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
