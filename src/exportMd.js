import { stripHtml, propText, queryRows } from './model.js';

const inline = (html = '') => {
  const d = document.createElement('div');
  d.innerHTML = html.replace(/<br\s*\/?>/g, '\n');
  const walk = (n) => {
    if (n.nodeType === 3) return n.textContent;
    const inner = [...n.childNodes].map(walk).join('');
    switch (n.nodeName) {
      case 'B': case 'STRONG': return `**${inner}**`;
      case 'I': case 'EM': return `*${inner}*`;
      case 'S': case 'STRIKE': return `~~${inner}~~`;
      case 'CODE': return `\`${inner}\``;
      case 'A': return `[${inner}](${n.getAttribute('href')})`;
      default: return inner;
    }
  };
  return walk(d);
};

function blocksToMd(blocks, pages, indent = '') {
  let n = 0;
  return blocks.map((b) => {
    n = b.type === 'numbered' ? n + 1 : 0;
    const t = inline(b.html);
    switch (b.type) {
      case 'h1': return `${indent}# ${t}`;
      case 'h2': return `${indent}## ${t}`;
      case 'h3': return `${indent}### ${t}`;
      case 'bullet': return `${indent}- ${t}`;
      case 'numbered': return `${indent}${n}. ${t}`;
      case 'todo': return `${indent}- [${b.checked ? 'x' : ' '}] ${t}`;
      case 'quote': return `${indent}> ${t}`;
      case 'callout': return `${indent}> ${b.emoji || '💡'} ${t}`;
      case 'code': return `${indent}\`\`\`\n${stripHtml(b.html)}\n\`\`\``;
      case 'divider': return `${indent}---`;
      case 'image': return b.src && !b.src.startsWith('data:') ? `${indent}![${b.caption || ''}](${b.src})` : `${indent}[imagem]`;
      case 'toggle': return `${indent}- ${t}\n${blocksToMd(b.children || [], pages, `${indent}  `)}`;
      case 'columns': return b.cols.map((c) => blocksToMd(c, pages, indent)).join('\n\n');
      case 'page': { const p = pages[b.pageId]; return p ? `${indent}📄 ${p.title}` : ''; }
      case 'database': { const p = pages[b.dbId]; return p ? dbToMd(p, pages) : ''; }
      case 'paragraph': return `${indent}${t}`;
      default: return '';
    }
  }).join('\n\n');
}

function dbToMd(db, pages) {
  const rows = queryRows(db, Object.values(pages).filter((p) => p.dbId === db.id && !p.trashed), db.views[0]);
  const head = `| ${db.schema.map((p) => p.name).join(' | ')} |`;
  const sep = `| ${db.schema.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${db.schema.map((p) => propText(r, p, db.schema).replace(/\|/g, '\\|')).join(' | ')} |`).join('\n');
  return `**${db.title}**\n\n${head}\n${sep}\n${body}`;
}

export function pageToMarkdown(page, pages) {
  let md = `# ${page.icon ? `${page.icon} ` : ''}${page.title || 'Sem título'}\n\n`;
  if (page.dbId) {
    const db = pages[page.dbId];
    md += db.schema.filter((p) => p.type !== 'title').map((p) => `- **${p.name}:** ${propText(page, p, db.schema)}`).join('\n') + '\n\n';
  }
  md += blocksToMd(page.blocks || [], pages);
  if (page.isDb) md += `\n\n${dbToMd(page, pages)}`;
  return md;
}

export function download(name, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
