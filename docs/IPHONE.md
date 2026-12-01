# Instalar o Equilíbrio no iPhone

O app é um **PWA**: no iPhone ele abre em tela cheia, com ícone próprio, como um app normal.
O iPhone precisa acessar o app por um endereço — por isso há dois caminhos.

## Endereço publicado
O app já está no ar em **<https://equilibrio-workspace.vercel.app>** — no iPhone, abra no **Safari** →
**Compartilhar** (□↑) → **Adicionar à Tela de Início**. As opções abaixo servem para publicar de novo
ou em outro lugar.

## Opção A — Publicar (recomendado: funciona em qualquer lugar e offline)
1. No computador, dentro da pasta do projeto:
   ```powershell
   npm run build
   ```
   Isso gera a pasta `dist/` com o app pronto.
2. Publique a pasta `dist/` em um serviço gratuito com HTTPS, por exemplo:
   - **Netlify Drop**: abra <https://app.netlify.com/drop> e arraste a pasta `dist`.
   - Ou GitHub Pages, Cloudflare Pages ou Vercel.
3. No iPhone, abra o endereço no **Safari** → botão **Compartilhar** (□↑) → **Adicionar à Tela de Início** → **Adicionar**.
4. Se usar o Google Agenda, adicione esse endereço HTTPS nas "Origens JavaScript autorizadas" do seu Client ID
   (veja `docs/GOOGLE_AGENDA.md`).

> Privacidade: o endereço publicado contém só o *programa*. Suas notas continuam salvas apenas no aparelho.

## Opção B — Testar rápido pela rede Wi‑Fi de casa
1. No computador:
   ```powershell
   npm run celular
   ```
2. O terminal mostra um endereço `Network: http://192.168.x.x:4173`. Abra-o no Safari do iPhone (mesma rede Wi‑Fi).
3. **Compartilhar → Adicionar à Tela de Início**.

Limitações da opção B: o computador precisa estar ligado, não funciona offline e o login do Google
não funciona (ele exige HTTPS).

## Mesmos dados no PC, na web e no iPhone
Cada aparelho guarda uma cópia local (funciona offline). Para deixá-las iguais, ative a sincronização pela nuvem
(usa uma pasta oculta e privada do **seu** Google Drive, que só o Equilíbrio acessa):

1. No aparelho que tem os dados certos (ex.: o PC): barra lateral → **☁ Sincronizar aparelhos** → **Ativar sincronização**
   → entre com o Google. Os dados vão para a nuvem.
2. No iPhone (e em qualquer outro aparelho): **☁ Sincronizar aparelhos** → **Ativar sincronização** →
   **Usar os dados da nuvem**.
3. Pronto: daí em diante ele sincroniza sozinho ao abrir o app, a cada minuto e depois de cada edição.

Detalhes:
- O login do Google dura ~1 hora. Depois disso aparece **☁ Entrar** no topo: toque para continuar sincronizando.
- Se a mesma página for editada em dois aparelhos antes de sincronizar, vale a edição mais recente daquela página.
- Requer a **Google Drive API** ativada no seu projeto (veja `docs/GOOGLE_AGENDA.md`, passo 2).
- Backups manuais continuam disponíveis em **Configurações → Exportar backup**.

## Usando no celular
- **☰** no topo abre a lista de páginas.
- **+** (botão azul) insere um bloco: abre o menu de tipos (título, tarefa, imagem, banco de dados…).
- **⋮⋮** à esquerda de cada bloco abre opções (mover, duplicar, cor, excluir).
- Em quadros (kanban), para mudar um cartão de coluna, abra o cartão e altere o **Status**.
