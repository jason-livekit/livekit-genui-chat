// Turns the single-file Vite build into an artifact page: claude.ai wraps the
// page in its own <!doctype>/<html>/<head>/<body>, so we publish only the parts
// that go inside: title, font links, styles, scripts and body content.
import { readFileSync, writeFileSync } from 'node:fs';

// usage: node scripts/artifact-page.mjs [built.html] [out.html]
const [src = 'dist-artifact/index.html', out = 'dist-artifact/page.html'] = process.argv.slice(2);
const html = readFileSync(src, 'utf8');
const head = html.slice(html.indexOf('<head>') + 6, html.indexOf('</head>'));
const body = html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));

const title = head.match(/<title>[\s\S]*?<\/title>/)[0];
// only real <link> tags: those before the first inline block (the bundle's text can contain "<link")
const firstBlock = head.search(/<(style|script)\b/);
const links = head.slice(0, firstBlock < 0 ? undefined : firstBlock).match(/<link[^>]+>/g) ?? [];
const blocks = head.match(/<(style|script)\b[\s\S]*?<\/\1>/g) ?? [];

const page = [title, ...links, ...blocks.filter((b) => b.startsWith('<style')), body.trim(), ...blocks.filter((b) => b.startsWith('<script'))].join('\n');
writeFileSync(out, page);
console.log(`${out}  ${(page.length / 1024).toFixed(0)} KB`);
