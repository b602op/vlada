// src/scripts/main.js
// Навигация, CRM-форма, плавная прокрутка

(function () {
  'use strict';

  // Мобильное меню
  var toggle = document.querySelector('.nav-toggle');
  var mobileMenu = document.querySelector('.mobile-menu');
  var navLinks = mobileMenu || document.querySelector('.nav-links');
  var menuOpen = false;

  function setMobileMenu(open) {
    menuOpen = open;
    if (toggle) {
      toggle.setAttribute('aria-expanded', open);
      toggle.textContent = open ? '✕' : '☰';
    }
    if (mobileMenu) {
      mobileMenu.hidden = !open;
      mobileMenu.classList.toggle('open', open);
    }
  }

  if (toggle && navLinks) {
    toggle.addEventListener('click', function () {
      setMobileMenu(!menuOpen);
    });
  }

  // Закрытие мобильного меню при клике на ссылку
  var navItems = document.querySelectorAll('.mobile-menu a');
  navItems.forEach(function (item) {
    item.addEventListener('click', function () {
      if (menuOpen) setMobileMenu(false);
    });
  });

  // Шапка: состояние скрытия и «заморозка» на время перехода по якорю
  var header = document.getElementById('site-header');
  var lastScroll = window.pageYOffset;
  var suppressHide = false; // true, пока идёт прокрутка к якорю

  function keepHeaderVisible() {
    if (header) header.style.transform = 'translateY(0)';
  }

  // Не даём шапке исчезнуть, пока идёт плавная прокрутка к секции.
  // Ждём, пока позиция скролла перестанет меняться, и только потом
  // возвращаем обычное поведение.
  function suppressHideWhileScrolling() {
    if (!header) return;
    suppressHide = true;
    keepHeaderVisible();

    var lastY = window.pageYOffset;
    var moved = false;
    var stableFrames = 0;
    var startTime = Date.now();

    function finish() {
      suppressHide = false;
      lastScroll = window.pageYOffset;
    }

    function check() {
      var y = window.pageYOffset;

      if (Math.abs(y - lastY) >= 1) {
        // Прокрутка идёт
        moved = true;
        stableFrames = 0;
        lastY = y;
      } else if (moved) {
        // Прокрутка остановилась
        stableFrames++;
        if (stableFrames >= 3) {
          finish();
          return;
        }
      } else if (Date.now() - startTime > 200) {
        // Прокрутка так и не началась (секция уже на экране)
        finish();
        return;
      }

      requestAnimationFrame(check);
    }

    requestAnimationFrame(check);
  }

  // Плавная прокрутка к якорям
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var targetId = this.getAttribute('href');
      if (targetId === '#') return;
      var target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        var offset = header ? header.offsetHeight : 0;
        var top = target.getBoundingClientRect().top + window.pageYOffset - offset;
        suppressHideWhileScrolling();
        window.scrollTo({ top: top, behavior: 'smooth' });
      }
    });
  });

  // CRM-формы заявки (блок риэлтора и контакты)
  var leadForms = document.querySelectorAll('.lead-form');
  if (leadForms.length > 0) {
    var crmConfig = window.__CRM_CONFIG__ || {};
    var endpoint = crmConfig.endpoint || '';
    var analyticsEnabled = !!(window.__ANALYTICS_CONFIG__ && window.__ANALYTICS_CONFIG__.enabled);

    var trackFormEvent = function (action) {
      if (!analyticsEnabled) return;
      var counter = window.yaCounter;
      if (counter && counter.hit) counter.hit('form:' + action);
    };

    leadForms.forEach(function (form) {
      var submitBtn = form.querySelector('[type="submit"]');
      var statusEl = form.querySelector('.form-status');
      var nameEl = form.querySelector('[name="name"]');
      var phoneEl = form.querySelector('[name="phone"]');
      var commentEl = form.querySelector('[name="comment"]');
      var consentEl = form.querySelector('[name="consent"]');
      var errName = form.querySelector('[data-error="name"]');
      var errPhone = form.querySelector('[data-error="phone"]');
      var errConsent = form.querySelector('[data-error="consent"]');

      // Кнопка отправки активна только при отмеченном согласии на обработку ПДн.
      if (consentEl && submitBtn) {
        var syncSubmitState = function () {
          submitBtn.disabled = !consentEl.checked;
          if (consentEl.checked && errConsent) errConsent.textContent = '';
        };
        consentEl.addEventListener('change', syncSubmitState);
        syncSubmitState();
      }

      // Track form start
      trackFormEvent('form_start');

      form.addEventListener('submit', function (e) {
        e.preventDefault();

        if (submitBtn.disabled) return; // Защита от повторной отправки

        var hasErrors = false;

        // Сброс ошибок
        if (errName) errName.textContent = '';
        if (errPhone) errPhone.textContent = '';
        if (errConsent) errConsent.textContent = '';
        if (nameEl) nameEl.style.borderColor = '';
        if (phoneEl) phoneEl.style.borderColor = '';

        // Валидация
        var name = nameEl ? nameEl.value.trim() : '';
        var phone = phoneEl ? phoneEl.value.trim() : '';

        if (!name || name.length < 2) {
          if (errName) errName.textContent = 'Введите ваше имя';
          if (nameEl) nameEl.style.borderColor = '#c0392b';
          hasErrors = true;
        }

        if (!phone || phone.replace(/[^+\d]/g, '').length < 6) {
          if (errPhone) errPhone.textContent = 'Введите корректный номер телефона';
          if (phoneEl) phoneEl.style.borderColor = '#c0392b';
          hasErrors = true;
        }

        if (consentEl && !consentEl.checked) {
          if (errConsent) errConsent.textContent = 'Отметьте согласие на обработку персональных данных';
          hasErrors = true;
        }

        if (hasErrors) return;

        // Способы связи (чекбоксы, можно несколько)
        var methodEls = form.querySelectorAll('[name="contactMethods"]:checked');

        // Проверяем, является ли это формой на главной странице
        var isHomeLeadForm = form.id === 'home-lead-form';
        var comment = commentEl ? commentEl.value.trim() : '';
        var finalComment = isHomeLeadForm ? comment : '(заявка по жк форма) ' + comment;

        var contact_methods = Array.prototype.map.call(methodEls, function (el) {
          return el.value;
        })

        // Отправка
        var data = {
          landing_id: 'krasnodarnedvizhimost',
          name: name,
          phone: phone,
          contact_methods: contact_methods.length ? contact_methods : ["phone_call"],
          comment: finalComment
        };

        if (!endpoint) {
          if (statusEl) {
            statusEl.textContent = '❌ Отправка заявки пока не настроена. Позвоните нам по телефону.';
            statusEl.className = 'form-status form-status--error';
          }
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Отправка...';
        if (statusEl) {
          statusEl.textContent = '';
          statusEl.className = 'form-status';
        }

        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        })
          .then(function (res) {
            if (res.ok) {
              if (statusEl) {
                statusEl.textContent = 'Заявка отправлена! Мы свяжемся с вами в ближайшее время.';
                statusEl.className = 'form-status form-status--success';
              }
              form.reset();
              trackFormEvent('form_submit');
            } else {
              throw new Error('Сервер вернул ошибку: ' + res.status);
            }
          })
          .catch(function (err) {
            if (statusEl) {
              statusEl.textContent = '❌ Ошибка при отправке. Попробуйте позже или свяжитесь по телефону.';
              statusEl.className = 'form-status form-status--error';
            }
            console.error('CRM submit error:', err);
          })
          .finally(function () {
            if (consentEl && !consentEl.checked) {
              submitBtn.disabled = true;
            } else {
              submitBtn.disabled = false;
            }
            submitBtn.textContent = 'Отправить заявку';
          });
      });
    });
  }

  // ===== ТОСТЫ: ненавязчивые всплывающие уведомления =====

  function showToast(message) {
    var container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);

    // Плавное появление, затем автоскрытие
    requestAnimationFrame(function () {
      toast.classList.add('toast--visible');
    });

    setTimeout(function () {
      toast.classList.remove('toast--visible');
      toast.addEventListener('transitionend', function () {
        toast.remove();
      });
    }, 2500);
  }

  // Копирование телефона в буфер при клике (только на десктопе)
  var phoneLink = document.querySelector('.hero-phone[data-copy-phone]');
  if (phoneLink) {
    phoneLink.addEventListener('click', function (e) {
      // Проверяем, что это десктоп (ширина экрана > 768px)
      if (window.innerWidth <= 768) return;

      e.preventDefault();
      var phone = this.getAttribute('data-copy-phone');

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(phone).then(function () {
          showToast('Телефон скопирован!');
        }).catch(function (err) {
          console.error('Clipboard error:', err);
          // Fallback: открываем звонок
          window.location.href = phoneLink.href;
        });
      } else {
        // Fallback для старых браузеров
        window.location.href = phoneLink.href;
      }
    });
  }

  // Уведомление при выборе мессенджера в форме заявки (мобильные круглые кнопки)
  document.querySelectorAll('.contact-chip input[type="checkbox"]').forEach(function (chip) {
    chip.addEventListener('change', function () {
      var name = this.getAttribute('aria-label') || 'Способ связи';
      showToast(this.checked ? name + ' — выбран' : name + ' — снят');
    });
  });

  // Показ/скрытие header при скролле
  if (header) {
    window.addEventListener('scroll', function () {
      var currentScroll = window.pageYOffset;

      // Во время перехода по якорю шапку не скрываем
      if (suppressHide) {
        keepHeaderVisible();
        lastScroll = currentScroll;
        return;
      }

      if (currentScroll > 200) {
        header.style.transform = currentScroll < lastScroll ? 'translateY(0)' : 'translateY(-100%)';
      } else {
        header.style.transform = 'translateY(0)';
      }
      lastScroll = currentScroll;
    }, { passive: true });
  }
})();
