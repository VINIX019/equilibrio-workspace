// Workspace inicial inspirado na estrutura do template "Equilíbrio Produtivo".
// Conteúdo de exemplo próprio.
import { uid, newBlock, newView, opt, todayISO, addDays, GRADIENTS } from './model.js';

const T = (type, html = '', extra = {}) => newBlock(type, { html, ...extra });

export function buildTemplate() {
  const pages = {};
  const now = Date.now();
  let tick = 0;
  const page = (p) => {
    const full = {
      id: uid(), title: '', icon: '', cover: null, parentId: null, blocks: [], favorite: false,
      trashed: false, createdAt: now + tick++, updatedAt: now, ...p,
    };
    pages[full.id] = full;
    return full;
  };
  const db = (p) => page({ isDb: true, ...p });
  const row = (dbPage, title, props = {}, extra = {}) =>
    page({ dbId: dbPage.id, title, props, order: tick, blocks: [T('paragraph')], ...extra });
  const P = (dbPage, name) => dbPage.schema.find((s) => s.name === name);
  const O = (dbPage, name, optName) => P(dbPage, name).options.find((o) => o.name === optName)?.id;
  const today = todayISO();

  // ---------- Home ----------
  const home = page({ title: 'Equilíbrio Produtivo', icon: '🏆', cover: GRADIENTS[0] });

  // ---------- Hábitos ----------
  const habitNames = ['academia', 'acordar cedo', 'água 2L', 'estudos', 'leitura', 'meditação', 'gratidão', 'trabalhar bem', 'sem redes antes das 10h', 'preencher o Equilíbrio'];
  const habits = db({
    title: 'Hábitos atômicos', icon: '✅', parentId: home.id,
    blocks: [T('callout', 'Marque seus hábitos todos os dias. A coluna <b>Progresso</b> calcula sozinha quantos você cumpriu.', { emoji: '🌱' })],
    schema: [
      { id: uid(), name: 'Dia', type: 'title' },
      { id: uid(), name: 'Data', type: 'date' },
      { id: uid(), name: 'Acordei às', type: 'text' },
      { id: uid(), name: 'Horas de celular', type: 'number' },
      { id: uid(), name: 'Humor', type: 'select', options: [opt('produtivo', 'green'), opt('normal', 'gray'), opt('cansado', 'brown'), opt('ansioso', 'orange'), opt('triste', 'blue')] },
      { id: uid(), name: 'Sono', type: 'select', options: [opt('perfeito', 'purple'), opt('muito bom', 'green'), opt('bom', 'blue'), opt('mais ou menos', 'yellow'), opt('ruim', 'red')] },
      { id: uid(), name: 'Água (L)', type: 'number' },
      { id: uid(), name: 'Progresso', type: 'formula', formula: 'checkedCount() / checkboxCount()', format: 'progress' },
      ...habitNames.map((n) => ({ id: uid(), name: n, type: 'checkbox' })),
    ],
  });
  habits.views = [
    { ...newView('table', 'Tabela'), sort: { prop: P(habits, 'Data').id, dir: 'desc' }, calcs: { [P(habits, 'Progresso').id]: 'none' } },
    { ...newView('calendar', 'Calendário'), dateProp: P(habits, 'Data').id },
  ];
  const moods = ['produtivo', 'normal', 'cansado', 'produtivo', 'ansioso'];
  const sleeps = ['muito bom', 'bom', 'mais ou menos', 'perfeito', 'bom'];
  for (let i = 4; i >= 1; i--) {
    const props = {
      [P(habits, 'Data').id]: addDays(today, -i),
      [P(habits, 'Acordei às').id]: ['6:00', '7:30', '6:15', '8:00', '6:45'][i],
      [P(habits, 'Horas de celular').id]: [3, 5, 2, 4, 6][i],
      [P(habits, 'Humor').id]: O(habits, 'Humor', moods[i]),
      [P(habits, 'Sono').id]: O(habits, 'Sono', sleeps[i]),
      [P(habits, 'Água (L)').id]: [2, 1.5, 3, 2.5, 2][i],
    };
    habitNames.forEach((n, k) => { props[P(habits, n).id] = (k + i) % 3 !== 0; });
    row(habits, '✨', props);
  }
  row(habits, '✨', { [P(habits, 'Data').id]: today });

  // ---------- Plano de ação ----------
  const plan = db({
    title: 'Plano de ação', icon: '💡', parentId: home.id,
    blocks: [T('paragraph', 'Transforme metas em projetos. Arraste os cartões entre as colunas.')],
    schema: [
      { id: uid(), name: 'Projeto', type: 'title' },
      { id: uid(), name: 'Status', type: 'status', options: [opt('Começar', 'gray'), opt('Em progresso', 'blue'), opt('Concluídas', 'green')] },
      { id: uid(), name: 'Áreas', type: 'multi_select', options: [opt('Programação', 'purple'), opt('Marketing', 'green'), opt('Estudo', 'blue'), opt('Produtividade', 'yellow'), opt('Saúde', 'red'), opt('Finanças', 'brown'), opt('Hobbies', 'pink')] },
      { id: uid(), name: 'Prazo', type: 'date' },
      { id: uid(), name: 'Prioridade', type: 'select', options: [opt('Alta', 'red'), opt('Média', 'yellow'), opt('Baixa', 'gray')] },
    ],
  });
  plan.views = [
    { ...newView('board', 'Quadro'), groupBy: P(plan, 'Status').id },
    newView('table', 'Tabela'),
    { ...newView('calendar', 'Prazos'), dateProp: P(plan, 'Prazo').id },
  ];
  const ms = (...names) => names.map((n) => O(plan, 'Áreas', n));
  row(plan, 'Montar portfólio pessoal', { [P(plan, 'Status').id]: O(plan, 'Status', 'Começar'), [P(plan, 'Áreas').id]: ms('Programação', 'Marketing'), [P(plan, 'Prioridade').id]: O(plan, 'Prioridade', 'Média'), [P(plan, 'Prazo').id]: addDays(today, 20) }, { icon: '🗂️' });
  row(plan, 'Correr 5 km sem parar', { [P(plan, 'Status').id]: O(plan, 'Status', 'Em progresso'), [P(plan, 'Áreas').id]: ms('Saúde'), [P(plan, 'Prioridade').id]: O(plan, 'Prioridade', 'Alta'), [P(plan, 'Prazo').id]: addDays(today, 30) }, { icon: '🏃' });
  row(plan, 'Curso de inglês – módulo 2', { [P(plan, 'Status').id]: O(plan, 'Status', 'Em progresso'), [P(plan, 'Áreas').id]: ms('Estudo'), [P(plan, 'Prioridade').id]: O(plan, 'Prioridade', 'Média'), [P(plan, 'Prazo').id]: addDays(today, 12) }, { icon: '🎓' });
  row(plan, 'Organizar finanças do mês', { [P(plan, 'Status').id]: O(plan, 'Status', 'Concluídas'), [P(plan, 'Áreas').id]: ms('Finanças', 'Produtividade') }, { icon: '💰' });
  row(plan, 'Criar meu workspace pessoal', { [P(plan, 'Status').id]: O(plan, 'Status', 'Concluídas'), [P(plan, 'Áreas').id]: ms('Produtividade') }, { icon: '🏆' });

  // ---------- Leitura ----------
  const books = db({
    title: 'Lista de leitura', icon: '📖', parentId: home.id,
    schema: [
      { id: uid(), name: 'Nome', type: 'title' },
      { id: uid(), name: 'Tipo', type: 'select', options: [opt('Livro', 'purple'), opt('Artigo', 'blue'), opt('Podcast', 'orange')] },
      { id: uid(), name: 'Status', type: 'status', options: [opt('Quero ler', 'gray'), opt('Em progresso', 'blue'), opt('Lido', 'green')] },
      { id: uid(), name: 'Nota', type: 'rating' },
      { id: uid(), name: 'Gênero', type: 'select', options: [opt('Desenvolvimento pessoal', 'blue'), opt('Negócios', 'brown'), opt('Ficção', 'purple'), opt('História', 'orange'), opt('Ciência', 'green')] },
      { id: uid(), name: 'Autor', type: 'text' },
      { id: uid(), name: 'Terminou', type: 'date' },
      { id: uid(), name: 'Opinião', type: 'text' },
      { id: uid(), name: 'Página atual', type: 'number' },
      { id: uid(), name: 'Total de páginas', type: 'number' },
      { id: uid(), name: 'Progresso', type: 'formula', formula: 'prop("Total de páginas") ? min(prop("Página atual") / prop("Total de páginas"), 1) : 0', format: 'progress' },
    ],
  });
  books.views = [
    { ...newView('table', 'Tabela'), calcs: { [P(books, 'Nome').id]: 'count', [P(books, 'Status').id]: 'pct_filled', [P(books, 'Total de páginas').id]: 'sum' } },
    { ...newView('board', 'Por status'), groupBy: P(books, 'Status').id },
    newView('gallery', 'Estante'),
  ];
  const book = (n, st, nota, gen, autor, atual, total, extra = {}) => row(books, n, {
    [P(books, 'Tipo').id]: O(books, 'Tipo', 'Livro'), [P(books, 'Status').id]: O(books, 'Status', st),
    [P(books, 'Nota').id]: nota, [P(books, 'Gênero').id]: O(books, 'Gênero', gen), [P(books, 'Autor').id]: autor,
    [P(books, 'Página atual').id]: atual, [P(books, 'Total de páginas').id]: total, ...extra,
  }, { cover: GRADIENTS[(tick % 9) + 1] });
  book('Hábitos Atômicos', 'Em progresso', 5, 'Desenvolvimento pessoal', 'James Clear', 110, 320);
  book('Sapiens', 'Em progresso', 5, 'História', 'Yuval Noah Harari', 100, 464);
  book('Essencialismo', 'Lido', 5, 'Desenvolvimento pessoal', 'Greg McKeown', 272, 272, { [P(books, 'Terminou').id]: addDays(today, -60), [P(books, 'Opinião').id]: 'Mudou meu jeito de dizer não.' });
  book('A Revolução dos Bichos', 'Quero ler', 0, 'Ficção', 'George Orwell', 0, 152);
  book('Sprint', 'Lido', 4, 'Negócios', 'Jake Knapp', 320, 320, { [P(books, 'Terminou').id]: addDays(today, -120), [P(books, 'Opinião').id]: 'Ótimo método para testar ideias.' });

  // ---------- Cursos ----------
  const courses = db({
    title: 'Lista de cursos', icon: '🎓', parentId: home.id,
    schema: [
      { id: uid(), name: 'Nome', type: 'title' },
      { id: uid(), name: 'Status', type: 'status', options: [opt('Quero fazer', 'gray'), opt('Em progresso', 'blue'), opt('Concluído', 'green')] },
      { id: uid(), name: 'Nota', type: 'rating' },
      { id: uid(), name: 'Área', type: 'select', options: [opt('Programação', 'orange'), opt('Marketing', 'yellow'), opt('Idiomas', 'blue'), opt('Design', 'pink')] },
      { id: uid(), name: 'Instrutor', type: 'text' },
      { id: uid(), name: 'Plataforma', type: 'select', options: [opt('YouTube', 'red'), opt('Udemy', 'purple'), opt('Alura', 'blue'), opt('Outra', 'gray')] },
      { id: uid(), name: 'Aulas feitas', type: 'number' },
      { id: uid(), name: 'Total de aulas', type: 'number' },
      { id: uid(), name: 'Progresso', type: 'formula', formula: 'prop("Total de aulas") ? min(prop("Aulas feitas") / prop("Total de aulas"), 1) : 0', format: 'progress' },
      { id: uid(), name: 'Link', type: 'url' },
    ],
  });
  courses.views = [
    { ...newView('table', 'Tabela'), calcs: { [P(courses, 'Nome').id]: 'count', [P(courses, 'Status').id]: 'pct_filled' } },
    { ...newView('board', 'Quadro'), groupBy: P(courses, 'Status').id },
  ];
  const course = (n, st, nota, area, inst, plat, feitas, total) => row(courses, n, {
    [P(courses, 'Status').id]: O(courses, 'Status', st), [P(courses, 'Nota').id]: nota, [P(courses, 'Área').id]: O(courses, 'Área', area),
    [P(courses, 'Instrutor').id]: inst, [P(courses, 'Plataforma').id]: O(courses, 'Plataforma', plat),
    [P(courses, 'Aulas feitas').id]: feitas, [P(courses, 'Total de aulas').id]: total,
  });
  course('JavaScript do zero', 'Concluído', 5, 'Programação', '—', 'YouTube', 40, 40);
  course('Fundamentos de Design', 'Em progresso', 4, 'Design', '—', 'Udemy', 12, 30);
  course('Inglês para viagens', 'Quero fazer', 0, 'Idiomas', '—', 'Alura', 0, 24);

  // ---------- Foco ----------
  const focus = page({
    title: 'Foco', icon: '⏳', parentId: home.id,
    blocks: [
      T('h3', 'Timer Pomodoro'),
      T('w-pomodoro'),
      T('toggle', 'Como usar a técnica Pomodoro', {
        open: false,
        children: [
          T('numbered', 'Escolha <b>uma</b> tarefa.'),
          T('numbered', 'Trabalhe 25 minutos sem interrupções.'),
          T('numbered', 'Faça uma pausa curta de 5 minutos.'),
          T('numbered', 'A cada 4 ciclos, faça uma pausa longa de 15 minutos.'),
        ],
      }),
      T('h3', 'Tarefas da sessão'),
      T('todo', 'Desligar notificações'),
      T('todo', 'Deixar água por perto'),
      T('todo', ''),
    ],
  });

  // ---------- Planejamento diário ----------
  const daily = db({
    title: 'Planejamento diário', icon: '☕', parentId: home.id,
    schema: [
      { id: uid(), name: 'Tarefa', type: 'title' },
      { id: uid(), name: 'Data', type: 'date' },
      { id: uid(), name: 'Feito', type: 'checkbox' },
      { id: uid(), name: 'Período', type: 'select', options: [opt('Manhã', 'yellow'), opt('Tarde', 'orange'), opt('Noite', 'blue')] },
    ],
  });
  daily.views = [
    { ...newView('calendar', 'Calendário'), dateProp: P(daily, 'Data').id },
    { ...newView('table', 'Tabela'), sort: { prop: P(daily, 'Data').id, dir: 'asc' }, calcs: { [P(daily, 'Feito').id]: 'pct_checked' } },
  ];
  [['Revisar metas da semana', 0, 'Manhã'], ['Treino', 0, 'Tarde'], ['Ler 20 páginas', 1, 'Noite'], ['Reunião de planejamento', 2, 'Manhã']].forEach(([t, d, per]) =>
    row(daily, t, { [P(daily, 'Data').id]: addDays(today, d), [P(daily, 'Período').id]: O(daily, 'Período', per), [P(daily, 'Feito').id]: false }));

  // ---------- Quadro dos sonhos ----------
  const dreams = db({
    title: 'Quadro dos sonhos', icon: '💭', parentId: home.id,
    blocks: [T('quote', 'Coloque aqui imagens do que você quer conquistar. Abra um cartão e troque a capa por uma foto sua.')],
    schema: [
      { id: uid(), name: 'Sonho', type: 'title' },
      { id: uid(), name: 'Área', type: 'select', options: [opt('Viagem', 'blue'), opt('Carreira', 'purple'), opt('Saúde', 'green'), opt('Família', 'pink'), opt('Bens', 'brown')] },
      { id: uid(), name: 'Conquistado', type: 'checkbox' },
    ],
  });
  dreams.views = [newView('gallery', 'Galeria'), newView('table', 'Tabela')];
  [['Conhecer o Japão', 'Viagem', 4], ['Casa própria', 'Bens', 3], ['Maratona completa', 'Saúde', 5], ['Empresa própria', 'Carreira', 6], ['Viagem em família', 'Família', 1], ['Liberdade financeira', 'Carreira', 9]]
    .forEach(([t, a, g]) => row(dreams, t, { [P(dreams, 'Área').id]: O(dreams, 'Área', a), [P(dreams, 'Conquistado').id]: false }, { cover: GRADIENTS[g] }));

  // ---------- Ikigai ----------
  const ikigai = page({
    title: 'Ikigai', icon: '🔑', parentId: home.id,
    blocks: [
      newBlock('columns', {
        cols: [
          [
            T('callout', '<b>O que é Ikigai?</b><br>Um conceito japonês que pode ser traduzido como "razão de ser" — aquilo que faz você querer levantar da cama. Ele aparece no encontro entre o que você ama, o que faz bem, o que o mundo precisa e pelo que pode ser pago.', { emoji: '🔑' }),
            T('numbered', 'O que você ama? <i>(sua paixão)</i>'),
            T('bullet', 'R: '),
            T('numbered', 'O que o mundo precisa? <i>(sua missão)</i>'),
            T('bullet', 'R: '),
            T('numbered', 'Em que você é bom? <i>(sua vocação)</i>'),
            T('bullet', 'R: '),
            T('numbered', 'Pelo que você pode ser pago? <i>(sua profissão)</i>'),
            T('bullet', 'R: '),
          ],
          [T('w-ikigai')],
        ],
      }),
      T('h3', 'Meu Ikigai'),
      T('paragraph', ''),
    ],
  });

  // ---------- montagem da Home ----------
  const link = (p) => T('page', '', { pageId: p.id });
  home.blocks = [
    newBlock('columns', {
      cols: [
        [T('w-clock'), T('quote', '<i>tire suas metas e planos do papel:<br>faça acontecer!</i>')],
        [T('w-quote'), T('quote', '<i>onde o foco vai, a energia flui;<br>para cada minuto organizando, uma hora é ganha.</i>')],
        [T('callout', '<b>Meu progresso</b>', { emoji: '🏆', color: 'gray' }), link(habits), link(plan), link(books), link(courses), link(focus), link(daily), link(dreams), link(ikigai)],
      ],
    }),
    T('w-year'),
    T('database', '', { dbId: habits.id, viewId: habits.views[0].id }),
    T('database', '', { dbId: daily.id, viewId: daily.views[0].id }),
  ];

  return {
    pages,
    rootOrder: [home.id],
    homeId: home.id,
    settings: { theme: 'dark', sidebar: true, width: 'wide' },
  };
}
