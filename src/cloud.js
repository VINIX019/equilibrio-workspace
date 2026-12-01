// Sincronização do workspace entre aparelhos usando a pasta oculta do app no Google Drive
// (appDataFolder: privada, só o Equilíbrio enxerga, não aparece nos seus arquivos do Drive).
import { useStore } from './store.js';
import { api, getToken, isConnected } from './gcal.js';

const DRIVE = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FILE_NAME = 'equilibrio-workspace.json';

async function findFile() {
  const d = await api('/files', {
    base: DRIVE,
    query: { spaces: 'appDataFolder', q: `name='${FILE_NAME}' and trashed=false`, fields: 'files(id,modifiedTime)' },
  });
  return d?.files?.[0] || null;
}

async function download(fileId) {
  return api(`/files/${fileId}`, { base: DRIVE, query: { alt: 'media' } });
}

async function upload(data, fileId) {
  let id = fileId;
  if (!id) {
    const meta = await api('/files', { base: DRIVE, method: 'POST', body: { name: FILE_NAME, parents: ['appDataFolder'] }, query: { fields: 'id' } });
    id = meta.id;
  }
  await api(`/files/${id}`, { base: UPLOAD, method: 'PATCH', body: data, query: { uploadType: 'media' } });
  return id;
}

const snapshot = () => {
  const { pages, rootOrder, homeId, tombstones } = useStore.getState();
  return { app: 'equilibrio', version: 1, savedAt: Date.now(), pages, rootOrder, homeId, tombstones };
};

/** Junta dois workspaces: página a página, vence a edição mais recente; exclusões definitivas valem nos dois. */
export function mergeData(local, remote) {
  const tombstones = { ...(remote.tombstones || {}) };
  for (const [id, t] of Object.entries(local.tombstones || {})) tombstones[id] = Math.max(t, tombstones[id] || 0);
  const pages = {};
  const ids = new Set([...Object.keys(local.pages || {}), ...Object.keys(remote.pages || {})]);
  for (const id of ids) {
    if (tombstones[id]) continue;
    const L = local.pages?.[id];
    const R = remote.pages?.[id];
    pages[id] = !L ? R : !R ? L : ((R.updatedAt || 0) > (L.updatedAt || 0) ? R : L);
  }
  const isRoot = (id) => pages[id] && !pages[id].parentId && !pages[id].dbId;
  const rootOrder = [...new Set([...(local.rootOrder || []), ...(remote.rootOrder || [])])].filter(isRoot);
  for (const p of Object.values(pages)) if (isRoot(p.id) && !rootOrder.includes(p.id)) rootOrder.push(p.id);
  const homeId = pages[local.homeId] ? local.homeId : remote.homeId;
  return { pages, rootOrder, homeId, tombstones };
}

let running = null;
let applying = false;

/**
 * mode:
 *  - 'merge'    junta este aparelho com a nuvem (uso normal)
 *  - 'download' substitui este aparelho pelos dados da nuvem
 *  - 'upload'   substitui a nuvem pelos dados deste aparelho
 */
export function cloudSync(mode = 'merge') {
  if (running) return running;
  running = (async () => {
    const st = useStore.getState();
    useStore.setState({ cloudStatus: 'syncing' });
    try {
      const file = await findFile();
      const forceUpload = st.cloud.forceUpload;
      let result;
      if (!file || mode === 'upload' || (forceUpload && mode === 'merge')) {
        result = snapshot();
      } else {
        const remote = await download(file.id);
        if (!remote?.pages) throw new Error('O arquivo da nuvem está vazio ou inválido.');
        result = mode === 'download'
          ? { pages: remote.pages, rootOrder: remote.rootOrder || [], homeId: remote.homeId, tombstones: remote.tombstones || {} }
          : mergeData(snapshot(), remote);
        applying = true;
        const cur = useStore.getState();
        const currentId = result.pages[cur.currentId] && !result.pages[cur.currentId].trashed ? cur.currentId : result.homeId || result.rootOrder[0];
        useStore.setState({ ...result, currentId, peekId: result.pages[cur.peekId] ? cur.peekId : null });
        applying = false;
      }
      const fileId = await upload({ app: 'equilibrio', version: 1, savedAt: Date.now(), ...result }, file?.id);
      useStore.getState().setCloud({ linked: true, fileId, lastSync: Date.now(), forceUpload: false });
      useStore.setState({ cloudStatus: 'ok', cloudError: null });
      return true;
    } catch (e) {
      applying = false;
      useStore.setState({ cloudStatus: isConnected() ? 'error' : 'need-login', cloudError: e.message });
      throw e;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Existe um workspace salvo na nuvem? (para a primeira ativação) */
export async function remoteExists() {
  return !!(await findFile());
}

/** Login (precisa ser chamado a partir de um clique) + sincronização. */
export async function connectAndSync(mode = 'merge') {
  await getToken(true);
  return cloudSync(mode);
}

// ---------- sincronização automática ----------
let pushTimer = null;
let started = false;
export function startCloudAutoSync() {
  if (started) return;
  started = true;
  const canRun = () => useStore.getState().cloud.linked && isConnected();

  // envia alterações alguns segundos depois de você parar de editar
  useStore.subscribe((s, prev) => {
    if (applying || !s.loaded || !s.cloud.linked) return;
    if (s.pages === prev.pages && s.rootOrder === prev.rootOrder && s.tombstones === prev.tombstones) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { if (canRun()) cloudSync().catch(() => {}); }, 4000);
  });
  // busca alterações de outros aparelhos
  setInterval(() => { if (canRun() && document.visibilityState === 'visible') cloudSync().catch(() => {}); }, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && canRun()) cloudSync().catch(() => {});
  });
  window.addEventListener('google-login', () => { if (useStore.getState().cloud.linked) setTimeout(() => cloudSync().catch(() => {}), 300); });
  // ao abrir o app
  const first = () => {
    const s = useStore.getState();
    if (!s.loaded) { setTimeout(first, 300); return; }
    if (!s.cloud.linked) return;
    if (isConnected()) cloudSync().catch(() => {});
    else useStore.setState({ cloudStatus: 'need-login' });
  };
  first();
}
