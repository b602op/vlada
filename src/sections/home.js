import { escapeHtml } from '../generator/utils.js';

export function renderHomeHero(site) {
  const { home, agency } = site;
  const tel = agency.phone.replace(/[^\d+]/g, '');
  return `<section class="home-hero" id="hero">
  <div class="container">
    <div class="home-hero__content">
      <p class="home-hero__badge">Агентство недвижимости в Краснодаре</p>
      <h1>${escapeHtml(home.h1)}</h1>
      <p class="home-hero__lead">${escapeHtml(home.lead)}</p>
      <div class="home-hero__actions">
        <a class="btn btn-primary" href="#objects">Смотреть объекты</a>
        <a class="btn btn-outline hero-phone" href="tel:${escapeHtml(tel)}" data-copy-phone="${escapeHtml(agency.phone)}">${escapeHtml(agency.phone)}</a>
      </div>
    </div>
    <div class="home-hero__trust" aria-label="Преимущества агентства">
      <span>Подбор под бюджет</span>
      <span>Проверка документов</span>
      <span>Сопровождение до сделки</span>
    </div>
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
    <div class="home-section-heading">
      <p class="home-section-heading__eyebrow">Почему нам доверяют</p>
      <h2>Об агентстве ${escapeHtml(agency.name)}</h2>
    </div>
    <div class="home-about__text">${paragraphs}</div>
    <ul class="home-services">${services}</ul>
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
      <h2>Объекты недвижимости в Краснодаре</h2>
      <p class="home-section-heading__lead">Выберите объект и откройте подробную страницу с фото, описанием и условиями покупки.</p>
    </div>
    <div class="objects-grid">${cards}</div>
  </div>
</section>`;
}

export function renderHomeContacts(site) {
  const { agency } = site;
  const tel = agency.phone.replace(/[^\d+]/g, '');

  return `<section class="home-contacts" id="agent">
  <div class="container">
    <div class="home-section-heading">
      <p class="home-section-heading__eyebrow">Свяжитесь с нами</p>
      <p class="home-section-heading__lead">Оставьте свои контакты и мы свяжемся с вами удобным способом, ответим на вопросы и поможем с подбором объекта или свяжитесь с нами по телефону ${tel}.</p>
    </div>
    <div class="home-contacts__panel">
      <form class="lead-form home-lead-form" id="home-lead-form" novalidate>
        <input type="hidden" name="landing_id" value="krasnodarnedvizhimost">
        <input type="hidden" name="object_id" value="">
        <div class="form-group">
          <label for="home-name">Ваше имя *</label>
          <input type="text" id="home-name" name="name" required autocomplete="name" placeholder="Иван Иванов">
          <span class="error-msg" data-error="name"></span>
        </div>
        <div class="form-group">
          <label for="home-phone">Телефон *</label>
          <input type="tel" id="home-phone" name="phone" required autocomplete="tel" placeholder="+7 (___) ___-__-__">
          <span class="error-msg" data-error="phone"></span>
        </div>
        <fieldset class="form-group contact-method">
          <legend>Удобный способ связи (можно выбрать несколько)</legend>
          <div class="contact-method-options">
            <label class="contact-method-option">
              <input type="checkbox" name="contactMethods" value="telegram">
              <span>Telegram</span>
            </label>
            <label class="contact-method-option">
              <input type="checkbox" name="contactMethods" value="max">
              <span>MAX</span>
            </label>
            <label class="contact-method-option">
              <input type="checkbox" name="contactMethods" value="whatsapp">
              <span>WhatsApp</span>
            </label>
            <label class="contact-method-option">
              <input type="checkbox" name="contactMethods" value="phone_call">
              <span>Звонок на телефон</span>
            </label>
          </div>
        </fieldset>
        <div class="form-group">
          <label for="home-comment">Комментарий (необязательно)</label>
          <textarea id="home-comment" name="comment" rows="3" placeholder="Какой объект интересует или удобное время для связи"></textarea>
        </div>
        <div class="form-group consent-group">
          <label class="contact-method-option">
            <input type="checkbox" id="home-consent" name="consent" required>
            <span>Я даю <a href="/consent.html" target="_blank" rel="noopener">согласие на обработку персональных данных</a></span>
          </label>
          <span class="error-msg" data-error="consent"></span>
        </div>
        <button type="submit" class="btn btn-primary btn-full" disabled>Отправить заявку</button>
        <div class="form-status" aria-live="polite"></div>
      </form>
    </div>
  </div>
</section>`;
}