import { Component, useEffect, useState } from 'react';
import { useStore } from './store.js';
import Sidebar from './components/Sidebar.jsx';
import PageView from './components/PageView.jsx';
import SearchModal from './components/SearchModal.jsx';
import FormatBar from './components/editor/FormatBar.jsx';
import { Menu } from './components/Popover.jsx';
import { pageToMarkdown, download } from './exportMd.js';
import { newBlock } from './model.js';
import { CloudButton } from './components/CloudPanel.jsx';
import { startCloudAutoSync } from './cloud.js';

export default function App() {
  const loaded = useStore((s) => s.loaded);
  const settings = useStore((s) => s.settings);
  const currentId = useStore((s) => s.currentId);
  const peekId = useStore((s) => s.peekId);
  const searchOpen = useStore((s) => s.searchOpen);

  const mobile = useMedia('(max-width: 700px)');
  const [drawer, setDrawer] = useState(false);

  useEffect(() => { useStore.getState().load().then(startCloudAutoSync); }, []);
  useEffect(() => { setDrawer(false); }, [currentId]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.font = settings.font || 'sans';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#191919' : '#ffffff');
  }, [settings.theme, settings.font]);

  useEffect(() => {
    const onKey = (e) => {
      const st = useStore.getState();
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'p')) { e.preventDefault(); st.setSearch(!st.searchOpen); }
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') { e.preventDefault(); st.setSetting('sidebar', !st.settings.sidebar); }
      if (e.key === 'Escape' && st.peekId && !document.querySelector('.popover')) st.setPeek(null);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  if (!loaded) return <div className="loading">Carregando…</div>;

  const showSidebar = mobile ? drawer : settings.sidebar;
  return (
    <div className={`app ${showSidebar ? '' : 'no-sidebar'} ${mobile ? 'mobile' : ''}`}>
      {showSidebar && <Sidebar onClose={mobile ? () => setDrawer(false) : null} />}
      {mobile && drawer && <div className="drawer-bg" onClick={() => setDrawer(false)} />}
      {mobile && !drawer && !searchOpen && <Fab />}
      <main className="main">
        <TopBar pageId={currentId} onMenu={mobile ? () => setDrawer(true) : null} />
        {currentId ? <Boundary key={currentId}><PageView pageId={currentId} /></Boundary> : <Empty />}
      </main>
      {peekId && <Peek id={peekId} />}
      {searchOpen && <SearchModal />}
      <FormatBar />
    </div>
  );
}

class Boundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="empty-state">
        <p>Algo deu errado ao exibir esta página.</p>
        <code className="muted small">{String(this.state.error.message || this.state.error)}</code>
        <button className="btn" onClick={() => this.setState({ error: null })}>Tentar de novo</button>
      </div>
    );
  }
}

function Empty() {
  const st = useStore.getState();
  return (
    <div className="empty-state">
      <p>Nenhuma página aberta.</p>
      <button className="btn primary" onClick={() => st.navigate(st.createPage())}>Criar página</button>
    </div>
  );
}

function Crumbs({ pageId }) {
  const pages = useStore((s) => s.pages);
  const st = useStore.getState();
  const chain = [];
  let cur = pages[pageId];
  while (cur) { chain.unshift(cur); cur = pages[cur.parentId || cur.dbId]; }
  return (
    <div className="crumbs">
      {chain.map((p, i) => (
        <span key={p.id} className="crumb">
          {i > 0 && <span className="crumb-sep">/</span>}
          <button onClick={() => st.navigate(p.id)}>{p.icon && <span>{p.icon} </span>}{p.title || 'Sem título'}</button>
        </span>
      ))}
    </div>
  );
}

function useMedia(query) {
  const [m, setM] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

// Botão flutuante (celular): abre o menu de blocos no bloco atual ou cria um bloco novo no fim da página.
function Fab() {
  const insertSlash = () => document.execCommand('insertText', false, '/');
  return (
    <button
      className="fab"
      aria-label="Inserir bloco"
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => {
        const el = document.activeElement;
        if (el?.dataset?.editable) { insertSlash(); return; }
        const st = useStore.getState();
        const page = st.pages[st.peekId || st.currentId];
        if (!page || page.isDb) return;
        const target = document.querySelector(`${st.peekId ? '.peek-panel' : '.main'} .page-body > .block-list > .block:last-child [data-editable]`);
        if (target && !target.textContent) { target.focus(); insertSlash(); return; }
        const nb = newBlock();
        st.setBlocks(page.id, (bs) => [...bs, nb]);
        st.setFocus(nb.id, 'start');
        setTimeout(insertSlash, 60);
      }}
    >+</button>
  );
}

function TopBar({ pageId, onMenu }) {
  const sidebar = useStore((s) => s.settings.sidebar);
  const page = useStore((s) => s.pages[pageId]);
  const updated = page?.updatedAt;
  const [menu, setMenu] = useState(null);
  const st = useStore.getState();
  if (!page) return <div className="topbar" />;
  return (
    <div className="topbar">
      {(onMenu || !sidebar) && <button className="btn-ghost menu-btn" title="Mostrar barra lateral" onClick={() => (onMenu ? onMenu() : st.setSetting('sidebar', true))}>☰</button>}
      <Crumbs pageId={pageId} />
      <div className="top-actions">
        <span className="muted small saved">{updated ? `Editado ${new Date(updated).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
        <CloudButton />
        <button className="btn-ghost" title="Favorito" onClick={() => st.updatePage(page.id, { favorite: !page.favorite })}>{page.favorite ? '★' : '☆'}</button>
        <button className="btn-ghost" onClick={(e) => setMenu(e.currentTarget)}>⋯</button>
      </div>
      {menu && (
        <Menu anchor={menu} onClose={() => setMenu(null)} items={[
          { icon: '↔', label: (page.fullWidth ?? page.isDb) ? 'Largura normal' : 'Largura total', onClick: () => st.updatePage(page.id, { fullWidth: !(page.fullWidth ?? page.isDb) }) },
          { icon: '⤓', label: 'Exportar como Markdown', onClick: () => download(`${page.title || 'pagina'}.md`, pageToMarkdown(page, st.pages || useStore.getState().pages)) },
          { icon: '⧉', label: 'Duplicar página', onClick: () => st.navigate(st.duplicatePage(page.id)) },
          { icon: '🖨', label: 'Imprimir / PDF', onClick: () => print() },
          '-',
          { icon: '🗑', label: 'Mover para a lixeira', danger: true, onClick: () => st.trashPage(page.id) },
        ]} />
      )}
    </div>
  );
}

function Peek({ id }) {
  const st = useStore.getState();
  const page = useStore((s) => s.pages[id]);
  if (!page) return null;
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) st.setPeek(null); }}>
      <div className="peek-panel">
        <div className="peek-bar">
          <button className="btn-ghost" title="Fechar (Esc)" onClick={() => st.setPeek(null)}>✕</button>
          <button className="btn-ghost" onClick={() => st.openFull(id)}>⤢ Abrir como página</button>
          <span className="spacer" />
          <button className="btn-ghost danger" onClick={() => { st.trashPage(id); st.setPeek(null); }}>🗑 Excluir</button>
        </div>
        <div className="peek-scroll">
          <Boundary key={id}><PageView pageId={id} peek /></Boundary>
        </div>
      </div>
    </div>
  );
}
