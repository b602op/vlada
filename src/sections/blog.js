// src/sections/blog.js
// Рендеринг секций блога: лента публикаций, статья, автор, CTA.
// Использует существующие CSS-переменные сайта и переиспользует блок заявки.

import { escapeHtml } from '../generator/utils.js';
import { formatDate, pluralizeMinutes } from '../generator/blog.js';

/**
 * Карточка публикации для вертикальной ленты.
 */
export function renderBlogCard(post, author) {
  const cover = post.cover
    ? `<img class="blog-card__cover" src="${escapeHtml(post.cover)}" alt="${escapeHtml(post.coverAlt || post.title)}" width="160" height="120" loading="lazy" decoding="async">`
    : '';
  const url = `/blog/${post.slug}/`;

  return `<article class="blog-card">
  ${cover}
  <div class="blog-card__body">
    <p class="blog-card__meta">
      <span class="blog-card__category">${escapeHtml(post.category)}</span>
      <time datetime="${post.date}">${formatDate(post.date)}</time>
      <span class="blog-card__reading">${post.readingTime} ${pluralizeMinutes(post.readingTime)} чтения</span>
    </p>
    <h2 class="blog-card__title"><a href="${url}">${escapeHtml(post.title)}</a></h2>
    <p class="blog-card__excerpt">${escapeHtml(post.description)}</p>
    <p class="blog-card__author">
      ${author.avatar
        ? `<img class="blog-card__avatar" src="${escapeHtml(author.avatar)}" alt="" width="24" height="24" loading="lazy" decoding="async">`
        : ''}
      <span>${escapeHtml(author.name)}</span>
    </p>
    <a class="blog-card__link" href="${url}">Читать статью <span aria-hidden="true">→</span></a>
  </div>
</article>`;
}

/**
 * Навигация по категориям ленты (только непустые категории).
 */
export function renderCategoryNav(posts) {
  const categories = [...new Set(posts.map((post) => post.category))];
  if (categories.length < 2) return '';
  const items = categories
    .map((category) => `<li><span class="blog-category-pill">${escapeHtml(category)}</span></li>`)
    .join('\n      ');
  return `<nav class="blog-categories" aria-label="Тематические категории блога">
  <ul role="list">
      ${items}
  </ul>
</nav>`;
}

/**
 * Блок обращения к агенту (переиспользуется на всех страницах блога).
 */
export function renderBlogCta(site) {
  const phone = site?.agency?.phone || '';
  return `<section class="blog-cta" aria-labelledby="blog-cta-title">
  <div class="container">
    <h2 id="blog-cta-title">Остались вопросы о покупке недвижимости?</h2>
    <p>
      Влада Свитина поможет с подбором недвижимости — квартир, домов, участков и коммерческих объектов — ипотекой и сопровождением сделки в Краснодаре и крае.
      ${phone ? `Или позвоните: <a href="tel:${escapeHtml(phone.replace(/[^\d+]/g, ''))}">${escapeHtml(phone)}</a>.` : ''}
    </p>
    <p class="blog-cta__actions">
      <a class="btn btn-primary" href="/#agent">Оставить заявку</a>
      <a class="btn btn-outline" href="/#objects">Смотреть объекты</a>
    </p>
  </div>
</section>`;
}

/**
 * Оглавление статьи из заголовков H2/H3.
 */
export function renderTableOfContents(headings) {
  const h2Count = headings.filter((heading) => heading.depth === 2).length;
  if (h2Count < 2) return '';
  const items = headings
    .map((heading) => {
      const cls = heading.depth === 3 ? ' blog-toc__item--sub' : '';
      return `<li class="blog-toc__item${cls}"><a href="#${escapeHtml(heading.id)}">${escapeHtml(heading.text)}</a></li>`;
    })
    .join('\n      ');
  return `<nav class="blog-toc" aria-label="Содержание статьи">
  <p class="blog-toc__title">Содержание</p>
  <ol role="list">
      ${items}
  </ol>
</nav>`;
}

/**
 * Блок авторства.
 */
export function renderAuthorBlock(author, post) {
  return `<aside class="blog-author" aria-label="Об авторе статьи">
  ${author.avatar
    ? `<img class="blog-author__avatar" src="${escapeHtml(author.avatar)}" alt="${escapeHtml(author.name)}" width="64" height="64" loading="lazy" decoding="async">`
    : ''}
  <div class="blog-author__info">
    <p class="blog-author__name">${escapeHtml(author.name)}</p>
    <p class="blog-author__role">${escapeHtml(author.role)}</p>
  </div>
</aside>`;
}

/**
 * Ссылки на другие релевантные статьи.
 */
export function renderRelatedPosts(posts) {
  if (posts.length === 0) return '';
  const items = posts
    .map((post) => `<li>
  <a class="blog-related__link" href="/blog/${post.slug}/">
    <span class="blog-related__category">${escapeHtml(post.category)}</span>
    <span class="blog-related__title">${escapeHtml(post.title)}</span>
  </a>
</li>`)
    .join('\n      ');
  return `<nav class="blog-related" aria-label="Другие статьи блога">
  <h2>Читайте также</h2>
  <ul role="list">
      ${items}
  </ul>
</nav>`;
}

/**
 * Хлебные крошки статьи.
 */
export function renderBreadcrumbs(items) {
  const parts = items.map((item, index) => {
    const isLast = index === items.length - 1;
    return isLast
      ? `<span aria-current="page">${escapeHtml(item.name)}</span>`
      : `<a href="${escapeHtml(item.url)}">${escapeHtml(item.name)}</a>`;
  });
  return `<nav class="blog-breadcrumbs" aria-label="Хлебные крошки">
  ${parts.join('<span aria-hidden="true"> / </span>')}
</nav>`;
}