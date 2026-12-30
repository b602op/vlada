// src/generator/build-site.js
// Собирает весь сайт: главная агентства + страницы объектов + sitemap/robots.
// Запуск: npm run build

import { readdirSync, readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

import { escapeHtml, readJson, minifyCss, minifyJs, projectRoot } from './utils.js';
import {
  buildLanding, collectAssets, jsonForScript, metrikaScript, DEFAULT_CSS_FILES,
} from './build.js';
import { generateAgencyJsonLd } from './jsonld.js';
import {
  renderHomeAbout, renderObjectsList,
} from '../sections/home.js';

import { renderHomeContacts } from '../sections/contacts.js'

import { renderHomeHero } from '../sections/home-hero.js'

import { buildBlog } from './build-blog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function writeSafe(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, 'utf-8');
}

// Подставляет {{KEY}} в шаблон. Функция-замена защищает от спецсимволов $& и $' в CSS/JS.
function fillTemplate(template, vars) {
  return template.replace(/{{([A-Z_]+)}}/g, (_, key) => (key in vars ? String(vars[key]) : ''));
}

function legalLine(site) {
  const l = site.legal;
  return `${l.shortName}, ОГРНИП ${l.ogrnip}, ИНН ${l.inn}`;
}

async function buildHome({ site, baseUrl, objects, root, outDir }) {
  const theme = site.theme || 'light';
  const seo = site.seo || {};
  const canonicalUrl = `${baseUrl}/`;
  const analytics = site.analytics?.yandexMetrika || {};

  const css = minifyCss(collectAssets([
    DEFAULT_CSS_FILES[0],
    `src/styles/themes/${theme}.css`,
    'src/styles/sections/home.css',
    'src/styles/sections/contacts.css',
  ], root, 'CSS'));

  let js = collectAssets(['src/scripts/main.js', 'src/scripts/analytics.js'], root, 'JS');

  // Скрипты фона и темы подключаются только на главной странице.
  const sceneJs = collectAssets([
    'src/assets/animation.js',
  ], root, 'JS');
  js = sceneJs + '\n' + js;

  const analyticsConfig = analytics.enabled && analytics.counterId
    ? { enabled: true, counterId: analytics.counterId }
    : { enabled: false };
  js = `window.__ANALYTICS_CONFIG__ = ${jsonForScript(analyticsConfig)};\n` + js;

  const crm = site.crm || {};
  const crmConfig = crm.enabled && crm.endpoint
    ? { enabled: true, endpoint: crm.endpoint }
    : { enabled: false };
  js = `window.__CRM_CONFIG__ = ${jsonForScript(crmConfig)};\n` + js;
  
  js = await minifyJs(js);

  const sections = [
    renderHomeHero(site),
    renderHomeAbout(site),
    renderObjectsList(objects),
    renderHomeContacts(site),
  ].join('\n');

  const navLinks = [
    '<li><a href="#about">Об агентстве</a></li>',
    '<li><a href="#objects">Объекты</a></li>',
    '<li><a href="/blog/">Блог</a></li>',
    '<li><a href="#agent">Контакты</a></li>',
  ].join('\n');

  // ===== Анимированный фон (только главная) =====
  // Класс темы выставляется сразу, чтобы не было вспышки при загрузке.
  const sceneThemeClass = ' class="theme-night"';
  const sceneCanvas = '<canvas id="scene" aria-hidden="true"></canvas>';
  const sceneScrim = '<div class="scene-scrim" aria-hidden="true"></div>';

  // Тёмно-зелёная капсула «Связаться с нами»
  const headerCta = '<a class="header-cta" href="#agent">Связаться с нами <span class="header-cta__arrow" aria-hidden="true">↗</span></a>';

  // Мобильное меню: логотип + бургер + переключатель темы
  const mobileMenu = `<div class="mobile-menu" id="nav-links-mobile" hidden>
  <ul class="mobile-menu__list" role="list">
    <li><a href="#about">Об агентстве</a></li>
    <li><a href="#objects">Объекты</a></li>
    <li><a href="/blog/">Блог</a></li>
    <li><a href="#agent">Контакты</a></li>
  </ul>
</div>`;

  const ogImage = seo.ogImage ? new URL(seo.ogImage, canonicalUrl).href : '';
  const ogImageExists = seo.ogImage && existsSync(resolve(root, 'public', seo.ogImage.replace(/^\//, '')));
  const heroPreload = ogImageExists
    ? `<link rel="preload" as="image" href="${escapeHtml(seo.ogImage)}">`
    : '';
  const websiteLd = `<script type="application/ld+json">\n${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.agency.name,
    url: canonicalUrl,
    inLanguage: 'ru',
  }, null, 2)}\n<\/script>`;
  const itemListLd = objects.length > 0
    ? `<script type="application/ld+json">\n${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Объекты недвижимости в&nbsp;Краснодаре',
      numberOfItems: objects.length,
      itemListElement: objects.map((o, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: o.title,
        url: `${baseUrl}${o.path}`,
      })),
    }, null, 2)}\n<\/script>`
    : '';
  const jsonLd = generateAgencyJsonLd({ ...site, baseUrl }) + '\n\n' + websiteLd + (itemListLd ? '\n\n' + itemListLd : '');

  const twitterCard = `
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(seo.title || site.agency.name)}">
<meta name="twitter:description" content="${escapeHtml(seo.description || '')}">
${ogImage ? `<meta name="twitter:image" content="${escapeHtml(ogImage)}">` : ''}`;

  const tel = site.agency.phone.replace(/[^\d+]/g, '');

  const phone = `<a class="hero-phone" href="tel:${escapeHtml(tel)}" data-copy-phone="${escapeHtml(site.agency.phone)}">${escapeHtml(site.agency.phone).replaceAll('-', ' ')}</a>`

  const template = readFileSync(resolve(__dirname, '..', 'templates', 'landing.html'), 'utf-8');
  let output = fillTemplate(template, {
    THEME: theme,
    TITLE: escapeHtml(seo.title || site.agency.name),
    DESCRIPTION: escapeHtml(seo.description || ''),
    CANONICAL_URL: escapeHtml(canonicalUrl),
    OG_TITLE: escapeHtml(seo.title || site.agency.name),
    OG_DESCRIPTION: escapeHtml(seo.description || ''),
    OG_IMAGE: escapeHtml(ogImage),
    ROBOTS: escapeHtml(seo.robots || 'index, follow'),
    FAVICON: existsSync(resolve(root, 'public/favicon.svg'))
      ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">' : '',
    HERO_PRELOAD: heroPreload,
    TWITTER_CARDS: twitterCard,
    CSS: css,
    SCRIPT: js,
    SECTIONS: sections,
    NAV_LINKS: navLinks,
    LOGO_TEXT: escapeHtml(site.agency.name),
    FOOTER_TEXT: escapeHtml(legalLine(site)),
    YEAR: new Date().getFullYear(),
    ANALYTICS_SCRIPT: analytics.enabled && analytics.counterId ? metrikaScript(analytics.counterId) : '',
    SCENE_THEME_CLASS: sceneThemeClass,
    SCENE_CANVAS: sceneCanvas,
    SCENE_SCRIM: sceneScrim,
    HEADER_CTA: headerCta,
    MOBILE_MENU: mobileMenu,
    PHONE: phone,
  });

  // JSON-LD перед последним </body>
  const i = output.lastIndexOf('</body>');
  output = output.slice(0, i) + jsonLd + '\n' + output.slice(i);

  const outFile = join(outDir, 'index.html');
  writeSafe(outFile, output);
  return outFile;
}

export async function buildSite(options = {}) {
  const root = options.root || projectRoot;
  const configDir = options.configDir || resolve('config');
  const outDir = options.outDir || resolve('dist');

  const site = readJson(join(configDir, 'site.json'));
  const baseUrl = site.baseUrl.replace(/\/$/, '');

  const objectsDir = join(configDir, 'objects');
  const slugs = readdirSync(objectsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  if (slugs.length === 0) {
    throw new Error(`В ${objectsDir} нет ни одной папки с объектом`);
  }

  // 1. Страницы объектов
  const objects = [];

  for (const [index, slug] of slugs.entries()) {
    const dir = join(objectsDir, slug);
    const path = `/objects/${slug}/`;

    await buildLanding({
      root,
      configDir: dir,
      outDir: join(outDir, 'objects', slug),
      siteDir: outDir,
      writeShared: index === 0,
      canonicalUrl: `${baseUrl}${path}`,
      siteName: site.agency.name,
      site: { ...site, baseUrl },
      footerText: legalLine(site)
    });

    const { property, images } = readJson(join(dir, 'property.json'));
    objects.push({
      slug,
      path,
      title: property.title,
      address: property.address,
      price: property.price,
      image: (images?.property || [])[0] || null,
    });
  }

  // 2. Главная агентства
  const homeFile = await buildHome({ site, baseUrl, objects, root, outDir });

  // 3. Блог (лента + статьи). Ошибки блога не должны ломать основную сборку,
  // но о них сообщаем явно.
  let blogResult = { files: [], sitemapEntries: [], posts: [] };
  try {
    blogResult = await buildBlog({ site, baseUrl, root, outDir });
  } catch (error) {
    console.warn(`⚠️   Блог пропущен из-за ошибки: ${error.message}`);
  }

  // 4. sitemap.xml и robots.txt
  const today = new Date().toISOString().split('T')[0];
  const urls = [
    { loc: `${baseUrl}/`, priority: '1.0' },
    ...objects.map((o) => ({ loc: `${baseUrl}${o.path}`, priority: '0.8' })),
    ...blogResult.sitemapEntries.map((entry) => ({
      loc: entry.loc,
      priority: entry.priority,
      lastmod: entry.lastmod,
    })),
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${u.lastmod || today}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`).join('\n') +
    `\n</urlset>\n`;
  writeSafe(join(outDir, 'sitemap.xml'), sitemap);
  writeSafe(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);

  return { homeFile, objects, blog: blogResult };
}

// ===== CLI =====
const isMain = process.argv[1] && resolve(process.argv[1]) === __filename;

if (isMain) {
  (async () => {
    try {
      const { homeFile, objects, blog } = await buildSite();
      console.log(`✅  Главная: ${homeFile}`);
      for (const o of objects) console.log(`✅  Объект: ${o.path}`);
      for (const file of blog?.files || []) console.log(`✅  Блог: ${file}`);
    } catch (error) {
      console.error('❌  Ошибка сборки:', error.message);
      process.exit(1);
    }
  })();
}