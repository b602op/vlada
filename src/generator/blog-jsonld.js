// src/generator/blog-jsonld.js
// Schema.org-разметка блога: Blog/CollectionPage для ленты, BlogPosting для статей.
// Разметка изолирована от существующей (объекты, главная) и не её изменяет.

/**
 * Лента /blog/: CollectionPage + Person автора.
 */
export function generateBlogIndexJsonLd({ site, baseUrl, posts, canonicalUrl }) {
  const author = site.blog?.author || {};
  const authorName = author.name || 'Влада Свитина';
  const authorAvatar = author.avatar || '/images/vlada-avatar.png';

  const collectionPage = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: 'Блог о недвижимости в Краснодаре',
    description: 'Статьи о покупке и продаже недвижимости, ипотеке, новостройках и рынке недвижимости Краснодара.',
    inLanguage: 'ru',
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${baseUrl}/#website`,
      name: site.agency?.name || 'Недвижимость Краснодара',
      url: `${baseUrl}/`,
    },
    publisher: {
      '@type': 'RealEstateAgent',
      name: site.agency?.name || '',
      url: `${baseUrl}/`,
    },
    mainEntity: posts.length > 0
      ? {
        '@type': 'ItemList',
        numberOfItems: posts.length,
        itemListElement: posts.slice(0, 20).map((post, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${baseUrl}/blog/${post.slug}/`,
          name: post.title,
        })),
      }
      : undefined,
  };

  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${baseUrl}/#author`,
    name: authorName,
    jobTitle: author.role || 'Автор статьи',
    image: `${baseUrl}${authorAvatar}`,
    url: `${baseUrl}/blog/`,
    worksFor: {
      '@type': 'RealEstateAgent',
      name: site.agency?.name || '',
    },
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Блог', item: canonicalUrl },
    ],
  };

  return [collectionPage, person, breadcrumb]
    .map((schema) => `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n<\/script>`)
    .join('\n\n');
}

/**
 * Страница статьи: BlogPosting + BreadcrumbList.
 * Автор и publisher — реальные данные из конфигурации, без выдуманных рейтингов.
 */
export function generateBlogPostJsonLd({ site, baseUrl, post, canonicalUrl, author }) {
  const authorName = post.author || author.name;
  const image = post.ogImage || post.cover || site.seo?.ogImage || '';
  const imageUrl = image
    ? (image.startsWith('http') ? image : new URL(image, baseUrl).href)
    : undefined;

  const posting = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${canonicalUrl}#article`,
    headline: post.title,
    description: post.description,
    image: imageUrl,
    datePublished: post.date,
    dateModified: post.updated,
    inLanguage: 'ru',
    author: {
      '@type': 'Person',
      '@id': `${baseUrl}/#author`,
      name: authorName,
    },
    publisher: {
      '@type': 'RealEstateAgent',
      name: site.agency?.name || '',
      url: `${baseUrl}/`,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    articleSection: post.category,
    keywords: post.tags.length ? post.tags.join(', ') : undefined,
    isPartOf: {
      '@type': 'CollectionPage',
      '@id': `${baseUrl}/blog/#webpage`,
    },
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Блог', item: `${baseUrl}/blog/` },
      { '@type': 'ListItem', position: 3, name: post.title, item: canonicalUrl },
    ],
  };

  return [posting, breadcrumb]
    .map((schema) => `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n<\/script>`)
    .join('\n\n');
}