// Integração com o Google Agenda (Google Calendar API v3) direto do navegador.
// Login via Google Identity Services (OAuth 2.0, fluxo de token). Nenhum servidor intermediário.
import { useStore } from './store.js';
import { addDays } from './model.js';

// Client ID do projeto Google do dono do app (não é segredo: só identifica o app para o Google).
export const DEFAULT_CLIENT_ID = '760592966262-qvhsj8eappf468l1fj7l2e8ipitpi6g9.apps.googleusercontent.com';
export const clientId = () => useStore.getState().settings.gcalClientId || DEFAULT_CLIENT_ID;

const SCOPE = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/drive.appdata', // pasta oculta do app no Drive (sincronização entre aparelhos)
].join(' ');
const API = 'https://www.googleapis.com/calendar/v3';

// O token de acesso dura ~1h; guardamos neste aparelho para não pedir login a cada recarregamento.
const TOKEN_KEY = 'equilibrio-google-token';
let token = null;
let expiresAt = 0;
let tokenClient = null;
try {
  const saved = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
  if (saved?.token && saved.expiresAt > Date.now() + 60_000) { token = saved.token; expiresAt = saved.expiresAt; }
} catch { /* sem localStorage */ }
const saveToken = () => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, expiresAt }));
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* */ }
};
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
  await loadGis();
  return new Promise((resolve, reject) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId(),
      scope: SCOPE,
      callback: (resp) => {
        if (resp.error) { reject(new Error(friendlyError(resp.error, resp.error_description))); return; }
        token = resp.access_token;
        expiresAt = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
        saveToken();
        window.dispatchEvent(new Event('google-login'));
        resolve(token);
      },
      error_callback: (err) => reject(new Error(
        err?.type === 'popup_closed' ? 'Login cancelado (a janela do Google foi fechada).'
          : err?.type === 'popup_failed_to_open' ? 'O navegador bloqueou a janela de login. Permita pop-ups para este site e tente de novo.'
            : err?.message || 'Login cancelado',
      )),
    });
    // prompt '' = o Google só mostra a tela de consentimento quando realmente precisa
    tokenClient.requestAccessToken({ prompt: interactive === 'consent' ? 'consent' : '' });
  });
}

function friendlyError(code, desc) {
  if (code === 'access_denied') {
    return 'Acesso negado pelo Google. Se o app está em modo de teste, adicione o seu e-mail em '
      + 'Google Cloud → Google Auth Platform → Público-alvo → Usuários de teste, aguarde 1 minuto e tente de novo.';
  }
  if (code === 'invalid_client') return 'Client ID inválido. Confira se copiou o ID completo (termina em .apps.googleusercontent.com).';
  return desc || code;
}

export function disconnect() {
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  token = null;
  expiresAt = 0;
  saveToken();
}

export async function api(path, { method = 'GET', body, query, base = API } = {}) {
  const t = await getToken(false);
  const qs = query ? `?${new URLSearchParams(query)}` : '';
  const res = await fetch(`${base}${path}${qs}`, {
    method,
    headers: { Authorization: `Bearer ${t}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { token = null; saveToken(); throw new Error('Sessão do Google expirou. Clique em Conectar novamente.'); }
  if (res.status === 204 || res.status === 410) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const m = data?.error?.message || `Erro ${res.status} na API do Google`;
    if (/drive\.googleapis\.com|Drive API has not been used|Drive API.*disabled/i.test(m)) {
      throw new Error('A Google Drive API ainda não está ativada no seu projeto. Ative em '
        + 'https://console.cloud.google.com/apis/library/drive.googleapis.com, aguarde 1 minuto e tente de novo.');
    }
    if (/calendar-json\.googleapis\.com|Calendar API has not been used/i.test(m)) {
      throw new Error('A Google Calendar API ainda não está ativada. Ative em '
        + 'https://console.cloud.google.com/apis/library/calendar-json.googleapis.com e tente de novo.');
    }
    if (res.status === 403 && /insufficient|scope/i.test(m)) {
      token = null; saveToken();
      throw new Error('Falta permissão do Google para isso. Clique em Conectar de novo e aceite todas as permissões.');
    }
    throw new Error(m);
  }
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
  const extendedProperties = ownerTag(row.dbId, row.id);
  if (prev?.start?.dateTime) {
    const s = new Date(prev.start.dateTime);
    const e = new Date(prev.end?.dateTime || prev.start.dateTime);
    const dur = e - s;
    const [y, m, d] = date.split('-').map(Number);
    s.setFullYear(y, m - 1, d);
    return { summary, extendedProperties, start: { dateTime: s.toISOString() }, end: { dateTime: new Date(s.getTime() + dur).toISOString() } };
  }
  return { summary, extendedProperties, start: { date }, end: { date: addDays(date, 1) } };
}

// Marca invisível no evento dizendo qual banco do Equilíbrio é o "dono" dele.
const ownerTag = (dbId, rowId) => ({ private: { equilibrioDb: dbId, equilibrioRow: rowId } });
const ownerOf = (ev) => ev.extendedProperties?.private?.equilibrioDb || null;
const gcalInfo = (ev, origin) => ({ id: ev.id, updated: ev.updated, time: eventTime(ev), link: ev.htmlLink, raw: { start: ev.start, end: ev.end }, origin });
// Linhas antigas (antes do campo origin): importadas do Google recebiam o ícone 📆.
const isImported = (row) => (row.gcal?.origin ? row.gcal.origin === 'google' : row.icon === '📆');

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

  const stats = { baixados: 0, atualizados: 0, enviados: 0, removidos: 0, corrigidos: 0 };
  const touched = new Set();

  // 0) Autocorreção: um mesmo evento ligado a linhas de bancos diferentes (bug antigo de agenda compartilhada).
  //    O dono é a linha mais antiga; as cópias deste banco vão para a lixeira SEM apagar nada no Google.
  const pages0 = Object.values(useStore.getState().pages);
  const firstOwner = new Map(); // gcal.id -> linha mais antiga (qualquer banco)
  for (const p of pages0) {
    if (!p.dbId || !p.gcal?.id || p.gcal.detached) continue;
    const cur = firstOwner.get(p.gcal.id);
    if (!cur || p.createdAt < cur.createdAt) firstOwner.set(p.gcal.id, p);
  }
  for (const p of pages0) {
    if (p.dbId !== dbId || !p.gcal?.id || p.gcal.detached) continue;
    const owner = firstOwner.get(p.gcal.id);
    if (owner && owner.dbId !== dbId) {
      st.updatePage(p.id, (r) => ({ gcal: { ...r.gcal, detached: true } }));
      if (!p.trashed) st.trashPage(p.id);
      stats.corrigidos++;
    }
  }

  // eventos que pertencem a linhas de OUTROS bancos
  const otherOwned = new Set(Object.values(useStore.getState().pages)
    .filter((p) => p.dbId && p.dbId !== dbId && p.gcal?.id && !p.gcal.detached).map((p) => p.gcal.id));
  const all = Object.values(useStore.getState().pages).filter((p) => p.dbId === dbId && !p.gcal?.detached);
  const byEvent = new Map(all.filter((r) => r.gcal?.id).map((r) => [r.gcal.id, r]));

  // 1) Google → app
  for (const ev of events) {
    const owner = ownerOf(ev);
    if ((owner && owner !== dbId) || (!owner && otherOwned.has(ev.id))) continue; // é de outro banco
    const row = byEvent.get(ev.id);
    if (ev.status === 'cancelled') {
      if (row && !row.trashed) {
        st.updatePage(row.id, (r) => ({ gcal: { ...r.gcal, deleted: true } }));
        st.trashPage(row.id);
        stats.removidos++;
      }
      continue;
    }
    const date = eventDate(ev);
    if (!row) {
      const id = st.addRow(dbId, { [dateProp.id]: date }, { title: ev.summary || '(sem título)', gcal: gcalInfo(ev, 'google'), icon: '📆' });
      touched.add(id);
      stats.baixados++;
      // "reivindica" o evento para este banco, para outros bancos na mesma agenda não o importarem
      const tagged = await api(`/calendars/${encodeURIComponent(cfg.calendarId)}/events/${ev.id}`, {
        method: 'PATCH', body: { extendedProperties: ownerTag(dbId, id) },
      }).catch(() => null);
      if (tagged) st.updatePage(id, (r) => ({ gcal: { ...r.gcal, updated: tagged.updated } }));
    } else if (!row.trashed && ev.updated !== row.gcal.updated && row.updatedAt <= lastSync) {
      st.updatePage(row.id, (r) => ({ title: ev.summary || r.title, props: { ...r.props, [dateProp.id]: date }, gcal: { ...gcalInfo(ev, r.gcal.origin || (isImported(r) ? 'google' : 'app')) } }));
      touched.add(row.id);
      stats.atualizados++;
    }
  }

  // 2) app → Google
  const rows = Object.values(useStore.getState().pages).filter((p) => p.dbId === dbId && !p.gcal?.detached);
  const evById = new Map(events.map((e) => [e.id, e]));
  for (const row of rows) {
    if (touched.has(row.id)) continue;
    const date = row.props?.[dateProp.id];
    if (row.trashed) {
      if (row.gcal?.id && !row.gcal.deleted && !otherOwned.has(row.gcal.id)) {
        await api(`/calendars/${encodeURIComponent(cfg.calendarId)}/events/${row.gcal.id}`, { method: 'DELETE' }).catch(() => null);
        st.updatePage(row.id, (r) => ({ gcal: { ...r.gcal, deleted: true } }));
        stats.removidos++;
      }
      continue;
    }
    if (!date) continue;
    if (!row.gcal?.id) {
      const ev = await api(`/calendars/${encodeURIComponent(cfg.calendarId)}/events`, { method: 'POST', body: eventBody(row, date) });
      st.updatePage(row.id, { gcal: gcalInfo(ev, 'app') });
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

/**
 * Desliga um banco da agenda.
 * - removeImported: manda para a lixeira os itens que vieram do Google (não apaga nada no Google).
 * - deleteCreated: apaga no Google os eventos que ESTE banco criou (exige estar conectado).
 */
export async function unlinkDatabase(dbId, { removeImported = false, deleteCreated = false } = {}) {
  const st = useStore.getState();
  const db = st.pages[dbId];
  const calendarId = db?.gcal?.calendarId;
  const rows = Object.values(st.pages).filter((p) => p.dbId === dbId && p.gcal?.id);
  const stats = { removidosApp: 0, apagadosGoogle: 0 };
  for (const row of rows) {
    const imported = isImported(row);
    if (deleteCreated && !imported && calendarId && !row.gcal.deleted && !row.gcal.detached) {
      await api(`/calendars/${encodeURIComponent(calendarId)}/events/${row.gcal.id}`, { method: 'DELETE' }).catch(() => null);
      stats.apagadosGoogle++;
    }
    if (removeImported && imported && !row.trashed) { st.trashPage(row.id); stats.removidosApp++; }
    st.updatePage(row.id, { gcal: null });
  }
  st.updatePage(dbId, { gcal: null });
  return stats;
}

// Outros bancos ligados à mesma agenda.
export function sharedWith(dbId) {
  const pages = useStore.getState().pages;
  const cal = pages[dbId]?.gcal?.calendarId;
  if (!cal) return [];
  return Object.values(pages).filter((p) => p.isDb && !p.trashed && p.id !== dbId && p.gcal?.calendarId === cal);
}
