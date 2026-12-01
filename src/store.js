import { create } from 'zustand';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { newPage, newDatabase, newBlock, uid, newView } from './model.js';
import { buildTemplate } from './seed.js';

const KEY = 'equilibrio-workspace-v1';

export const useStore = create((set, get) => ({
  loaded: false,
  pages: {},
  rootOrder: [],
  settings: { theme: 'dark', sidebar: true, width: 'normal' },
  currentId: null,
  peekId: null,
  focus: null, // { id, pos: 'start' | 'end' | number }
  searchOpen: false,
  tombstones: {}, // { pageId: quando foi excluída para sempre } — para a exclusão valer em todos os aparelhos
  cloud: { linked: false, lastSync: 0, forceUpload: false },
  cloudStatus: 'idle', // idle | syncing | ok | error | need-login

  async load() {
    let data = null;
    try { data = await idbGet(KEY); } catch { /* sem IndexedDB */ }
    if (!data || !data.pages || !Object.keys(data.pages).length) data = buildTemplate();
    const hashId = location.hash.match(/#\/p\/([\w]+)/)?.[1];
    const currentId = (hashId && data.pages[hashId] && hashId) || data.homeId || data.rootOrder?.[0];
    set({
      ...data,
      tombstones: data.tombstones || {},
      cloud: { ...get().cloud, ...data.cloud },
      settings: { ...get().settings, ...data.settings },
      currentId,
      loaded: true,
    });
  },

  navigate(id) {
    if (!id) return;
    const p = get().pages[id];
    if (p?.dbId) { set({ peekId: id }); return; }
    set({ currentId: id, peekId: null });
    if (location.hash !== `#/p/${id}`) history.pushState(null, '', `#/p/${id}`);
    document.querySelector('.main')?.scrollTo(0, 0);
  },
  openFull(id) {
    set({ currentId: id, peekId: null });
    history.pushState(null, '', `#/p/${id}`);
  },
  setPeek(id) { set({ peekId: id }); },
  setFocus(id, pos = 'end') { set({ focus: id ? { id, pos } : null }); },
  setSearch(open) { set({ searchOpen: open }); },
  setSetting(k, v) { set((s) => ({ settings: { ...s.settings, [k]: v } })); },

  updatePage(id, fn) {
    set((s) => {
      const p = s.pages[id];
      if (!p) return {};
      const patch = typeof fn === 'function' ? fn(p) : fn;
      return { pages: { ...s.pages, [id]: { ...p, ...patch, updatedAt: Date.now() } } };
    });
  },
  setBlocks(id, fn) {
    get().updatePage(id, (p) => ({ blocks: fn(p.blocks || []) }));
  },

  createPage(opts = {}) {
    const p = newPage(opts);
    set((s) => ({
      pages: { ...s.pages, [p.id]: p },
      rootOrder: p.parentId || p.dbId ? s.rootOrder : [...s.rootOrder, p.id],
    }));
    return p.id;
  },
  createDatabase(opts = {}) {
    const db = newDatabase(opts);
    set((s) => ({
      pages: { ...s.pages, [db.id]: db },
      rootOrder: db.parentId ? s.rootOrder : [...s.rootOrder, db.id],
    }));
    return db.id;
  },
  addRow(dbId, props = {}, extra = {}) {
    const rows = Object.values(get().pages).filter((p) => p.dbId === dbId);
    const order = rows.reduce((m, r) => Math.max(m, r.order ?? 0), 0) + 1;
    const p = newPage({ dbId, props, order, blocks: [newBlock()], ...extra });
    set((s) => ({ pages: { ...s.pages, [p.id]: p } }));
    return p.id;
  },
  updateDb(dbId, fn) { get().updatePage(dbId, fn); },
  updateView(dbId, viewId, patch) {
    get().updatePage(dbId, (db) => ({
      views: db.views.map((v) => (v.id === viewId ? { ...v, ...(typeof patch === 'function' ? patch(v) : patch) } : v)),
    }));
  },
  addView(dbId, type) {
    const v = newView(type);
    get().updatePage(dbId, (db) => ({ views: [...db.views, v] }));
    return v.id;
  },
  setProp(rowId, propId, value) {
    get().updatePage(rowId, (r) => ({ props: { ...r.props, [propId]: value } }));
  },

  descendants(id) {
    const all = Object.values(get().pages);
    const out = [];
    const walk = (pid) => all.forEach((p) => {
      if (p.parentId === pid || p.dbId === pid) { out.push(p.id); walk(p.id); }
    });
    walk(id);
    return out;
  },
  trashPage(id) {
    const ids = [id, ...get().descendants(id)];
    set((s) => {
      const pages = { ...s.pages };
      ids.forEach((i) => { pages[i] = { ...pages[i], trashed: true, trashedRoot: i === id }; });
      let currentId = s.currentId;
      if (ids.includes(currentId)) currentId = s.pages[id].parentId || s.rootOrder.find((r) => !ids.includes(r) && !pages[r]?.trashed) || null;
      return { pages, currentId, peekId: ids.includes(s.peekId) ? null : s.peekId };
    });
    const cur = get().currentId;
    if (cur) history.replaceState(null, '', `#/p/${cur}`);
  },
  restorePage(id) {
    const ids = [id, ...get().descendants(id)];
    set((s) => {
      const pages = { ...s.pages };
      const now = Date.now();
      // gcal: null → o item restaurado volta a ser enviado como evento novo, em vez de ser apagado de novo
      ids.forEach((i) => { pages[i] = { ...pages[i], trashed: false, trashedRoot: false, updatedAt: now, ...(pages[i].gcal ? { gcal: null } : {}) }; });
      if (pages[id].parentId && !pages[pages[id].parentId]) pages[id].parentId = null;
      const rootOrder = !pages[id].parentId && !pages[id].dbId && !s.rootOrder.includes(id) ? [...s.rootOrder, id] : s.rootOrder;
      return { pages, rootOrder };
    });
  },
  destroyPage(id) {
    const ids = [id, ...get().descendants(id)];
    set((s) => {
      const pages = { ...s.pages };
      const tombstones = { ...s.tombstones };
      const now = Date.now();
      ids.forEach((i) => { delete pages[i]; tombstones[i] = now; });
      return { pages, tombstones, rootOrder: s.rootOrder.filter((r) => !ids.includes(r)) };
    });
  },
  duplicatePage(id) {
    const s = get();
    const src = s.pages[id];
    const map = {};
    const ids = [id, ...s.descendants(id)];
    ids.forEach((i) => { map[i] = uid(); });
    const pages = { ...s.pages };
    ids.forEach((i) => {
      const p = structuredClone(s.pages[i]);
      p.id = map[i];
      if (p.parentId && map[p.parentId]) p.parentId = map[p.parentId];
      if (p.dbId && map[p.dbId]) p.dbId = map[p.dbId];
      if (i === id) p.title = `${p.title} (cópia)`;
      p.createdAt = Date.now();
      pages[p.id] = p;
    });
    const rootOrder = src.parentId || src.dbId ? s.rootOrder : [...s.rootOrder, map[id]];
    set({ pages, rootOrder });
    return map[id];
  },
  movePage(id, newParentId) {
    set((s) => {
      const pages = { ...s.pages, [id]: { ...s.pages[id], parentId: newParentId } };
      let rootOrder = s.rootOrder.filter((r) => r !== id);
      if (!newParentId) rootOrder = [...rootOrder, id];
      return { pages, rootOrder };
    });
  },
  reorderRoot(order) { set({ rootOrder: order }); },

  exportData() {
    const { pages, rootOrder, settings, homeId } = get();
    return { app: 'equilibrio', version: 1, exportedAt: new Date().toISOString(), pages, rootOrder, settings, homeId };
  },
  importData(data) {
    if (!data?.pages) throw new Error('Arquivo inválido');
    // forceUpload: na próxima sincronização, este conteúdo substitui a nuvem (em vez de ser misturado)
    set((s) => ({ pages: data.pages, rootOrder: data.rootOrder || [], homeId: data.homeId, tombstones: {}, cloud: { ...s.cloud, forceUpload: true }, currentId: data.homeId || data.rootOrder?.[0], peekId: null }));
  },
  resetTemplate() {
    const data = buildTemplate();
    set((s) => ({ ...data, settings: s.settings, tombstones: {}, cloud: { ...s.cloud, forceUpload: true }, currentId: data.homeId, peekId: null }));
  },
  setCloud(patch) { set((s) => ({ cloud: { ...s.cloud, ...patch } })); },
}));

// ---------- persistência automática ----------
let timer;
useStore.subscribe((s, prev) => {
  if (!s.loaded) return;
  if (s.pages === prev.pages && s.rootOrder === prev.rootOrder && s.settings === prev.settings
    && s.tombstones === prev.tombstones && s.cloud === prev.cloud) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const { pages, rootOrder, settings, homeId, tombstones, cloud } = useStore.getState();
    idbSet(KEY, { pages, rootOrder, settings, homeId, tombstones, cloud }).catch((e) => console.error('Falha ao salvar', e));
  }, 350);
});

window.addEventListener('popstate', () => {
  const id = location.hash.match(/#\/p\/([\w]+)/)?.[1];
  if (id && useStore.getState().pages[id]) useStore.setState({ currentId: id, peekId: null });
});

export const usePage = (id) => useStore((s) => s.pages[id]);
