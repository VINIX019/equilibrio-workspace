// Integração com o Google Agenda (Google Calendar API v3) direto do navegador.
// Login via Google Identity Services (OAuth 2.0, fluxo de token). Nenhum servidor intermediário.
import { useStore } from './store.js';
import { addDays } from './model.js';

const SCOPE = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly';
const API = 'https://www.googleapis.com/calendar/v3';

let token = null;
let expiresAt = 0;
let tokenClient = null;
let gisPromise = null;

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { gisPromise = null; reject(new Error('Não foi possível carregar o login do Google (sem internet?)')); };
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

export const isConnected = () => !!token && Date.now() < expiresAt - 60_000;

// Pede (ou renova) o token de acesso. `interactive` abre a janela de consentimento do Google.
export async function getToken(interactive = false) {
  if (isConnected()) return token;
  const clientId = useStore.getState().settings.gcalClientId;
  if (!clientId) throw new Error('Configure o Client ID do Google primeiro.');
  await loadGis();
  return new Promise((resolve, reject) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (resp) => {
        if (resp.error) { reject(new Error(resp.error_description || resp.error)); return; }
        token = resp.access_token;
        expiresAt = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
        resolve(token);
      },
      error_callback: (err) => reject(new Error(err?.message || 'Login cancelado')),
    });
    tokenClient.requestAccessToken({ prompt: interactive ? 'consent' : '' });
  });
}

export function disconnect() {
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  token = null;
  expiresAt = 0;
}

async function api(path, { method = 'GET', body, query } = {}) {
  const t = await getToken(false);
  const qs = query ? `?${new URLSearchParams(query)}` : '';
  const res = await fetch(`${API}${path}${qs}`, {
    method,
    headers: { Authorization: `Bearer ${t}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { token = null; throw new Error('Sessão do Google expirou. Clique em Conectar novamente.'); }
  if (res.status === 204 || res.status === 410) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `Erro ${res.status} na API do Google`);
  return data;
}

export async function listCalendars() {
  const data = await api('/users/me/calendarList', { query: { minAccessRole: 'writer' } });
  return (data?.items || []).map((c) => ({ id: c.id, name: c.summaryOverride || c.summary, primary: !!c.primary, color: c.backgroundColor }));
}

async function listEvents(calendarId, timeMin, timeMax) {
  const out = [];
  let pageToken;
  do {
    const data = await api(`/calendars/${encodeURIComponent(calendarId)}/events`, {
      query: {
        timeMin, timeMax, singleEvents: 'true', showDeleted: 'true', maxResults: '2500',
        ...(pageToken ? { pageToken } : {}),
      },
    });
    out.push(...(data?.items || []));
    pageToken = data?.nextPageToken;
  } while (pageToken);
  return out;
}

const eventDate = (ev) => ev.start?.date || ev.start?.dateTime?.slice(0, 10) || null;
const eventTime = (ev) => (ev.start?.dateTime ? new Date(ev.start.dateTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null);

// Monta o corpo do evento a partir de uma linha. Eventos com horário mantêm a hora original ao mudar a data.
function eventBody(row, date, prev) {
  const summary = row.title || 'Sem título';
  if (prev?.start?.dateTime) {
    const s = new Date(prev.start.dateTime);
    const e = new Date(prev.end?.dateTime || prev.start.dateTime);
    const dur = e - s;
    const [y, m, d] = date.split('-').map(Number);
    s.setFullYear(y, m - 1, d);
    return { summary, start: { dateTime: s.toISOString() }, end: { dateTime: new Date(s.getTime() + dur).toISOString() } };
  }
  return { summary, start: { date }, end: { date: addDays(date, 1) } };
}

/**
 * Sincroniza nos dois sentidos um banco de dados com uma agenda do Google.
 * - Eventos do Google viram linhas (título + data).
 * - Linhas com data criadas no app viram eventos.
 * - Alterações de título/data são enviadas; se os dois lados mudaram, vale a alteração do app.
 * - Linhas movidas para a lixeira apagam o evento correspondente.
 */
export async function syncDatabase(dbId) {
  const st = useStore.getState();
  const db = st.pages[dbId];
  const cfg = db?.gcal;
  if (!cfg?.calendarId) throw new Error('Escolha uma agenda do Google para este banco.');
  const dateProp = db.schema.find((p) => p.id === cfg.dateProp) || db.schema.find((p) => p.type === 'date');
  if (!dateProp) throw new Error('Este banco precisa de uma propriedade de Data.');

  const lastSync = cfg.lastSync || 0;
  const now = new Date();
  const timeMin = new Date(now.getFullYear(), now.getMonth() - 3, 1).toISOString();
  const timeMax = new Date(now.getFullYear() + 1, now.getMonth(), 1).toISOString();
  const events = await listEvents(cfg.calendarId, timeMin, timeMax);

  const all = Object.values(useStore.getState().pages).filter((p) => p.dbId === dbId);
  const byEvent = new Map(all.filter((r) => r.gcal?.id).map((r) => [r.gcal.id, r]));
  const stats = { baixados: 0, atualizados: 0, enviados: 0, removidos: 0 };
  const touched = new Set();

  // 1) Google → app
  for (const ev of events) {
    const row = byEvent.get(ev.id);
    if (ev.status === 'cancelled') {
      if (row && !row.trashed) { st.trashPage(row.id); stats.removidos++; }
      continue;
    }
    const date = eventDate(ev);
    const gcal = { id: ev.id, updated: ev.updated, time: eventTime(ev), link: ev.htmlLink, raw: { start: ev.start, end: ev.end } };
    if (!row) {
      const id = st.addRow(dbId, { [dateProp.id]: date }, { title: ev.summary || '(sem título)', gcal, icon: '📆' });
      touched.add(id);
      stats.baixados++;
    } else if (!row.trashed && ev.updated !== row.gcal.updated && row.updatedAt <= lastSync) {
      st.updatePage(row.id, (r) => ({ title: ev.summary || r.title, props: { ...r.props, [dateProp.id]: date }, gcal }));
      touched.add(row.id);
      stats.atualizados++;
    }
  }

  // 2) app → Google
  const rows = Object.values(useStore.getState().pages).filter((p) => p.dbId === dbId);
  const evById = new Map(events.map((e) => [e.id, e]));
  for (const row of rows) {
    if (touched.has(row.id)) continue;
    const date = row.props?.[dateProp.id];
    if (row.trashed) {
      if (row.gcal?.id && !row.gcal.deleted) {
        await api(`/calendars/${encodeURIComponent(cfg.calendarId)}/events/${row.gcal.id}`, { method: 'DELETE' }).catch(() => null);
        st.updatePage(row.id, (r) => ({ gcal: { ...r.gcal, deleted: true } }));
        stats.removidos++;
      }
      continue;
    }
    if (!date) continue;
    if (!row.gcal?.id) {
      const ev = await api(`/calendars/${encodeURIComponent(cfg.calendarId)}/events`, { method: 'POST', body: eventBody(row, date) });
      st.updatePage(row.id, { gcal: { id: ev.id, updated: ev.updated, time: eventTime(ev), link: ev.htmlLink, raw: { start: ev.start, end: ev.end } } });
      stats.enviados++;
    } else if (row.updatedAt > lastSync) {
      const prev = evById.get(row.gcal.id) || row.gcal.raw;
      const ev = await api(`/calendars/${encodeURIComponent(cfg.calendarId)}/events/${row.gcal.id}`, { method: 'PATCH', body: eventBody(row, date, prev) });
      if (ev) {
        st.updatePage(row.id, { gcal: { ...row.gcal, updated: ev.updated, time: eventTime(ev), raw: { start: ev.start, end: ev.end } } });
        stats.enviados++;
      }
    }
  }

  // marca o fim da sincronização depois de todas as gravações locais
  st.updatePage(dbId, (d) => ({ gcal: { ...d.gcal, lastSync: Date.now() + 1 } }));
  return stats;
}
