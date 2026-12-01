import { useMemo, useState } from 'react';
import { useStore } from '../store.js';
import { stripHtml } from '../model.js';

const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function pageText(blocks = []) {
  return blocks.map((b) => `${stripHtml(b.html || '')} ${b.children ? pageText(b.children) : ''} ${b.cols ? b.cols.map(pageText).join(' ') : ''}`).join(' ');
}

export default function SearchModal() {
  const st = useStore.getState();
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);

  const results = useMemo(() => {
    const pages = Object.values(useStore.getState().pages).filter((p) => !p.trashed);
    const nq = norm(q.trim());
    if (!nq) return pages.filter((p) => !p.dbId).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 12).map((p) => ({ p }));
    const out = [];
    for (const p of pages) {
      const title = norm(p.title);
      if (title.includes(nq)) { out.push({ p, score: title.startsWith(nq) ? 3 : 2 }); continue; }
      const text = pageText(p.blocks);
      const i = norm(text).indexOf(nq);
      if (i >= 0) out.push({ p, score: 1, snippet: text.slice(Math.max(0, i - 30), i + 60) });
    }
    return out.sort((a, b) => b.score - a.score || b.p.updatedAt - a.p.updatedAt).slice(0, 30);
  }, [q]);

  const go = (r) => { if (!r) return; st.setSearch(false); st.navigate(r.p.id); };
  const pathOf = (p) => {
    const pages = useStore.getState().pages;
    const parts = [];
    let cur = pages[p.parentId || p.dbId];
    while (cur) { parts.unshift(cur.title || 'Sem título'); cur = pages[cur.parentId || cur.dbId]; }
    return parts.join(' / ');
  };

  return (
    <div className="modal-bg" onMouseDown={() => st.setSearch(false)}>
      <div className="search-modal" onMouseDown={(e) => e.stopPropagation()}>
        <input autoFocus placeholder="Buscar páginas e conteúdo…" value={q}
          onChange={(e) => { setQ(e.target.value); setIdx(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
            if (e.key === 'Enter') go(results[idx]);
            if (e.key === 'Escape') st.setSearch(false);
          }} />
        <div className="menu-header">{q ? `${results.length} resultado(s)` : 'Recentes'}</div>
        <div className="search-results">
          {results.map((r, i) => (
            <button key={r.p.id} className={`search-item ${i === idx ? 'active' : ''}`} onMouseEnter={() => setIdx(i)} onClick={() => go(r)}>
              <span className="si-icon">{r.p.icon || (r.p.isDb ? '▤' : '📄')}</span>
              <span className="si-main">
                <span className="si-title">{r.p.title || 'Sem título'}</span>
                {r.snippet && <span className="si-snippet">…{r.snippet}…</span>}
              </span>
              <span className="si-path">{pathOf(r.p)}</span>
            </button>
          ))}
          {!results.length && <div className="muted pad">Nada encontrado.</div>}
        </div>
      </div>
    </div>
  );
}
