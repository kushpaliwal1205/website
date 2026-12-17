/* The Water Lab: drawing and controls. The equations live in physics.js. */
(() => {
  const P = window.Physics, $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const INK = '#0B2B33', DYE = '#CF0F5C', FONT = "'Atkinson Hyperlegible','Segoe UI',sans-serif";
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
  function text(c, s, x, y, o = {}) { // label with a light halo so it reads on any ground
    c.font = `${o.b === false ? 400 : 700} ${o.s || 15}px ${FONT}`; c.textAlign = o.a || 'left'; c.textBaseline = 'middle';
    if (o.halo !== 0) { c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = o.halo || 'rgba(255,255,255,.85)'; c.strokeText(s, x, y); } c.fillStyle = o.c || INK; c.fillText(s, x, y);
  }
  function plot(c, w, h, o) {
    c.clearRect(0, 0, w, h); const L = 52, R = w - 16, T = 34, B = h - 44, X = v => lerp(L, R, v / o.xm);
    const Y = o.log ? v => lerp(B, T, clamp((Math.log10(Math.max(v, 1e-9)) + 3) / 3, 0, 1)) : v => lerp(B, T, clamp(v / o.ym, 0, 1));
    c.lineWidth = 1; c.strokeStyle = '#DCE8E9';
    for (const v of o.yt) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(R, Y(v)); c.stroke(); text(c, o.yf ? o.yf(v) : fmt(v), L - 8, Y(v), { a: 'right', s: 13, b: false, halo: 0 }); }
    for (const v of o.xt) text(c, fmt(v), X(v), B + 15, { a: 'center', s: 13, b: false, halo: 0 });
    text(c, o.xl, (L + R) / 2, h - 11, { a: 'center', s: 14, halo: 0 }); text(c, o.yl, 10, 15, { s: 14, halo: 0 });
    c.save(); c.beginPath(); c.rect(L, T - 8, R - L + 2, B - T + 9); c.clip();
    for (const s of o.series) {
      c.beginPath(); s.pts.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)));
      if (s.fill) { c.save(); c.lineTo(X(s.pts[s.pts.length - 1][0]), B); c.lineTo(X(s.pts[0][0]), B); c.closePath(); c.fillStyle = s.fill; c.fill(); c.restore(); c.beginPath(); s.pts.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); }
      c.strokeStyle = s.c; c.lineWidth = s.w || 3; c.setLineDash(s.dash || []); c.stroke(); c.setLineDash([]);
    }
    if (o.line) { c.strokeStyle = INK; c.lineWidth = 2; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(L, Y(o.line[0])); c.lineTo(R, Y(o.line[0])); c.stroke(); c.setLineDash([]); }
    if (o.now != null) { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(X(o.now), T - 8); c.lineTo(X(o.now), B); c.stroke(); }
    c.restore(); if (o.line) text(c, o.line[1], R, Y(o.line[0]) - 12, { a: 'right', s: 13 });
    for (const s of o.series) if (s.tag) text(c, s.tag[0], clamp(X(s.tag[1]), L + 4, R - 4), clamp(Y(s.tag[2]), T + 6, B - 8), { s: 14, c: s.c, a: s.tag[3] || 'left' });
  }
  const bind = (ids, f) => ids.forEach(i => $(i).addEventListener('input', f));

  /* ================= 1. Rain ================= */
  {
    const r = rng(21), lots = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 11; i++) lots.push({ row, i, j: r(), o: r(), k: r() });
    lots.slice().sort((a, b) => a.o - b.o).forEach((l, i, a) => { l.rank = (i + .5) / a.length; });
    let st = P.storm(80, .3, 0), base = P.storm(80, 0, 0), play = -1; const LIMIT = 40, SPAN = 10, SECS = 8;
    const val = () => ({ p: +$('rainMm').value, f: $('paved').value / 100, g: +$('garden').value });
    const drops = Array.from({ length: 170 }, () => [r(), r(), .7 + r() * .6]);
    const sc = scene('stormScene', (c, w, h, dt, t) => {
      if (play >= 0) { play += dt * SPAN / SECS; if (play >= SPAN) finish(); drawPlot(); }
      const { p, f, g } = val(), now = Math.max(0, play), q = play >= 0 ? st.flow(now) : 0, raining = play >= 0 && play < 1;
      let gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, raining ? '#86AEB7' : '#BCE4EA'); gr.addColorStop(1, '#F2F6E2'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const rx = w * .76, gy = x => h * .4 + (h * .3) * Math.pow(clamp(x / rx, 0, 1), 1.25); // hillside falls to the river
      c.fillStyle = '#9CCFBD'; c.beginPath(); c.moveTo(0, h * .34); c.bezierCurveTo(w * .25, h * .2, w * .4, h * .52, w * .62, h * .5); c.bezierCurveTo(w * .8, h * .46, w * .9, h * .4, w, h * .44); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      const deck = h * .62, low = h * .85, bedB = h * .93, lev = lerp(low, deck, Math.pow(q / LIMIT, .6)), top = Math.max(lev, h * .5);
      c.fillStyle = '#4C9A78'; c.beginPath(); c.moveTo(0, gy(0)); for (let x = 0; x <= rx; x += 12) c.lineTo(x, gy(x)); c.lineTo(rx, h * .7); c.lineTo(rx + w * .035, bedB); c.lineTo(w * .945, bedB); c.lineTo(w * .97, h * .7); c.lineTo(w, h * .69); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      // water in the river
      c.save(); c.beginPath(); if (top < h * .7) { c.moveTo(rx - (h * .7 - top) * 1.3, top); c.lineTo(w, top); c.lineTo(w, h * .7); c.lineTo(w * .97, h * .7); } else c.moveTo(w * .97, h * .7); c.lineTo(w * .945, bedB); c.lineTo(rx + w * .035, bedB); c.lineTo(rx, h * .7); c.closePath(); c.clip();
      gr = c.createLinearGradient(0, top, 0, bedB); gr.addColorStop(0, '#39A8B2'); gr.addColorStop(1, '#0B6072'); c.fillStyle = gr; c.beginPath(); c.moveTo(0, h); for (let x = rx - w * .2; x <= w + 8; x += 8) c.lineTo(x, top + Math.sin(x * .05 + t * 3) * 2); c.lineTo(w, h); c.fill(); c.restore();
      // the lots, back row first
      const k = clamp(w / 1050, .42, 1.15);
      for (const l of lots) {
        const x = (l.i + .35 + l.j * .35 + (l.row % 2) * .3) * rx * .86 / 11 + 8, y = gy(x) + h * (.05 + l.row * .095) + (x / rx) * -h * .045, s = k * (.74 + l.row * .16);
        if (l.rank < f) {
          c.fillStyle = '#8C9A9D'; c.beginPath(); c.ellipse(x, y + 2, 38 * s, 9 * s, 0, 0, 7); c.fill();
          if (g > 0) { const z = g / 40; c.fillStyle = '#2F7A5B'; c.beginPath(); c.ellipse(x + 27 * s, y + 6 * s, (7 + 9 * z) * s, (3 + 4 * z) * s, 0, 0, 7); c.fill(); c.fillStyle = play > .3 ? '#39A8B2' : '#7CC29E'; c.beginPath(); c.ellipse(x + 27 * s, y + 6 * s, (4 + 7 * z) * s, (1.6 + 2.6 * z) * s, 0, 0, 7); c.fill(); }
          const H = (24 + l.k * 24) * s, W2 = 17 * s; c.fillStyle = ['#FBF3DF', '#EAF1F1', '#F6D9C4'][l.k * 3 | 0]; c.fillRect(x - W2, y - H, W2 * 2, H); c.fillStyle = 'rgba(11,43,51,.15)'; c.fillRect(x + W2 * .3, y - H, W2 * .7, H);
          c.fillStyle = ['#C5634A', '#0B6474', '#8A4B6B'][l.j * 3 | 0]; c.beginPath(); c.moveTo(x - W2 - 4 * s, y - H); c.lineTo(x, y - H - 15 * s); c.lineTo(x + W2 + 4 * s, y - H); c.fill();
          c.fillStyle = raining ? '#FFE39A' : '#12505D'; c.fillRect(x - 10 * s, y - H * .7, 7 * s, 8 * s); c.fillRect(x + 1 * s, y - H * .7, 7 * s, 8 * s);
        } else {
          c.fillStyle = 'rgba(11,60,50,.22)'; c.beginPath(); c.ellipse(x + 3 * s, y + 2, 17 * s, 4 * s, 0, 0, 7); c.fill(); c.fillStyle = '#6B4A2E'; c.fillRect(x - 2.5 * s, y - 14 * s, 5 * s, 15 * s);
          for (const [a, b, rr, col] of [[-8, -22, 12, '#25694F'], [8, -22, 12, '#25694F'], [0, -33, 13, '#2F7A5B'], [-4, -37, 7, '#58A985']]) { c.fillStyle = col; c.beginPath(); c.arc(x + a * s, y + b * s, rr * s, 0, 7); c.fill(); }
        }
      }
      // bridge
      c.fillStyle = '#6E5A4C'; c.fillRect(w * .815, deck, w * .012, bedB - deck); c.fillRect(w * .885, deck, w * .012, bedB - deck); c.fillStyle = '#F7E7C4'; c.fillRect(rx - w * .015, deck - 9, w * .25, 11); c.fillStyle = '#C5634A'; c.fillRect(rx - w * .015, deck - 24, w * .25, 4); for (let i = 0; i < 9; i++) c.fillRect(rx - w * .012 + i * w * .0295, deck - 24, 3, 16);
      if (q > LIMIT) { c.fillStyle = 'rgba(40,150,165,.72)'; c.fillRect(rx - w * .02, top, w, Math.max(0, h * .7 - top)); text(c, 'Bridge flooded', Math.min(w * .87, w - 66), Math.max(24, top - 34), { a: 'center', s: 17, c: '#A90A49' }); }
      // streams of runoff
      if (play > 0 && st.runoff > 0) { const n = Math.min(60, q * 1.2); c.fillStyle = 'rgba(57,168,178,.95)'; for (let i = 0; i < n; i++) { const u = (drops[i][0] + t * .12 * drops[i][2]) % 1, x = u * rx, y = gy(x) + h * (.03 + drops[i][1] * .25) * (1 - u * .55); c.beginPath(); c.ellipse(x, y, 7, 2.4, .25, 0, 7); c.fill(); } }
      if (raining) { c.strokeStyle = 'rgba(235,248,250,.9)'; c.lineWidth = 1.8; c.beginPath(); const n = clamp(p * 1.2, 20, 170); for (let i = 0; i < n; i++) { const y = ((drops[i][1] + t * 1.6 * drops[i][2]) % 1) * h * .86, x = drops[i][0] * w; c.moveTo(x, y); c.lineTo(x - 2.5, y + 15); } c.stroke(); }
      c.fillStyle = raining ? '#5F838C' : '#fff'; for (const [a, b, s] of [[.16, .13, 1], [.46, .1, 1.25], [.74, .15, .9]]) { c.beginPath(); for (const [dx, dy, rr] of [[-30, 3, 15], [-8, -8, 21], [17, -4, 18], [35, 4, 13]]) { c.moveTo(a * w + dx * s * k + rr * s * k, b * h + dy * s * k); c.arc(a * w + dx * s * k, b * h + dy * s * k, rr * s * k, 0, 7); } c.fill(); }
      if (play >= 0) text(c, `Hour ${Math.floor(now)}`, 16, 22, { s: 16 });
    });
    const pl = scene('stormPlot', (c, w, h) => {
      const line = s => Array.from({ length: 101 }, (_, i) => [i * SPAN / 100, s.flow(i * SPAN / 100)]), ym = Math.max(50, st.peak * 1.12), stp = ym > 200 ? 100 : ym > 90 ? 40 : 20;
      plot(c, w, h, { xm: SPAN, ym, xt: [0, 2, 4, 6, 8, 10], yt: Array.from({ length: Math.floor(ym / stp) + 1 }, (_, i) => i * stp), xl: 'Hours since the rain began', yl: 'River flow, m³ per second', line: [LIMIT, 'Bridge floods above this'], now: play >= 0 ? play : null,
        series: [{ pts: line(base), c: '#2F7A5B', tag: base.peak > 2 ? ['All grass', 5.2, base.flow(5.2) + ym * .07] : null }, { pts: line(st), c: DYE, fill: 'rgba(207,15,92,.14)', tag: st.peak > ym * .2 ? ['Your town', st.tp + .35, st.peak * .96] : null }] });
    }); pl.still = 1; const drawPlot = () => pl.paint();
    function finish() {
      play = -1; const { p, f } = val(), dry = st.peak <= LIMIT, pk = fmt(st.peak);
      $('runStorm').textContent = 'Run the storm again';
      if (p >= 80 && f >= .6 && dry) verdict('storm', true, `You did it. ${fmt(f * 100)}% paved and the river peaked at ${pk} m³/s, under the bridge.`);
      else if (!dry) verdict('storm', false, `The river peaked at ${pk} m³/s and covered the bridge. Pave less, or hold more water back.`);
      else verdict('storm', false, `The bridge is dry at ${pk} m³/s, ${f < .6 ? 'but the town is under 60% paved.' : 'but the storm was smaller than 80 mm.'}`);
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
    let R = P.channel(40, .002, .03, 20), rip = [], stone = null, duck = .3; const r = rng(5), stones = Array.from({ length: 150 }, () => [r(), r(), r()]);
    const slope = () => .0005 * Math.pow(60, $('slope').value / 100), WIDE = 20, MX = 66; // meters across the picture
    const sc = scene('channelScene', (c, w, h, dt, t) => {
      const px = w / MX, tilt = 6 + 34 * $('slope').value / 100, bed = x => h * .8 + (x / w - .5) * tilt, dp = 10 + R.depth * h * .098, n = +$('rough').value, fast = R.froude > 1;
      const wob = x => Math.sin(x * .03 - t * 2) * (fast ? 1 : 2) + (fast ? Math.sin(x * .16 - t * 9) * 1.8 : 0);
      const bump = x => rip.reduce((s, p) => s + p.a * (g(x - p.up) + g(x - p.dn)), 0), g = d => Math.exp(-d * d / 190) - .5 * Math.exp(-((d - 17) ** 2) / 190) - .5 * Math.exp(-((d + 17) ** 2) / 190), srf = x => bed(x) - dp + wob(x) - bump(x);
      let gr = c.createLinearGradient(0, 0, 0, h * .7); gr.addColorStop(0, '#FFE2AE'); gr.addColorStop(1, '#F9F3DC'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#B9D9C0'; c.beginPath(); c.moveTo(0, h * .42); c.bezierCurveTo(w * .2, h * .16, w * .36, h * .46, w * .55, h * .4); c.bezierCurveTo(w * .72, h * .32, w * .86, h * .56, w, h * .46); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      c.fillStyle = '#7DB894'; c.beginPath(); c.moveTo(0, h * .58); c.bezierCurveTo(w * .3, h * .44, w * .5, h * .62, w, h * .58); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      for (const p of rip) { p.a *= Math.exp(-dt * .32); p.up += (R.speed - R.wave) * px * dt; p.dn += (R.speed + R.wave) * px * dt; } rip = rip.filter(p => p.a > .5);
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, srf(x)); c.lineTo(w, h); gr = c.createLinearGradient(0, bed(0) - dp, 0, bed(w)); gr.addColorStop(0, fast ? '#8FD8DC' : '#42B2BA'); gr.addColorStop(1, '#0B6072'); c.fillStyle = gr; c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, srf(x)); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 22; i++) { const L = 14 + R.speed * 9, x = (stones[i][0] * (w + 200) + t * R.speed * px) % (w + 200) - 100, y = bed(x) - dp * (.12 + .7 * stones[i][1]); c.moveTo(x, y); c.lineTo(x + L, y + L * tilt / w); } c.stroke();
      // bed
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, bed(x)); c.lineTo(w, h); c.fillStyle = n < .02 ? '#A9B4B4' : '#D8AE6C'; c.fill();
      if (n < .02) { c.strokeStyle = '#8C9A9B'; c.lineWidth = 2; for (let x = 60; x < w; x += 130) { c.beginPath(); c.moveTo(x, bed(x)); c.lineTo(x, h); c.stroke(); } }
      else for (const [a, b, q] of stones) { const x = a * w, big = n > .04 && q > .8, s = big ? 13 + q * 9 : 3 + q * 6, y = big ? bed(x) : bed(x) + 4 + b * (h - bed(x)); c.fillStyle = ['#B98748', '#8E8B78', '#A87B45'][(q * 30 | 0) % 3]; c.beginPath(); c.ellipse(x, y, s * 1.4, s, 0, 0, 7); c.fill(); if (big) { c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(x - s * .3, y - s * .4, s * .7, s * .3, 0, 0, 7); c.fill(); } }
      if (n > .04) { c.strokeStyle = '#2F7A5B'; c.lineWidth = 3.5; c.beginPath(); for (let i = 0; i < 46; i++) { const x = stones[i][1] * w, l = Math.min(dp * .85, 12 + stones[i][2] * 34), y = bed(x), k = Math.min(22, R.speed * 8) + Math.sin(t * 3 + i) * 4; c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - l * .6, x + k, y - l); } c.stroke(); }
      // duck goes with the flow
      duck = (duck + R.speed * px * dt / (w + 120)) % 1; const dx = duck * (w + 120) - 60, dy = srf(dx), a = Math.atan2(srf(dx + 14) - srf(dx - 14), 28); c.save(); c.translate(dx, dy); c.rotate(a); c.fillStyle = '#FFC93C'; c.beginPath(); c.moveTo(-25, -9); c.quadraticCurveTo(-21, 7, 0, 7); c.quadraticCurveTo(21, 7, 20, -8); c.quadraticCurveTo(6, -2, -9, -7); c.quadraticCurveTo(-18, -8, -25, -15); c.fill(); c.beginPath(); c.arc(13, -18, 11.5, 0, 7); c.fill(); c.fillStyle = '#E8642C'; c.beginPath(); c.moveTo(23, -20); c.lineTo(34, -16); c.lineTo(23, -12.5); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(16, -21, 2, 0, 7); c.fill(); c.fillStyle = '#F2A91E'; c.beginPath(); c.ellipse(-3, -2, 10, 5, -.15, 0, 7); c.fill(); c.restore();
      if (stone) { stone.y += stone.v * dt; stone.v += 900 * dt; c.fillStyle = INK; c.beginPath(); c.ellipse(stone.x, stone.y, 9, 7, 0, 0, 7); c.fill(); if (stone.y > srf(stone.x)) splash(stone.x); }
      for (const p of rip) { if (p.a > 2.2 && Math.abs(p.up - p.x0) > 34) { const up = p.up < p.x0; if (p.up > 60 && p.up < w - 70) text(c, up ? 'Heading upstream' : 'Swept downstream', p.up, srf(p.up) - 34, { a: 'center', c: up ? INK : '#A90A49' }); } }
      text(c, 'Flow', 16, 24, { s: 16 }); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(58, 24); c.lineTo(96, 24); c.moveTo(87, 17); c.lineTo(96, 24); c.lineTo(87, 31); c.stroke();
    });
    function splash(x) {
      stone = null; rip.push({ x0: x, up: x, dn: x, a: 22 });
      if (R.froude > 1.02) verdict('channel', true, `You did it. The river runs at ${fmt(R.speed, 1)} m/s and a ripple manages only ${fmt(R.wave, 1)} m/s, so it never makes it upstream.`);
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
      const y0 = h * .19, y1 = h * .56, b1 = h * .84, mid = x => Math.sin(x / w * 7) * h * .022;
      c.fillStyle = '#6FB58F'; c.fillRect(0, 0, w, h); c.fillStyle = '#5AA47E'; for (const [a, b, q] of peb) if (b < .22) { c.beginPath(); c.ellipse(a * w, b * h * .75, 12 + q * 22, 6 + q * 8, 0, 0, 7); c.fill(); }
      const band = (a, b, col) => { c.beginPath(); c.moveTo(0, a + mid(0)); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, a + mid(x)); for (let x = w + 8; x >= 0; x -= 8) c.lineTo(x, b + mid(x)); c.closePath(); c.fillStyle = col; c.fill(); };
      band(y0 - 9, y0 + 4, '#E9D09A'); band(y0, y1, '#1F8C9A'); band(y1, h + 40, '#CFA05C');
      const i = clamp(now / R.every, 0, R.frames.length - 1.001), k = Math.floor(i), z = i - k, [ca, sa] = R.frames[k], [cb, sb] = R.frames[k + 1];
      const st = 5; for (let x = 0; x < w; x += st) { const m = inv(x + st / 2) + R.x0, j = Math.floor(m); if (j < 1 || j > ca.length - 3) continue; const f = m - j, at = (p, q) => lerp(lerp(p[j], p[j + 1], f), lerp(q[j], q[j + 1], f), z); const a = shade(at(ca, cb)); if (a > .01) { c.fillStyle = `rgba(255,45,130,${a * .95})`; c.fillRect(x, y0 + mid(x), st, y1 - y0); } }
      c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); for (const [a, b, q] of peb) { const x = a * w, y = y1 + mid(x) + 8 + b * (b1 - y1), s = 3 + q * 7, m = inv(x) + R.x0, j = clamp(Math.floor(m), 0, sa.length - 2), v = m > 1 && +$('exch').value ? shade(lerp(sa[j], sb[j], z)) : 0; c.fillStyle = ['#B98748', '#9C8F76', '#EACB92'][(q * 30 | 0) % 3]; c.beginPath(); c.ellipse(x, y, s * 1.35, s, q * 3, 0, 7); c.fill(); if (v > .02) { c.fillStyle = `rgba(190,5,80,${v * .9})`; c.fill(); } } c.restore();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); for (let n = 0; n < 24; n++) { const x = (peb[n][0] * (w + 120) + t * u * 130) % (w + 120) - 60, y = y0 + mid(x) + 10 + peb[n][1] * (y1 - y0 - 20); c.moveTo(x, y); c.lineTo(x + 18 + u * 26, y); } c.stroke();
      c.fillStyle = '#fff'; c.fillRect(gx - 4, y0 - 20 + mid(gx), 8, y1 - y0 + 34); c.fillStyle = INK; for (let y = y0 - 14; y < y1 + 8; y += 11) c.fillRect(gx - 4, y + mid(gx), 5, 2.5);
      const slim = w < 560; text(c, slim ? 'Gauge' : 'Gauge, 300 m', gx, y0 - 34 + mid(gx), { a: 'center' }); if (!slim) text(c, 'Dye goes in here', 14, y0 - 24 + mid(60)); text(c, 'River, from above', 14, y1 - 16 + mid(60), { c: '#fff', halo: 'rgba(11,70,82,.6)' }); text(c, 'Gravel under the river', 14, h - 22);
      text(c, `${Math.floor(now / 60)} minutes after release`, slim ? 14 : w / 2, slim ? 24 : 20, { a: slim ? 'left' : 'center', s: slim ? 15 : 17 }); if (w > 620) text(c, 'Each step paler means far less dye', w - 14, h - 22, { a: 'right', b: false });
    });
    const pl = scene('tracerPlot', (c, w, h) => {
      const log = $('logY').checked, pk = ghost.peak, s = x => x.curve.map(([t, v]) => [t / 60, v / pk]);
      plot(c, w, h, { xm: 120, ym: 1.08, log, xt: [0, 20, 40, 60, 80, 100, 120], yt: log ? [1, .1, .01, .001] : [0, .5, 1], yf: v => v * 100 + '%', xl: 'Minutes after release', yl: 'Dye at the gauge, compared with no gravel', now: now / 60,
        series: [{ pts: s(ghost), c: '#5E7A80', dash: [6, 5], w: 2.5, tag: ['No gravel', ghost.peakTime / 60 + 4, .93] }, { pts: s(R), c: DYE, fill: log ? null : 'rgba(207,15,92,.14)', tag: R.peak / pk < .9 ? ['With gravel', R.peakTime / 60 + 5, Math.max(.16, R.peak / pk * .75)] : null }] });
    }); pl.still = 1;
    const mins = () => Math.floor(R.linger / 60);
    function judge() {
      const u = +$('vel').value, m = mins(), keep = +$('fate').value === 0;
      if (!keep) verdict('tracer', false, 'This one breaks down on the way. Switch back to the dye that never breaks down to try the challenge.');
      else if (u >= .2999 && m >= 50) verdict('tracer', true, `You did it. The dye lingered for ${m} minutes, thanks to just the right amount of hiding in the gravel.`);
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
    const r = rng(33), grains = Array.from({ length: 520 }, () => [r(), r(), r()]), THICK = 20, REACH = 560; let S = { Q: 0, t: 1, r: 60, s: 0, sw: 0 }, touched = false;
    const days = () => Math.max(1, Math.round(Math.pow(365, $('days').value / 100)));
    const sc = scene('wellScene', (c, w, h, dt, t) => {
      const wx = w * (w < 560 ? .17 : .24), m = (w - wx - 34) / REACH, gy = h * .3, st = gy + h * .09, base = h * .9, sc2 = (base - st) / THICK, T = +$('soil').value;
      const s = x => Math.min(THICK * .93, P.drawdown(S.Q, T, .15, Math.max(.3, Math.abs(x - wx) / m), S.t)), wt = x => st + s(x) * sc2;
      let gr = c.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, '#AFDFE6'); gr.addColorStop(1, '#F3F7E4'); c.fillStyle = gr; c.fillRect(0, 0, w, gy + 4);
      c.fillStyle = '#A9D6C3'; c.beginPath(); c.moveTo(0, gy); c.bezierCurveTo(w * .2, gy - h * .16, w * .45, gy - h * .02, w * .6, gy - h * .07); c.bezierCurveTo(w * .8, gy - h * .15, w * .9, gy - h * .02, w, gy - h * .07); c.lineTo(w, gy); c.fill();
      c.fillStyle = T > 1000 ? '#D6B27A' : T > 100 ? '#EBCB8C' : '#C9AE86'; c.fillRect(0, gy, w, h - gy);
      for (const [a, b, q] of grains) { const x = a * w, y = gy + 12 + b * (base - gy - 14), z = T > 1000 ? 3 + q * 7 : T > 100 ? 1.2 + q * 2 : .8 + q * .9; if (T > 1000 && q > .55) continue; c.fillStyle = q > .5 ? 'rgba(139,94,46,.5)' : 'rgba(255,246,220,.55)'; c.beginPath(); c.ellipse(x, y, z * 1.3, z, 0, 0, 7); c.fill(); }
      const P2 = () => { c.beginPath(); c.moveTo(0, base); for (let x = 0; x <= w + 3; x += x > wx - 30 && x < wx + 30 ? 2 : 6) c.lineTo(x, wt(x)); c.lineTo(w, base); c.closePath(); };
      P2(); gr = c.createLinearGradient(0, st, 0, base); gr.addColorStop(0, 'rgba(40,160,178,.66)'); gr.addColorStop(1, 'rgba(8,90,110,.78)'); c.fillStyle = gr; c.fill();
      c.strokeStyle = INK; c.setLineDash([6, 6]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, st); c.lineTo(w, st); c.stroke(); c.setLineDash([]);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= w + 3; x += x > wx - 30 && x < wx + 30 ? 2 : 6) c.lineTo(x, wt(x)); c.stroke();
      // water moving toward the pump
      if (S.Q > 0 && !S.dry) { c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 60; i++) { const side = i % 4 ? 1 : -1, a = 1 - ((grains[i][0] + t * .07 * (.5 + S.Q / 3000)) % 1), x = wx + side * Math.pow(a, 1.6) * (side > 0 ? w * .55 : wx), y = lerp(wt(x) + 8, base - 8, grains[i][1]); c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); } }
      c.fillStyle = '#56616A'; c.fillRect(0, base, w, h - base); c.fillStyle = '#6E7A82'; for (let x = 0; x < w; x += 54) c.fillRect(x, base + 8 + (x % 108 ? 10 : 0), 36, 4);
      c.fillStyle = '#3F8E6B'; c.fillRect(0, gy - 5, w, 11); c.fillStyle = '#2F7A5B'; for (let x = 4; x < w; x += 9) c.fillRect(x, gy - 8 - (x * 7 % 4), 2.5, 7);
      const well = (x, bot, lvl, dry) => { c.fillStyle = '#F4FAFA'; c.fillRect(x - 8, gy - 4, 16, bot - gy); if (lvl < bot) { c.fillStyle = '#1C8593'; c.fillRect(x - 8, lvl, 16, bot - lvl - 4); } c.strokeStyle = dry ? '#A90A49' : INK; c.lineWidth = 2.5; c.strokeRect(x - 8, gy - 4, 16, bot - gy); };
      const k = clamp(w / 900, .7, 1.1), nx = wx + S.r * m; well(wx, base - 3, wt(wx + .3 * m), S.dry); well(nx, st + THICK * .6 * sc2, wt(nx), false);
      // pump house
      c.fillStyle = '#0B6474'; c.fillRect(wx - 25 * k, gy - 38 * k, 50 * k, 34 * k); c.fillStyle = '#CF0F5C'; c.beginPath(); c.moveTo(wx - 31 * k, gy - 38 * k); c.lineTo(wx, gy - 60 * k); c.lineTo(wx + 31 * k, gy - 38 * k); c.fill(); c.save(); c.translate(wx, gy - 21 * k); c.rotate(S.dry ? 0 : t * S.Q / 500); c.strokeStyle = '#fff'; c.lineWidth = 4 * k; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.094; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 11 * k, Math.sin(a) * 11 * k); } c.stroke(); c.restore();
      // neighbor
      c.fillStyle = '#FBF3DF'; c.fillRect(nx + 14 * k, gy - 32 * k, 40 * k, 28 * k); c.fillStyle = '#C5634A'; c.beginPath(); c.moveTo(nx + 8 * k, gy - 32 * k); c.lineTo(nx + 34 * k, gy - 54 * k); c.lineTo(nx + 60 * k, gy - 32 * k); c.fill(); c.fillStyle = '#12505D'; c.fillRect(nx + 21 * k, gy - 24 * k, 9 * k, 10 * k); c.fillRect(nx + 37 * k, gy - 24 * k, 9 * k, 10 * k); c.fillStyle = '#6B4A2E'; c.fillRect(nx - 11, gy - 18, 22, 4);
      const right = nx > w - 190 * k; text(c, 'Town well', wx, gy - 76 * k, { a: 'center' }); text(c, 'Neighbor', right ? w - 12 : nx + 66 * k, gy - (right ? 72 : 24) * k, { a: right ? 'right' : 'left' });
      text(c, 'Water table before pumping', w - 12, st - 12, { a: 'right', s: 14, b: false }); if (S.s > .08) text(c, `down ${fmt(S.s, 1)} m`, nx + 16 > w - 100 ? nx - 14 : nx + 16, wt(nx) + 20, { c: '#fff', halo: 'rgba(6,60,74,.85)', s: 16, a: nx + 16 > w - 100 ? 'right' : 'left' });
      if (S.dry) text(c, 'Running dry', wx + 16, base - 26, { c: '#fff', halo: 'rgba(169,10,73,.95)', s: 17 }); text(c, 'Heights stretched. Solid rock below.', 12, h - 12, { c: '#fff', halo: 0, b: false, s: 13 });
    });
    const upd = () => {
      const Q = +$('pump').value, t = days(), d = +$('dist').value, T = +$('soil').value, s = P.drawdown(Q, T, .15, d, t), sw = P.drawdown(Q, T, .15, .3, t);
      S = { Q, t, r: d, s, sw, dry: sw > THICK * .66 }; $('pumpOut').textContent = fmt(Q) + ' m³ a day'; $('daysOut').textContent = t === 1 ? '1 day' : t + ' days'; $('distOut').textContent = d + ' m';
      $('wellNums').innerHTML = [['Drop at the town well', S.dry ? 'Too deep' : fmt(sw, 1) + ' m'], ['Drop at the neighbor’s', S.dry ? 'Unreliable' : fmt(s, 2) + ' m']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
      $('wellRead').textContent = S.dry ? 'The aquifer can’t feed the well this fast. Pump less, or find coarser ground.' : s < 1 ? 'The neighbor loses less than a meter.' : 'The neighbor loses a meter or more and may have to lower the pump.';
      const ok = Q >= 1500 && t >= 90 && s < 1 && !S.dry; if (touched) verdict('well', ok, ok ? `You did it. ${fmt(Q)} m³ a day for ${t} days, and the neighbor is down only ${fmt(s, 2)} m.` : Q < 1500 ? 'Keep the pump at 1,500 m³ a day or more.' : t < 90 ? 'Keep pumping for at least 90 days.' : ''); sc.paint();
    };
    bind(['pump', 'days', 'dist', 'soil'], () => { touched = true; upd(); }); upd();
  }
  score(); document.fonts?.ready.then(() => scenes.forEach(s => s.paint())); requestAnimationFrame(loop);
})();
