# Conectar o Equilíbrio ao Google Agenda

A sincronização roda direto no navegador, usando o login oficial do Google (OAuth).
Para isso o Google exige um **Client ID** — é gratuito e você cria uma única vez (≈5 minutos).
O Client ID não é senha: ele só identifica o seu app para o Google.

## 1. Criar o projeto no Google Cloud
1. Acesse <https://console.cloud.google.com/> com a sua conta Google.
2. No topo, clique no seletor de projetos → **Novo projeto** → nome `Equilibrio` → **Criar**.

## 2. Ativar as APIs
1. **Google Calendar API** → <https://console.cloud.google.com/apis/library/calendar-json.googleapis.com> → **Ativar**.
2. **Google Drive API** (usada para sincronizar seus dados entre PC, web e iPhone)
   → <https://console.cloud.google.com/apis/library/drive.googleapis.com> → **Ativar**.

## 3. Configurar a tela de consentimento
1. Menu ☰ → **Google Auth Platform** (ou **APIs e serviços → Tela de consentimento OAuth**).
2. **Branding / Informações do app**: nome `Equilíbrio`, seu e-mail de suporte → salvar.
3. **Público-alvo (Audience)**: tipo **Externo**. Em **Usuários de teste**, adicione o seu próprio Gmail.
   (Enquanto o app estiver em modo "Teste", só os e-mails listados aqui conseguem entrar — perfeito para uso pessoal.)

## 4. Criar o Client ID
1. **Clientes (Clients)** → **Criar cliente** → tipo **Aplicativo da Web**.
2. Em **Origens JavaScript autorizadas**, adicione:
   - `http://localhost:5173` (usando no computador)
   - o endereço HTTPS onde você publicar o app, se publicar (ex.: `https://meu-equilibrio.netlify.app`) — veja `docs/IPHONE.md`
3. Não precisa de "URI de redirecionamento". Clique em **Criar** e copie o **ID do cliente**
   (termina em `.apps.googleusercontent.com`).

## 5. Conectar no app
O seu Client ID já vem configurado no app (`src/gcal.js` → `DEFAULT_CLIENT_ID`) — não é preciso colar nada.
1. Abra uma página com calendário (ex.: **Planejamento diário**).
2. Na barra do banco de dados, clique em **G Agenda** → **Conectar com Google** → escolha sua conta.
   O Google vai avisar que o app "não foi verificado": clique em **Avançado → Acessar …** (o app é seu, então é seguro).
   Aceite todas as permissões (agenda e "arquivos de configuração do app" no Drive).
3. Escolha a agenda e clique em **↻ Sincronizar agora**. Opcional: marque a sincronização automática a cada 5 minutos.

> **Um banco por agenda.** O ideal é ligar só o banco que é de fato um calendário (ex.: Planejamento diário).
> Se ligar dois bancos à mesma agenda, cada evento fica apenas no banco que o criou ou importou primeiro —
> o painel avisa quando isso acontece. Para desfazer, use **Desvincular este banco da agenda…** no mesmo painel.

## Como a sincronização funciona
| Ação | Resultado |
|---|---|
| Evento existe no Google | vira um item no calendário do app (título + data; eventos com horário mostram a hora) |
| Item com data criado no app | vira um evento de dia inteiro no Google |
| Mudou título/data no app | atualiza o evento (eventos com horário mantêm a hora) |
| Mudou o evento no Google | atualiza o item no app (se os dois mudaram, vale a mudança do app) |
| Item movido para a lixeira no app | o evento é apagado no Google |
| Evento apagado no Google | o item vai para a lixeira do app |

Janela sincronizada: dos 3 meses anteriores até 12 meses à frente.
Cada banco de dados pode ser ligado a uma agenda diferente (ex.: Planejamento diário → agenda principal,
Plano de ação → agenda "Projetos").

## Problemas comuns
| Mensagem | Solução |
|---|---|
| **"Acesso bloqueado… não concluiu o processo de verificação do Google" (Erro 403: access_denied)** | O app está em modo de teste e o seu e-mail não está na lista. Em <https://console.cloud.google.com/auth/audience> → **Usuários de teste** → **Adicionar usuários** → seu Gmail → Salvar. Aguarde ~1 minuto e conecte de novo. |
| **"O Google não verificou este app"** | Normal para app pessoal: clique em **Avançado → Acessar … (não seguro)**. |
| **Erro 400: origin_mismatch / redirect_uri_mismatch** | O endereço que você está usando não está nas "Origens JavaScript autorizadas" do Client ID. Adicione exatamente `https://equilibrio-workspace.vercel.app` (sem barra no final) e/ou `http://localhost:5173`. Pode levar alguns minutos para valer. |
| **A janela de login não abre** | Permita pop-ups para o site (no Brave, desative o Shields para ele se necessário). |

Não é preciso clicar em **"Publicar app"**: para uso pessoal, modo de teste + seu e-mail como usuário de teste é o ideal.

## Limitações
- O login do Google dura cerca de 1 hora; depois disso, clique em **Conectar** de novo (não perde nada).
- Só funciona em `http://localhost` ou em endereço **HTTPS** (exigência do Google).
- Propriedades extras (status, tags, checkbox) ficam só no app; para o Google vão título e data.
