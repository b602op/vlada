// src/generator/build-blog.js
// Генерация страниц блога: лента /blog/ и отдельные HTML-страницы статей.
// Модуль изолирован: не изменяет генерацию главной, объектов, CRM и аналитики.

import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { escapeHtml, minifyCss, minifyJs, projectRoot } from './utils.js';
import { collectAssets } from './build.js';
import { loadBlogPosts, getRelatedPosts, formatDate } from './blog.js';
import {
  renderBlogCard, renderCategoryNav, renderBlogCta,
  renderTableOfContents, renderAuthorBlock, renderRelatedPosts, renderBreadcrumbs,
} from '../sections/blog.js';
import {
  generateBlogIndexJsonLd, generateBlogPostJsonLd,
} from './blog-jsonld.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const POSTS_PER_PAGE = 10;

function writeSafe(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, 'utf-8');
}

function fillTemplate(template, vars) {
  return template.replace(/{{([A-Z_]+)}}/g, (_, key) => (key in vars ? String(vars[key]) : ''));
}

/**
 * Готовит общие для блога ассеты: CSS и минифицированный JS.
 */
async function collectBlogAssets(root, site) {
  const theme = site.theme || 'light';
  const css = minifyCss(collectAssets([
    'src/styles/base.css',
    `src/styles/themes/${theme}.css`,
    'src/styles/sections/blog.css',
  ], root, 'CSS'));

  let js = collectAssets(['src/scripts/main.js', 'src/scripts/analytics.js'], root, 'JS');

  const analytics = site.analytics?.yandexMetrika || {};
  const analyticsConfig = analytics.enabled && analytics.counterId
    ? { enabled: true, counterId: analytics.counterId }
    : { enabled: false };
  js = `window.__ANALYTICS_CONFIG__ = ${JSON.stringify(analyticsConfig).replace(/</g, '\\u003c')};\n` + js;
  js = `window.__CRM_CONFIG__ = ${JSON.stringify({ enabled: false }).replace(/</g, '\\u003c')};\n` + js;
  js = await minifyJs(js);

  const faviconPath = resolve(root, 'public/favicon.svg');
  const favicon = existsSync(faviconPath)
    ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">'
    : '';

  return { css, js, favicon };
}

function authorInfo(site) {
  const author = site.blog?.author || {};
  return {
    name: author.name || 'Влада Свитина',
    role: author.role || 'Автор статьи',
    avatar: author.avatar || '/images/vlada-avatar.png',
  };
}

function metaTags({ title, description, canonicalUrl, ogImage, ogType, robots }) {
  const ogImageFull = ogImage
    ? (ogImage.startsWith('http') ? ogImage : new URL(ogImage, canonicalUrl).href)
    : '';
  const twitterCards = [
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    ogImageFull ? `<meta name="twitter:image" content="${escapeHtml(ogImageFull)}">` : '',
  ].filter(Boolean).join('\n');

  return {
    TITLE: escapeHtml(title),
    DESCRIPTION: escapeHtml(description),
    CANONICAL_URL: escapeHtml(canonicalUrl),
    OG_TYPE: ogType || 'website',
    OG_TITLE: escapeHtml(title),
    OG_DESCRIPTION: escapeHtml(description),
    OG_IMAGE: escapeHtml(ogImageFull),
    ROBOTS: escapeHtml(robots || 'index, follow'),
    TWITTER_CARDS: twitterCards,
  };
}

function metrikaScript(counterId) {
  return `<script type="text/javascript">
  (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
  m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
  (window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");
  ym(${parseInt(counterId, 10)}, "init", {clickmap:true, trackLinks:true, accurateTrackBounce:true, webvisor:true});
  <\/script>`;
}

/**
 * Собирает ленту /blog/ (с пагинацией при необходимости).
 *
 * @returns {{ files: string[], sitemapEntries: object[] }}
 */
export async function buildBlogIndex({ site, baseUrl, root, outDir }) {
  const posts = loadBlogPosts({
    contentDir: resolve(root, 'content', 'blog'),
    publicRoot: resolve(root, 'public'),
  });

  const assets = await collectBlogAssets(root, site);
  const template = readFileSync(join(__dirname, '..', 'templates', 'blog.html'), 'utf-8');
  const author = authorInfo(site);
  const analytics = site.analytics?.yandexMetrika || {};
  const analyticsScript = analytics.enabled && analytics.counterId
    ? metrikaScript(analytics.counterId)
    : '';

  const totalPages = Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE));
  const files = [];
  const sitemapEntries = [];

  for (let page = 1; page <= totalPages; page++) {
    const pagePosts = posts.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);
    const path = page === 1 ? '/blog/' : `/blog/page/${page}/`;
    const canonicalUrl = `${baseUrl}${path}`;

    const cards = pagePosts.map((post) => renderBlogCard(post, author)).join('\n');
    const categoryNav = renderCategoryNav(posts);

    const pagination = totalPages > 1
      ? `<nav class="blog-pagination" aria-label="Страницы блога">
  ${page > 1 ? `<a class="btn btn-outline" href="${page === 2 ? '/blog/' : `/blog/page/${page - 1}/`}">Назад</a>` : ''}
  ${page < totalPages ? `<a class="btn btn-outline" href="/blog/page/${page + 1}/">Вперёд</a>` : ''}
</nav>`
      : '';

    const content = `<div class="blog-index container">
  <header class="blog-index__header">
    <h1>Полезные статьи о недвижимости в Краснодаре</h1>
    <p class="blog-index__lead">Разбираем покупку и продажу недвижимости, ипотеку, новостройки и вторичное жильё без воды и навязчивых продаж. Практичные инструкции для тех, кто принимает решение об ипотеке или переезде в Краснодар.</p>
  </header>
  ${categoryNav}
  <div class="blog-feed">
${cards}
  </div>
  ${pagination}
</div>
${renderBlogCta(site)}`;

    const meta = metaTags({
      title: page === 1
        ? 'Блог о недвижимости в Краснодаре — статьи для покупателей'
        : `Блог о недвижимости в Краснодаре — статьи (страница ${page})`,
      description: 'Статьи о покупке и продаже недвижимости, ипотеке, новостройках и рынке недвижимости Краснодара: инструкции, разборы документов и практические советы.',
      canonicalUrl,
      ogImage: site.seo?.ogImage || '',
      ogType: 'website',
    });

    const jsonLd = generateBlogIndexJsonLd({ site, baseUrl, posts, canonicalUrl });

    const output = fillTemplate(template, {
      ...meta,
      THEME: site.theme || 'light',
      FAVICON: assets.favicon,
      CSS: assets.css,
      SCRIPT: assets.js,
      CONTENT: content,
      YEAR: new Date().getFullYear(),
      FOOTER_TEXT: escapeHtml(site.legal ? `${site.legal.shortName}, ОГРНИП ${site.legal.ogrnip}, ИНН ${site.legal.inn}` : site.agency.name),
      ANALYTICS_SCRIPT: analyticsScript,
      JSON_LD: jsonLd,
    });

    const outFile = join(outDir, 'blog', page === 1 ? 'index.html' : `page/${page}/index.html`);
    writeSafe(outFile, output);
    files.push(outFile);
    sitemapEntries.push({ loc: canonicalUrl, priority: '0.7' });
  }

  return { files, sitemapEntries, posts };
}

/**
 * Собирает страницу одной статьи.
 *
 * @returns {{ file: string, sitemapEntry: object }}
 */
export async function buildBlogPost({ site, baseUrl, post, allPosts, root, outDir }) {
  const assets = await collectBlogAssets(root, site);
  const template = readFileSync(join(__dirname, '..', 'templates', 'blog.html'), 'utf-8');
  const author = authorInfo(site);
  const analytics = site.analytics?.yandexMetrika || {};
  const analyticsScript = analytics.enabled && analytics.counterId
    ? metrikaScript(analytics.counterId)
    : '';

  const path = `/blog/${post.slug}/`;
  const canonicalUrl = `${baseUrl}${path}`;
  const related = getRelatedPosts(post, allPosts, 3);

  const breadcrumbs = renderBreadcrumbs([
    { name: 'Главная', url: '/' },
    { name: 'Блог', url: '/blog/' },
    { name: post.title, url: path },
  ]);

  const cover = post.cover
    ? `<figure class="blog-post__cover">
  <img src="${escapeHtml(post.cover)}" alt="${escapeHtml(post.coverAlt || post.title)}" width="960" height="540" loading="eager" decoding="async">
</figure>`
    : '';

  const toc = renderTableOfContents(post.headings);
  const updatedNote = post.updated !== post.date
    ? `<p class="blog-post__updated">Обновлено: <time datetime="${post.updated}">${formatDate(post.updated)}</time></p>`
    : '';

  const content = `<article class="blog-post container">
  ${breadcrumbs}
  <header class="blog-post__header">
    <p class="blog-post__category">${escapeHtml(post.category)}</p>
    <h1>${escapeHtml(post.title)}</h1>
    <p class="blog-post__meta">
      <span class="blog-post__author-link">
        ${author.avatar
          ? `<img class="blog-post__author-avatar" src="${escapeHtml(author.avatar)}" alt="${escapeHtml(author.name)}" width="32" height="32" loading="lazy" decoding="async">`
          : ''}
        ${escapeHtml(post.author || author.name)}
      </span>
      <time datetime="${post.date}">${formatDate(post.date)}</time>
      <span>${post.readingTime} ${pluralizeRu(post.readingTime)} чтения</span>
      ${post.tags.length ? `<span class="blog-post__tags">${post.tags.map((tag) => `#${escapeHtml(tag)}`).join(' ')}</span>` : ''}
    </p>
    ${updatedNote}
  </header>
  ${cover}
  ${toc}
  <div class="blog-post__content">
${post.html}
  </div>
  ${renderAuthorBlock(author, post)}
  ${renderRelatedPosts(related)}
</article>
${renderBlogCta(site)}`;

  const meta = metaTags({
    title: post.seoTitle,
    description: post.seoDescription,
    canonicalUrl,
    ogImage: post.ogImage || site.seo?.ogImage || '',
    ogType: 'article',
  });

  const jsonLd = generateBlogPostJsonLd({ site, baseUrl, post, canonicalUrl, author });

  const output = fillTemplate(template, {
    ...meta,
    THEME: site.theme || 'light',
    FAVICON: assets.favicon,
    CSS: assets.css,
    SCRIPT: assets.js,
    CONTENT: content,
    YEAR: new Date().getFullYear(),
    FOOTER_TEXT: escapeHtml(site.legal ? `${site.legal.shortName}, ОГРНИП ${site.legal.ogrnip}, ИНН ${site.legal.inn}` : site.agency.name),
    ANALYTICS_SCRIPT: analyticsScript,
    JSON_LD: jsonLd,
  });

  const outFile = join(outDir, 'blog', post.slug, 'index.html');
  writeSafe(outFile, output);

  return {
    file: outFile,
    sitemapEntry: {
      loc: canonicalUrl,
      priority: '0.6',
      lastmod: post.updated,
    },
  };
}

function pluralizeRu(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'минуту';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'минуты';
  return 'минут';
}

/**
 * Полная сборка блога: лента + все опубликованные статьи.
 *
 * @returns {{ files: string[], sitemapEntries: object[], posts: object[] }}
 */
export async function buildBlog({ site, baseUrl, root = projectRoot, outDir = resolve('dist') }) {
  const { files: indexFiles, sitemapEntries: indexEntries, posts } =
    await buildBlogIndex({ site, baseUrl, root, outDir });

  const postFiles = [];
  const postEntries = [];
  for (const post of posts) {
    const result = await buildBlogPost({ site, baseUrl, post, allPosts: posts, root, outDir });
    postFiles.push(result.file);
    postEntries.push(result.sitemapEntry);
  }

  return {
    files: [...indexFiles, ...postFiles],
    sitemapEntries: [...indexEntries, ...postEntries],
    posts,
  };
}