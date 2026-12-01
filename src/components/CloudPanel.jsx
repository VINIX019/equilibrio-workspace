import { useState } from 'react';
import { useStore } from '../store.js';
import Popover from './Popover.jsx';
import { getToken, isConnected } from '../gcal.js';
import { cloudSync, connectAndSync, remoteExists } from '../cloud.js';

const when = (t) => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca');

// Painel de sincronização entre aparelhos (Google Drive).
export default function CloudPanel({ anchor, onClose, placement }) {
  const cloud = useStore((s) => s.cloud);
  const status = useStore((s) => s.cloudStatus);
  const cloudError = useStore((s) => s.cloudError);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState(false);
  const [msg, setMsg] = useState(null);

  const run = async (fn) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ error: true, text: e.message }); }
    setBusy(false);
  };

  const activate = () => run(async () => {
    await getToken(true);
    if (await remoteExists()) { setChoice(true); return; }
    await cloudSync('upload');
    setMsg({ text: 'Pronto! Este aparelho foi salvo na nuvem. Ative também nos outros aparelhos.' });
  });

  const first = (mode) => run(async () => {
    await cloudSync(mode);
    setChoice(false);
    setMsg({ text: mode === 'download' ? 'Dados da nuvem baixados para este aparelho.' : mode === 'upload' ? 'A nuvem agora tem os dados deste aparelho.' : 'Dados juntados.' });
  });

  return (
    <Popover anchor={anchor} onClose={onClose} className="menu cloud-pop" placement={placement}>
      <div className="menu-header">Sincronizar aparelhos</div>
      <div className="gcal-section">
        {!cloud.linked && !choice && (
          <>
            <p className="gcal-help">
              Deixa o PC, a web e o iPhone com <b>os mesmos dados</b>. Eles ficam numa pasta oculta e privada do
              seu Google Drive, que só o Equilíbrio acessa.
            </p>
            <div className="picker-row">
              <button className="btn primary" disabled={busy} onClick={activate}>{busy ? 'Conectando…' : '☁ Ativar sincronização'}</button>
            </div>
          </>
        )}

        {choice && (
          <>
            <p className="gcal-help">Já existem dados na nuvem (de outro aparelho). O que fazer com <b>este</b> aparelho?</p>
            <button className="cloud-choice" disabled={busy} onClick={() => first('download')}>
              <b>⤓ Usar os dados da nuvem</b>
              <span>Recomendado se este aparelho é novo. Substitui o que está aqui.</span>
            </button>
            <button className="cloud-choice" disabled={busy} onClick={() => first('upload')}>
              <b>⤒ Enviar os dados deste aparelho</b>
              <span>Use se os dados certos estão AQUI. Substitui o que está na nuvem.</span>
            </button>
            <button className="cloud-choice" disabled={busy} onClick={() => first('merge')}>
              <b>⇄ Juntar os dois</b>
              <span>Mantém as páginas de ambos (pode duplicar páginas do modelo inicial).</span>
            </button>
          </>
        )}

        {cloud.linked && (
          <>
            <div className="cloud-status">
              <span className={`cloud-dot s-${status}`} />
              {status === 'syncing' ? 'Sincronizando…'
                : status === 'need-login' ? 'Entre no Google para sincronizar'
                  : status === 'error' ? 'Erro na última sincronização'
                    : 'Sincronizado'}
              <span className="muted small"> · última: {when(cloud.lastSync)}</span>
            </div>
            {status === 'error' && cloudError && <div className="gcal-msg danger">{cloudError}</div>}
            <div className="picker-row">
              <button className="btn primary" disabled={busy} onClick={() => run(async () => {
                if (isConnected()) await cloudSync(); else await connectAndSync();
                setMsg({ text: 'Sincronizado.' });
              })}>{busy ? 'Sincronizando…' : '↻ Sincronizar agora'}</button>
              <button className="btn-ghost small" onClick={() => { useStore.getState().setCloud({ linked: false }); useStore.setState({ cloudStatus: 'idle' }); }}>Desativar aqui</button>
            </div>
            <p className="gcal-help small">Sincroniza sozinho ao abrir o app, a cada minuto e depois de cada edição, enquanto o login do Google estiver ativo (~1 hora).</p>
          </>
        )}
      </div>
      {msg && <div className={`gcal-msg ${msg.error ? 'danger' : ''}`}>{msg.text}</div>}
    </Popover>
  );
}

// Indicador no topo da página (só aparece com a sincronização ativada).
export function CloudButton() {
  const linked = useStore((s) => s.cloud.linked);
  const status = useStore((s) => s.cloudStatus);
  const [anchor, setAnchor] = useState(null);
  if (!linked) return null;
  const label = { syncing: '…', 'need-login': 'Entrar', error: '!', ok: '✓', idle: '' }[status] ?? '';
  return (
    <>
      <button
        className={`btn-ghost cloud-btn s-${status}`}
        title="Sincronização entre aparelhos"
        onClick={(e) => {
          if (status === 'need-login') { connectAndSync().catch(() => {}); return; }
          setAnchor(e.currentTarget);
        }}
      >☁ {label}</button>
      {anchor && <CloudPanel anchor={anchor} onClose={() => setAnchor(null)} />}
    </>
  );
}
