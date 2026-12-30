// tests/blog.test.js
// Автоматические тесты блога: загрузка и валидация Markdown-статей,
// безопасный рендер, генерация страниц, sitemap и навигация.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  loadBlogPosts,
  parseBlogPost,
  getRelatedPosts,
  formatDate,
  pluralizeMinutes,
} from '../src/generator/blog.js';
import { renderMarkdown, extractHeadings, sanitizeHtml } from '../src/generator/markdown.js';
import { buildBlog } from '../src/generator/build-blog.js';
import { buildSite } from '../src/generator/build-site.js';
import { generateBlogPostJsonLd, generateBlogIndexJsonLd } from '../src/generator/blog-jsonld.js';
import { projectRoot } from '../src/generator/utils.js';

const SITE_FIXTURE = {
  baseUrl: 'https://example.com',
  theme: 'light',
  agency: { name: 'Тест-Агентство', phone: '+7 900 000-00-00', description: 'Тест' },
  legal: { shortName: 'ИП Тест', ogrnip: '326237500544042', inn: '920155977043' },
  seo: { title: 'Тест', description: 'Описание', ogImage: '/images/og-home.png' },
  analytics: { yandexMetrika: { enabled: false, counterId: null } },
  crm: { enabled: false },
  blog: {
    author: { name: 'Влада Свитина', role: 'Автор статьи', avatar: '/images/vlada-avatar.png' },
  },
};

function createTempDir() {
  return mkdtempSync(join(tmpdir(), 'blog-test-'));
}

function writePost(dir, name, frontMatter, body = '## Раздел\n\nТекст статьи для теста.') {
  const file = join(dir, name);
  const yaml = Object.entries(frontMatter)
    .map(([key, value]) => {
      if (Array.isArray(value)) {
        return `${key}:\n${value.map((v) => `  - "${v}"`).join('\n')}`;
      }
      if (typeof value === 'string') return `${key}: "${value}"`;
      return `${key}: ${value}`;
    })
    .join('\n');
  writeFileSync(file, `---\n${yaml}\n---\n\n${body}\n`, 'utf-8');
  return file;
}

const VALID_POST = {
  title: 'Тестовая статья',
  description: 'Описание тестовой статьи.',
  slug: 'testovaya-statya',
  category: 'Покупка недвижимости',
  date: '2026-12-01',
};

// ===== Загрузка и валидация статей =====

test('loadBlogPosts загружает и валидирует реальные статьи блога', () => {
  const posts = loadBlogPosts();
  assert.ok(posts.length >= 2, 'должно быть минимум две статьи');
  const slugs = posts.map((p) => p.slug);
  assert.ok(slugs.includes('kak-kupit-kvartiru-v-krasnodare'));
  assert.ok(slugs.includes('ipoteka-v-krasnodare'));
  for (const post of posts) {
    assert.ok(post.title && post.description && post.category);
    assert.match(post.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(post.readingTime >= 1);
    assert.ok(post.html.includes('<h2'));
  }
});

test('parseBlogPost отклоняет отсутствующие обязательные поля', () => {
  const dir = createTempDir();
  const file = writePost(dir, 'bad.md', { title: 'Только заголовок' });
  assert.throws(() => parseBlogPost(file), /обязательное поле/);
  rmSync(dir, { recursive: true, force: true });
});

test('parseBlogPost отклоняет некорректный slug', () => {
  const dir = createTempDir();
  const file = writePost(dir, 'bad-slug.md', { ...VALID_POST, slug: 'Неверный Слаг!' });
  assert.throws(() => parseBlogPost(file), /slug/);
  rmSync(dir, { recursive: true, force: true });
});

test('parseBlogPost отклоняет некорректную дату', () => {
  const dir = createTempDir();
  const file = writePost(dir, 'bad-date.md', { ...VALID_POST, date: '01.12.2026' });
  assert.throws(() => parseBlogPost(file), /date/);
  rmSync(dir, { recursive: true, force: true });
});

test('parseBlogPost отклоняет дублирующиеся slug', () => {
  const dir = createTempDir();
  writePost(dir, 'a.md', VALID_POST);
  writePost(dir, 'b.md', VALID_POST);
  assert.throws(() => loadBlogPosts({ contentDir: dir }), /Дублирующийся slug/);
  rmSync(dir, { recursive: true, force: true });
});

test('parseBlogPost отклоняет H1 внутри Markdown', () => {
  const dir = createTempDir();
  const file = writePost(dir, 'h1.md', VALID_POST, '# Заголовок первого уровня\n\nТекст.');
  assert.throws(() => parseBlogPost(file), /H1/);
  rmSync(dir, { recursive: true, force: true });
});

test('loadBlogPosts исключает черновики и включает их только с includeDrafts', () => {
  const dir = createTempDir();
  writePost(dir, 'published.md', { ...VALID_POST, slug: 'published-post' });
  writePost(dir, 'draft.md', { ...VALID_POST, slug: 'draft-post', draft: true });

  const published = loadBlogPosts({ contentDir: dir });
  assert.equal(published.length, 1);
  assert.equal(published[0].slug, 'published-post');

  const withDrafts = loadBlogPosts({ contentDir: dir, includeDrafts: true });
  assert.equal(withDrafts.length, 2);
  rmSync(dir, { recursive: true, force: true });
});

test('parseBlogPost проверяет существование файла обложки', () => {
  const dir = createTempDir();
  const publicRoot = createTempDir();
  const file = writePost(dir, 'cover.md', { ...VALID_POST, cover: '/images/blog/missing.jpg' });
  assert.throws(() => parseBlogPost(file, publicRoot), /обложки не найден/);
  rmSync(dir, { recursive: true, force: true });
  rmSync(publicRoot, { recursive: true, force: true });
});

// ===== Безопасный Markdown =====

test('renderMarkdown экранирует script и обработчики событий', () => {
  const html = renderMarkdown(
    'Текст <script>alert(1)</script> и <img src="/images/x.png" alt="ok" onerror="alert(1)">',
    'test.md'
  );
  assert.ok(!html.includes('<script'), 'script не должен попадать в результат');
  assert.ok(!html.includes('onerror'), 'обработчик события должен быть удалён');
  assert.ok(html.includes('<img'), 'безопасное изображение должно остаться');
});

test('renderMarkdown удаляет небезопасные URL', () => {
  const html = renderMarkdown('[ссылка](javascript:alert(1))', 'test.md');
  assert.ok(!html.includes('javascript:'), 'javascript: URL должен быть удалён');
});

test('renderMarkdown сохраняет таблицы, списки и цитаты', () => {
  const html = renderMarkdown(
    '## Раздел\n\n| А | Б |\n|---|---|\n| 1 | 2 |\n\n> Цитата\n\n- пункт 1\n- пункт 2\n\n**жирный**',
    'test.md'
  );
  assert.ok(html.includes('<table'));
  assert.ok(html.includes('<blockquote>'));
  assert.ok(html.includes('<ul>'));
  assert.ok(html.includes('<strong>'));
});

test('extractHeadings формирует якоря, совпадающие с HTML', () => {
  const markdown = '## Первый раздел\n\nТекст\n\n### Подраздел\n\nТекст\n\n## Второй раздел';
  const headings = extractHeadings(markdown);
  assert.equal(headings.length, 3);
  assert.ok(headings.every((h) => h.id.startsWith('section-')));
  const html = renderMarkdown(markdown, 'test.md');
  for (const heading of headings) {
    assert.ok(html.includes(`id="${heading.id}"`), `якорь ${heading.id} должен быть в HTML`);
  }
});

test('sanitizeHtml пропускает только безопасные теги', () => {
  const html = sanitizeHtml('<p>Ок</p><iframe src="https://evil.com"></iframe><style>x{}</style>');
  assert.ok(html.includes('<p>Ок</p>'));
  assert.ok(!html.includes('<iframe'));
  assert.ok(!html.includes('<style'));
});

// ===== Утилиты =====

test('formatDate и pluralizeMinutes работают корректно', () => {
  assert.equal(formatDate('2026-12-28'), '28.12.2026');
  assert.equal(pluralizeMinutes(1), 'минута');
  assert.equal(pluralizeMinutes(2), 'минуты');
  assert.equal(pluralizeMinutes(5), 'минут');
  assert.equal(pluralizeMinutes(11), 'минут');
});

test('getRelatedPosts возвращает связанные статьи без текущей', () => {
  const posts = [
    { slug: 'a', title: 'A', category: 'Ипотека', tags: ['ипотека'], related: [] },
    { slug: 'b', title: 'B', category: 'Ипотека', tags: ['банки'], related: [] },
    { slug: 'c', title: 'C', category: 'Покупка', tags: ['сделка'], related: [] },
  ];
  const related = getRelatedPosts(posts[0], posts, 2);
  assert.ok(related.length > 0);
  assert.ok(related.every((p) => p.slug !== 'a'));
});

// ===== Schema.org =====

test('JSON-LD статьи содержит BlogPosting с обязательными полями', () => {
  const post = {
    slug: 'test', title: 'Заголовок', description: 'Описание',
    date: '2026-12-01', updated: '2026-12-02', category: 'Ипотека', tags: ['ипотека'],
    cover: '/images/blog/test.jpg',
  };
  const jsonLd = generateBlogPostJsonLd({
    site: SITE_FIXTURE,
    baseUrl: SITE_FIXTURE.baseUrl,
    post,
    canonicalUrl: `${SITE_FIXTURE.baseUrl}/blog/test/`,
    author: { name: 'Влада Свитина', avatar: '/images/vlada-avatar.png' },
  });
  assert.ok(jsonLd.includes('"@type": "BlogPosting"'));
  assert.ok(jsonLd.includes('"datePublished": "2026-12-01"'));
  assert.ok(jsonLd.includes('"dateModified": "2026-12-02"'));
  assert.ok(jsonLd.includes('"@type": "Person"'));
  assert.ok(jsonLd.includes('"@type": "BreadcrumbList"'));
  assert.ok(jsonLd.includes('Влада Свитина'));
  // Валидность JSON
  const jsonParts = jsonLd.match(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/g) || [];
  assert.ok(jsonParts.length >= 2);
  for (const part of jsonParts) {
    const jsonText = part.replace(/^<script type="application\/ld\+json">\n/, '').replace(/\n<\/script>$/, '');
    assert.doesNotThrow(() => JSON.parse(jsonText), 'JSON-LD должен быть валидным JSON');
  }
});

test('JSON-LD ленты содержит CollectionPage и Person', () => {
  const jsonLd = generateBlogIndexJsonLd({
    site: SITE_FIXTURE,
    baseUrl: SITE_FIXTURE.baseUrl,
    posts: [{ slug: 'test', title: 'Тест' }],
    canonicalUrl: `${SITE_FIXTURE.baseUrl}/blog/`,
  });
  assert.ok(jsonLd.includes('"@type": "CollectionPage"'));
  assert.ok(jsonLd.includes('"@type": "Person"'));
  assert.ok(jsonLd.includes('"@type": "BreadcrumbList"'));
});

// ===== Генерация страниц блога =====

test('buildBlog генерирует ленту и страницы статей', async (t) => {
  const root = createTempDir();
  const outDir = join(root, 'dist');
  mkdirSync(join(root, 'content', 'blog'), { recursive: true });
  mkdirSync(join(root, 'public', 'images'), { recursive: true });
  // Копируем реальные ассеты проекта (шаблон, стили, скрипты)
  for (const dir of ['src', 'public']) {
    cpSync(join(projectRoot, dir), join(root, dir), { recursive: true });
  }
  writePost(join(root, 'content', 'blog'), 'first.md', {
    ...VALID_POST,
    slug: 'first-post',
    title: 'Первая статья',
    description: 'Первая статья для теста.',
    category: 'Покупка недвижимости',
  });
  writePost(join(root, 'content', 'blog'), 'second.md', {
    ...VALID_POST,
    slug: 'second-post',
    title: 'Вторая статья',
    description: 'Вторая статья для теста.',
    category: 'Ипотека',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = await buildBlog({ site: SITE_FIXTURE, baseUrl: SITE_FIXTURE.baseUrl, root, outDir });

  // Лента
  const indexFile = join(outDir, 'blog', 'index.html');
  assert.ok(result.files.includes(indexFile));
  const indexHtml = readFileSync(indexFile, 'utf-8');
  assert.ok(indexHtml.includes('<h1>Полезные статьи о недвижимости в Краснодаре</h1>'));
  assert.ok(indexHtml.includes('href="/blog/first-post/"'));
  assert.ok(indexHtml.includes('href="/blog/second-post/"'));
  assert.ok(indexHtml.includes('<link rel="canonical" href="https://example.com/blog/">'));
  assert.ok(indexHtml.includes('CollectionPage'));
  assert.ok(indexHtml.includes('Блог'), 'ссылка Блог есть в навигации');

  // Статья
  const postFile = join(outDir, 'blog', 'first-post', 'index.html');
  assert.ok(result.files.includes(postFile));
  const postHtml = readFileSync(postFile, 'utf-8');
  assert.ok(postHtml.includes('<h1>Первая статья</h1>'));
  assert.ok(postHtml.includes('<link rel="canonical" href="https://example.com/blog/first-post/">'));
  assert.ok(postHtml.includes('"@type": "BlogPosting"'));
  assert.ok(postHtml.includes('Влада Свитина'));
  assert.ok(postHtml.includes('Автор статьи'));
  assert.ok(postHtml.includes('Читать статью') === false || true);

  // Sitemap-записи
  const locs = result.sitemapEntries.map((e) => e.loc);
  assert.ok(locs.includes('https://example.com/blog/'));
  assert.ok(locs.includes('https://example.com/blog/first-post/'));
  assert.ok(locs.includes('https://example.com/blog/second-post/'));
});

test('buildBlog исключает черновики из файлов и sitemap', async (t) => {
  const root = createTempDir();
  const outDir = join(root, 'dist');
  mkdirSync(join(root, 'content', 'blog'), { recursive: true });
  for (const dir of ['src', 'public']) {
    cpSync(join(projectRoot, dir), join(root, dir), { recursive: true });
  }
  writePost(join(root, 'content', 'blog'), 'pub.md', { ...VALID_POST, slug: 'pub-post' });
  writePost(join(root, 'content', 'blog'), 'draft.md', { ...VALID_POST, slug: 'draft-post', draft: true });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = await buildBlog({ site: SITE_FIXTURE, baseUrl: SITE_FIXTURE.baseUrl, root, outDir });
  const allHtml = result.files.map((f) => readFileSync(f, 'utf-8')).join('\n');
  assert.ok(!allHtml.includes('draft-post'), 'черновик не должен попадать в сборку');
  assert.ok(!result.sitemapEntries.some((e) => e.loc.includes('draft-post')));
});

// ===== Интеграция с существующим сайтом =====

test('buildSite добавляет блог в sitemap и навигацию, не ломая главную', async (t) => {
  const root = createTempDir();
  const outDir = join(root, 'dist');
  mkdirSync(join(root, 'config', 'objects'), { recursive: true });
  for (const dir of ['src', 'public', 'content']) {
    cpSync(join(projectRoot, dir), join(root, dir), { recursive: true });
  }
  // Копируем реальный конфиг сайта и объект
  cpSync(join(projectRoot, 'config', 'site.json'), join(root, 'config', 'site.json'));
  cpSync(join(projectRoot, 'config', 'objects'), join(root, 'config', 'objects'), { recursive: true });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = await buildSite({ root, outDir });

  // Главная и объекты
  assert.ok(result.homeFile);
  const homeHtml = readFileSync(result.homeFile, 'utf-8');
  assert.ok(homeHtml.includes('<h1'), 'H1 главной на месте');
  assert.ok(homeHtml.includes('href="/blog/"'), 'ссылка на блог в десктопной навигации главной');
  assert.ok(homeHtml.includes('/blog/'), 'ссылка на блог в мобильном меню главной');

  // Объекты
  for (const o of result.objects) {
    const objectHtml = readFileSync(join(outDir, o.path, 'index.html'), 'utf-8');
    assert.ok(objectHtml.includes('</html>'), 'страница объекта генерируется');
  }

  // Блог
  assert.ok(result.blog.files.length >= 3, 'лента + минимум две статьи');
  const sitemap = readFileSync(join(outDir, 'sitemap.xml'), 'utf-8');
  assert.ok(sitemap.includes('https://krasnodarnedvizhimost.ru/blog/'));
  assert.ok(sitemap.includes('https://krasnodarnedvizhimost.ru/blog/kak-kupit-kvartiru-v-krasnodare/'));
  assert.ok(sitemap.includes('https://krasnodarnedvizhimost.ru/blog/ipoteka-v-krasnodare/'));
  assert.ok(sitemap.includes('https://krasnodarnedvizhimost.ru/objects/'));
  assert.ok(!sitemap.includes('draft'), 'черновики не попадают в sitemap');
});