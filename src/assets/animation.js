/* src/assets/animation.js */
/* Анимированный canvas-фон главной страницы (день/ночь).
   Подключается только главной страницей. Логика отрисовки сохранена,
   весь код обёрнут в initSceneBackground() и не засоряет глобальную область. */

function initSceneBackground() {
  'use strict';

  const cv = document.getElementById('scene');
  if (!cv) return null;

  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  const SUNRISE = 7.5;
  const SUNSET = 16.5;
  const WIND = 1;
  const LIT_PROB = 0.6;

  /* ================= CANVAS ================= */

  // Виртуальная сцена имеет фиксированные пропорции 16:9.
  const SCENE_ASPECT = 16 / 9;

  // Ограничение devicePixelRatio: на мобильных не выше 1.5
  const MAX_DPR = window.innerWidth < 768 ? 1.5 : 2;

  let W = 0;
  let H = 0;
  let dpr = 1;

  // Геометрия виртуальной сцены: масштаб по принципу cover,
  // привязка к правой части — здание не выезжает за кадр.
  let SW = 0;   // ширина виртуальной сцены
  let SH = 0;   // высота виртуальной сцены
  let OFFX = 0; // смещение сцены по X
  let OFFY = 0; // смещение сцены по Y

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    W = window.innerWidth;
    H = window.innerHeight;

    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);

    cv.style.width = W + 'px';
    cv.style.height = H + 'px';

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Виртуальная сцена 16:9, растягиваемая до cover.
    // На экранах 16:9 и шире масштаб совпадает с прежним (по высоте),
    // то есть картинка не изменяется.
    SW = Math.max(W, H * SCENE_ASPECT);
    SH = SW / SCENE_ASPECT;

    OFFX = W - SW;          // правый край сцены совпадает с правым краем экрана
    OFFY = (H - SH) / 2;    // по вертикали — по центру
  }

  /* ================= HELPERS ================= */

  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const lerpP = (p, q, t) => [
    lerp(p[0], q[0], t),
    lerp(p[1], q[1], t),
  ];

  const mix = (a, b, t) => [
    lerp(a[0], b[0], t),
    lerp(a[1], b[1], t),
    lerp(a[2], b[2], t),
  ];

  const css = (c, a = 1) =>
    `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  const fract = x => x - Math.floor(x);

  const hash = n =>
    fract(Math.sin(n * 127.1) * 43758.5453);

  // Перевод координат виртуальной сцены в экранные пиксели.
  const sx = u => OFFX + u * SW;
  const sy = v => OFFY + v * SH;

  /* ================= PALETTE ================= */

  const PAL = {
    skyTop: [[72, 110, 150], [7, 14, 40]],
    skyMid: [[116, 155, 196], [15, 31, 72]],
    skyBot: [[198, 216, 231], [27, 46, 86]],

    cloud: [[248, 250, 252], [38, 52, 84]],

    wall: [[224, 212, 193], [56, 60, 80]],
    wallSide: [[201, 188, 169], [42, 46, 66]],
    brick: [[148, 82, 62], [52, 30, 30]],

    frame: [[62, 64, 68], [14, 16, 24]],

    glass: [[136, 168, 200], [22, 26, 44]],
    glassHi: [[210, 228, 244], [34, 40, 62]],

    grass: [[104, 136, 80], [20, 34, 28]],
    grassDark: [[84, 116, 64], [16, 28, 24]],

    foliageD: [[56, 94, 56], [14, 28, 26]],
    foliageL: [[118, 158, 84], [28, 48, 40]],

    trunk: [[92, 66, 50], [30, 24, 22]],
  };

  const GLOW = [255, 200, 120];

  /* ================= TIME ================= */

  // Час сцены. По умолчанию — реальное время пользователя;
  // переключатель «День / Ночь» задаёт 12 или 23.
  // Смена анимируется в frame() через hourFrom/hourTo/hourAnim.
  const DAY_HOUR = 12;
  const NIGHT_HOUR = 23;
  const HOUR_TRANSITION_MS = 1200;

  let hourMode = 'auto';     // 'auto' | 'day' | 'night'
  let hourFrom = null;
  let hourTo = null;
  let hourAnimStart = 0;
  let hourCurrent = null;

  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function realHours() {
    const forced = getHourFromUrl();
    if (forced !== null) return forced;

    const d = new Date();
    return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  }

  function targetHours() {
    if (hourMode === 'day') return DAY_HOUR;
    if (hourMode === 'night') return NIGHT_HOUR;
    return realHours();
  }

  function currentHours(now) {
    const base = hourMode === 'auto'
      ? realHours()
      : (hourTo !== null ? hourTo : targetHours());

    if (hourTo === null) {
      hourCurrent = base;
      return base;
    }

    const p = clamp((now - hourAnimStart) / HOUR_TRANSITION_MS, 0, 1);
    const eased = easeInOutCubic(p);
    hourCurrent = lerp(hourFrom, hourTo, eased);

    if (p >= 1) {
      hourFrom = null;
      hourTo = null;
    }

    return hourCurrent;
  }

  function setHourMode(mode) {
    if (mode !== 'day' && mode !== 'night' && mode !== 'auto') return;
    if (mode === hourMode) return;

    const now = performance.now();
    const from = hourCurrent !== null ? hourCurrent : targetHours();

    hourMode = mode;

    if (mode === 'auto') {
      hourFrom = null;
      hourTo = null;
    } else {
      hourFrom = from;
      hourTo = mode === 'day' ? DAY_HOUR : NIGHT_HOUR;
      hourAnimStart = now;
    }

    // Анимация часа сама по себе не «двигает» облака при reduced-motion,
    // поэтому кадр нужно перерисовать принудительно.
    requestStaticFrame();
  }

  function dayInfo(h) {
    const t = (h - SUNRISE) / (SUNSET - SUNRISE);
    const alt = Math.sin(Math.PI * clamp(t, 0, 1));
    const day = clamp(alt * 3.2, 0, 1);

    return {
      h, t, alt, day,
      night: 1 - day,
    };
  }

  /* ================= SKY ================= */

  const stars = [];

  for (let i = 0; i < 130; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random() * 0.55,
      r: 0.4 + Math.random() * 1.1,
      ph: Math.random() * TAU,
    });
  }

  function drawSky(env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);

    g.addColorStop(0, css(mix(PAL.skyTop[1], PAL.skyTop[0], env.day)));
    g.addColorStop(0.55, css(mix(PAL.skyMid[1], PAL.skyMid[0], env.day)));
    g.addColorStop(1, css(mix(PAL.skyBot[1], PAL.skyBot[0], env.day)));

    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawStars(env, t) {
    if (env.night < 0.05) return;

    ctx.fillStyle = '#fff';

    for (const s of stars) {
      ctx.globalAlpha = env.night * (0.25 + 0.75 * Math.abs(Math.sin(t * 1.7 + s.ph)));

      ctx.beginPath();
      ctx.arc(sx(s.x), sy(s.y), s.r, 0, TAU);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  function drawSun(env) {
    if (env.t <= -0.02 || env.t >= 1.02) return;

    const tt = clamp(env.t, 0, 1);

    const x = sx(lerp(0.15, 0.85, tt));
    const y = sy(0.60) - Math.sin(Math.PI * tt) * SH * 0.52;

    const r = SH * 0.032;

    const col = mix(
      [255, 150, 80],
      [255, 244, 214],
      clamp(env.alt * 2, 0, 1)
    );

    const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 7);

    g.addColorStop(0, css(col, 0.55));
    g.addColorStop(1, css(col, 0));

    ctx.fillStyle = g;
    ctx.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);

    ctx.fillStyle = css(col, 0.95);

    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function drawMoon(env) {
    if (env.night < 0.05) return;

    const nt = clamp(
      (env.h + 24 - SUNSET) / (24 - SUNSET + SUNRISE),
      0, 1
    );

    const x = sx(lerp(0.15, 0.85, nt));
    const y = sy(0.66) - Math.sin(Math.PI * nt) * SH * 0.5;
    const r = SH * 0.032;

    const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 5);

    g.addColorStop(0, `rgba(210,220,255,${0.35 * env.night})`);
    g.addColorStop(1, 'rgba(210,220,255,0)');

    ctx.fillStyle = g;
    ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);

    ctx.fillStyle = `rgba(232,238,248,${0.95 * env.night})`;

    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  /* ================= CLOUDS ================= */

  const clouds = [];

  for (let i = 0; i < 7; i++) {
    const puffs = [];
    const n = 4 + ((Math.random() * 4) | 0);

    for (let k = 0; k < n; k++) {
      puffs.push({
        dx: (Math.random() - 0.5) * 150,
        dy: (Math.random() - 0.5) * 40,
        r: 24 + Math.random() * 36,
      });
    }

    clouds.push({
      x: Math.random() * 1.4 - 0.2,
      y: 0.06 + Math.random() * 0.32,
      s: 0.5 + Math.random() * 0.9,
      v: 0.008 + Math.random() * 0.014,
      a: 0.45 + Math.random() * 0.35,
      puffs,
    });
  }

  function drawClouds(env, dt, windNow) {
    const col = mix(PAL.cloud[1], PAL.cloud[0], env.day);
    const k = SH / 900;

    for (const c of clouds) {
      c.x += c.v * dt * (0.6 + windNow * 0.5);

      if (c.x > 1.25) c.x = -0.35;

      const x = sx(c.x);
      const y = sy(c.y);

      ctx.fillStyle = css(col, c.a);

      for (const p of c.puffs) {
        ctx.beginPath();

        ctx.ellipse(
          x + p.dx * c.s * k * 3,
          y + p.dy * c.s * k,
          p.r * c.s * k * 2.2,
          p.r * c.s * k * 1.3,
          0, 0, TAU
        );

        ctx.fill();
      }
    }
  }

  /* ================= BUILDINGS ================= */

  // ВАЖНО: координаты quadPoint возвращаются в пикселях.

  function quadPoint(q, u, v) {
    const top = lerpP(q[3], q[2], u);
    const bot = lerpP(q[0], q[1], u);

    const p = lerpP(bot, top, v);

    return [sx(p[0]), sy(p[1])];
  }

  function quadPath(q) {
    ctx.beginPath();

    ctx.moveTo(sx(q[0][0]), sy(q[0][1]));
    ctx.lineTo(sx(q[1][0]), sy(q[1][1]));
    ctx.lineTo(sx(q[2][0]), sy(q[2][1]));
    ctx.lineTo(sx(q[3][0]), sy(q[3][1]));

    ctx.closePath();
  }

  function rowsEven(v0, v1, n, pad) {
    const out = [];
    const step = (v1 - v0) / n;

    for (let i = 0; i < n; i++) {
      out.push({
        v0: v0 + i * step + pad,
        v1: v0 + (i + 1) * step - pad,
      });
    }

    return out;
  }

  function facade(id, q, colN, colMu, colGap, rows, opts) {
    const cell = (1 - 2 * colMu) / colN;
    const w = cell * (1 - colGap);
    const wins = [];

    rows.forEach((rw, ri) => {
      for (let c = 0; c < colN; c++) {
        const u0 = colMu + c * cell + (cell - w) / 2;

        wins.push({
          u0,
          u1: u0 + w,
          v0: rw.v0,
          v1: rw.v1,
          seed: hash(id * 9.31 + ri * 5.7 + c * 17.3),
        });
      }
    });

    return Object.assign(
      { q, wins, colN, colMu, colGap },
      opts
    );
  }

  const FRONT = facade(
    1,
    [[0.415, 0.945], [0.787, 0.90], [0.787, 0.055], [0.415, 0.335]],
    9, 0.05, 0.38,
    rowsEven(0.085, 0.80, 5, 0.022).concat([
      { v0: 0.845, v1: 0.955 },
    ]),
    { wall: 'wall' }
  );

  const SIDE = facade(
    2,
    [[0.787, 0.905], [1.04, 0.74], [1.04, 0.02], [0.787, 0.055]],
    5, 0.07, 0.40,
    rowsEven(0.10, 0.76, 5, 0.02).concat([
      { v0: 0.82, v1: 0.925 },
    ]),
    { wall: 'wallSide' }
  );

  const BRICK = facade(
    3,
    [[0.345, 0.975], [0.505, 0.94], [0.505, 0.435], [0.345, 0.575]],
    4, 0.09, 0.45,
    rowsEven(0.05, 0.88, 6, 0.02),
    { wall: 'brick' }
  );

  /* ================= WINDOW LIGHT ================= */

  function winBright(seed, t) {
    const slot = Math.floor(t / 22 + seed * 50);

    const on = seed < LIT_PROB
      ? hash(slot * 7.13 + seed * 101) < 0.93
      : hash(slot * 3.71 + seed * 57) < 0.10;

    return on
      ? 0.75 + 0.25 * Math.sin(t * 3 + seed * 40)
      : 0;
  }

  function windowPath(q, u0, v0, u1, v1) {
    const A = quadPoint(q, u0, v0);
    const B = quadPoint(q, u1, v0);
    const C = quadPoint(q, u1, v1);
    const D = quadPoint(q, u0, v1);

    ctx.beginPath();

    ctx.moveTo(A[0], A[1]);
    ctx.lineTo(B[0], B[1]);
    ctx.lineTo(C[0], C[1]);
    ctx.lineTo(D[0], D[1]);

    ctx.closePath();

    return [A, B, C, D];
  }

  /* ================= REALISTIC WINDOWS ================= */

  function drawWindow(f, w, pal, env, t) {
    const q = f.q;

    const [A, B, C, D] = windowPath(q, w.u0, w.v0, w.u1, w.v1);

    const bright = env.night * winBright(w.seed, t);

    const width = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const height = Math.hypot(D[0] - A[0], D[1] - A[1]);

    ctx.save();

    // Глубокий оконный проём
    ctx.fillStyle = 'rgba(10,15,22,0.48)';
    ctx.fill();

    // Стекло
    const glass = ctx.createLinearGradient(A[0], A[1], D[0], D[1]);

    if (bright > 0.025) {
      glass.addColorStop(0, 'rgba(255,218,160,0.98)');
      glass.addColorStop(0.5, 'rgba(255,187,112,0.98)');
      glass.addColorStop(1, 'rgba(130,77,40,0.98)');
    } else {
      glass.addColorStop(0, css(mix([22, 32, 48], [143, 179, 207], env.day)));
      glass.addColorStop(0.5, css(mix([19, 29, 45], [102, 142, 177], env.day)));
      glass.addColorStop(1, css(mix([10, 18, 32], [53, 82, 112], env.day)));
    }

    ctx.fillStyle = glass;
    ctx.fill();

    // Отражения и интерьер строго внутри стекла
    ctx.save();

    windowPath(q, w.u0, w.v0, w.u1, w.v1);
    ctx.clip();

    if (bright > 0.025) {
      // Свет внутри помещения
      const interior = ctx.createLinearGradient(A[0], A[1], A[0], D[1]);

      interior.addColorStop(0, `rgba(255,225,170,${bright * 0.15})`);
      interior.addColorStop(1, `rgba(255,159,76,${bright * 0.65})`);

      ctx.fillStyle = interior;
      ctx.fillRect(A[0] - 2, A[1] - 2, width + 4, height + 4);

      // Тёмный силуэт мебели
      ctx.fillStyle = `rgba(49,34,25,${bright * 0.35})`;

      ctx.fillRect(
        A[0] + width * 0.12,
        A[1] + height * 0.76,
        width * 0.75,
        height * 0.15
      );
    } else {
      // Отражение неба
      const reflection = ctx.createLinearGradient(A[0], A[1], C[0], C[1]);

      reflection.addColorStop(0, `rgba(220,237,250,${0.32 * env.day})`);
      reflection.addColorStop(0.45, `rgba(120,164,198,${0.18 * env.day})`);
      reflection.addColorStop(1, `rgba(20,35,55,${0.28 * env.day})`);

      ctx.fillStyle = reflection;
      ctx.fillRect(A[0] - 2, A[1] - 2, width + 4, height + 4);

      // Блик на стекле
      ctx.fillStyle = `rgba(255,255,255,${0.13 * env.day})`;

      ctx.beginPath();

      ctx.moveTo(A[0], A[1]);
      ctx.lineTo(A[0] + width * 0.27, A[1]);
      ctx.lineTo(A[0] + width * 0.08, A[1] + height);
      ctx.lineTo(A[0], A[1] + height);

      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();

    // Рамка окна: верхняя и боковые стороны.
    // Нижнюю чёрную линию не рисуем.
    ctx.strokeStyle = css(pal.frame);
    ctx.lineWidth = Math.max(1.5, SH * 0.002);

    ctx.beginPath();

    ctx.moveTo(A[0], A[1]);
    ctx.lineTo(D[0], D[1]);
    ctx.lineTo(C[0], C[1]);
    ctx.lineTo(B[0], B[1]);

    ctx.stroke();

    // Переплёты
    const mTop = lerpP(A, B, 0.5);
    const mBot = lerpP(D, C, 0.5);

    const mL = lerpP(A, D, 0.5);
    const mR = lerpP(B, C, 0.5);

    ctx.strokeStyle = css(pal.frame);
    ctx.lineWidth = Math.max(1.5, SH * 0.002);

    ctx.beginPath();

    ctx.moveTo(mTop[0], mTop[1]);
    ctx.lineTo(mBot[0], mBot[1]);

    ctx.moveTo(mL[0], mL[1]);
    ctx.lineTo(mR[0], mR[1]);

    ctx.stroke();

    // Убраны балконные ограждения и чёрные полоски.

    ctx.restore();
  }

  /* ================= FACADE DETAILS ================= */

  function drawFacadeDetails(f, env) {
    const q = f.q;

    ctx.save();

    quadPath(q);
    ctx.clip();

    // Горизонтальные межэтажные пояса
    for (let i = 1; i < 6; i++) {
      const v = i / 6;

      const a = quadPoint(q, 0, v);
      const b = quadPoint(q, 1, v);

      ctx.strokeStyle = 'rgba(25,25,25,0.12)';
      ctx.lineWidth = SH * 0.004;

      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255,245,225,${0.14 * env.day})`;
      ctx.lineWidth = Math.max(1, SH * 0.0015);

      ctx.beginPath();
      ctx.moveTo(a[0], a[1] - SH * 0.002);
      ctx.lineTo(b[0], b[1] - SH * 0.002);
      ctx.stroke();
    }

    // Фактура каменной отделки
    for (let i = 0; i < 100; i++) {
      const u = hash(i * 17.31 + f.colN);
      const v = hash(i * 31.73 + f.colN * 2);

      const p = quadPoint(q, u, v);

      const size = SH * (0.001 + hash(i * 9.7) * 0.002);

      ctx.fillStyle = i % 2
        ? 'rgba(255,245,225,0.035)'
        : 'rgba(20,25,30,0.045)';

      ctx.fillRect(p[0], p[1], size * 2, size);
    }

    ctx.restore();
  }

  function drawFacade(f, pal, env, t) {
    quadPath(f.q);

    ctx.fillStyle = css(pal[f.wall]);
    ctx.fill();

    drawFacadeDetails(f, env);

    for (const w of f.wins) {
      drawWindow(f, w, pal, env, t);
    }
  }

  /* ================= WALL LIGHTS ================= */

  function drawSconces(env) {
    if (env.night < 0.03) return;

    const spots = [];

    const put = (f, cols, vs) => {
      const cell = (1 - 2 * f.colMu) / f.colN;

      for (const c of cols) {
        const u = f.colMu + c * cell + cell / 2;

        for (const v of vs) {
          spots.push(quadPoint(f.q, u, v));
        }
      }
    };

    put(FRONT, [1, 3, 5, 7], [0.30, 0.62]);
    put(SIDE, [1, 3], [0.30, 0.60]);

    for (const [x, y] of spots) {
      const r = SH * 0.05;

      const g = ctx.createRadialGradient(x, y, 1, x, y, r);

      g.addColorStop(0, css(GLOW, 0.55 * env.night));
      g.addColorStop(1, css(GLOW, 0));

      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      ctx.fillStyle = css([255, 235, 190], env.night);

      ctx.beginPath();
      ctx.arc(x, y, SH * 0.004, 0, TAU);
      ctx.fill();
    }
  }

  /* ================= ENTRANCE CANOPY ================= */

  function drawCanopy(env) {
    const col = mix([40, 32, 26], [92, 72, 48], env.day);

    ctx.fillStyle = css(col);

    ctx.beginPath();

    ctx.moveTo(sx(0.60), sy(0.80));
    ctx.lineTo(sx(0.76), sy(0.775));
    ctx.lineTo(sx(0.77), sy(0.72));
    ctx.lineTo(sx(0.61), sy(0.745));

    ctx.closePath();
    ctx.fill();

    if (env.night > 0.03) {
      const g = ctx.createLinearGradient(0, sy(0.78), 0, sy(0.86));

      g.addColorStop(0, css(GLOW, 0.4 * env.night));
      g.addColorStop(1, css(GLOW, 0));

      ctx.fillStyle = g;
      ctx.fillRect(sx(0.60), sy(0.78), 0.17 * SW, 0.08 * SH);
    }
  }

  /* ================= GROUND ================= */

  function drawGround(env) {
    const hor = sy(0.87);

    const g = ctx.createLinearGradient(0, hor, 0, H);

    g.addColorStop(0, css(mix(PAL.grassDark[1], PAL.grassDark[0], env.day)));
    g.addColorStop(1, css(mix(PAL.grass[1], PAL.grass[0], env.day)));

    ctx.fillStyle = g;
    ctx.fillRect(0, hor - 1, W, H - hor + 1);

    ctx.fillStyle = css(
      mix([46, 48, 52], [196, 192, 184], env.day), 0.9
    );

    ctx.beginPath();

    ctx.moveTo(sx(0.28), H);
    ctx.lineTo(sx(0.86), H);
    ctx.lineTo(sx(0.80), hor + 0.015 * SH);
    ctx.lineTo(sx(0.44), hor + 0.02 * SH);

    ctx.closePath();
    ctx.fill();
  }

  /* ================= PATH DETAILS ================= */

  function drawPathDetails(env) {
    ctx.save();

    ctx.strokeStyle = `rgba(30,35,40,${0.20 + env.night * 0.15})`;
    ctx.lineWidth = Math.max(1, SH * 0.0015);

    for (let i = 0; i < 15; i++) {
      const t = i / 14;

      const y = lerp(sy(0.895), H, t);
      const left = lerp(sx(0.43), sx(0.28), t);
      const right = lerp(sx(0.80), sx(0.86), t);

      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }

    for (let i = 0; i <= 8; i++) {
      const u = i / 8;

      ctx.beginPath();

      ctx.moveTo(sx(lerp(0.44, 0.80, u)), sy(0.89));
      ctx.lineTo(sx(lerp(0.28, 0.86, u)), H);

      ctx.stroke();
    }

    ctx.restore();
  }

  /* ================= BUSHES ================= */

  // Радиус куста хранится в долях высоты сцены и умножается на SH
  // при отрисовке — иначе после resize он оставался бы прежним.
  const bushes = [];

  for (let i = 0; i < 26; i++) {
    const r = 0.018 + Math.random() * 0.028;

    const b = {
      x: Math.random(),
      y: 0.885 + Math.random() * 0.09,
      r,
      tone: Math.random() < 0.5,
      ph: Math.random() * TAU,
      fs: [],
    };

    if (Math.random() < 0.45) {
      const n = 3 + ((Math.random() * 4) | 0);

      for (let k = 0; k < n; k++) {
        b.fs.push({
          dx: (Math.random() - 0.5) * r * 1.6,
          dy: (Math.random() - 0.4) * r,
          fr: r * (0.12 + Math.random() * 0.1),
        });
      }
    }

    bushes.push(b);
  }

  function drawBushes(env, t, windNow) {
    for (const b of bushes) {
      const r = b.r * SH;
      const bx = sx(b.x);
      const by = sy(b.y);

      const sw = Math.sin(t * 1.6 + b.ph) * r * 0.08 * windNow * WIND;

      ctx.fillStyle = css(
        b.tone
          ? mix(PAL.foliageD[1], PAL.foliageD[0], env.day)
          : mix(PAL.foliageL[1], PAL.foliageL[0], env.day)
      );

      ctx.beginPath();

      ctx.ellipse(
        bx + sw,
        by,
        r,
        r * 0.62,
        0, 0, TAU
      );

      ctx.fill();

      if (b.fs.length) {
        ctx.fillStyle = css([235, 238, 240], 0.15 + 0.85 * env.day);

        for (const f of b.fs) {
          ctx.beginPath();

          ctx.arc(
            bx + sw + f.dx * SH,
            by + f.dy * SH,
            f.fr * SH,
            0, TAU
          );

          ctx.fill();
        }
      }
    }
  }

  /* ================= LAMP ================= */

  const lamp = {
    x: 0.795,
    y: 0.985,
    h: 0.30,
  };

  function drawLamp(env) {
    const x = sx(lamp.x);
    const yb = sy(lamp.y);
    const yt = yb - SH * lamp.h;

    ctx.strokeStyle = css(mix([16, 16, 22], [52, 52, 58], env.day));

    ctx.lineWidth = Math.max(2, SH * 0.006);

    ctx.beginPath();
    ctx.moveTo(x, yb);
    ctx.lineTo(x, yt);
    ctx.stroke();

    ctx.fillStyle = css(mix([16, 16, 22], [52, 52, 58], env.day));

    ctx.fillRect(
      x - SH * 0.012,
      yt - SH * 0.014,
      SH * 0.024,
      SH * 0.022
    );

    if (env.night > 0.03) {
      const r = SH * 0.16;

      const g = ctx.createRadialGradient(x, yt, 2, x, yt, r);

      g.addColorStop(0, css(GLOW, 0.55 * env.night));
      g.addColorStop(1, css(GLOW, 0));

      ctx.fillStyle = g;
      ctx.fillRect(x - r, yt - r, r * 2, r * 2);

      ctx.fillStyle = css([255, 238, 190], env.night);

      ctx.beginPath();
      ctx.arc(x, yt, SH * 0.005, 0, TAU);
      ctx.fill();
    }
  }

  /* ================= TREES ================= */

  function makeTree(x, y, s, ph, front) {
    const blobs = [];

    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * TAU;
      const d = (0.02 + Math.random() * 0.09) * s;

      blobs.push({
        ux: Math.cos(ang) * d,
        uy: -0.27 * s + Math.sin(ang) * d * 0.75,
        r: (0.055 + Math.random() * 0.05) * s,
        tone: i % 2,
      });
    }

    return { x, y, s, ph, front, blobs };
  }

  // Центральные деревья опущены к земле.
  // Основания стволов теперь совпадают с нижней границей сцены.

  const trees = [
    makeTree(0.545, 1.015, 1.05, 1.3, false),
    makeTree(0.615, 1.015, 1.20, 2.9, false),
    makeTree(0.490, 1.015, 0.85, 0.5, false),

    makeTree(1.020, 1.015, 1.90, 2.2, true),
    makeTree(0.900, 1.15, 1.35, 4.1, true),
  ];

  function drawTree(tr, env, t, windNow) {
    const bx = sx(tr.x);
    const by = sy(tr.y);

    const sway = 0.035 * WIND * windNow * Math.sin(t * 1.05 + tr.ph);

    ctx.save();

    ctx.translate(bx, by);
    ctx.rotate(sway * 0.6);

    // Ствол
    ctx.strokeStyle = css(mix(PAL.trunk[1], PAL.trunk[0], env.day));

    ctx.lineWidth = Math.max(2, SH * 0.010 * tr.s);

    ctx.lineCap = 'round';

    ctx.beginPath();

    ctx.moveTo(0, 0);

    ctx.quadraticCurveTo(
      SH * 0.01 * tr.s,
      -SH * 0.14 * tr.s,
      0,
      -SH * 0.24 * tr.s
    );

    ctx.stroke();

    // Ветви
    ctx.lineWidth = Math.max(1, SH * 0.004 * tr.s);

    for (let i = 0; i < 5; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const y = -SH * (0.09 + i * 0.025) * tr.s;

      ctx.beginPath();

      ctx.moveTo(0, y);

      ctx.quadraticCurveTo(
        side * SH * 0.045 * tr.s,
        y - SH * 0.025 * tr.s,
        side * SH * 0.09 * tr.s,
        y - SH * 0.04 * tr.s
      );

      ctx.stroke();
    }

    // Крона
    for (const b of tr.blobs) {
      const x = b.ux * SH +
        Math.sin(t * 1.6 + tr.ph + b.ux * 9) * SH * 0.006 * WIND * windNow;

      const y = b.uy * SH;

      ctx.fillStyle = css(
        b.tone
          ? mix(PAL.foliageD[1], PAL.foliageD[0], env.day)
          : mix(PAL.foliageL[1], PAL.foliageL[0], env.day)
      );

      ctx.beginPath();
      ctx.arc(x, y, b.r * SH, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  /* ================= FLOWERS ================= */

  const flowers = [];

  for (let i = 0; i < 180; i++) {
    flowers.push({
      x: hash(i * 13.17),
      y: 0.875 + hash(i * 7.31) * 0.115,
      size: 0.001 + hash(i * 3.7) * 0.0025,
      phase: hash(i * 9.13) * TAU,
    });
  }

  function drawFlowerBeds(env, t, windNow) {
    const colors = [
      [235, 229, 210],
      [245, 240, 225],
      [218, 220, 205],
    ];

    for (let i = 0; i < flowers.length; i++) {
      const f = flowers[i];

      const px = sx(f.x);
      const py = sy(f.y);

      const size = SH * f.size;

      const sway = Math.sin(t * 1.4 + f.phase) * size * WIND * windNow;

      ctx.strokeStyle = css([65, 95, 48], 0.7);
      ctx.lineWidth = Math.max(1, SH * 0.001);

      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + sway, py - size * 4);
      ctx.stroke();

      ctx.fillStyle = css(
        colors[i % colors.length],
        0.55 + env.day * 0.4
      );

      ctx.beginPath();

      ctx.arc(
        px + sway,
        py - size * 4,
        size * 1.8,
        0, TAU
      );

      ctx.fill();
    }
  }

  /* ================= MAIN LOOP ================= */

  // prefers-reduced-motion: статичный кадр без движения облаков и ветра.
  const motionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const reducedMotion = () => !!(motionQuery && motionQuery.matches);

  let last = performance.now();
  let T = 0;
  let rafId = 0;
  let running = false;
  let destroyed = false;

  function render(now, dt) {
    const env = dayInfo(currentHours(now));

    // При reduced-motion ветер не меняется, облака не дрейфуют.
    const windNow = reducedMotion()
      ? 0
      : clamp(
        0.6 +
        0.4 * Math.sin(T * 0.13) +
        0.25 * Math.sin(T * 0.043 + 2),
        0.1, 1.4
      );

    const pal = {};

    for (const k in PAL) {
      pal[k] = mix(PAL[k][1], PAL[k][0], env.day);
    }

    // Небо
    drawSky(env);
    drawStars(env, T);
    drawMoon(env);
    drawSun(env);
    drawClouds(env, dt, windNow);

    // Здания
    drawFacade(BRICK, pal, env, T);
    drawFacade(SIDE, pal, env, T);
    drawFacade(FRONT, pal, env, T);

    drawCanopy(env);
    drawSconces(env);

    // Земля
    drawGround(env);
    drawPathDetails(env);

    // Дальний план
    for (const tr of trees) {
      if (!tr.front) {
        drawTree(tr, env, T, windNow);
      }
    }

    // Территория
    drawBushes(env, T, windNow);
    drawFlowerBeds(env, T, windNow);
    drawLamp(env);

    // Передний план
    for (const tr of trees) {
      if (tr.front) {
        drawTree(tr, env, T, windNow);
      }
    }

    // Тема интерфейса следует за временем суток сцены.
    applySceneTheme(env.day);
  }

  function frame(now) {
    if (!running) return;

    const dt = Math.min((now - last) / 1000, 0.05);

    last = now;

    // При reduced-motion время сцены не течёт — кадр статичен.
    if (!reducedMotion()) T += dt;

    render(now, reducedMotion() ? 0 : dt);

    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (running || destroyed) return;
    running = true;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Единичный статичный кадр (resize, смена темы, reduced-motion).
  function requestStaticFrame() {
    if (destroyed) return;
    if (running) return;

    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame((now) => {
      rafId = 0;
      last = now;
      render(now, 0);
    });
  }

  /* ================= THEME BRIDGE ================= */

  // Тема интерфейса переключается тем же значением часа, что и сцена,
  // поэтому классы меняются синхронно с анимацией дня/ночи.
  const THEME_DAY_AT = 0.5;
  let appliedTheme = null;

  function applySceneTheme(day) {
    let theme;

    if (hourMode === 'day') theme = 'day';
    else if (hourMode === 'night') theme = 'night';
    else theme = day >= THEME_DAY_AT ? 'day' : 'night';

    if (theme === appliedTheme) return;
    appliedTheme = theme;

    const root = document.documentElement;
    root.classList.toggle('theme-day', theme === 'day');
    root.classList.toggle('theme-night', theme === 'night');
    root.dataset.sceneTheme = theme;
  }

  /* ================= LISTENERS ================= */

  function onResize() {
    resize();
    requestStaticFrame();
  }

  function onVisibilityChange() {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  }

  function onMotionChange() {
    requestStaticFrame();
  }

  resize();
  appliedTheme = null;
  render(performance.now(), 0);

  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibilityChange);

  if (motionQuery) {
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', onMotionChange);
    } else if (typeof motionQuery.addListener === 'function') {
      motionQuery.addListener(onMotionChange);
    }
  }

  // Анимация запускается только при видимой вкладке.
  if (!document.hidden) start();

  // Если в URL задан ?hour=, программные вызовы setHourMode (восстановление
  // сохранённой темы и т.п.) игнорируются, пока пользователь сам не нажал
  // на страницу или клавишу.
  const hourFromUrl = getHourFromUrl() !== null;
  let userInteracted = false;
  const markInteracted = () => { userInteracted = true; };

  document.addEventListener('pointerdown', markInteracted, { capture: true, once: true });
  document.addEventListener('keydown', markInteracted, { capture: true, once: true });

  /* ================= PUBLIC API ================= */

  const api = {
    setHourMode(mode) {
      if (hourFromUrl) return; // ?hour= важнее любых внешних переключений
      setHourMode(mode);
    },
    getHourMode: () => hourMode,
    start,
    stop,
    destroy() {
      destroyed = true;
      stop();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      if (motionQuery) {
        if (typeof motionQuery.removeEventListener === 'function') {
          motionQuery.removeEventListener('change', onMotionChange);
        } else if (typeof motionQuery.removeListener === 'function') {
          motionQuery.removeListener(onMotionChange);
        }
      }

      if (window.__sceneBackground === api) {
        window.__sceneBackground = null;
      }
    },
  };

  // Публичный API для переключателя темы (scene-theme.js).
  window.__sceneBackground = api;

  return api;
}

window.initSceneBackground = window.initSceneBackground || initSceneBackground;

function bootSceneBackground() {
  if (window.__sceneBackground) return window.__sceneBackground;

  const scene = window.initSceneBackground();
  window.__sceneBackground = scene || null;

  return scene;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootSceneBackground, { once: true });
} else {
  bootSceneBackground();
}

// Час из адресной строки: ?hour=12 или ?hour=7.5 (допустимо 0–24).
// Некорректное значение игнорируется, тогда берётся реальное время.
function getHourFromUrl() {
  try {
    const raw = new URLSearchParams(window.location.search).get('hour');
    if (raw === null || raw.trim() === '') return null;

    const h = Number(raw.replace(',', '.'));
    if (!Number.isFinite(h) || h < 0 || h > 24) return null;

    return h;
  } catch (e) {
    return null;
  }
}