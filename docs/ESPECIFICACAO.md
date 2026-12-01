# Equilíbrio — Especificação funcional (engenharia reversa "clean-room")

Este documento descreve **o comportamento observável** de um workspace no estilo Notion e do
template público "Equilíbrio Produtivo v4". Nenhum código, CSS, asset ou marca do Notion foi
extraído ou copiado: o app em `src/` é uma implementação original escrita a partir desta especificação.

## 1. Modelo de dados

Tudo é uma **página**. Uma página pode ser:

| Tipo | Campos principais |
|---|---|
| Página comum | `id, title, icon, cover, parentId, blocks[], favorite, trashed` |
| Banco de dados | página + `schema[]` (propriedades) + `views[]` (visualizações) |
| Linha de banco | página + `dbId` + `props{propId: valor}` (abre como página própria) |

### Blocos
Lista ordenada dentro da página. Tipos: parágrafo, título 1/2/3, lista com marcadores, lista
numerada, tarefa (checkbox), alternável (toggle, com filhos), citação, destaque (callout),
divisor, código, imagem, link para página, colunas (2–3 colunas com listas de blocos),
banco de dados inline (referência a um banco + visualização) e widgets.

### Propriedades de banco
`title, text, number, select, multi_select, status, date, checkbox, url, rating (estrelas), formula`.
Fórmulas usam expressões com `prop("Nome")`, `checkedCount()`, `checkboxCount()`, `round(x, casas)`,
`min`, `max`, `se(cond, a, b)` e formatos de exibição: número, porcentagem, barra de progresso, texto.

### Visualizações
`table` (edição inline, cálculos no rodapé), `board` (kanban agrupado por select/status, arrastar
cartões), `calendar` (mês, por propriedade de data), `gallery` (cartões com capa), `list`.
Cada visualização guarda ordenação, filtros, propriedades ocultas e cálculos de rodapé.

## 2. Interações do editor
- `/` abre o menu de comandos (filtrável) para inserir/transformar blocos.
- Atalhos markdown no início do bloco: `# `, `## `, `### `, `- `, `1. `, `[] `, `> `, ` ``` `, `---`.
- `Enter` divide o bloco; `Enter` em item de lista vazio vira parágrafo; `Shift+Enter` quebra linha.
- `Backspace` no início: transforma em parágrafo ou junta com o bloco anterior.
- Setas ↑/↓ nas bordas navegam entre blocos.
- Seleção de texto mostra barra flutuante: negrito, itálico, sublinhado, tachado, código, link, cor.
- Alça `⋮⋮` para arrastar blocos; menu do bloco: excluir, duplicar, transformar, cor.

## 3. Navegação
- Barra lateral com árvore de páginas (aninhadas), favoritos, busca (`Ctrl+K`), lixeira, configurações.
- Capa (gradiente, imagem enviada ou URL) e ícone (emoji) por página.
- Rotas por hash: `#/p/<id>`.

## 4. Template "Equilíbrio Produtivo" (observado)
| Seção | Estrutura |
|---|---|
| Início | colunas: relógio + frase; frase do dia + frase; "Meu progresso" com links; hábitos inline; calendário inline |
| Hábitos atômicos | tabela: Data, Acordei às, Horas de celular, Humor, Sono, Água, ~10 hábitos checkbox, Progresso (fórmula = marcados/total) |
| Plano de ação | quadro: Começar / Em progresso / Concluídas; etiquetas multi-select |
| Lista de leitura | tabela: Tipo, Status, Nota (★), Gênero, Autor, Terminou, Opinião, Página atual, Total, Progresso; rodapé com contagem, % concluídos e soma |
| Lista de cursos | tabela semelhante à de leitura |
| Foco | timer Pomodoro |
| Planejamento diário | calendário mensal |
| Quadro dos sonhos | galeria de imagens |
| Ikigai | explicação + 4 perguntas guiadas |

## 5. Persistência e dados
- Local-first: tudo em IndexedDB do navegador (sem servidor, sem conta).
- Exportar/importar o workspace inteiro em JSON (backup); exportar página como Markdown.

## 6. Integração com Google Agenda
- OAuth 2.0 (Google Identity Services, fluxo de token) + Calendar API v3 via `fetch`, sem servidor.
- Cada banco com propriedade de data pode ser ligado a uma agenda (`db.gcal = { calendarId, dateProp, lastSync, auto }`).
- Linhas guardam `gcal = { id, updated, time, link }`. Sincronização bidirecional; em conflito vence o app.

## 7. Versão mobile (PWA)
- Manifesto, ícones PNG (incl. `apple-touch-icon`), meta tags do iOS e service worker para uso offline.
- Layout de celular: gaveta lateral, botão flutuante "+" (abre o menu de blocos), áreas seguras do notch,
  campos com 16px (evita zoom do Safari), controles visíveis em telas sem hover.
