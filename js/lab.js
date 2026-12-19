/* The Water Lab: drawing and controls. The equations live in physics.js. */
(() => {
  const P = window.Physics, $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const INK = '#14232B', LINE = '#1E4E5C', SOFT = '#4F5F66', GREY = '#7E8D93', DYE = '#B4233A', WATER = '#E4EEF2', SED = '#F4F0E8', FONT = "'IBM Plex Sans Condensed','Arial Narrow',sans-serif";
  const fmt = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  /* ---- challenges, remembered in this browser only ---- */
  const KEY = 'water-lab', NAMES = ['storm', 'channel', 'tracer', 'well']; let done = [];
  try { done = JSON.parse(localStorage.getItem(KEY) || '[]').filter(n => NAMES.includes(n)); } catch (e) { done = []; }
  function score() {
    NAMES.forEach(n => { $(n + 'Chal').classList.toggle('done', done.includes(n)); document.querySelector(`[data-j=${n}]`).classList.toggle('done', done.includes(n)); });
    $('score').textContent = !done.length ? '' : done.length === 4 ? 'All four challenges beaten. You think like a hydrologist.' : `${done.length} of 4 challenges beaten`;
  }
  function verdict(n, win, text) {
    document.querySelector(`#${n}Chal .res`).textContent = text;
    if (win && !done.includes(n)) { done.push(n); try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* private mode */ } score(); }
  }

  /* ---- canvas helpers ---- */
  const scenes = [];
  function scene(id, draw) {
    const cv = $(id), o = { cv, ctx: cv.getContext('2d'), w: 0, h: 0, on: false, draw, t: 0 };
    o.paint = (dt = 0) => { if (!o.w) return; o.t += dt; o.ctx.setTransform(o.d, 0, 0, o.d, 0, 0); o.draw(o.ctx, o.w, o.h, dt, o.t); };
    const fit = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; o.d = Math.min(2, devicePixelRatio || 1); o.w = r.width; o.h = r.height; cv.width = o.w * o.d; cv.height = o.h * o.d; o.paint(); };
    new ResizeObserver(fit).observe(cv); new IntersectionObserver(e => { o.on = e[0].isIntersecting; }).observe(cv); fit(); scenes.push(o); return o;
  }
  let last = 0;
  function loop(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!calm.matches) for (const s of scenes) if (s.on && !s.still) s.paint(dt); requestAnimationFrame(loop); }
  function text(c, s, x, y, o = {}) { // label with a white halo so it reads over line work
    c.font = `${o.b ? 500 : 400} ${o.s || 14}px ${FONT}`; c.textAlign = o.a || 'left'; c.textBaseline = 'middle';
    if (o.halo !== 0) { c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = o.halo || 'rgba(255,255,255,.92)'; c.strokeText(s, x, y); } c.fillStyle = o.c || SOFT; c.fillText(s, x, y);
  }
  function arrow(c, x1, y1, x2, y2, head = 6) {
    const a = Math.atan2(y2 - y1, x2 - x1); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - head * Math.cos(a - .4), y2 - head * Math.sin(a - .4)); c.lineTo(x2 - head * Math.cos(a + .4), y2 - head * Math.sin(a + .4)); c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
  }
  function grid(c, w, h) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.lineWidth = 1;
    c.strokeStyle = '#F0F3F4'; c.beginPath(); for (let x = .5; x < w; x += 12) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = .5; y < h; y += 12) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
    c.strokeStyle = '#E3E9EB'; c.beginPath(); for (let x = .5; x < w; x += 60) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = .5; y < h; y += 60) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
  }
  function tile(size, draw) { const t = document.createElement('canvas'); t.width = t.height = size; draw(t.getContext('2d'), size); return t; }
  const tiles = {
    hatch: tile(10, (c, n) => { c.fillStyle = '#F1F3F4'; c.fillRect(0, 0, n, n); c.strokeStyle = '#97A4A9'; c.lineWidth = 1; c.beginPath(); c.moveTo(-1, n + 1); c.lineTo(n + 1, -1); c.stroke(); }),
    rock: tile(14, (c, n) => { c.fillStyle = '#E6E9EA'; c.fillRect(0, 0, n, n); c.strokeStyle = '#8D9BA1'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, n); c.lineTo(n, 0); c.moveTo(-n / 2, n / 2); c.lineTo(n / 2, -n / 2); c.moveTo(n / 2, n * 1.5); c.lineTo(n * 1.5, n / 2); c.stroke(); }),
    gravel: tile(64, (c, n) => { const q = rng(3); c.fillStyle = SED; c.fillRect(0, 0, n, n); c.strokeStyle = '#A2967F'; c.lineWidth = 1; for (let i = 0; i < 16; i++) { const r = 2 + q() * 4.5; c.beginPath(); c.ellipse(q() * n, q() * n, r * 1.25, r, q() * 3, 0, 7); c.stroke(); } }),
    sand: tile(48, (c, n) => { const q = rng(4); c.fillStyle = SED; c.fillRect(0, 0, n, n); c.fillStyle = '#9C907A'; for (let i = 0; i < 70; i++) c.fillRect(q() * n, q() * n, 1.3, 1.3); c.strokeStyle = '#A2967F'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(q() * n, q() * n, 1.6, 0, 7); c.stroke(); } }),
    silt: tile(40, (c, n) => { const q = rng(6); c.fillStyle = '#EFEBE2'; c.fillRect(0, 0, n, n); c.fillStyle = '#A59A86'; for (let i = 0; i < 150; i++) c.fillRect(q() * n, q() * n, 1, 1); c.strokeStyle = '#B3A994'; c.beginPath(); for (let y = 6; y < n; y += 13) { c.moveTo(2, y); c.lineTo(14, y); c.moveTo(22, y + 6); c.lineTo(34, y + 6); } c.stroke(); })
  };
  const pat = (c, k) => c.createPattern(tiles[k], 'repeat');
  function level(c, x, y, s = 'Water surface') { // the inverted-triangle water level symbol
    c.fillStyle = LINE; c.beginPath(); c.moveTo(x - 6, y - 10); c.lineTo(x + 6, y - 10); c.lineTo(x, y - 1); c.closePath(); c.fill();
    c.strokeStyle = LINE; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 9, y + 5); c.lineTo(x + 9, y + 5); c.moveTo(x - 5, y + 9); c.lineTo(x + 5, y + 9); c.stroke();
    if (s) text(c, s, x + 12, y - 6);
  }
  function plot(c, w, h, o) {
    c.clearRect(0, 0, w, h); const L = 54, R = w - 16, T = 34, B = h - 44, X = v => lerp(L, R, v / o.xm);
    const Y = o.log ? v => lerp(B, T, clamp((Math.log10(Math.max(v, 1e-9)) + 3) / 3, 0, 1)) : v => lerp(B, T, clamp(v / o.ym, 0, 1));
    c.lineWidth = 1; c.strokeStyle = '#E6ECEE'; c.beginPath();
    for (const v of o.yt) { c.moveTo(L, Y(v) + .5); c.lineTo(R, Y(v) + .5); } for (const v of o.xt) { c.moveTo(X(v) + .5, T - 8); c.lineTo(X(v) + .5, B); } c.stroke();
    c.strokeStyle = INK; c.beginPath(); c.moveTo(L + .5, T - 8); c.lineTo(L + .5, B + .5); c.lineTo(R, B + .5); c.stroke();
    for (const v of o.yt) text(c, o.yf ? o.yf(v) : fmt(v), L - 8, Y(v), { a: 'right', s: 13, halo: 0 });
    for (const v of o.xt) text(c, fmt(v), X(v), B + 15, { a: 'center', s: 13, halo: 0 });
    text(c, o.xl, (L + R) / 2, h - 11, { a: 'center', s: 14, halo: 0, c: INK }); text(c, o.yl, 10, 15, { s: 14, halo: 0, c: INK });
    c.save(); c.beginPath(); c.rect(L + 1, T - 8, R - L, B - T + 8); c.clip();
    for (const s of o.series) {
      const path = () => { c.beginPath(); s.pts.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); };
      if (s.fill) { path(); c.lineTo(X(s.pts[s.pts.length - 1][0]), B); c.lineTo(X(s.pts[0][0]), B); c.closePath(); c.fillStyle = s.fill; c.fill(); }
      path(); c.strokeStyle = s.c; c.lineWidth = s.w || 2; c.setLineDash(s.dash || []); c.stroke(); c.setLineDash([]);
    }
    if (o.line) { c.strokeStyle = INK; c.lineWidth = 1.2; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(L, Y(o.line[0])); c.lineTo(R, Y(o.line[0])); c.stroke(); c.setLineDash([]); }
    if (o.now != null) { c.strokeStyle = SOFT; c.lineWidth = 1; c.beginPath(); c.moveTo(X(o.now) + .5, T - 8); c.lineTo(X(o.now) + .5, B); c.stroke(); }
    c.restore(); if (o.line) text(c, o.line[1], R, Y(o.line[0]) - 12, { a: 'right', s: 13, c: INK });
    for (const s of o.series) if (s.tag) text(c, s.tag[0], clamp(X(s.tag[1]), L + 4, R - 4), clamp(Y(s.tag[2]), T + 6, B - 8), { s: 14, c: s.c === DYE ? DYE : INK, a: s.tag[3] || 'left' });
  }
  const bind = (ids, f) => ids.forEach(i => $(i).addEventListener('input', f));

  /* ================= 1. Rain ================= */
  {
    const r = rng(21), lots = [], N = 14;
    for (let i = 0; i < N; i++) lots.push({ i, o: r(), k: r(), tree: r() > .45 });
    lots.slice().sort((a, b) => a.o - b.o).forEach((l, i, a) => { l.rank = (i + .5) / a.length; });
    let st = P.storm(80, .3, 0), base = P.storm(80, 0, 0), play = -1; const LIMIT = 40, SPAN = 10, SECS = 8;
    const val = () => ({ p: +$('rainMm').value, f: $('paved').value / 100, g: +$('garden').value });
    const drops = Array.from({ length: 170 }, () => [r(), r(), .7 + r() * .6]);
    const sc = scene('stormScene', (c, w, h, dt, t) => {
      if (play >= 0) { play += dt * SPAN / SECS; if (play >= SPAN) finish(); drawPlot(); }
      const { p, f, g } = val(), now = Math.max(0, play), q = play >= 0 ? st.flow(now) : 0, raining = play >= 0 && play < 1;
      grid(c, w, h);
      const rx = w * .72, top0 = h * .66, gy = x => h * .34 + (top0 - h * .34) * Math.pow(clamp(x / rx, 0, 1), 1.25);
      const c0 = rx + w * .035, c1 = w * .935, c2 = w * .97, bedB = h * .9, deck = h * .56, low = h * .86;
      const ground = () => { c.beginPath(); c.moveTo(0, gy(0)); for (let x = 0; x <= rx; x += 8) c.lineTo(x, gy(x)); c.lineTo(c0, bedB); c.lineTo(c1, bedB); c.lineTo(c2, top0); c.lineTo(w, top0); };
      // water in the channel
      const lev = Math.max(deck - 24, lerp(low, deck, Math.pow(q / LIMIT, .6)));
      c.save(); ground(); c.lineTo(w, lev); c.lineTo(rx - 200, lev); c.closePath(); c.restore();
      c.save(); c.beginPath(); c.rect(rx - 60, lev, w, h); c.clip(); c.beginPath(); c.moveTo(rx, top0); c.lineTo(c0, bedB); c.lineTo(c1, bedB); c.lineTo(c2, top0); c.lineTo(w, top0); c.lineTo(w, 0); c.lineTo(rx, 0); c.closePath(); c.fillStyle = WATER; c.fill(); c.restore();
      if (lev < top0) { c.strokeStyle = LINE; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lev < top0 ? rx - (top0 - lev) * 0 : rx, lev); c.lineTo(w, lev); c.stroke(); }
      // ground in section
      ground(); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fillStyle = pat(c, 'sand'); c.fill();
      c.strokeStyle = INK; c.lineWidth = 1.6; ground(); c.stroke();
      // the lots along the slope
      const k = clamp(w / 1000, .6, 1.1), lw = rx / N;
      for (const l of lots) {
        const x0 = l.i * lw + 4, x1 = (l.i + 1) * lw - 4, xm = (x0 + x1) / 2, y = gy(xm);
        if (l.rank < f) {
          c.strokeStyle = '#5F6B70'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x0, gy(x0) - 1.5); c.lineTo(x1, gy(x1) - 1.5); c.stroke();
          const H = (20 + l.k * 26) * k, B = Math.min(lw * .5, 24 * k); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(xm - B / 2, gy(xm - B / 2) - 2); c.lineTo(xm - B / 2, y - H); c.lineTo(xm, y - H - (l.k > .5 ? 0 : 10 * k)); c.lineTo(xm + B / 2, y - H); c.lineTo(xm + B / 2, gy(xm + B / 2) - 2); c.closePath(); c.fill(); c.stroke();
          c.beginPath(); for (let wy = y - H + 8 * k; wy < y - 10; wy += 11 * k) { c.moveTo(xm - B / 2 + 4, wy); c.lineTo(xm + B / 2 - 4, wy); } c.strokeStyle = '#B7C1C5'; c.lineWidth = 1; c.stroke();
          if (g > 0) { const z = g / 40, gx2 = x1 - 6, rw = (5 + 7 * z) * k, rd = (3 + 5 * z) * k; c.beginPath(); c.ellipse(gx2, gy(gx2), rw, rd, 0, 0, Math.PI); c.fillStyle = play > .3 ? WATER : '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); }
        } else {
          c.strokeStyle = '#6E8B74'; c.lineWidth = 1; c.beginPath(); for (let x = x0 + 2; x < x1; x += 5) { c.moveTo(x, gy(x)); c.lineTo(x + 1.5, gy(x) - 5); } c.stroke();
          if (l.tree) { const s = k * (.8 + l.k * .4); c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(xm, y); c.lineTo(xm, y - 18 * s); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(xm, y - 27 * s, 10 * s, 0, 7); c.fill(); c.stroke(); }
        }
      }
      // bridge, in elevation
      const bx0 = rx - w * .012, bx1 = w * .995; c.fillStyle = pat(c, 'hatch'); c.strokeStyle = INK; c.lineWidth = 1.2;
      c.fillRect(bx0, deck - 12, bx1 - bx0, 12); c.strokeRect(bx0, deck - 12, bx1 - bx0, 12);
      for (const px of [w * .815, w * .885]) { c.fillRect(px, deck, w * .014, bedB - deck); c.strokeRect(px, deck, w * .014, bedB - deck); }
      c.beginPath(); c.moveTo(bx0, deck - 24); c.lineTo(bx1, deck - 24); for (let x = bx0 + 4; x < bx1; x += 16) { c.moveTo(x, deck - 24); c.lineTo(x, deck - 12); } c.stroke();
      if (lev < top0 && q <= LIMIT) level(c, w * .955, lev, '');
      text(c, 'Bridge', bx0 + 6, deck - 34, { c: INK }); text(c, 'River', c1 - 6, bedB - 12, { a: 'right' });
      if (q > LIMIT) text(c, 'Bridge overtopped', Math.min(w * .9, w - 70), deck - 52, { a: 'center', s: 16, b: 1, c: DYE });
      // runoff on the surface
      if (play > 0 && st.runoff > 0) { const n = Math.min(26, q * .6); c.strokeStyle = LINE; c.lineWidth = 1.2; for (let i = 0; i < n; i++) { const u = (drops[i][0] + t * .12 * drops[i][2]) % 1, x = u * (rx - 20), y = gy(x) - 5; const x2 = x + 14, y2 = gy(x2) - 5; arrow(c, x, y, x2, y2, 4); } }
      if (raining) { c.strokeStyle = 'rgba(79,95,102,.55)'; c.lineWidth = 1; c.beginPath(); const n = clamp(p * 1.2, 20, 170); for (let i = 0; i < n; i++) { const y = ((drops[i][1] + t * 1.6 * drops[i][2]) % 1) * h * .8, x = drops[i][0] * w; c.moveTo(x, y); c.lineTo(x - 2.5, y + 13); } c.stroke(); }
      text(c, play >= 0 ? `Hour ${Math.floor(now)}` : 'Catchment section, before the storm', 14, 20, { c: INK, s: 15 });
    });
    const pl = scene('stormPlot', (c, w, h) => {
      const line = s => Array.from({ length: 101 }, (_, i) => [i * SPAN / 100, s.flow(i * SPAN / 100)]), ym = Math.max(50, st.peak * 1.12), stp = ym > 200 ? 100 : ym > 90 ? 40 : 20;
      plot(c, w, h, { xm: SPAN, ym, xt: [0, 2, 4, 6, 8, 10], yt: Array.from({ length: Math.floor(ym / stp) + 1 }, (_, i) => i * stp), xl: 'Hours since the rain began', yl: 'River flow, m³/s', line: [LIMIT, 'Bridge capacity'], now: play >= 0 ? play : null,
        series: [{ pts: line(base), c: GREY, dash: [6, 4], w: 1.6, tag: base.peak > 2 ? ['All grass', 5.2, base.flow(5.2) + ym * .07] : null }, { pts: line(st), c: DYE, fill: 'rgba(180,35,58,.07)', tag: st.peak > ym * .2 ? ['Your town', st.tp + .35, st.peak * .96] : null }] });
    }); pl.still = 1; const drawPlot = () => pl.paint();
    function finish() {
      play = -1; const { p, f } = val(), dry = st.peak <= LIMIT, pk = fmt(st.peak);
      $('runStorm').textContent = 'Run the storm again';
      if (p >= 80 && f >= .6 && dry) verdict('storm', true, `Target met. ${fmt(f * 100)}% paved and the river peaked at ${pk} m³/s, under the bridge.`);
      else if (!dry) verdict('storm', false, `The river peaked at ${pk} m³/s and overtopped the bridge. Pave less, or hold more water back.`);
      else verdict('storm', false, `The bridge is clear at ${pk} m³/s, ${f < .6 ? 'but the town is under 60% paved.' : 'but the storm was smaller than 80 mm.'}`);
    }
    const upd = () => {
      const { p, f, g } = val(); st = P.storm(p, f, g); base = P.storm(p, 0, 0); play = -1;
      $('rainMmOut').textContent = p + ' mm'; $('pavedOut').textContent = fmt(f * 100) + '%'; $('gardenOut').textContent = g ? `hold ${g} mm` : 'none';
      $('stormRead').textContent = st.runoff < .5 ? 'Almost all of this rain soaks in.' : `${fmt(st.runoff)} of ${p} mm runs off. The river peaks at ${fmt(st.peak)} m³/s` + (base.peak > 1 && f ? `, ${fmt(st.peak / base.peak, 1)} times the peak from grass.` : '.');
      sc.paint(); drawPlot();
    };
    bind(['rainMm', 'paved', 'garden'], upd); upd();
    $('runStorm').addEventListener('click', () => { if (calm.matches) { play = st.tp; sc.paint(); drawPlot(); finish(); } else play = 0; });
  }

  /* ================= 2. River ================= */
  {
    let R = P.channel(40, .002, .03, 20), rip = [], stone = null; const r = rng(5), stones = Array.from({ length: 150 }, () => [r(), r(), r()]);
    const slope = () => .0005 * Math.pow(60, $('slope').value / 100), WIDE = 20, MX = 66; // meters across the picture
    const sc = scene('channelScene', (c, w, h, dt, t) => {
      const px = w / MX, tilt = 6 + 34 * $('slope').value / 100, bed = x => h * .74 + (x / w - .5) * tilt, dp = 14 + R.depth * h * .13, n = +$('rough').value, fast = R.froude > 1;
      const wob = x => Math.sin(x * .03 - t * 2) * (fast ? .8 : 1.4) + (fast ? Math.sin(x * .16 - t * 9) * 1.4 : 0);
      const bump = x => rip.reduce((s, p) => s + p.a * (g(x - p.up) + g(x - p.dn)), 0), g = d => Math.exp(-d * d / 190) - .5 * Math.exp(-((d - 17) ** 2) / 190) - .5 * Math.exp(-((d + 17) ** 2) / 190), srf = x => bed(x) - dp + wob(x) - bump(x);
      grid(c, w, h);
      for (const p of rip) { p.a *= Math.exp(-dt * .32); p.up += (R.speed - R.wave) * px * dt; p.dn += (R.speed + R.wave) * px * dt; } rip = rip.filter(p => p.a > .5);
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, srf(x)); c.lineTo(w, h); c.fillStyle = WATER; c.fill();
      c.strokeStyle = 'rgba(30,78,92,.28)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 22; i++) { const L = 12 + R.speed * 8, x = (stones[i][0] * (w + 200) + t * R.speed * px) % (w + 200) - 100, y = bed(x) - dp * (.15 + .7 * stones[i][1]); c.moveTo(x, y); c.lineTo(x + L, y + L * tilt / w); } c.stroke();
      c.strokeStyle = LINE; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, srf(x)); c.stroke();
      // bed, in section
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, bed(x)); c.lineTo(w, h); c.closePath(); c.fillStyle = pat(c, n < .02 ? 'hatch' : n < .04 ? 'gravel' : 'sand'); c.fill();
      c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, bed(x)); c.stroke();
      if (n > .04) {
        c.strokeStyle = INK; c.lineWidth = 1.1; c.fillStyle = '#fff';
        for (const [a, , q] of stones.slice(0, 22)) { const x = a * w, s = 9 + q * 9; c.beginPath(); c.ellipse(x, bed(x) - s * .45, s * 1.3, s * .8, 0, 0, 7); c.fill(); c.stroke(); }
        c.strokeStyle = '#5E7F6A'; c.lineWidth = 1.2; c.beginPath(); for (let i = 22; i < 62; i++) { const x = stones[i][1] * w, l = Math.min(dp * .85, 10 + stones[i][2] * 30), y = bed(x), k = Math.min(18, R.speed * 7) + Math.sin(t * 3 + i) * 3; c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - l * .6, x + k, y - l); } c.stroke();
      }
      // depth dimension
      const dx = w - 46, yb = bed(dx), ys = yb - dp; c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(dx - 8, ys); c.lineTo(dx + 8, ys); c.moveTo(dx - 8, yb); c.lineTo(dx + 8, yb); c.stroke();
      if (dp > 22) { arrow(c, dx, (ys + yb) / 2, dx, ys + 1, 5); arrow(c, dx, (ys + yb) / 2, dx, yb - 1, 5); }
      text(c, `y = ${fmt(R.depth, 2)} m`, dx - 12, ys - 14, { a: 'right', c: INK });
      level(c, w * .56, srf(w * .56) - 2, '');
      if (stone) { stone.y += stone.v * dt; stone.v += 900 * dt; c.fillStyle = INK; c.beginPath(); c.arc(stone.x, stone.y, 6, 0, 7); c.fill(); if (stone.y > srf(stone.x)) splash(stone.x); }
      for (const p of rip) { if (p.a > 2.2 && Math.abs(p.up - p.x0) > 34) { const up = p.up < p.x0; if (p.up > 60 && p.up < w - 90) { text(c, up ? 'Ripple moving upstream' : 'Ripple swept downstream', p.up, srf(p.up) - 30, { a: 'center', c: up ? INK : DYE, b: 1 }); } } }
      c.strokeStyle = INK; c.lineWidth = 1.4; arrow(c, 60, 24, 104, 24, 7); text(c, 'Flow', 16, 24, { c: INK, s: 15 });
      text(c, n < .02 ? 'Concrete lining' : n < .04 ? 'Gravel bed' : 'Boulders and vegetation', 14, h - 14);
    });
    function splash(x) {
      stone = null; rip.push({ x0: x, up: x, dn: x, a: 18 });
      if (R.froude > 1.02) verdict('channel', true, `Target met. The river runs at ${fmt(R.speed, 1)} m/s and a ripple manages only ${fmt(R.wave, 1)} m/s, so it never makes it upstream.`);
      else verdict('channel', false, `The ripple moves at ${fmt(R.wave, 1)} m/s and the river at ${fmt(R.speed, 1)} m/s, so it still gets upstream. Make the river faster or shallower.`);
    }
    const toss = x => { if (calm.matches) { splash(x); for (let i = 0; i < 10; i++) sc.paint(.1); } else stone = { x, y: 0, v: 160 }; };
    const upd = () => {
      const Q = +$('flowQ').value, s = slope(); R = P.channel(Q, s, +$('rough').value, WIDE); rip = [];
      $('flowQOut').textContent = Q + ' m³/s'; $('slopeOut').textContent = `drops ${fmt(s * 1000, s < .002 ? 1 : 0)} m per km`;
      $('chanNums').innerHTML = [['Depth', fmt(R.depth, 2) + ' m'], ['River speed', fmt(R.speed, 1) + ' m/s'], ['Ripple speed', fmt(R.wave, 1) + ' m/s'], ['Froude number', fmt(R.froude, 2)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
      document.querySelector('#frMeter i').style.left = clamp(50 + 32 * Math.log2(R.froude) / 1.6, 1, 99) + '%'; sc.paint();
    };
    bind(['flowQ', 'slope', 'rough'], upd); upd();
    $('pebble').addEventListener('click', () => toss(sc.w * .5)); $('channelScene').addEventListener('click', e => toss(e.clientX - $('channelScene').getBoundingClientRect().left));
  }

  /* ================= 3. Dye ================= */
  {
    let R = P.tracer({ u: .4, D: 1, T: 7200 }), ghost = R, now = 14 * 60, playing = false, ref = R.peak * 1.6; const r = rng(9), peb = Array.from({ length: 260 }, () => [r(), r(), r()]), T = 7200, END = 7180;
    const opt = () => ({ u: +$('vel').value, D: +$('mix').value, alpha: $('exch').value * 1e-4, decay: +$('fate').value });
    const shade = v => Math.pow(clamp(1 + Math.log10(Math.max(v / ref, 1e-9)) / 2.4, 0, 1), 1.7);
    const sc = scene('tracerScene', (c, w, h, dt, t) => {
      if (playing) { now += dt * 150; if (now >= END) { now = END; playing = false; $('playDye').textContent = 'Release the dye again'; judge(); } pl.paint(); }
      const gx = w - Math.max(86, w * .11), X = m => 26 + (gx - 26) * m / 300, inv = x => (x - 26) / (gx - 26) * 300, u = +$('vel').value;
      const y0 = h * .2, y1 = h * .54, s0 = h * .64, b1 = h * .9, mid = x => Math.sin(x / w * 7) * h * .02, slim = w < 560;
      grid(c, w, h);
      // river in plan
      c.beginPath(); c.moveTo(0, y0 + mid(0)); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, y0 + mid(x)); for (let x = w + 8; x >= 0; x -= 8) c.lineTo(x, y1 + mid(x)); c.closePath(); c.fillStyle = WATER; c.fill();
      const i = clamp(now / R.every, 0, R.frames.length - 1.001), k = Math.floor(i), z = i - k, [ca, sa] = R.frames[k], [cb, sb] = R.frames[k + 1];
      const st = 4; for (let x = 0; x < w; x += st) { const m = inv(x + st / 2) + R.x0, j = Math.floor(m); if (j < 1 || j > ca.length - 3) continue; const f = m - j, at = (p, q) => lerp(lerp(p[j], p[j + 1], f), lerp(q[j], q[j + 1], f), z); const a = shade(at(ca, cb)); if (a > .01) { c.fillStyle = `rgba(180,35,58,${a * .72})`; c.fillRect(x, y0 + mid(x), st, y1 - y0); } }
      c.strokeStyle = 'rgba(30,78,92,.28)'; c.lineWidth = 1; c.beginPath(); for (let n = 0; n < 20; n++) { const x = (peb[n][0] * (w + 120) + t * u * 130) % (w + 120) - 60, y = y0 + mid(x) + 10 + peb[n][1] * (y1 - y0 - 20); c.moveTo(x, y); c.lineTo(x + 16 + u * 22, y); } c.stroke();
      c.strokeStyle = INK; c.lineWidth = 1.6; for (const yy of [y0, y1]) { c.beginPath(); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, yy + mid(x)); c.stroke(); }
      c.strokeStyle = GREY; c.lineWidth = 1; c.beginPath(); for (let x = 4; x < w; x += 9) { c.moveTo(x, y0 + mid(x) - 1); c.lineTo(x - 4, y0 + mid(x) - 8); c.moveTo(x, y1 + mid(x) + 1); c.lineTo(x - 4, y1 + mid(x) + 8); } c.stroke();
      // bed storage, in section
      c.fillStyle = pat(c, 'gravel'); c.fillRect(0, s0, w, b1 - s0); c.strokeStyle = INK; c.lineWidth = 1.2; c.strokeRect(.5, s0 + .5, w - 1, b1 - s0);
      if (+$('exch').value) { const st2 = 6; for (let x = 0; x < w; x += st2) { const m = inv(x + st2 / 2) + R.x0, j = clamp(Math.floor(m), 0, sa.length - 2), v = m > 1 ? shade(lerp(sa[j], sb[j], z)) : 0; if (v > .02) { c.fillStyle = `rgba(120,18,34,${v * .55})`; c.fillRect(x, s0 + 1, st2, b1 - s0 - 1); } } }
      // injection and station
      c.strokeStyle = INK; c.lineWidth = 1.2; arrow(c, X(0), y0 - 26, X(0), y0 + 18, 7);
      c.beginPath(); c.arc(gx, (y0 + y1) / 2 + mid(gx), 8, 0, 7); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(gx - 5, (y0 + y1) / 2 + mid(gx) - 5); c.lineTo(gx + 5, (y0 + y1) / 2 + mid(gx) + 5); c.moveTo(gx + 5, (y0 + y1) / 2 + mid(gx) - 5); c.lineTo(gx - 5, (y0 + y1) / 2 + mid(gx) + 5); c.stroke();
      text(c, slim ? 'Station B' : 'Station B, 300 m', gx, y0 - 22 + mid(gx), { a: 'center', c: INK }); if (!slim) text(c, 'Release', X(0) + 10, y0 - 20, { c: INK });
      text(c, 'River, plan view', 14, y1 - 14 + mid(60), { c: INK }); text(c, 'Streambed storage, section', 14, b1 + 16 > h - 4 ? b1 - 14 : b1 + 16, { c: INK });
      text(c, `${Math.floor(now / 60)} minutes after release`, slim ? 14 : w / 2, 20, { a: slim ? 'left' : 'center', s: 15, c: INK });
      if (w > 620) text(c, 'Shade is logarithmic: each step lighter is far less tracer', w - 14, b1 + 16 > h - 4 ? h - 12 : b1 + 16, { a: 'right' });
    });
    const pl = scene('tracerPlot', (c, w, h) => {
      const log = $('logY').checked, pk = ghost.peak, s = x => x.curve.map(([t, v]) => [t / 60, v / pk]);
      plot(c, w, h, { xm: 120, ym: 1.08, log, xt: [0, 20, 40, 60, 80, 100, 120], yt: log ? [1, .1, .01, .001] : [0, .5, 1], yf: v => v * 100 + '%', xl: 'Minutes after release', yl: 'Tracer at station B, relative to no exchange', now: now / 60,
        series: [{ pts: s(ghost), c: GREY, dash: [6, 4], w: 1.6, tag: ['No exchange', ghost.peakTime / 60 + 4, .93] }, { pts: s(R), c: DYE, fill: log ? null : 'rgba(180,35,58,.07)', tag: R.peak / pk < .9 ? ['With bed exchange', R.peakTime / 60 + 5, Math.max(.16, R.peak / pk * .75)] : null }] });
    }); pl.still = 1;
    const mins = () => Math.floor(R.linger / 60);
    function judge() {
      const u = +$('vel').value, m = mins(), keep = +$('fate').value === 0;
      if (!keep) verdict('tracer', false, 'This one breaks down on the way. Switch back to the dye that never breaks down to try the challenge.');
      else if (u >= .2999 && m >= 50) verdict('tracer', true, `Target met. The dye lingered for ${m} minutes, thanks to just the right amount of hiding in the gravel.`);
      else verdict('tracer', false, `The dye lingered for ${m} minutes. ${u < .2999 ? 'The river also has to run at 0.3 m/s or faster.' : 'Try a different amount of swapping, and slow the river if you can.'}`);
    }
    let wait = 0; const upd = () => {
      const o = opt(); R = P.tracer({ ...o, T }); ghost = P.tracer({ ...o, alpha: 0, T }); ref = ghost.peak * 1.6; 
      $('velOut').textContent = fmt(o.u, 2) + ' m/s'; $('mixOut').textContent = o.D < .9 ? 'gentle' : o.D < 1.5 ? 'steady' : 'churning'; const e = +$('exch').value; $('exchOut').textContent = !e ? 'none' : e < 8 ? 'a little' : e < 19 ? 'some' : 'a lot';
      $('tracerRead').textContent = `The peak passes after ${fmt(R.peakTime / 60)} minutes, and the dye lingers for ${mins()} more.`; sc.paint(); pl.paint();
    };
    const soon = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => { playing = false; $('playDye').textContent = 'Release the dye'; upd(); }); };
    upd(); bind(['vel', 'mix', 'exch', 'fate'], soon); $('logY').addEventListener('change', () => pl.paint());
    $('playDye').addEventListener('click', () => { if (calm.matches) { now = R.peakTime; sc.paint(); pl.paint(); judge(); } else { now = 0; playing = true; $('playDye').textContent = 'Start over'; } });
  }

  /* ================= 4. Wells ================= */
  {
    const THICK = 20, REACH = 560; let S = { Q: 0, t: 1, r: 60, s: 0, sw: 0 }, touched = false;
    const days = () => Math.max(1, Math.round(Math.pow(365, $('days').value / 100)));
    const sc = scene('wellScene', (c, w, h) => {
      const wx = w * (w < 560 ? .17 : .24), m = (w - wx - 34) / REACH, gy = h * .3, st = gy + h * .09, base = h * .88, sc2 = (base - st) / THICK, T = +$('soil').value;
      const s = x => Math.min(THICK * .93, P.drawdown(S.Q, T, .15, Math.max(.3, Math.abs(x - wx) / m), S.t)), wt = x => st + s(x) * sc2;
      grid(c, w, h);
      c.fillStyle = pat(c, T > 1000 ? 'gravel' : T > 100 ? 'sand' : 'silt'); c.fillRect(0, gy, w, base - gy);
      const cone = () => { c.beginPath(); for (let x = 0; x <= w + 3; x += x > wx - 30 && x < wx + 30 ? 2 : 6) c.lineTo(x, wt(x)); };
      cone(); c.lineTo(w, base); c.lineTo(0, base); c.closePath(); c.fillStyle = 'rgba(126,170,188,.28)'; c.fill();
      c.fillStyle = pat(c, 'rock'); c.fillRect(0, base, w, h - base); c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, base); c.lineTo(w, base); c.stroke();
      c.strokeStyle = SOFT; c.lineWidth = 1.2; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(0, st); c.lineTo(w, st); c.stroke(); c.setLineDash([]);
      c.strokeStyle = DYE; c.lineWidth = 2; cone(); c.stroke();
      // flow toward the well
      if (S.Q > 0 && !S.dry) { c.strokeStyle = LINE; c.lineWidth = 1.1; const L = 10 + 16 * S.Q / 3000; for (const fx of [.42, .62, .82]) { const x = wx + (w - wx) * fx * .9, y = (wt(x) + base) / 2 + 6; arrow(c, x, y, x - L, y, 5); } const xl = wx * .45, yl = (wt(xl) + base) / 2 + 6; arrow(c, xl, yl, xl + L * .7, yl, 5); }
      // ground surface
      c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke();
      c.strokeStyle = '#6E8B74'; c.lineWidth = 1; c.beginPath(); for (let x = 3; x < w; x += 8) { c.moveTo(x, gy); c.lineTo(x + 2, gy - 5); } c.stroke();
      const well = (x, bot, lvl, dry) => {
        c.fillStyle = '#fff'; c.fillRect(x - 7, gy - 14, 14, bot - gy + 14); if (lvl < bot) { c.fillStyle = WATER; c.fillRect(x - 7, lvl, 14, bot - lvl); }
        c.strokeStyle = dry ? DYE : INK; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x - 7, gy - 14); c.lineTo(x - 7, bot); c.moveTo(x + 7, gy - 14); c.lineTo(x + 7, bot); c.moveTo(x - 7, bot); c.lineTo(x + 7, bot); c.stroke();
        c.lineWidth = 1; c.beginPath(); for (let y = bot - 4; y > bot - (bot - gy) * .3; y -= 5) { c.moveTo(x - 7, y); c.lineTo(x - 3, y); c.moveTo(x + 3, y); c.lineTo(x + 7, y); } c.stroke();
      };
      const k = clamp(w / 900, .75, 1.1), nx = wx + S.r * m; well(wx, base - 2, wt(wx + .3 * m), S.dry); well(nx, st + THICK * .6 * sc2, wt(nx), false);
      // pump symbol, as on a process drawing
      const py = gy - 30 * k; c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); c.moveTo(wx, gy - 14); c.lineTo(wx, py + 12 * k); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(wx, py, 12 * k, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(wx - 7 * k, py + 6 * k); c.lineTo(wx, py - 9 * k); c.lineTo(wx + 7 * k, py + 6 * k); c.closePath(); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(nx - 11, gy - 22, 22, 8); c.strokeRect(nx - 11, gy - 22, 22, 8);
      const right = nx > w - 190 * k; text(c, 'Pumping well', wx, py - 22 * k, { a: 'center', c: INK }); text(c, 'Neighbor’s well', right ? w - 12 : nx + 18, gy - (right ? 40 : 18), { a: right ? 'right' : 'left', c: INK });
      level(c, w - 36, st, ''); text(c, 'Water table before pumping', w - 52, st - 13, { a: 'right' });
      if (S.s > .08) text(c, `Down ${fmt(S.s, 1)} m`, nx + 16 > w - 100 ? nx - 14 : nx + 16, wt(nx) + 20, { c: DYE, b: 1, a: nx + 16 > w - 100 ? 'right' : 'left' });
      if (S.dry) text(c, 'Well running dry', wx + 16, base - 22, { c: DYE, b: 1, s: 15 });
      text(c, 'Bedrock', 12, (base + h) / 2 + 2, { c: INK }); if (w > 560) text(c, 'Vertical scale exaggerated', w - 12, (base + h) / 2 + 2, { a: 'right' });
    });
    const upd = () => {
      const Q = +$('pump').value, t = days(), d = +$('dist').value, T = +$('soil').value, s = P.drawdown(Q, T, .15, d, t), sw = P.drawdown(Q, T, .15, .3, t);
      S = { Q, t, r: d, s, sw, dry: sw > THICK * .66 }; $('pumpOut').textContent = fmt(Q) + ' m³ a day'; $('daysOut').textContent = t === 1 ? '1 day' : t + ' days'; $('distOut').textContent = d + ' m';
      $('wellNums').innerHTML = [['Drop at the town well', S.dry ? 'Too deep' : fmt(sw, 1) + ' m'], ['Drop at the neighbor’s', S.dry ? 'Unreliable' : fmt(s, 2) + ' m']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
      $('wellRead').textContent = S.dry ? 'The aquifer can’t feed the well this fast. Pump less, or find coarser ground.' : s < 1 ? 'The neighbor loses less than a meter.' : 'The neighbor loses a meter or more and may have to lower the pump.';
      const ok = Q >= 1500 && t >= 90 && s < 1 && !S.dry; if (touched) verdict('well', ok, ok ? `Target met. ${fmt(Q)} m³ a day for ${t} days, and the neighbor is down only ${fmt(s, 2)} m.` : Q < 1500 ? 'Keep the pump at 1,500 m³ a day or more.' : t < 90 ? 'Keep pumping for at least 90 days.' : ''); sc.paint();
    };
    bind(['pump', 'days', 'dist', 'soil'], () => { touched = true; upd(); }); upd();
  }
  score(); document.fonts?.ready.then(() => scenes.forEach(s => s.paint())); requestAnimationFrame(loop);
})();
