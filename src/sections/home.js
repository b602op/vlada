import { escapeHtml } from '../generator/utils.js';

export function renderHomeHero(site) {
  const { home, agency } = site;
  const tel = agency.phone.replace(/[^\d+]/g, '');
  return `<section class="home-hero" id="hero">
  <div class="container">
    <h1>${escapeHtml(home.h1)}</h1>
    <p class="home-hero__lead">${escapeHtml(home.lead)}</p>
    <a class="btn btn-primary" href="#objects">Смотреть объекты</a>
    <a class="btn" href="tel:${escapeHtml(tel)}">${escapeHtml(agency.phone)}</a>
  </div>
</section>`;
}

export function renderHomeAbout(site) {
  const { home, agency } = site;
  const paragraphs = (home.about || []).map((t) => `<p>${escapeHtml(t)}</p>`).join('\n');
  const services = (home.services || [])
    .map((s) => `<li><h3>${escapeHtml(s.title)}</h3><p>${escapeHtml(s.text)}</p></li>`)
    .join('\n');
  return `<section class="home-about" id="about">
  <div class="container">
    <h2>Об агентстве ${escapeHtml(agency.name)}</h2>
    ${paragraphs}
    <ul class="home-services">${services}</ul>
  </div>
</section>`;
}

export function renderObjectsList(objects) {
  const cards = objects.map((o) => {
    const img = o.image
      ? `<img src="/images/${escapeHtml(o.image.file)}" alt="${escapeHtml(o.image.alt || o.title)}" loading="lazy">`
      : '';
    const price = o.price ? `от ${Number(o.price).toLocaleString('ru-RU')} ₽` : '';
    return `<article class="object-card">
  <a href="${escapeHtml(o.path)}">
    ${img}
    <h3>${escapeHtml(o.title)}</h3>
  </a>
  <p class="object-card__address">${escapeHtml(o.address || '')}</p>
  <p class="object-card__price">${escapeHtml(price)}</p>
</article>`;
  }).join('\n');
  return `<section class="home-objects" id="objects">
  <div class="container">
    <h2>Объекты недвижимости в Краснодаре</h2>
    <div class="objects-grid">${cards}</div>
  </div>
</section>`;
}

export function renderHomeContacts(site) {
  const { agency } = site;
  const tel = agency.phone.replace(/[^\d+]/g, '');
  return `<section class="home-contacts" id="agent">
  <div class="container">
    <h2>Контакты</h2>
    <p><a href="tel:${escapeHtml(tel)}">${escapeHtml(agency.phone)}</a></p>
    <p>${escapeHtml(agency.address || '')}</p>
  </div>
</section>`;
}