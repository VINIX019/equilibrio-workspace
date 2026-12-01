// Modelo de dados do workspace (implementação original).

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const COLORS = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];
export const COLOR_LABEL = {
  default: 'Padrão', gray: 'Cinza', brown: 'Marrom', orange: 'Laranja', yellow: 'Amarelo',
  green: 'Verde', blue: 'Azul', purple: 'Roxo', pink: 'Rosa', red: 'Vermelho',
};

export const BLOCK_TYPES = [
  { type: 'paragraph', label: 'Texto', icon: 'T', hint: 'Comece a escrever texto simples', keys: 'texto paragrafo text' },
  { type: 'h1', label: 'Título 1', icon: 'H1', hint: 'Título grande de seção', keys: 'titulo heading h1' },
  { type: 'h2', label: 'Título 2', icon: 'H2', hint: 'Título médio', keys: 'titulo heading h2' },
  { type: 'h3', label: 'Título 3', icon: 'H3', hint: 'Título pequeno', keys: 'titulo heading h3' },
  { type: 'todo', label: 'Lista de tarefas', icon: '☑', hint: 'Acompanhe tarefas com checkbox', keys: 'tarefa todo check' },
  { type: 'bullet', label: 'Lista com marcadores', icon: '•', hint: 'Lista simples', keys: 'lista bullet marcador' },
  { type: 'numbered', label: 'Lista numerada', icon: '1.', hint: 'Lista com números', keys: 'lista numerada numero' },
  { type: 'toggle', label: 'Lista alternável', icon: '▸', hint: 'Esconda conteúdo dentro', keys: 'toggle alternavel' },
  { type: 'quote', label: 'Citação', icon: '❝', hint: 'Destaque uma citação', keys: 'citacao quote' },
  { type: 'callout', label: 'Destaque', icon: '💡', hint: 'Caixa de destaque com ícone', keys: 'callout destaque aviso' },
  { type: 'divider', label: 'Divisor', icon: '—', hint: 'Separador visual', keys: 'divisor linha divider' },
  { type: 'code', label: 'Código', icon: '</>', hint: 'Bloco de código', keys: 'codigo code' },
  { type: 'image', label: 'Imagem', icon: '🖼', hint: 'Envie ou cole uma imagem', keys: 'imagem image foto' },
  { type: 'columns2', label: '2 colunas', icon: '▥', hint: 'Divida em duas colunas', keys: 'colunas columns' },
  { type: 'columns3', label: '3 colunas', icon: '▦', hint: 'Divida em três colunas', keys: 'colunas columns' },
  { type: 'page', label: 'Página', icon: '📄', hint: 'Crie uma subpágina', keys: 'pagina page subpagina' },
  { type: 'database', label: 'Banco de dados', icon: '▤', hint: 'Tabela, quadro, calendário…', keys: 'banco database tabela table' },
  { type: 'w-clock', label: 'Relógio', icon: '🕒', hint: 'Widget de relógio', keys: 'relogio clock widget' },
  { type: 'w-pomodoro', label: 'Pomodoro', icon: '⏳', hint: 'Timer de foco', keys: 'pomodoro foco timer widget' },
  { type: 'w-quote', label: 'Frase do dia', icon: '✨', hint: 'Frase motivacional', keys: 'frase quote widget' },
  { type: 'w-year', label: 'Progresso do ano', icon: '📅', hint: 'Barra do ano', keys: 'ano progresso widget' },
  { type: 'w-ikigai', label: 'Diagrama Ikigai', icon: '◎', hint: 'Os 4 círculos do ikigai', keys: 'ikigai widget' },
];

export const TEXT_TYPES = new Set(['paragraph', 'h1', 'h2', 'h3', 'todo', 'bullet', 'numbered', 'toggle', 'quote', 'callout', 'code']);
export const LIST_TYPES = new Set(['todo', 'bullet', 'numbered', 'toggle']);

export function newBlock(type = 'paragraph', extra = {}) {
  const b = { id: uid(), type, html: '' };
  if (type === 'callout') b.emoji = '💡';
  if (type === 'toggle') { b.children = []; b.open = true; }
  if (type === 'columns2' || type === 'columns3') {
    b.type = 'columns';
    b.cols = Array.from({ length: type === 'columns2' ? 2 : 3 }, () => [newBlock()]);
  }
  return Object.assign(b, extra);
}

export const PROP_TYPES = [
  { type: 'text', label: 'Texto', icon: '≡' },
  { type: 'number', label: 'Número', icon: '#' },
  { type: 'select', label: 'Seleção', icon: '▾' },
  { type: 'multi_select', label: 'Seleção múltipla', icon: '☰' },
  { type: 'status', label: 'Status', icon: '◐' },
  { type: 'date', label: 'Data', icon: '📅' },
  { type: 'checkbox', label: 'Caixa de seleção', icon: '☑' },
  { type: 'url', label: 'URL', icon: '🔗' },
  { type: 'rating', label: 'Avaliação', icon: '★' },
  { type: 'formula', label: 'Fórmula', icon: 'Σ' },
];
export const propIcon = (t) => (t === 'title' ? 'Aa' : PROP_TYPES.find((p) => p.type === t)?.icon || '≡');

export const VIEW_TYPES = [
  { type: 'table', label: 'Tabela', icon: '▤' },
  { type: 'board', label: 'Quadro', icon: '▥' },
  { type: 'calendar', label: 'Calendário', icon: '📅' },
  { type: 'gallery', label: 'Galeria', icon: '▦' },
  { type: 'list', label: 'Lista', icon: '☰' },
];

export const CALCS = {
  none: 'Nenhum', count: 'Contar tudo', filled: 'Preenchidos', pct_filled: '% preenchidos',
  sum: 'Soma', avg: 'Média', min: 'Mínimo', max: 'Máximo',
  checked: 'Marcados', pct_checked: '% marcados',
};

export const opt = (name, color = 'default') => ({ id: uid(), name, color });

export function newPage(extra = {}) {
  const now = Date.now();
  return {
    id: uid(), title: '', icon: '', cover: null, parentId: null,
    blocks: [newBlock()], favorite: false, trashed: false,
    createdAt: now, updatedAt: now, ...extra,
  };
}

export function newDatabase(extra = {}) {
  const titleId = uid();
  return newPage({
    isDb: true,
    blocks: [],
    schema: [
      { id: titleId, name: 'Nome', type: 'title' },
      { id: uid(), name: 'Tags', type: 'multi_select', options: [] },
    ],
    views: [newView('table', 'Tabela')],
    ...extra,
  });
}

export function newView(type = 'table', name) {
  return {
    id: uid(), type, name: name || VIEW_TYPES.find((v) => v.type === type)?.label,
    sort: null, filters: [], hidden: [], calcs: {}, groupBy: null, dateProp: null, search: '',
  };
}

// ---------- utilidades ----------
export const stripHtml = (html = '') => {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d.textContent || '';
};

export const escapeHtml = (s = '') =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const todayISO = () => {
  const d = new Date();
  return toISO(d);
};
export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso, n) => {
  const [y, m, d] = iso.split('-').map(Number);
  return toISO(new Date(y, m - 1, d + n));
};
export const fmtDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
};

// ---------- fórmulas ----------
const formulaCache = new Map();
export function evalFormula(expr, row, schema) {
  if (!expr) return null;
  let fn = formulaCache.get(expr);
  if (!fn) {
    try {
      // eslint-disable-next-line no-new-func
      fn = new Function('prop', 'checkedCount', 'checkboxCount', 'round', 'min', 'max', 'se', 'hoje', 'diasEntre',
        `"use strict"; return (${expr});`);
    } catch {
      fn = () => '#ERRO';
    }
    formulaCache.set(expr, fn);
  }
  const props = row.props || {};
  const byName = (name) => {
    const p = schema.find((s) => s.name === name);
    if (!p) return null;
    if (p.type === 'title') return row.title;
    const v = props[p.id];
    if (p.type === 'number' || p.type === 'rating') return Number(v) || 0;
    if (p.type === 'select' || p.type === 'status') return p.options?.find((o) => o.id === v)?.name ?? '';
    if (p.type === 'formula') return evalFormula(p.formula, row, schema);
    return v ?? null;
  };
  const boxes = schema.filter((s) => s.type === 'checkbox');
  try {
    const r = fn(
      byName,
      () => boxes.filter((b) => props[b.id]).length,
      () => boxes.length,
      (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d,
      Math.min, Math.max,
      (c, a, b) => (c ? a : b),
      () => todayISO(),
      (a, b) => (a && b ? Math.round((new Date(b) - new Date(a)) / 86400000) : null),
    );
    return Number.isNaN(r) || r === Infinity ? 0 : r;
  } catch {
    return '#ERRO';
  }
}

export function propValue(row, prop, schema) {
  if (prop.type === 'title') return row.title;
  if (prop.type === 'formula') return evalFormula(prop.formula, row, schema);
  return row.props?.[prop.id];
}

export function propText(row, prop, schema) {
  const v = propValue(row, prop, schema);
  if (v == null || v === '') return '';
  switch (prop.type) {
    case 'select': case 'status': return prop.options?.find((o) => o.id === v)?.name || '';
    case 'multi_select': return (v || []).map((id) => prop.options?.find((o) => o.id === id)?.name).filter(Boolean).join(', ');
    case 'checkbox': return v ? 'Sim' : 'Não';
    case 'date': return fmtDate(v);
    case 'rating': return '★'.repeat(v);
    case 'formula':
      if (typeof v === 'number' && (prop.format === 'percent' || prop.format === 'progress')) return `${Math.round(v * 100)}%`;
      return String(v);
    default: return String(v);
  }
}

// ---------- consulta de bancos ----------
export function queryRows(db, rows, view) {
  const schema = db.schema;
  let out = rows.slice();
  if (view.search) {
    const q = view.search.toLowerCase();
    out = out.filter((r) => schema.some((p) => propText(r, p, schema).toLowerCase().includes(q)));
  }
  for (const f of view.filters || []) {
    const p = schema.find((s) => s.id === f.prop);
    if (!p) continue;
    out = out.filter((r) => {
      const v = propValue(r, p, schema);
      const t = propText(r, p, schema).toLowerCase();
      const val = (f.value || '').toLowerCase();
      switch (f.op) {
        case 'contains': return t.includes(val);
        case 'not_contains': return !t.includes(val);
        case 'is': return t === val;
        case 'empty': return v == null || v === '' || (Array.isArray(v) && !v.length);
        case 'not_empty': return !(v == null || v === '' || (Array.isArray(v) && !v.length));
        case 'checked': return !!v;
        case 'unchecked': return !v;
        default: return true;
      }
    });
  }
  if (view.sort?.prop) {
    const p = schema.find((s) => s.id === view.sort.prop);
    if (p) {
      const dir = view.sort.dir === 'desc' ? -1 : 1;
      out.sort((a, b) => {
        let va = propValue(a, p, schema);
        let vb = propValue(b, p, schema);
        if (p.type === 'select' || p.type === 'status') {
          va = p.options.findIndex((o) => o.id === va);
          vb = p.options.findIndex((o) => o.id === vb);
        }
        if (va == null || va === '') return 1;
        if (vb == null || vb === '') return -1;
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
        return String(va).localeCompare(String(vb), 'pt-BR', { numeric: true }) * dir;
      });
    }
  } else {
    out.sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt));
  }
  return out;
}

export function calcColumn(calc, prop, rows, schema) {
  if (!calc || calc === 'none') return '';
  const vals = rows.map((r) => propValue(r, prop, schema));
  const filled = vals.filter((v) => !(v == null || v === '' || v === false || (Array.isArray(v) && !v.length)));
  const nums = vals.map(Number).filter((n) => !Number.isNaN(n) && n !== null);
  const fmt = (n) => (Number.isInteger(n) ? n : n.toFixed(2)).toLocaleString?.('pt-BR') ?? n;
  switch (calc) {
    case 'count': return rows.length;
    case 'filled': return filled.length;
    case 'pct_filled': return rows.length ? `${Math.round((filled.length / rows.length) * 100)}%` : '0%';
    case 'checked': return vals.filter(Boolean).length;
    case 'pct_checked': return rows.length ? `${Math.round((vals.filter(Boolean).length / rows.length) * 100)}%` : '0%';
    case 'sum': return fmt(nums.reduce((a, b) => a + b, 0));
    case 'avg': return nums.length ? fmt(nums.reduce((a, b) => a + b, 0) / nums.length) : '';
    case 'min': return nums.length ? fmt(Math.min(...nums)) : '';
    case 'max': return nums.length ? fmt(Math.max(...nums)) : '';
    default: return '';
  }
}

export const GRADIENTS = [
  'linear-gradient(135deg,#1f3b57 0%,#3d6e8f 45%,#e6d6b3 100%)',
  'linear-gradient(135deg,#ff9a8b 0%,#ff6a88 55%,#ff99ac 100%)',
  'linear-gradient(135deg,#0f2027 0%,#203a43 50%,#2c5364 100%)',
  'linear-gradient(135deg,#f6d365 0%,#fda085 100%)',
  'linear-gradient(135deg,#a1c4fd 0%,#c2e9fb 100%)',
  'linear-gradient(135deg,#d4fc79 0%,#96e6a1 100%)',
  'linear-gradient(135deg,#667eea 0%,#764ba2 100%)',
  'linear-gradient(135deg,#232526 0%,#414345 100%)',
  'linear-gradient(135deg,#ee9ca7 0%,#ffdde1 100%)',
  'linear-gradient(135deg,#43cea2 0%,#185a9d 100%)',
];

export const EMOJIS = '📄📝📚📖📘🎯🏆🔥💡⭐✨🌱🌿🌊☀️🌙⏳⌛⏰🕒📅🗓️✅☑️📌📍🧠💭💬🎓🎨🎵🎮🏋️🧘🙏💪🏃🚴🍎☕💧🛌💰💼📈📊🧾🗂️📁🏠✈️🌍🗺️🚀🔑🔒❤️💙💚💛💜🧡🖤🤍😀😎🤓🥳😴🧩⚙️🛠️💻📱🎬📷🔔📣🧭⚡🌟🏅🥇🎉🍀🌸🌻🐱🐶🦊🦉'.match(/\p{Extended_Pictographic}️?/gu);
