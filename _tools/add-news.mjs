import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

if (process.argv.length !== 3) throw new Error('Использование: node _tools/add-news.mjs новость.json');
const story = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''));
const { date, title, summary, paragraphs } = story;
const hasText = value => typeof value === 'string' && value.trim().length > 0;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hasText(title) ||
    (summary !== undefined && !hasText(summary)) || !Array.isArray(paragraphs) ||
    !hasText(paragraphs[0]) || !paragraphs.every(p => hasText(p) || hasText(p?.heading))) {
  throw new Error('Нужны дата в формате ГГГГ-ММ-ДД, заголовок и массив абзацев.');
}
const day = new Date(date + 'T00:00:00Z');
if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) throw new Error('Некорректная дата.');
const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(day);
const escape = text => text.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const heading = '<h3>' + escape(title).replace(/\s+/g, ' ') + '</h3>';
const articleParagraphs = paragraphs.map(part => typeof part === 'string'
  ? '<p>' + escape(part) + '</p>'
  : '<h4>' + escape(part.heading) + '</h4>');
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
    throw new Error('Для новой записи нужны illustration.file (имя изображения в assets/news) и illustration.alt (описание).');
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
const limit = 100;
const archive = /<!-- news-archive -->([\s\S]*?)<!-- \/news-archive -->/;
const block = html.match(archive);
if (!block) throw new Error('В index.html отсутствует архив обновлений.');

const article = /<article class="news-feature"(?: hidden)?>([\s\S]*?)<\/article>/g;
if (block[1].replace(article, '').trim()) throw new Error('Проверьте разметку архива обновлений.');
const entries = Array.from(block[1].matchAll(article), ([, markup]) => {
  const stamp = markup.match(/<time datetime="(\d{4}-\d{2}-\d{2})">/);
  const titleTag = markup.match(/<h3>.*?<\/h3>/);
  const image = markup.match(/<img class="news-illustration" [^>]+>/);
  if (!stamp || !titleTag || !image) throw new Error('У записи в архиве отсутствует дата, заголовок или иллюстрация.');
  return { date: stamp[1], heading: titleTag[0], image: image[0], markup };
});

const previous = entries.findIndex(entry => entry.date === date && entry.heading === heading);
const image = previous >= 0 && story.illustration === undefined
  ? entries[previous].image
  : illustrationTag(story.illustration);
const markup = [
  '', '          <div class="news-copy">',
  ...body.split('\n').map(line => '            ' + line),
  '          </div>', '          ' + image, '        '
].join('\n');

const entry = { date, heading, image, markup };
if (previous >= 0) entries[previous] = entry;
else entries.unshift(entry);

// Stable sorting puts new stories first on the same day and keeps edits in place.
const latest = entries.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
const articles = latest.map(({ markup }, index) =>
  '        <article class="news-feature"' + (index ? ' hidden' : '') + '>' + markup + '</article>');
const updated = html.replace(archive, () => [
  '<!-- news-archive -->', ...articles, '        <!-- /news-archive -->'
].join('\n'));
writeFileSync(homepage, original.includes('\r\n') ? updated.replaceAll('\n', '\r\n') : updated);
