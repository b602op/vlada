import { escapeHtml } from '../generator/utils.js';

export function renderHomeAbout(site) {
  const { home, agency } = site;
  const paragraphs = (home.about || []).map((t) => `<p>${escapeHtml(t)}</p>`).join('\n');
  const aboutImage = home.aboutImage
    ? `<figure class="home-about__media">
  <img src="/images/${escapeHtml(home.aboutImage.file)}" alt="${escapeHtml(home.aboutImage.alt || agency.name)}" width="1021" height="1229" loading="lazy" decoding="async" fetchpriority="low">
</figure>`
    : '';
  return `<section class="home-about" id="about">
  <div class="container">
    <div class="home-section-heading">
      <p class="home-section-heading__eyebrow">Почему нам доверяют</p>
      <h2>Об агентстве ${escapeHtml(agency.name)}</h2>
    </div>
    <div class="home-about__grid${aboutImage ? '' : ' home-about__grid--no-media'}">
      ${aboutImage}
      <div class="home-about__text">${paragraphs}</div>
    </div>
  </div>
</section>`;
}

export function renderObjectsList(objects) {
  const cards = objects.map((o) => {
    const img = o.image
      ? `<img src="/images/${escapeHtml(o.image.file)}" alt="${escapeHtml(o.image.alt || o.title)}" loading="lazy" width="800" height="600" decoding="async">`
      : '';
    const price = o.price ? `от ${Number(o.price).toLocaleString('ru-RU')} ₽` : '';
    return `<article class="object-card">
  <a class="object-card__link" href="${escapeHtml(o.path)}" aria-label="Открыть объект ${escapeHtml(o.title)}">
    <div class="object-card__media">
      ${img}
      <span class="object-card__badge">Новостройка</span>
    </div>
    <div class="object-card__body">
      <h3>${escapeHtml(o.title)}</h3>
      <p class="object-card__address">${escapeHtml(o.address || '')}</p>
      <div class="object-card__footer">
        <span class="object-card__price">${escapeHtml(price)}</span>
        <span class="object-card__cta">Смотреть объект</span>
      </div>
    </div>
  </a>
</article>`;
  }).join('\n');
  return `<section class="home-objects" id="objects">
  <div class="container">
    <div class="home-section-heading">
      <p class="home-section-heading__eyebrow">Актуальные предложения</p>
      <h2>Объекты недвижимости в&nbsp;Краснодаре</h2>
      <p class="home-section-heading__lead">Выберите объект и откройте подробную страницу с фото, описанием и условиями покупки.</p>
    </div>
    <div class="objects-grid">${cards}</div>
  </div>
</section>`;
}
