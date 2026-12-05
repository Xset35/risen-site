import { readFileSync, writeFileSync } from 'node:fs';

if (process.argv.length !== 3) throw new Error('Использование: node _tools/add-news.mjs новость.json');
const story = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''));
const { date, title, paragraphs } = story;
const hasText = value => typeof value === 'string' && value.trim().length > 0;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hasText(title) ||
    !Array.isArray(paragraphs) || !paragraphs.length || !paragraphs.every(hasText)) {
  throw new Error('Нужны дата в формате ГГГГ-ММ-ДД, заголовок и массив абзацев.');
}
const day = new Date(date + 'T00:00:00Z');
if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) throw new Error('Некорректная дата.');
const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(day);
const escape = text => text.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const heading = '<h3>' + escape(title) + '</h3>';
const body = [
  '<time datetime="' + date + '">' + dateLabel + ' ' + date.slice(0, 4) + '</time>',
  heading, ...paragraphs.map(text => '<p>' + escape(text) + '</p>')
].join('\n');

const homepage = new URL('../index.html', import.meta.url);
const original = readFileSync(homepage, 'utf8');
const html = original.replaceAll('\r\n', '\n');
const slots = /^([ \t]*)<!-- news-slot -->\n([\s\S]*?)^\1<!-- \/news-slot -->/gm;
const entries = Array.from(html.matchAll(slots), ([, indent, content]) => {
  const markup = content.trimEnd().split('\n').map(line => line.slice(indent.length)).join('\n');
  const stamp = markup.match(/<time datetime="(\d{4}-\d{2}-\d{2})">/);
  if (!stamp) throw new Error('У записи в разделе обновлений отсутствует дата.');
  return { date: stamp[1], markup };
});
const limit = 3;
if (entries.length !== limit) throw new Error('В разделе обновлений должно быть три места для новостей.');
const previous = entries.findIndex(entry => entry.date === date && entry.markup.split('\n').includes(heading));
const entry = { date, markup: body };
if (previous >= 0) entries[previous] = entry;
else entries.unshift(entry);
const latest = entries.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
let index = 0;
const updated = html.replace(slots, (_, indent) => {
  const lines = ['<!-- news-slot -->', ...latest[index++].markup.split('\n'), '<!-- /news-slot -->'];
  return lines.map(line => indent + line).join('\n');
});
writeFileSync(homepage, original.includes('\r\n') ? updated.replaceAll('\n', '\r\n') : updated);
