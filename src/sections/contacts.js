export function renderHomeContacts(site) {
  const { agency } = site;

  return `<section class="home-contacts" id="agent">
  <div class="container">
    <div class="home-section-heading">
      <p class="home-section-heading__eyebrow">Свяжитесь с нами</p>
      <h2>Заявка</h2>
      <p class="home-section-heading__lead">Оставьте свои контакты и мы свяжемся с вами удобным способом, ответим на вопросы и поможем с подбором объекта или свяжитесь с нами по телефону ${agency.phone}.</p>
    </div>
    <div class="home-contacts__panel">
      <form class="lead-form home-lead-form" id="home-lead-form" novalidate>
        <input type="hidden" name="landing_id" value="krasnodarnedvizhimost">
        <input type="hidden" name="object_id" value="">
        <div class="lead-form home-lead-form-row">
          <div class="lead-form home-lead-form-column column1">
            <div class="form-group">
              <label for="home-name">Ваше имя *</label>
              <input type="text" id="home-name" name="name" required autocomplete="name" placeholder="Иван Иванов">
              <span class="error-msg" data-error="name"></span>
            </div>
            <div class="form-group">
              <label for="home-phone">Телефон *</label>
              <input type="tel" id="home-phone" name="phone" required autocomplete="tel" placeholder="+7 (000) 000-00-00">
              <span class="error-msg" data-error="phone"></span>
            </div>
            
            <div class="form-group">
              <label for="home-comment">Комментарий (необязательно)</label>
              <textarea id="home-comment" name="comment" rows="3" placeholder="Какой объект интересует или удобное время для связи"></textarea>
            </div>
          </div>
          <div class="lead-form home-lead-form-column column2">
            <fieldset class="form-group contact-method">
              <legend>Как с вами связаться? <span class="contact-method__hint">(можно выбрать несколько)</span></legend>
              <div class="contact-chips">
                <label class="contact-chip">
                  <input type="checkbox" name="contactMethods" value="telegram" checked aria-label="Telegram">
                  <span class="contact-chip__body">
                    <svg class="contact-chip__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 3.5 2.8 10.7c-.8.3-.8 1.4 0 1.7l4.6 1.6 1.8 5.6c.2.6 1 .8 1.4.3l2.6-2.6 4.7 3.5c.6.4 1.4.1 1.6-.6L22.9 4.7c.2-.9-.6-1.6-1.4-1.2Z"/><path d="m7.4 14 10.2-7.6"/></svg>
                    <span class="contact-chip__label">Telegram</span>
                  </span>
                </label>
                <label class="contact-chip">
                  <input type="checkbox" name="contactMethods" value="max" checked aria-label="MAX">
                  <span class="contact-chip__body">
                    <svg class="contact-chip__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/></svg>
                    <span class="contact-chip__label">MAX</span>
                  </span>
                </label>
                <label class="contact-chip">
                  <input type="checkbox" name="contactMethods" value="whatsapp" aria-label="WhatsApp">
                  <span class="contact-chip__body">
                    <svg class="contact-chip__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 8 19.6L3 21Z"/><path d="M9 8.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-.8.8c-.9-.4-1.7-1.2-2.1-2.1l.8-.8-1-2L9 8.5Z"/></svg>
                    <span class="contact-chip__label">WhatsApp</span>
                  </span>
                </label>
                <label class="contact-chip">
                  <input type="checkbox" name="contactMethods" value="phone_call" checked aria-label="Звонок">
                  <span class="contact-chip__body">
                    <svg class="contact-chip__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>
                    <span class="contact-chip__label">Звонок</span>
                  </span>
                </label>
              </div>
            </fieldset>
          </div>
        </div>
        <div class="form-group consent-group">
          <label class="consent-option">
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