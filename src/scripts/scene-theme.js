// src/scripts/scene-theme.js
// Переключатель «День / Ночь» в шапке главной страницы.
// Управляет темой интерфейса (классы theme-day / theme-night на <html>)
// и сообщает сцене (animation.js), какой час отрисовывать.
// Выбор сохраняется в localStorage.

(function () {
  'use strict';

  var STORAGE_KEY = 'lada_rielt_scene_theme';

  var root = document.documentElement;

  // Публичный API сцены: создаётся при её инициализации.
  function getScene() {
    return window.__sceneBackground || null;
  }

  function readSavedMode() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'day' || saved === 'night') return saved;
    } catch (e) {
      // localStorage может быть недоступен (приватный режим и т.п.)
    }
    return null;
  }

  function saveMode(mode) {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch (e) {
      // Игнорируем недоступное хранилище
    }
  }

  // Резервная установка темы, если сцена ещё не успела инициализироваться.
  function applyThemeFallback(theme) {
    root.classList.toggle('theme-day', theme === 'day');
    root.classList.toggle('theme-night', theme === 'night');
    root.setAttribute('data-scene-theme', theme);
  }

  function applyMode(mode) {
    var scene = getScene();

    if (scene && typeof scene.setHourMode === 'function') {
      scene.setHourMode(mode);
      return;
    }

    // Сцена недоступна (например, prefers-reduced-motion или нет canvas) —
    // просто выставляем тему.
    if (mode === 'day' || mode === 'night') {
      applyThemeFallback(mode);
    }
  }

  // Подсвечивает активную опцию. В режиме 'auto' (без сохранённого выбора)
  // ползунок/активная пилюля соответствуют текущей теме сцены.
  function syncButtons(mode) {
    var displayMode = mode;

    if (displayMode !== 'day' && displayMode !== 'night') {
      displayMode = root.classList.contains('theme-day') ? 'day' : 'night';
    }

    var toggle = document.querySelector('[data-theme-toggle]');
    if (toggle) toggle.setAttribute('data-active', displayMode);

    var buttons = document.querySelectorAll('[data-theme-toggle] [data-theme-value]');
    if (!buttons.length) return;

    Array.prototype.forEach.call(buttons, function (btn) {
      var isActive = btn.getAttribute('data-theme-value') === displayMode;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function currentMode() {
    var scene = getScene();
    if (scene && typeof scene.getHourMode === 'function') {
      return scene.getHourMode();
    }
    return root.classList.contains('theme-day') ? 'day' : 'night';
  }

  function setMode(mode) {
    if (mode !== 'day' && mode !== 'night') return;
    saveMode(mode);
    applyMode(mode);
    syncButtons(mode);
  }

  function init() {
    var saved = readSavedMode();
    var initial = saved || currentMode();

    // До инициализации сцены сразу выставляем тему, чтобы не мигало.
    if (saved) applyMode(saved);

    var toggle = document.querySelector('[data-theme-toggle]');
    if (toggle) {
      toggle.addEventListener('click', function (e) {
        var target = e.target && e.target.closest
          ? e.target.closest('[data-theme-value]')
          : null;

        var activeDay = root.classList.contains('theme-day');
        var mode = target
          ? target.getAttribute('data-theme-value')
          : (activeDay ? 'night' : 'day');

        setMode(mode);
      });
    }

    syncButtons(initial);

    // Сцена могла инициализироваться позже — синхронизируем сохранённый выбор.
    if (saved) {
      applyMode(saved);
      syncButtons(saved);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  // Экспортируем для сцены (она выставляет __sceneBackground).
  window.__sceneTheme = {
    setMode: setMode,
    getMode: currentMode,
    applyMode: applyMode,
    syncButtons: syncButtons,
    readSavedMode: readSavedMode,
  };
})();