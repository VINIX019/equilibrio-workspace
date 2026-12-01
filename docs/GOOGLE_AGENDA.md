# Conectar o Equilíbrio ao Google Agenda

A sincronização roda direto no navegador, usando o login oficial do Google (OAuth).
Para isso o Google exige um **Client ID** — é gratuito e você cria uma única vez (≈5 minutos).
O Client ID não é senha: ele só identifica o seu app para o Google.

## 1. Criar o projeto no Google Cloud
1. Acesse <https://console.cloud.google.com/> com a sua conta Google.
2. No topo, clique no seletor de projetos → **Novo projeto** → nome `Equilibrio` → **Criar**.

## 2. Ativar a API do Google Agenda
1. Menu ☰ → **APIs e serviços** → **Biblioteca**.
2. Busque **Google Calendar API** → **Ativar**.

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
1. Abra uma página com calendário (ex.: **Planejamento diário**).
2. Na barra do banco de dados, clique em **G Agenda** → cole o Client ID → **Salvar Client ID**.
3. **Conectar com Google** → escolha sua conta. O Google vai avisar que o app "não foi verificado":
   clique em **Avançado → Acessar Equilíbrio** (o app é seu, então é seguro).
4. Escolha a agenda e clique em **↻ Sincronizar agora**. Opcional: marque a sincronização automática a cada 5 minutos.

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

## Limitações
- O login do Google dura cerca de 1 hora; depois disso, clique em **Conectar** de novo (não perde nada).
- Só funciona em `http://localhost` ou em endereço **HTTPS** (exigência do Google).
- Propriedades extras (status, tags, checkbox) ficam só no app; para o Google vão título e data.
