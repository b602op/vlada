// src/generator/blog.js
// Загрузка, валидация и рендеринг Markdown-статей блога.
//
// Статьи хранятся в content/blog/*.md с YAML front matter.
// Черновики (draft: true) не попадают в публичную сборку и sitemap.

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import matter from 'gray-matter';

import { escapeHtml, projectRoot } from './utils.js';
import { renderMarkdown, extractHeadings, calculateReadingTime } from './markdown.js';

const REQUIRED_FIELDS = ['title', 'description', 'slug', 'category', 'date'];
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const BLOG_DEFAULTS = {
  title: 'Блог о недвижимости в Краснодаре',
  description: 'Статьи о покупке и продаже недвижимости, ипотеке, новостройках и рынке недвижимости Краснодара.',
};

function fail(sourcePath, message) {
  throw new Error(`Ошибка в файле ${basename(sourcePath)}: ${message}`);
}

function readStringField(data, field, sourcePath) {
  const value = data[field];
  if (typeof value !== 'string' || value.trim() === '') {
    fail(sourcePath, `обязательное поле "${field}" отсутствует или пустое`);
  }
  return value.trim();
}

function parseDate(value, field, sourcePath) {
  if (!DATE_PATTERN.test(value)) {
    fail(sourcePath, `поле "${field}" должно быть в формате ГГГГ-ММ-ДД, получено: ${value}`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    fail(sourcePath, `поле "${field}" содержит некорректную дату: ${value}`);
  }
  return value;
}

/**
 * Приводит произвольное значение к массиву строк (для tags, related).
 */
function toStringArray(value) {
  if (value === null || value === undefined) return [];
  const list = Array.isArray(value) ? value : [value];
  return list
    .map((item) => String(item).trim())
    .filter(Boolean);
}

/**
 * Разбирает один Markdown-файл статьи.
 *
 * @param {string} filePath путь к .md файлу
 * @param {string} publicRoot корень публичных файлов (public/)
 * @returns {object} нормализованные данные статьи
 */
export function parseBlogPost(filePath, publicRoot = resolve(projectRoot, 'public')) {
  const sourcePath = filePath;
  if (!existsSync(filePath)) {
    throw new Error(`Файл статьи не найден: ${filePath}`);
  }

  const raw = readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
  let parsed;
  try {
    parsed = matter(raw);
  } catch (error) {
    fail(sourcePath, `некорректный front matter (${error.message})`);
  }

  const data = parsed.data || {};
  for (const field of REQUIRED_FIELDS) {
    if (data[field] === undefined || data[field] === null || String(data[field]).trim() === '') {
      fail(sourcePath, `обязательное поле "${field}" отсутствует`);
    }
  }

  const title = readStringField(data, 'title', sourcePath);
  const description = readStringField(data, 'description', sourcePath);
  const category = readStringField(data, 'category', sourcePath);
  const slug = readStringField(data, 'slug', sourcePath);
  const date = parseDate(String(data.date), 'date', sourcePath);

  if (!SLUG_PATTERN.test(slug)) {
    fail(sourcePath, `slug должен состоять из строчных латинских букв, цифр и дефисов: ${slug}`);
  }

  const updatedRaw = data.updated === undefined || data.updated === null ? '' : String(data.updated).trim();
  const updated = updatedRaw ? parseDate(updatedRaw, 'updated', sourcePath) : date;
  if (updated < date) {
    fail(sourcePath, 'дата updated не может быть раньше даты date');
  }

  const draft = data.draft === true;

  const cover = typeof data.cover === 'string' && data.cover.trim() ? data.cover.trim() : '';
  if (cover) {
    if (!cover.startsWith('/images/')) {
      fail(sourcePath, 'cover должен быть путём внутри /images/');
    }
    if (!existsSync(join(publicRoot, cover.replace(/^\//, '')))) {
      fail(sourcePath, `файл обложки не найден: ${cover}`);
    }
  }

  const seoTitle = typeof data.seoTitle === 'string' && data.seoTitle.trim() ? data.seoTitle.trim() : title;
  const seoDescription = typeof data.seoDescription === 'string' && data.seoDescription.trim()
    ? data.seoDescription.trim()
    : description;
  const ogImage = typeof data.ogImage === 'string' && data.ogImage.trim() ? data.ogImage.trim() : cover;

  const content = parsed.content.trim();
  if (!content) {
    fail(sourcePath, 'тело статьи пустое');
  }

  const headings = extractHeadings(content);
  const html = renderMarkdown(content, basename(filePath));

  return {
    slug,
    title,
    description,
    category,
    tags: toStringArray(data.tags),
    date,
    updated,
    draft,
    cover,
    coverAlt: typeof data.coverAlt === 'string' ? data.coverAlt.trim() : '',
    seoTitle,
    seoDescription,
    ogImage,
    related: toStringArray(data.related),
    author: typeof data.author === 'string' && data.author.trim() ? data.author.trim() : null,
    headings,
    html,
    readingTime: calculateReadingTime(content),
    sourcePath,
  };
}

/**
 * Загружает все статьи блога. Черновики включаются только при includeDrafts.
 *
 * @param {object} [options]
 * @param {string} [options.contentDir] каталог с .md файлами
 * @param {string} [options.publicRoot] корень public/ для проверки изображений
 * @param {boolean} [options.includeDrafts] включать ли черновики (для тестов)
 * @returns {object[]} опубликованные статьи, отсортированные по дате убыв.
 */
export function loadBlogPosts(options = {}) {
  const contentDir = options.contentDir || resolve(projectRoot, 'content', 'blog');
  const publicRoot = options.publicRoot || resolve(projectRoot, 'public');
  const includeDrafts = options.includeDrafts === true;

  if (!existsSync(contentDir)) return [];

  const files = readdirSync(contentDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => join(contentDir, entry.name))
    .sort();

  const posts = files.map((file) => parseBlogPost(file, publicRoot));

  // Уникальность slug
  const seen = new Map();
  for (const post of posts) {
    if (seen.has(post.slug)) {
      throw new Error(
        `Дублирующийся slug "${post.slug}": ${basename(seen.get(post.slug))} и ${basename(post.sourcePath)}`
      );
    }
    seen.set(post.slug, post.sourcePath);
  }

  const published = includeDrafts ? posts : posts.filter((post) => !post.draft);

  // Сортировка: новые сверху; при равных датах — по заголовку для стабильности
  published.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.title.localeCompare(b.title, 'ru');
  });

  return published;
}

/**
 * Связанные статьи: явные из front matter (related), затем по тегам и категории.
 * Возвращает максимум limit статей, исключая текущую.
 */
export function getRelatedPosts(post, allPosts, limit = 3) {
  const others = allPosts.filter((item) => item.slug !== post.slug);
  const bySlug = new Map(others.map((item) => [item.slug, item]));

  const result = [];
  const push = (item) => {
    if (item && !result.some((existing) => existing.slug === item.slug)) {
      result.push(item);
    }
  };

  for (const slug of post.related) push(bySlug.get(slug));
  if (result.length < limit) {
    for (const item of others) {
      if (result.length >= limit) break;
      const sharesTag = item.tags.some((tag) => post.tags.includes(tag));
      if (sharesTag || item.category === post.category) push(item);
    }
  }
  if (result.length < limit) {
    for (const item of others) {
      if (result.length >= limit) break;
      push(item);
    }
  }
  return result.slice(0, limit);
}

/**
 * Форматирует дату для вывода: 28.12.2026
 */
export function formatDate(isoDate) {
  const [year, month, day] = isoDate.split('-');
  return `${day}.${month}.${year}`;
}

/**
 * Склонение минут: 1 минута / 2 минуты / 5 минут
 */
export function pluralizeMinutes(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'минута';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'минуты';
  return 'минут';
}

export { escapeHtml };