import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

if (process.argv.length !== 3) throw new Error('Использование: node _tools/add-news.mjs новость.json');
const story = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''));
const { date, title, summary, paragraphs } = story;
const hasText = value => typeof value === 'string' && value.trim().length > 0;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hasText(title) ||
    (summary !== undefined && !hasText(summary)) || !Array.isArray(paragraphs) || !paragraphs.length || !paragraphs.every(hasText)) {
  throw new Error('Нужны дата в формате ГГГГ-ММ-ДД, заголовок и массив абзацев.');
}
const day = new Date(date + 'T00:00:00Z');
if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) throw new Error('Некорректная дата.');
const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(day);
const escape = text => text.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const heading = '<h3>' + escape(title) + '</h3>';
const articleParagraphs = paragraphs.map(text => '<p>' + escape(text) + '</p>');
const preview = summary ?? paragraphs[0];
const extra = summary ? articleParagraphs : articleParagraphs.slice(1);
const body = [
  '<time datetime="' + date + '">' + dateLabel + ' ' + date.slice(0, 4) + '</time>',
  heading, '<p>' + escape(preview) + '</p>',
  ...(extra.length ? ['<details class="news-detail"><summary>Подробнее</summary>', ...extra, '</details>'] : [])
].join('\n');

function illustrationTag(illustration) {
  const { file, alt } = illustration ?? {};
  if (!hasText(file) || !/^[\p{L}\p{N}_-][\p{L}\p{N} ._-]*\.(?:png|jpe?g|webp)$/iu.test(file) || !hasText(alt)) {
    throw new Error('Для главной новости нужны illustration.file (имя изображения в assets/news) и illustration.alt (описание).');
  }
  const path = 'assets/news/' + encodeURIComponent(file);
  const bytes = readFileSync(new URL('../' + path, import.meta.url));
  const extension = file.split('.').at(-1).toLowerCase();
  const valid = extension === 'png' ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    : extension === 'webp' ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!valid) throw new Error('Содержимое файла не соответствует формату изображения: ' + file);
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  return '<img class="news-illustration" src="' + path + '?v=' + version + '" alt="' +
    escape(alt).replaceAll('"', '&quot;') + '" loading="lazy" decoding="async">';
}

const homepage = new URL('../index.html', import.meta.url);
const original = readFileSync(homepage, 'utf8');
const html = original.replaceAll('\r\n', '\n');
const slots = /^([ \t]*)<!-- news-slot -->\n([\s\S]*?)^\1<!-- \/news-slot -->/gm;
const entries = Array.from(html.matchAll(slots), ([, , content]) => {
  // Store every story without the two layout columns used only in the featured slot.
  const markup = content.trim().split('\n').map(line => line.trimStart()).join('\n')
    .replace(/^<div>\n([\s\S]*?)\n<\/div>\n<div>\n([\s\S]*)\n<\/div>$/, '$1\n$2');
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
let updated = html.replace(slots, (_, indent) => {
  let lines = latest[index].markup.split('\n');
  if (index === 0) {
    const firstParagraph = lines.findIndex(line => line.startsWith('<p>'));
    if (firstParagraph < 0) throw new Error('У главной новости отсутствует текст.');
    const column = group => ['<div>', ...group.map(line => '  ' + line), '</div>'];
    lines = [...column(lines.slice(0, firstParagraph)), ...column(lines.slice(firstParagraph))];
  }
  index++;
  return ['<!-- news-slot -->', ...lines, '<!-- /news-slot -->'].map(line => indent + line).join('\n');
});
if (latest[0] === entry && (previous !== 0 || story.illustration !== undefined)) {
  const image = illustrationTag(story.illustration);
  const tag = /<img class="news-illustration" [^>]+>/g;
  if (Array.from(updated.matchAll(tag)).length !== 1) throw new Error('Не найдена единственная иллюстрация главной новости.');
  updated = updated.replace(tag, () => image);
}
writeFileSync(homepage, original.includes('\r\n') ? updated.replaceAll('\n', '\r\n') : updated);
