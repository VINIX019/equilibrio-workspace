# Equilíbrio — workspace pessoal

App pessoal no estilo "caderno de blocos + bancos de dados", criado a partir de uma engenharia
reversa **funcional** (clean-room) do Notion e da estrutura do template *Equilíbrio Produtivo*.
Todo o código, visual e conteúdo são originais — nada foi copiado do Notion. A análise está em
[docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md).

## Como abrir
**Versão publicada:** <https://equilibrio-workspace.vercel.app>

- **App no PC:** dê dois cliques em `instalar-no-pc.bat` → atalho na Área de Trabalho e no Menu Iniciar
  ([docs/PC.md](docs/PC.md)).
- **App no iPhone:** Safari → Compartilhar → Adicionar à Tela de Início ([docs/IPHONE.md](docs/IPHONE.md)).

### Desenvolvimento
Requer [Node.js](https://nodejs.org) 18+. Cada `git push` na branch `main` republica o site na Vercel.

- **Windows:** dê dois cliques em `iniciar.bat`.
- **Terminal:**
  ```powershell
  npm install
  ```
  ```powershell
  npm run dev
  ```
  O app abre em <http://localhost:5173>.

## O que tem
- **Editor de blocos**: texto, títulos, listas, tarefas, alternáveis, citação, destaque, código, divisor,
  imagem (colar/arrastar/enviar), colunas, subpáginas e bancos de dados inline.
- **Menu `/`** e atalhos markdown (`#`, `-`, `1.`, `[]`, `>`, `` ``` ``, `---`); barra de formatação ao selecionar texto.
- **Bancos de dados** com propriedades (texto, número, seleção, multi-seleção, status, data, checkbox, URL,
  avaliação em estrelas, fórmula) e visualizações **Tabela, Quadro, Calendário, Galeria e Lista**,
  com filtros, ordenação, cálculos no rodapé e colunas redimensionáveis.
- **Widgets**: relógio, Pomodoro, frase do dia, progresso do ano, diagrama Ikigai.
- **Template pronto**: Hábitos atômicos, Plano de ação, Leitura, Cursos, Foco, Planejamento diário,
  Quadro dos sonhos e Ikigai.
- **Google Agenda**: sincronização nos dois sentidos — veja [docs/GOOGLE_AGENDA.md](docs/GOOGLE_AGENDA.md).
- **Mesmos dados em todos os aparelhos**: sincronização pela pasta privada do app no seu Google Drive
  (☁ Sincronizar aparelhos) — veja [docs/IPHONE.md](docs/IPHONE.md).
- **iPhone/celular**: instalável pela "Tela de Início", funciona offline — veja [docs/IPHONE.md](docs/IPHONE.md).
- Busca (`Ctrl+K`), favoritos, lixeira, tema claro/escuro, exportar página em Markdown, backup/importação em JSON.

## Atalhos
| Atalho | Ação |
|---|---|
| `Ctrl+K` | Buscar |
| `Ctrl+\` | Mostrar/ocultar barra lateral |
| `/` | Menu de blocos |
| `Ctrl+B / I / U` | Negrito / itálico / sublinhado |
| `Shift+Enter` | Quebra de linha no mesmo bloco |
| `Tab` (item de lista) | Coloca dentro do alternável anterior |
| `Esc` | Fecha painel/menus |

## Dados
Tudo é salvo automaticamente no navegador (IndexedDB) deste aparelho. Faça backups em
**Configurações → Exportar backup**.

## Estrutura
```
src/
  model.js            modelo de dados, fórmulas, consultas
  store.js            estado global + salvamento automático
  seed.js             template inicial
  gcal.js             integração com o Google Agenda
  exportMd.js         exportação Markdown
  components/
    editor/           editor de blocos (BlockList, Editable, SlashMenu, FormatBar…)
    db/               bancos de dados (DatabaseView, Views, Cell, PropMenu, GcalPanel)
    PageView, Sidebar, SearchModal, Widgets, Pickers, Popover
public/               manifesto PWA, service worker, ícones
```
