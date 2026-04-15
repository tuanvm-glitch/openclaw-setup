#!/usr/bin/env node

/**
 * sync-kb.mjs — Pull FAQ, dev_zone, User Guide to local markdown files
 *
 * Usage:
 *   node scripts/sync-kb.mjs           # sync all
 *   node scripts/sync-kb.mjs --faq     # FAQ only
 *   node scripts/sync-kb.mjs --devzone # dev_zone only
 *   node scripts/sync-kb.mjs --guide   # User Guide only
 *
 * Cron (24h daily):
 *   0 0 * * * cd ~/aov-ai-checkout-upsell/docs/user-guide && node scripts/sync-kb.mjs
 */

import {mkdir, writeFile, rm, readdir, readFile} from 'fs/promises';
import {join, dirname} from 'path';
import {fileURLToPath} from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const KB_DIR = join(__dirname, '..', 'knowledge-base');

// --- Config ---
const NOTION_TOKEN = process.env.NOTION_FAQ_TOKEN || '<SET_NOTION_FAQ_TOKEN_ENV>';
const NOTION_VERSION = '2022-06-28';
const GITBOOK_TOKEN = process.env.GITBOOK_TOKEN || '<SET_GITBOOK_TOKEN_ENV>';

const APPS = {
  cku: {
    name: 'CKU',
    faqDb: '31eb0da449f181309c91f2d74c9903ae',
    devZonePage: '31eb0da449f180848e09f74a3de45f60',
    gitbookSpace: '0YKaWZC9KuI0mFK4a3o9',
  },
  fg: {
    name: 'FG',
    faqDb: '1bbb0da449f1809cbcbcc6b9d1121043',
    devZonePage: '1b6b0da449f1804284f6c7a7fcd8a6d6',
    gitbookSpace: 'Mo81Ak7Ig0Z6bLRmWpSA',
  },
  bu: {
    name: 'BU',
    faqDb: '1bbb0da449f180ab8fb9d007b4d87acb',
    devZonePage: '1b9b0da449f180ddbe81e5ebfdb80df7',
    gitbookSpace: 'UN6SVTvCdvGxor0uCeCx',
  },
  ppu: {
    name: 'PPU',
    faqDb: '1bbb0da449f1807ea92edbfa9b23dba0',
    devZonePage: '1b9b0da449f180fda894d8baf2050796',
    gitbookSpace: 'Pv0ywHoHlAIe1CuVMMGQ',
  },
  cd: {
    name: 'CD',
    faqDb: '1eab0da449f181e5bcbaefc75260f4c2',
    devZonePage: '1fbb0da449f18094a2d5ee98382a085c',
    gitbookSpace: 'IQBYSRYtzyWwfsrWu7cC',
  },
};

const delay = ms => new Promise(r => setTimeout(r, ms));

// --- Notion helpers ---

async function notionFetch(url, options = {}) {
  await delay(350); // rate limit: ~3 req/sec
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${NOTION_TOKEN}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Notion ${res.status}: ${body}`);
  }
  return res.json();
}

async function queryDatabase(dbId) {
  const data = await notionFetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
    method: 'POST',
    body: JSON.stringify({page_size: 100}),
  });
  return data.results || [];
}

async function getBlocks(blockId) {
  const data = await notionFetch(
    `https://api.notion.com/v1/blocks/${blockId}/children?page_size=100`
  );
  return data.results || [];
}

function richText(arr) {
  if (!arr || !Array.isArray(arr)) return '';
  return arr.map(rt => rt.plain_text || '').join('');
}

function getPageTitle(page) {
  for (const prop of Object.values(page.properties || {})) {
    if (prop.type === 'title' && prop.title?.length) return richText(prop.title);
  }
  return '';
}

async function blockToMd(block, depth = 0) {
  const pad = '  '.repeat(depth);
  const t = block.type;
  let out = '';

  if (t === 'paragraph') {
    const txt = richText(block.paragraph?.rich_text);
    if (txt) out = `${pad}${txt}\n\n`;
  } else if (t === 'heading_1') {
    out = `# ${richText(block.heading_1?.rich_text)}\n\n`;
  } else if (t === 'heading_2') {
    out = `## ${richText(block.heading_2?.rich_text)}\n\n`;
  } else if (t === 'heading_3') {
    out = `### ${richText(block.heading_3?.rich_text)}\n\n`;
  } else if (t === 'bulleted_list_item') {
    out = `${pad}- ${richText(block.bulleted_list_item?.rich_text)}\n`;
  } else if (t === 'numbered_list_item') {
    out = `${pad}1. ${richText(block.numbered_list_item?.rich_text)}\n`;
  } else if (t === 'toggle') {
    out = `${pad}**${richText(block.toggle?.rich_text)}**\n`;
  } else if (t === 'callout') {
    out = `${pad}> ${richText(block.callout?.rich_text)}\n\n`;
  } else if (t === 'quote') {
    out = `${pad}> ${richText(block.quote?.rich_text)}\n\n`;
  } else if (t === 'code') {
    out = `\`\`\`\n${richText(block.code?.rich_text)}\n\`\`\`\n\n`;
  } else if (t === 'divider') {
    out = `---\n\n`;
  } else if (t === 'table_row') {
    const cells = (block.table_row?.cells || []).map(c => richText(c));
    out = `| ${cells.join(' | ')} |\n`;
  }
  // image, bookmark, embed — skip (not useful as text)

  // recurse into children (max 3 levels deep)
  if (block.has_children && depth < 3) {
    try {
      const children = await getBlocks(block.id);
      for (const child of children) {
        out += await blockToMd(child, depth + 1);
      }
    } catch {
      // ignore nested fetch errors
    }
  }

  return out;
}

async function pageToMd(pageId) {
  const blocks = await getBlocks(pageId);
  let md = '';
  for (const block of blocks) {
    md += await blockToMd(block);
  }
  return md.trim();
}

// --- GitBook helpers ---

async function gitbookFetch(url) {
  await delay(200);
  const res = await fetch(url, {
    headers: {Authorization: `Bearer ${GITBOOK_TOKEN}`},
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitBook ${res.status}: ${body}`);
  }
  return res.json();
}

function collectLeafPages(node, pages = []) {
  if (node.type === 'document' && node.id) {
    pages.push({id: node.id, title: node.title || '', path: node.path || ''});
  }
  if (node.pages) {
    for (const child of node.pages) collectLeafPages(child, pages);
  }
  return pages;
}

async function getGuidePages(spaceId) {
  const data = await gitbookFetch(`https://api.gitbook.com/v1/spaces/${spaceId}/content`);
  const pages = [];
  for (const p of data.pages || []) collectLeafPages(p, pages);
  return pages;
}

async function getGuidePageMd(spaceId, pageId) {
  const data = await gitbookFetch(
    `https://api.gitbook.com/v1/spaces/${spaceId}/content/page/${pageId}?format=markdown`
  );
  return data.markdown || '';
}

// --- Utilities ---

function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// --- Sync: FAQ ---

async function syncFAQ(appKey) {
  const app = APPS[appKey];
  const dir = join(KB_DIR, 'faq', appKey);
  await rm(dir, {recursive: true, force: true});
  await mkdir(dir, {recursive: true});

  console.log(`  FAQ: querying ${app.name}...`);
  const pages = await queryDatabase(app.faqDb);

  const index = [];
  for (const page of pages) {
    const title = getPageTitle(page);
    if (!title) continue;

    const slug = slugify(title);
    const md = await pageToMd(page.id);
    if (!md) continue;

    const filename = `${slug}.md`;
    await writeFile(join(dir, filename), `# ${title}\n\n${md}\n`, 'utf-8');
    index.push({filename, title});
  }

  console.log(`  FAQ: ${index.length}/${pages.length} pages saved`);
  return index;
}

// --- Sync: Dev_zone ---

async function syncDevZone(appKey) {
  const app = APPS[appKey];
  const dir = join(KB_DIR, 'dev-zone');
  await mkdir(dir, {recursive: true});

  console.log(`  Dev_zone: reading ${app.name}...`);
  const md = await pageToMd(app.devZonePage);

  const filename = `${appKey}.md`;
  if (!md) {
    console.log(`  Dev_zone: ${app.name} empty`);
    await writeFile(join(dir, filename), `# Dev_zone — ${app.name}\n\n(empty)\n`, 'utf-8');
    return null;
  }

  await writeFile(join(dir, filename), `# Dev_zone — ${app.name}\n\n${md}\n`, 'utf-8');
  console.log(`  Dev_zone: ${app.name} saved`);
  return filename;
}

// --- Sync: User Guide ---

async function syncUserGuide(appKey) {
  const app = APPS[appKey];
  const dir = join(KB_DIR, 'user-guide', appKey);
  await rm(dir, {recursive: true, force: true});
  await mkdir(dir, {recursive: true});

  console.log(`  Guide: fetching ${app.name}...`);
  const pages = await getGuidePages(app.gitbookSpace);

  const index = [];
  for (const page of pages) {
    const md = await getGuidePageMd(app.gitbookSpace, page.id);
    if (!md || !md.trim()) continue;

    const slug = slugify(page.path || page.title);
    const filename = `${slug}.md`;
    await writeFile(join(dir, filename), `# ${page.title}\n\n${md}\n`, 'utf-8');
    index.push({filename, title: page.title, path: page.path});
  }

  console.log(`  Guide: ${index.length}/${pages.length} pages saved`);
  return index;
}

// --- Quick Reference (combined file per app) ---

async function buildQuickRef(appKey, faqEntries, guideEntries) {
  const app = APPS[appKey];
  let md = `# ${app.name} — Quick Reference\n\n`;

  // 1. FAQ — full content
  md += `## FAQ\n\n`;
  const faqDir = join(KB_DIR, 'faq', appKey);
  for (const entry of (faqEntries || [])) {
    try {
      const content = await readFile(join(faqDir, entry.filename), 'utf-8');
      md += `${content}\n\n---\n\n`;
    } catch { /* skip */ }
  }
  if (!faqEntries?.length) md += `(Chưa có FAQ)\n\n`;

  // 2. Dev_zone — full content
  md += `## Dev_zone\n\n`;
  try {
    const dzContent = await readFile(join(KB_DIR, 'dev-zone', `${appKey}.md`), 'utf-8');
    md += `${dzContent}\n\n`;
  } catch {
    md += `(Chưa có Dev_zone)\n\n`;
  }

  // 3. User Guide — title index only (content too large)
  md += `## User Guide (danh sách — đọc file cụ thể nếu cần)\n\n`;
  for (const entry of (guideEntries || [])) {
    md += `- \`user-guide/${appKey}/${entry.filename}\` — ${entry.title}\n`;
  }
  if (!guideEntries?.length) md += `(Chưa có User Guide)\n`;

  const filename = `${appKey}-quick-ref.md`;
  await writeFile(join(KB_DIR, filename), md, 'utf-8');
  console.log(`  Quick-ref: ${filename} saved`);
}

// --- Index generation ---

async function writeIndex(faqIndex, guideIndex) {
  let md = `# Knowledge Base Index\n\nLast synced: ${new Date().toISOString()}\n\n`;

  // FAQ
  md += `## FAQ\n\n`;
  for (const appKey of Object.keys(APPS)) {
    const entries = faqIndex[appKey] || [];
    if (!entries.length) continue;
    md += `### ${APPS[appKey].name} (${entries.length})\n`;
    for (const e of entries) {
      md += `- \`faq/${appKey}/${e.filename}\` — ${e.title}\n`;
    }
    md += `\n`;
  }

  // Dev_zone
  md += `## Dev_zone\n\n`;
  for (const appKey of Object.keys(APPS)) {
    md += `- \`dev-zone/${appKey}.md\` — ${APPS[appKey].name}\n`;
  }
  md += `\n`;

  // User Guide
  md += `## User Guide\n\n`;
  for (const appKey of Object.keys(APPS)) {
    const entries = guideIndex[appKey] || [];
    if (!entries.length) continue;
    md += `### ${APPS[appKey].name} (${entries.length})\n`;
    for (const e of entries) {
      md += `- \`user-guide/${appKey}/${e.filename}\` — ${e.title}\n`;
    }
    md += `\n`;
  }

  // Static files
  md += `## Static\n\n`;
  md += `- \`shopify-discount-combinations.md\` — Shopify discount combination rules\n`;

  await writeFile(join(KB_DIR, '_index.md'), md, 'utf-8');
  console.log(`\n📋 Index written: knowledge-base/_index.md`);
}

// --- Main ---

async function main() {
  const args = process.argv.slice(2);
  const all = args.length === 0 || args.includes('--all');
  const doFaq = all || args.includes('--faq');
  const doDz = all || args.includes('--devzone');
  const doGuide = all || args.includes('--guide');

  console.log(`\n🔄 KB Sync — ${new Date().toLocaleString('vi-VN')}\n`);

  const faqIndex = {};
  const guideIndex = {};

  for (const appKey of Object.keys(APPS)) {
    console.log(`[${APPS[appKey].name}]`);

    if (doFaq) faqIndex[appKey] = await syncFAQ(appKey);
    if (doDz) await syncDevZone(appKey);
    if (doGuide) guideIndex[appKey] = await syncUserGuide(appKey);

    console.log('');
  }

  await writeIndex(faqIndex, guideIndex);

  // Build quick-ref per app
  console.log(`\n📦 Building quick-ref files...`);
  for (const appKey of Object.keys(APPS)) {
    await buildQuickRef(appKey, faqIndex[appKey], guideIndex[appKey]);
  }

  // Summary
  const faqTotal = Object.values(faqIndex).reduce((s, a) => s + (a?.length || 0), 0);
  const guideTotal = Object.values(guideIndex).reduce((s, a) => s + (a?.length || 0), 0);
  console.log(`✅ Done! FAQ: ${faqTotal} | Dev_zone: 5 | Guide: ${guideTotal}`);
}

main().catch(err => {
  console.error('❌ Failed:', err.message);
  process.exit(1);
});
