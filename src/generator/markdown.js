// src/generator/markdown.js
// Безопасное преобразование Markdown блога в статический HTML.

import { Marked } from 'marked';
import { gfmHeadingId, resetHeadings } from 'marked-gfm-heading-id';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let htmlParserModule;

function requireHtmlParser() {
  if (!htmlParserModule) {
    try {
      htmlParserModule = require('node-html-parser');
    } catch {
      throw new Error('Для безопасной обработки Markdown требуется зависимость node-html-parser');
    }
  }
  return htmlParserModule;
}

const gfmExtension = gfmHeadingId({ prefix: 'section-' });
const markedInstance = new Marked({ gfm: true, breaks: false });
markedInstance.use({
  renderer: gfmExtension.renderer,
  hooks: gfmExtension.hooks,
});

const SAFE_URL_PATTERN = /^(?:\/(?!\/)|#|mailto:|tel:|https?:\/\/)/i;
const FORBIDDEN_ATTRIBUTES = new Set([
  'srcdoc',
  'onbeforetoggle',
  'onblur',
  'oncancel',
  'onchange',
  'onclick',
  'onclose',
  'oncommand',
  'oncontextmenu',
  'oncopy',
  'oncuechange',
  'oncut',
  'ondblclick',
  'ondrag',
  'ondragend',
  'ondragenter',
  'ondragleave',
  'ondragover',
  'ondragstart',
  'ondrop',
  'ondurationchange',
  'onemptied',
  'onended',
  'onerror',
  'onfocus',
  'onfocusin',
  'onfocusout',
  'onformdata',
  'oninput',
  'oninvalid',
  'onkeydown',
  'onkeypress',
  'onkeyup',
  'onload',
  'onloadeddata',
  'onloadedmetadata',
  'onloadstart',
  'onmessage',
  'onmousedown',
  'onmouseenter',
  'onmouseleave',
  'onmousemove',
  'onmouseout',
  'onmouseover',
  'onmouseup',
  'onmousewheel',
  'onoffline',
  'ononline',
  'onpagehide',
  'onpageshow',
  'onpaste',
  'onpause',
  'onplay',
  'onplaying',
  'onpointercancel',
  'onpointerdown',
  'onpointerenter',
  'onpointerleave',
  'onpointermove',
  'onpointerout',
  'onpointerover',
  'onpointerrawupdate',
  'onpointerup',
  'onpopstate',
  'onprogress',
  'onratechange',
  'onreset',
  'onresize',
  'onscroll',
  'onsecuritypolicyviolation',
  'onseeked',
  'onseeking',
  'onselect',
  'onslotchange',
  'onstalled',
  'onstorage',
  'onsubmit',
  'onsuspend',
  'ontimeupdate',
  'ontoggle',
  'ontouchcancel',
  'ontouchend',
  'ontouchmove',
  'ontouchstart',
  'onunload',
  'onvolumechange',
  'onwaiting',
  'onwheel',
]);
const FORBIDDEN_TAGS = new Set([
  'base',
  'embed',
  'frame',
  'frameset',
  'iframe',
  'link',
  'meta',
  'object',
  'script',
  'style',
  'template',
]);

const ALLOWED_TAGS = new Set([
  'a',
  'blockquote',
  'br',
  'code',
  'del',
  'em',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'img',
  'li',
  'mark',
  'ol',
  'p',
  'pre',
  's',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'ul',
]);
const ALLOWED_ATTRIBUTES = {
  a: new Set(['href', 'title']),
  img: new Set(['src', 'alt', 'title', 'width', 'height', 'loading', 'decoding']),
  ol: new Set(['start']),
  h2: new Set(['id']),
  h3: new Set(['id']),
  h4: new Set(['id']),
  h5: new Set(['id']),
  h6: new Set(['id']),
};

function isSafeUrl(value, attributeName) {
  const url = String(value || '').trim();
  if (!SAFE_URL_PATTERN.test(url)) return false;
  if (attributeName === 'src') return /^\/(?!\/)/.test(url);
  return true;
}

function sanitizeNode(node, sourcePath) {
  if (node.nodeType === 8) {
    node.remove();
    return;
  }
  if (node.nodeType !== 1) return;

  const tagName = node.tagName.toLowerCase();
  for (const child of [...node.childNodes]) sanitizeNode(child, sourcePath);

  if (FORBIDDEN_TAGS.has(tagName) || !ALLOWED_TAGS.has(tagName)) {
    node.replaceWith(...node.childNodes);
    return;
  }

  const allowedAttributes = ALLOWED_ATTRIBUTES[tagName] || new Set();
  for (const name of Object.keys(node.attributes)) {
    const normalizedName = name.toLowerCase();
    const value = node.attributes[name];
    const isAllowed = allowedAttributes.has(normalizedName) && !FORBIDDEN_ATTRIBUTES.has(normalizedName);
    const isUrl = normalizedName === 'href' || normalizedName === 'src';
    if (!isAllowed || (isUrl && !isSafeUrl(value, normalizedName))) {
      node.removeAttribute(name);
    }
  }

  if (tagName === 'a') {
    const href = node.getAttribute('href') || '';
    if (href.startsWith('http://') || href.startsWith('https://')) {
      node.setAttribute('rel', 'noopener noreferrer');
    }
    if (!node.textContent.trim()) node.remove();
  }

  if (tagName === 'img') {
    const src = node.getAttribute('src') || '';
    if (!src || !node.getAttribute('alt')?.trim()) {
      node.replaceWith(`[Изображение: ${sourcePath}]`);
      return;
    }
    node.setAttribute('loading', 'lazy');
    node.setAttribute('decoding', 'async');
  }
}

export function sanitizeHtml(html, sourcePath = 'статьи') {
  const { parse } = requireHtmlParser();
  const root = parse(`<body>${html}</body>`, {
    comment: false,
    blockTextElements: { script: false, style: false, noscript: false },
  });
  const body = root.querySelector('body') || root;
  for (const node of [...body.childNodes]) sanitizeNode(node, sourcePath);
  return body.innerHTML;
}

export function renderMarkdown(markdown, sourcePath = 'статьи') {
  const tokens = markedInstance.lexer(markdown);
  if (tokens.some((token) => token.type === 'heading' && token.depth === 1)) {
    throw new Error(`H1 внутри Markdown запрещён: ${sourcePath}. Заголовок формируется шаблоном из title.`);
  }

  // Счётчик слагаемых slug сбрасывается, чтобы идентификаторы заголовков
  // не зависели от порядка рендеринга других статей.
  resetHeadings();
  const html = markedInstance.parser(tokens);
  return sanitizeHtml(html, sourcePath);
}

// Идентификаторы заголовков генерирует то же расширение, что и рендер HTML,
// поэтому оглавление и якоря гарантированно совпадают.
export function extractHeadings(markdown) {
  resetHeadings();
  const html = markedInstance.parse(markdown);
  const { parse } = requireHtmlParser();
  const root = parse(`<div>${html}</div>`);
  return root.querySelectorAll('h2, h3').map((node) => ({
    depth: node.tagName === 'H2' ? 2 : 3,
    text: node.textContent.trim(),
    id: node.getAttribute('id') || '',
  })).filter((heading) => heading.id);
}

export function calculateReadingTime(markdown) {
  const words = markdown
    .replace(/[#>*_`~[\]()-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}