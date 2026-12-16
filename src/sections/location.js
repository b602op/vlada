// src/sections/location.js
// Секция "Расположение"

import { escapeHtml } from '../generator/utils.js';

export function renderLocation(config) {
  const { property, complex } = config;
  const address = property?.address || complex?.address || '';
  const coords = property?.coordinates;

  if (!address) return '';

  // Формируем URL для Яндекс.Карт
  let mapUrl = 'https://yandex.ru/map-widget/v1/';
  if (coords && coords.lat && coords.lng) {
    mapUrl = `https://yandex.ru/map-widget/v1/?ll=${coords.lng}%2C${coords.lat}&z=15&pt=${coords.lng}%2C${coords.lat}%2Cscpdm`;
  }

  return `
<!-- ===== LOCATION ===== -->
<section class="location" id="location">
  <div class="container">
    <h2 class="section-title">Расположение</h2>
    <div class="location-address">
      <p>${escapeHtml(address)}</p>
    </div>
    <div class="location-map">
      <iframe
        src="${escapeHtml(mapUrl)}"
        width="100%"
        height="400"
        style="border:0; border-radius: 12px;"
        allowfullscreen=""
        loading="lazy"
        referrerpolicy="no-referrer-when-downgrade"
        title="Карта расположения объекта">
      </iframe>
    </div>
  </div>
</section>`;
}
