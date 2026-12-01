import { useStore } from '../../store.js';

export default function PageLink({ pageId }) {
  const p = useStore((s) => s.pages[pageId]);
  const navigate = useStore((s) => s.navigate);
  if (!p || p.trashed) return <div className="page-link missing">📄 Página excluída</div>;
  return (
    <button className="page-link" onClick={() => navigate(pageId)}>
      <span className="page-link-icon">{p.icon || (p.isDb ? '▤' : '📄')}</span>
      <span className="page-link-title">{p.title || 'Sem título'}</span>
    </button>
  );
}
