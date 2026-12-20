// src/sections/agent.js
// Секция заявки на связь с риэлтором

import { escapeHtml } from '../generator/utils.js';

export function renderHomeHero(site) {
  const { home, agency } = site;
  const tel = agency.phone.replace(/[^\d+]/g, '');
  return `<section class="home-hero" id="hero">
  <div class="container">
    <div class="home-hero__content">
      <p class="home-hero__badge">
        <svg class="home-hero__pin" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
          <circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
        </svg>
        <span>Краснодарский край</span>
      </p>
      <h1>${escapeHtml(home.h1)}</h1>
      <div class="home-hero__card">
        <p class="home-hero__lead">${escapeHtml(home.lead)}</p>
        <div class="home-hero__actions">
          <a class="home-hero__btn" href="#objects">Смотреть объекты
            <svg class="home-hero__btn-arrow" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
              <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </a>
          <a class="btn btn-outline hero-phone" href="tel:${escapeHtml(tel)}" data-copy-phone="${escapeHtml(agency.phone)}">${escapeHtml(agency.phone)}</a>
        </div>
      </div>
    </div>
    <ul class="home-hero__trust" aria-label="Преимущества агентства">
      <li>
        <svg class="home-hero__trust-icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
          <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" fill="none" stroke="currentColor" stroke-width="1.7"/>
          <path d="M4 8.5h16M15.5 14.2h1.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
        </svg>
        <span>Подбор под бюджет</span>
      </li>
      <li>
        <svg class="home-hero__trust-icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
          <path d="M7 3.5h7l4.5 4.5v11A1.5 1.5 0 0 1 17 20.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
          <path d="M14 3.8V8.2h4.3M9 13.6l2.1 2.2 4.1-4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>Проверка документов</span>
      </li>
      <li>
        <svg class="home-hero__trust-icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
          <circle cx="7.5" cy="15.5" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/>
          <path d="M7.5 15.5l1.7 1.7 3-3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M10.4 12.6l9.1-9.1M17.3 5.7l2.2 2.2M14.6 8.4l2.2 2.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>Сопровождение до сделки</span>
      </li>
    </ul>
  </div>
</section>`;
}
