import { useState } from 'react';
import { useStore } from '../store.js';
import Popover, { Menu } from './Popover.jsx';
import { download } from '../exportMd.js';
import CloudPanel from './CloudPanel.jsx';

// Assinatura textual dos campos que a barra lateral exibe — evita re-render a cada tecla.
const treeSig = (s) => {
  let out = `${s.currentId}|${s.rootOrder.join(',')}\n`;
  for (const k in s.pages) {
    const p = s.pages[k];
    if (!p.dbId) out += `${p.id}|${p.parentId}|${p.title}|${p.icon}|${p.favorite}|${p.trashed}|${p.isDb}\n`;
  }
  return out;
};

let dragId = null;

export default function Sidebar({ onClose }) {
  useStore(treeSig);
  const { pages, rootOrder, currentId, settings } = useStore.getState();
  const st = useStore.getState();
  const [menu, setMenu] = useState(null);
  const [trash, setTrash] = useState(null);
  const [settingsAnchor, setSettingsAnchor] = useState(null);
  const [cloudAnchor, setCloudAnchor] = useState(null);
  const cloudLinked = useStore((s) => s.cloud.linked);
  const cloudStatus = useStore((s) => s.cloudStatus);

  const children = (id) => Object.values(pages)
    .filter((p) => p.parentId === id && !p.dbId && !p.trashed)
    .sort((a, b) => a.createdAt - b.createdAt);
  const roots = rootOrder.map((id) => pages[id]).filter((p) => p && !p.trashed && !p.parentId);
  const favs = Object.values(pages).filter((p) => p.favorite && !p.trashed && !p.dbId);

  const pageMenu = (p, anchor) => setMenu({
    anchor,
    items: [
      { icon: p.favorite ? '★' : '☆', label: p.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos', onClick: () => st.updatePage(p.id, { favorite: !p.favorite }) },
      { icon: '+', label: 'Adicionar subpágina', onClick: () => { const id = st.createPage({ parentId: p.id }); st.navigate(id); } },
      { icon: '⧉', label: 'Duplicar', onClick: () => st.duplicatePage(p.id) },
      p.parentId && { icon: '⇱', label: 'Mover para a raiz', onClick: () => st.movePage(p.id, null) },
      '-',
      { icon: '🗑', label: 'Mover para a lixeira', danger: true, onClick: () => st.trashPage(p.id) },
    ],
  });

  const trashed = Object.values(pages).filter((p) => p.trashed && p.trashedRoot);

  return (
    <aside className="sidebar">
      <div className="side-head">
        <div className="workspace">
          <span className="ws-logo">⚖</span>
          <span>Equilíbrio</span>
        </div>
        <button className="btn-ghost" title="Recolher barra lateral (Ctrl+\)" onClick={() => (onClose ? onClose() : st.setSetting('sidebar', false))}>«</button>
      </div>
      <div className="side-nav">
        <button className="side-link" onClick={() => { onClose?.(); st.setSearch(true); }}><span>🔍</span> Buscar <kbd>Ctrl K</kbd></button>
        <button className="side-link" onClick={(e) => setCloudAnchor(e.currentTarget)}>
          <span>☁</span> Sincronizar aparelhos {cloudLinked && <span className={`cloud-dot s-${cloudStatus}`} />}
        </button>
        <button className="side-link" onClick={(e) => setSettingsAnchor(e.currentTarget)}><span>⚙</span> Configurações</button>
        <button className="side-link" onClick={() => { const id = st.createPage(); st.navigate(id); }}><span>✚</span> Nova página</button>
      </div>

      <div className="side-scroll">
        {favs.length > 0 && (
          <>
            <div className="side-section">Favoritos</div>
            {favs.map((p) => (
              <div key={p.id} className={`side-item ${p.id === currentId ? 'active' : ''}`} style={{ paddingLeft: 8 }} onClick={() => st.navigate(p.id)}>
                <span className="side-caret leaf">▶</span>
                <span className="side-icon">{p.icon || '📄'}</span>
                <span className="side-title">{p.title || 'Sem título'}</span>
              </div>
            ))}
          </>
        )}
        <div className="side-section"
          onDragOver={(e) => { if (dragId) e.preventDefault(); }}
          onDrop={(e) => { e.preventDefault(); if (dragId) st.movePage(dragId, null); dragId = null; }}>
          Páginas
          <button className="side-section-add" title="Nova página" onClick={() => { const id = st.createPage(); st.navigate(id); }}>+</button>
        </div>
        {roots.map((p) => <TreeItem key={p.id} p={p} depth={0} pages={pages} currentId={currentId} childrenOf={children} onMenu={pageMenu} />)}
        <button className="side-item muted" style={{ paddingLeft: 8 }} onClick={() => { const id = st.createDatabase({ title: 'Novo banco de dados' }); st.navigate(id); }}>
          <span className="side-caret leaf">▶</span><span className="side-icon">▤</span><span className="side-title">Novo banco de dados</span>
        </button>
      </div>

      <div className="side-foot">
        <button className="side-link" onClick={(e) => setTrash(e.currentTarget)}><span>🗑</span> Lixeira {trashed.length ? `(${trashed.length})` : ''}</button>
        <button className="side-link" onClick={() => st.setSetting('theme', settings.theme === 'dark' ? 'light' : 'dark')}>
          <span>{settings.theme === 'dark' ? '☀' : '🌙'}</span> Tema {settings.theme === 'dark' ? 'claro' : 'escuro'}
        </button>
      </div>

      {menu && <Menu anchor={menu.anchor} items={menu.items} onClose={() => setMenu(null)} />}

      {trash && (
        <Popover anchor={trash} onClose={() => setTrash(null)} className="menu trash-pop" placement="top">
          <div className="menu-header">Lixeira</div>
          {!trashed.length && <div className="muted pad">A lixeira está vazia.</div>}
          {trashed.map((p) => (
            <div key={p.id} className="trash-item">
              <span>{p.icon || '📄'} {p.title || 'Sem título'}</span>
              <span>
                <button className="btn-ghost" title="Restaurar" onClick={() => st.restorePage(p.id)}>↺</button>
                <button className="btn-ghost danger" title="Excluir para sempre" onClick={() => { if (confirm('Excluir permanentemente? Não dá para desfazer.')) st.destroyPage(p.id); }}>🗑</button>
              </span>
            </div>
          ))}
        </Popover>
      )}

      {settingsAnchor && <SettingsPop anchor={settingsAnchor} onClose={() => setSettingsAnchor(null)} />}
      {cloudAnchor && <CloudPanel anchor={cloudAnchor} placement="right" onClose={() => setCloudAnchor(null)} />}
    </aside>
  );
}

const expanded = new Set();

function TreeItem({ p, depth, pages, currentId, childrenOf, onMenu }) {
  const st = useStore.getState();
  const isAncestor = (a, b) => { // a é ancestral de b?
    let cur = pages[b];
    while (cur) { if (cur.parentId === a) return true; cur = pages[cur.parentId]; }
    return false;
  };
  const [open, setOpenState] = useState(() => expanded.has(p.id) || depth === 0 || isAncestor(p.id, currentId));
  const setOpen = (v) => { if (v) expanded.add(p.id); else expanded.delete(p.id); setOpenState(v); };
  const [over, setOver] = useState(false);
  const kids = childrenOf(p.id);
  return (
    <>
      <div
        className={`side-item ${p.id === currentId ? 'active' : ''} ${over ? 'drop' : ''}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => st.navigate(p.id)}
        draggable
        onDragStart={(e) => { dragId = p.id; e.dataTransfer.effectAllowed = 'move'; }}
        onDragOver={(e) => { if (dragId && dragId !== p.id && !isAncestor(dragId, p.id)) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (dragId && dragId !== p.id) { st.movePage(dragId, p.id); setOpen(true); } dragId = null; }}
      >
        <button className={`side-caret ${open ? 'open' : ''} ${kids.length ? '' : 'leaf'}`} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>▶</button>
        <span className="side-icon">{p.icon || (p.isDb ? '▤' : '📄')}</span>
        <span className="side-title">{p.title || 'Sem título'}</span>
        <span className="side-actions">
          <button title="Opções" onClick={(e) => { e.stopPropagation(); onMenu(p, e.currentTarget); }}>⋯</button>
          <button title="Adicionar subpágina" onClick={(e) => { e.stopPropagation(); const id = st.createPage({ parentId: p.id }); setOpen(true); st.navigate(id); }}>+</button>
        </span>
      </div>
      {open && kids.map((k) => (
        <TreeItem key={k.id} p={k} depth={depth + 1} pages={pages} currentId={currentId} childrenOf={childrenOf} onMenu={onMenu} />
      ))}
    </>
  );
}

function SettingsPop({ anchor, onClose }) {
  const st = useStore.getState();
  const settings = useStore((s) => s.settings);
  const exportJson = () => {
    const data = st.exportData();
    download(`equilibrio-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), 'application/json');
  };
  const importJson = () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'application/json,.json';
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!confirm('Importar este backup vai SUBSTITUIR todo o conteúdo atual. Continuar?')) return;
        st.importData(data);
      } catch (e) { alert(`Não foi possível importar: ${e.message}`); }
    };
    inp.click();
  };
  return (
    <Popover anchor={anchor} onClose={onClose} className="menu settings-pop" placement="right">
      <div className="menu-header">Aparência</div>
      <div className="seg">
        {[['light', '☀ Claro'], ['dark', '🌙 Escuro']].map(([k, l]) => (
          <button key={k} className={settings.theme === k ? 'active' : ''} onClick={() => st.setSetting('theme', k)}>{l}</button>
        ))}
      </div>
      <div className="menu-header">Fonte</div>
      <div className="seg">
        {[['sans', 'Padrão'], ['serif', 'Serifa'], ['mono', 'Mono']].map(([k, l]) => (
          <button key={k} className={(settings.font || 'sans') === k ? 'active' : ''} onClick={() => st.setSetting('font', k)}>{l}</button>
        ))}
      </div>
      <div className="menu-header">Dados (salvos só neste navegador)</div>
      <button className="menu-item" onClick={exportJson}><span className="menu-icon">⤓</span><span className="menu-label">Exportar backup (.json)</span></button>
      <button className="menu-item" onClick={importJson}><span className="menu-icon">⤒</span><span className="menu-label">Importar backup</span></button>
      <button className="menu-item danger" onClick={() => { if (confirm('Recriar o template inicial? Todo o conteúdo atual será substituído. Faça um backup antes.')) { st.resetTemplate(); onClose(); } }}>
        <span className="menu-icon">↺</span><span className="menu-label">Restaurar template inicial</span>
      </button>
    </Popover>
  );
}
