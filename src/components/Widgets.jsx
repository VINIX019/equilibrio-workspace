import { useEffect, useState } from 'react';
import { create } from 'zustand';

export default function Widget({ type, block, onChange }) {
  switch (type) {
    case 'w-clock': return <Clock />;
    case 'w-pomodoro': return <Pomodoro block={block} onChange={onChange} />;
    case 'w-quote': return <DailyQuote />;
    case 'w-year': return <YearProgress />;
    case 'w-ikigai': return <Ikigai />;
    default: return null;
  }
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

// ---------- Relógio ----------
function Clock() {
  const now = useNow();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return (
    <div className="widget clock">
      <div className="flip-row">
        <div className="flip">{hh}</div>
        <div className="flip">{mm}</div>
      </div>
      <div className="clock-date">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    </div>
  );
}

// ---------- Frase do dia ----------
const QUOTES = [
  'Pequenos passos todos os dias constroem grandes resultados.',
  'Disciplina é escolher entre o que você quer agora e o que você mais quer.',
  'Você não precisa ser extremo, só consistente.',
  'Feito é melhor que perfeito.',
  'Foque no processo; os resultados seguem.',
  'Um hábito de cada vez, um dia de cada vez.',
  'O melhor momento para começar foi ontem. O segundo melhor é agora.',
  'Organize sua rotina e ela organizará sua vida.',
  'Descansar também faz parte do progresso.',
  'Clareza vem da ação, não do pensamento.',
  'Seja 1% melhor que ontem.',
  'Grandes metas, próximas ações pequenas.',
  'Onde a atenção vai, a vida cresce.',
  'Seu futuro é criado pelo que você faz hoje.',
  'Menos, porém melhor.',
];
function DailyQuote() {
  const day = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
  const [i, setI] = useState(day % QUOTES.length);
  return (
    <div className="widget quote-widget">
      <div className="quote-mark">“</div>
      <div className="quote-text">{QUOTES[i]}</div>
      <button className="btn-ghost small" onClick={() => setI((i + 1) % QUOTES.length)}>Outra frase ↻</button>
    </div>
  );
}

// ---------- Progresso do ano ----------
function YearProgress() {
  const now = useNow(60000);
  const y = now.getFullYear();
  const start = new Date(y, 0, 1);
  const end = new Date(y + 1, 0, 1);
  const pct = (now - start) / (end - start);
  const monthPct = now.getDate() / new Date(y, now.getMonth() + 1, 0).getDate();
  const weekPct = ((now.getDay() + 6) % 7 + 1) / 7;
  const Row = ({ label, v }) => (
    <div className="yp-row">
      <span className="yp-label">{label}</span>
      <div className="progress"><div style={{ width: `${v * 100}%` }} /></div>
      <span className="yp-val">{Math.round(v * 100)}%</span>
    </div>
  );
  return (
    <div className="widget year">
      <Row label={`Ano ${y}`} v={pct} />
      <Row label={now.toLocaleDateString('pt-BR', { month: 'long' })} v={monthPct} />
      <Row label="Semana" v={weekPct} />
    </div>
  );
}

// ---------- Pomodoro (continua rodando ao trocar de página) ----------
const MODES = { foco: 'Foco', curta: 'Pausa curta', longa: 'Pausa longa' };
const usePomo = create((set, get) => ({
  mode: 'foco', running: false, endsAt: null, left: 25 * 60, cycles: 0, cfg: { foco: 25, curta: 5, longa: 15 },
  setCfg(cfg) { const s = get(); set({ cfg, left: s.running ? s.left : cfg[s.mode] * 60 }); },
  start() { const s = get(); set({ running: true, endsAt: Date.now() + s.left * 1000 }); },
  pause() { const s = get(); set({ running: false, left: Math.max(0, Math.round((s.endsAt - Date.now()) / 1000)) }); },
  reset(mode = get().mode) { set({ running: false, mode, left: get().cfg[mode] * 60, endsAt: null }); },
  tick() {
    const s = get();
    if (!s.running) return;
    const left = Math.max(0, Math.round((s.endsAt - Date.now()) / 1000));
    if (left > 0) { set({ left }); return; }
    beep();
    const cycles = s.mode === 'foco' ? s.cycles + 1 : s.cycles;
    const next = s.mode === 'foco' ? (cycles % 4 === 0 ? 'longa' : 'curta') : 'foco';
    notify(s.mode === 'foco' ? 'Hora da pausa! ☕' : 'De volta ao foco! 🎯');
    set({ cycles, mode: next, left: s.cfg[next] * 60, running: true, endsAt: Date.now() + s.cfg[next] * 1000 * 60 });
  },
}));
setInterval(() => {
  const s = usePomo.getState();
  s.tick();
  const base = document.title.replace(/^⏳ \d+:\d+ · /, '');
  document.title = s.running ? `⏳ ${fmt(usePomo.getState().left)} · ${base}` : base;
}, 1000);

function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch { /* sem áudio */ }
}
function notify(msg) {
  try { if (Notification.permission === 'granted') new Notification('Equilíbrio', { body: msg }); } catch { /* */ }
}
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function Pomodoro() {
  const p = usePomo();
  const [edit, setEdit] = useState(false);
  const total = p.cfg[p.mode] * 60;
  const pct = 1 - p.left / total;
  return (
    <div className={`widget pomodoro mode-${p.mode}`}>
      <div className="pomo-tabs">
        {Object.entries(MODES).map(([k, v]) => (
          <button key={k} className={p.mode === k ? 'active' : ''} onClick={() => p.reset(k)}>{v}</button>
        ))}
      </div>
      <div className="pomo-ring" style={{ '--p': pct }}>
        <div className="pomo-time">{fmt(p.left)}</div>
      </div>
      <div className="pomo-actions">
        {p.running
          ? <button className="btn primary" onClick={p.pause}>Pausar</button>
          : <button className="btn primary" onClick={() => { try { Notification.requestPermission?.(); } catch { /* */ } p.start(); }}>Iniciar</button>}
        <button className="btn" onClick={() => p.reset()}>Reiniciar</button>
        <button className="btn-ghost" onClick={() => setEdit(!edit)}>⚙</button>
      </div>
      <div className="pomo-cycles">Ciclos concluídos: {'🍅'.repeat(p.cycles % 4 || (p.cycles ? 4 : 0))} {p.cycles}</div>
      {edit && (
        <div className="pomo-cfg">
          {Object.entries(MODES).map(([k, v]) => (
            <label key={k}>{v} (min)
              <input type="number" min="1" max="180" value={p.cfg[k]}
                onChange={(e) => p.setCfg({ ...p.cfg, [k]: Math.max(1, Number(e.target.value) || 1) })} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Diagrama Ikigai ----------
function Ikigai() {
  const c = [
    { cx: 150, cy: 95, color: '#e0574f', label: 'O que você ama', ty: 45 },
    { cx: 95, cy: 150, color: '#4f9768', label: 'Em que é bom', tx: 30 },
    { cx: 205, cy: 150, color: '#3a8bd8', label: 'O que o mundo precisa', tx: 270 },
    { cx: 150, cy: 205, color: '#cb912f', label: 'Pelo que é pago', ty: 262 },
  ];
  return (
    <div className="widget ikigai">
      <svg viewBox="0 0 300 300" role="img" aria-label="Diagrama Ikigai">
        {c.map((k) => <circle key={k.label} cx={k.cx} cy={k.cy} r="78" fill={k.color} fillOpacity="0.28" stroke={k.color} strokeWidth="1.5" />)}
        <text x="150" y="40" textAnchor="middle" className="ik-l">O que você ama</text>
        <text x="40" y="153" textAnchor="middle" className="ik-l">Em que</text>
        <text x="40" y="165" textAnchor="middle" className="ik-l">é bom</text>
        <text x="262" y="153" textAnchor="middle" className="ik-l">O que o mundo</text>
        <text x="262" y="165" textAnchor="middle" className="ik-l">precisa</text>
        <text x="150" y="270" textAnchor="middle" className="ik-l">Pelo que é pago</text>
        <text x="112" y="112" textAnchor="middle" className="ik-s">Paixão</text>
        <text x="190" y="112" textAnchor="middle" className="ik-s">Missão</text>
        <text x="112" y="196" textAnchor="middle" className="ik-s">Profissão</text>
        <text x="190" y="196" textAnchor="middle" className="ik-s">Vocação</text>
        <text x="150" y="155" textAnchor="middle" className="ik-c">IKIGAI</text>
      </svg>
    </div>
  );
}
