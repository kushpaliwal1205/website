/* The river at the top of the home page. Click the water to release dye, or make it rain. */
(() => {
  const cv = document.getElementById('river'); if (!cv) return;
  const strip = document.getElementById('strip'), say = document.getElementById('riverSay');
  const ctx = cv.getContext('2d'), sx = strip.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, dpr = 1, back, front, wl = 0, bedY = 0, paused = false, visible = true, last = 0, clock = 0;
  let stage = 0, rain = 0, gaugeX = 0, bins = [], binT = 0, passed = 0, told = {};
  const dye = [], drops = [], splashes = [];
  const fish = [{ fx: .34, fy: .42, s: 1 }, { fx: .58, fy: .66, s: .72 }, { fx: .7, fy: .34, s: .6 }].map(f => ({ ...f, dx: 0, dy: 0, flee: 0, p: Math.random() * 6 }));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());
  const DUNE = 230, AMP = 17;
  function bed(x) { // gentle upstream face, steep downstream face, as current ripples form
    const p = (((x + 60) % DUNE) + DUNE) % DUNE / DUNE, e = t => t * t * (3 - 2 * t);
    return bedY - AMP * (p < .78 ? e(p / .78) : 1 - e((p - .78) / .22));
  }
  const surface = x => wl - stage + Math.sin(x * .018 + clock * 1.6) * 2.2 + Math.sin(x * .043 - clock * 2.3) * 1.2;
  const layer = () => { const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); return [c, x]; };

  function hill(c, y, amp, len, off, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y - amp * (.5 + .5 * Math.sin(x / len + off)) - amp * .35 * Math.sin(x / len * 2.3 + off * 2));
    c.lineTo(W, H); c.fill();
  }
  function tree(c, x, y, s, round) {
    c.fillStyle = '#6B4A2E'; c.fillRect(x - 2.5 * s, y - 16 * s, 5 * s, 17 * s);
    if (round) {
      for (const [dx, dy, r, col] of [[-9, -24, 12, '#2F7A5B'], [9, -25, 12, '#2F7A5B'], [0, -36, 14, '#3F9270'], [-4, -40, 8, '#63B08C']]) { c.fillStyle = col; c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); }
    } else for (let i = 0; i < 3; i++) {
      const w = (17 - i * 4) * s, t = y - (12 + i * 14) * s;
      c.fillStyle = '#256B55'; c.beginPath(); c.moveTo(x, t - 24 * s); c.quadraticCurveTo(x + w * .4, t - 6 * s, x + w, t); c.lineTo(x - w, t); c.quadraticCurveTo(x - w * .4, t - 6 * s, x, t - 24 * s); c.fill();
      c.fillStyle = '#3C8A6C'; c.beginPath(); c.moveTo(x, t - 24 * s); c.quadraticCurveTo(x - w * .4, t - 6 * s, x - w, t); c.lineTo(x - w * .1, t); c.fill();
    }
  }
  function house(c, x, y, w, h, wall, roof) {
    c.fillStyle = wall; c.fillRect(x, y - h, w, h); c.fillStyle = 'rgba(11,43,51,.14)'; c.fillRect(x + w * .62, y - h, w * .38, h);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - 4, y - h); c.lineTo(x + w / 2, y - h - w * .5); c.lineTo(x + w + 4, y - h); c.fill();
    c.fillStyle = '#12505D'; c.fillRect(x + w * .18, y - h * .68, w * .2, h * .28); c.fillRect(x + w * .68, y - h * .68, w * .16, h * .28);
  }
  function paintScene() {
    seed = 7; let c; [back, c] = layer();
    let gr = c.createLinearGradient(0, 0, 0, wl); gr.addColorStop(0, '#A9DDE3'); gr.addColorStop(1, '#F3F7E4'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.fillStyle = '#FFE9A3'; c.beginPath(); if (W > 700) c.arc(W * .84, H * .2, H * .06, 0, 7); else c.arc(W * .52, wl - H * .085, 30, 0, 7); c.fill();
    hill(c, wl - 34, H * .13, 230, 3.6, '#B5DCD2'); hill(c, wl - 22, H * .08, 170, 1.1, '#86C3AE'); hill(c, wl - 10, H * .035, 120, 4.4, '#5BA888');
    const g = wl - 6, k = Math.min(1.15, .7 + W / 2600);
    // water tower and town on the right bank
    const tx = W * .9;
    c.strokeStyle = '#34616B'; c.lineWidth = 3; for (const d of [-13, 0, 13]) { c.beginPath(); c.moveTo(tx + d * 1.25 * k, g); c.lineTo(tx + d * .8 * k, g - 62 * k); c.stroke(); }
    c.fillStyle = '#EAF4F2'; c.beginPath(); c.ellipse(tx, g - 76 * k, 25 * k, 19 * k, 0, 0, 7); c.fill();
    c.fillStyle = '#BDD5D6'; c.beginPath(); c.ellipse(tx + 6 * k, g - 74 * k, 19 * k, 16 * k, 0, -1.4, 1.6); c.fill();
    if (W > 560) { house(c, W * .79, g, 34 * k, 28 * k, '#F7E7C4', '#C5634A'); house(c, W * .825, g, 28 * k, 36 * k, '#E6EFEF', '#2C6E7C'); }
    house(c, W * .935, g, 34 * k, 25 * k, '#FBF3DF', '#B9523F');
    const n = Math.round(W / 46);
    for (let i = 0; i < n; i++) { const x = (i + rnd() * .8) * W / n; if (x > W * .755) continue; tree(c, x, g + rnd() * 5, (.5 + rnd() * .6) * k, rnd() > .45); }
    c.fillStyle = '#4C9A78'; c.fillRect(0, g - 1, W, 60);
    for (let x = 0; x < W; x += 5) { c.fillStyle = rnd() > .5 ? '#3B8565' : '#67B08D'; c.fillRect(x, g - 3 - rnd() * 4, 2, 7); }

    [front, c] = layer();
    c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 4; x += 4) c.lineTo(x, bed(x)); c.lineTo(W, H); c.closePath();
    gr = c.createLinearGradient(0, bedY - AMP, 0, H); gr.addColorStop(0, '#EBC887'); gr.addColorStop(1, '#C79652'); c.fillStyle = gr; c.fill(); c.save(); c.clip();
    const tones = ['#B98748', '#D8AE6C', '#F3DBA8', '#A87B45', '#8E8B78'];
    for (let i = 0; i < W * (H - bedY) / 420; i++) {
      const x = rnd() * W, y = bedY - AMP + rnd() * (H - bedY + AMP), r = 1.5 + rnd() * rnd() * 9;
      c.fillStyle = tones[rnd() * 5 | 0]; c.beginPath(); c.ellipse(x, y, r * 1.35, r, rnd() * 3, 0, 7); c.fill();
      if (r > 4) { c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(x - r * .3, y - r * .35, r * .6, r * .3, 0, 0, 7); c.fill(); }
    }
    c.restore(); c.strokeStyle = '#9A6C33'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= W + 4; x += 4) c.lineTo(x, bed(x)); c.stroke();
  }
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width || (r.width === W && r.height === H)) return;
    W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
    const narrow = W < 760; wl = H * (narrow ? .65 : .57); bedY = H * (narrow ? .85 : .795); gaugeX = W * (W < 600 ? .82 : .76); dye.length = 0;
    const s = strip.getBoundingClientRect(); strip.width = s.width * dpr; strip.height = s.height * dpr;
    paintScene();
    release(W * .13, (wl + bedY) / 2 - 12);
    if (calm.matches) { for (let i = 0; i < 260; i++) step(1 / 30); }
    draw();
  }
  function release(x, y, n = 300) {
    if (dye.length > 2600) dye.splice(0, n);
    for (let i = 0; i < n; i++) dye.push({ x: x + gauss() * 9, y: y + gauss() * 9, b: 0, t: 0, T: 0, d: 0 });
    for (const f of fish) if (Math.hypot(f.fx * W - x, wl + f.fy * (bedY - wl) - y) < 150) f.flee = 1;
  }
  function step(dt) {
    clock += dt;
    rain = Math.max(0, rain - dt);
    const wet = rain > 0 ? Math.min(1, rain) : 0;
    stage += dt * (wet * 11 - stage / 5.5); // river fills, then drains like a bathtub
    const U = W * .085 * (1 + stage / 26), depth = bedY - AMP / 2 - (wl - stage);
    let inBed = 0;
    for (let i = dye.length - 1; i >= 0; i--) {
      const p = dye[i], x0 = p.x;
      if (p.b) { // traveling slowly through the gravel
        p.t += dt; p.x += dt * 5; const f = p.t / p.T; p.y = bed(p.x) + p.d * Math.sin(Math.PI * Math.min(1, f)) + 2; inBed++;
        if (f >= 1) { p.b = 0; p.y = bed(p.x) - 5; }
      } else {
        const b = bed(p.x), h = Math.max(.02, Math.min(1, (b - p.y) / depth));
        p.x += dt * U * 1.15 * Math.pow(h, .22) + gauss() * Math.sqrt(dt) * 7;
        p.y += gauss() * Math.sqrt(dt) * 15;
        const top = surface(p.x) + 3; if (p.y < top) p.y = 2 * top - p.y;
        if (p.y > b - 3) { if (Math.random() < .2) { p.b = 1; p.t = 0; p.T = 2 - 8 * Math.log(1 - Math.random()); p.d = 8 + Math.random() * 34; } else p.y = 2 * (b - 3) - p.y; }
      }
      if (x0 < gaugeX && p.x >= gaugeX) { bins[bins.length - 1]++; passed++; }
      if (p.x > W + 20) dye.splice(i, 1);
    }
    binT += dt; if (!bins.length) bins = [0]; if (binT > .5) { binT = 0; bins.push(0); if (bins.length > 90) bins.shift(); }
    if (wet) for (let i = 0; i < W * dt * .5; i++) drops.push({ x: Math.random() * (W + 80), y: H * .12 + Math.random() * 30, v: 560 + Math.random() * 160 });
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.y += d.v * dt; d.x -= 50 * dt; if (d.y > wl - stage) { if (Math.random() < .3) splashes.push({ x: d.x, t: 0 }); drops.splice(i, 1); } }
    for (let i = splashes.length - 1; i >= 0; i--) if ((splashes[i].t += dt) > .5) splashes.splice(i, 1);
    for (const f of fish) { f.p += dt * (f.flee > .1 ? 16 : 6); f.flee = Math.max(0, f.flee - dt * .5); f.dx += dt * (f.flee > .3 ? -150 : -f.dx * .7); f.dy = Math.sin(clock * .8 + f.p * .1) * 5; }
    if (inBed > 60 && passed > 40) tell('bed', 'Some of the dye slipped into the gravel. It will come out late, so watch the gauge after the main peak.');
    if (stage > 22) tell('rain', 'The river rises fast and drains slowly. Dye released now travels quicker.');
  }
  function tell(k, t) { if (!told[k]) { told[k] = 1; say.textContent = t; } }
  function drawFish(f) {
    const x = f.fx * W + f.dx, y = wl + f.fy * (bedY - wl) + f.dy, s = f.s * Math.min(1.25, .75 + W / 2400), w = Math.sin(f.p) * 5;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#0A3E49'; ctx.beginPath(); ctx.moveTo(36, 0); ctx.quadraticCurveTo(50, -4 + w * .5, 62, -15 + w); ctx.quadraticCurveTo(56, w, 62, 13 + w); ctx.quadraticCurveTo(50, 4 + w * .5, 36, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -12); ctx.quadraticCurveTo(4, -27, 18, -10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-40, 1); ctx.bezierCurveTo(-24, -19, 14, -18, 42, w * .25); ctx.bezierCurveTo(14, 17, -24, 18, -40, 1); ctx.fill();
    ctx.fillStyle = '#F2B56B'; ctx.beginPath(); ctx.moveTo(-36, 4); ctx.bezierCurveTo(-18, 15, 14, 14, 38, 2 + w * .25); ctx.bezierCurveTo(14, 7, -14, 8, -36, 4); ctx.fill();
    ctx.fillStyle = '#0A3E49'; ctx.beginPath(); ctx.moveTo(-6, 9); ctx.lineTo(6, 20); ctx.lineTo(8, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-27, -3, 3.4, 0, 7); ctx.fill(); ctx.fillStyle = '#0B2B33'; ctx.beginPath(); ctx.arc(-27.6, -3, 1.7, 0, 7); ctx.fill(); ctx.restore();
  }
  function cloud(x, y, s, dark) {
    const c = Math.round(255 - dark * 120); ctx.fillStyle = `rgb(${c},${Math.min(255, c + 8)},${Math.min(255, c + 12)})`; ctx.beginPath();
    for (const [dx, dy, r] of [[-34, 4, 17], [-12, -9, 24], [16, -5, 21], [37, 5, 15]]) { ctx.moveTo(x + dx * s + r * s, y + dy * s); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 7); }
    ctx.rect(x - 36 * s, y + 2 * s, 74 * s, 18 * s); ctx.fill();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.drawImage(back, 0, 0, W, H);
    const gloom = Math.min(1, rain); if (gloom) { ctx.fillStyle = `rgba(40,84,96,${gloom * .28})`; ctx.fillRect(0, 0, W, wl); }
    const cs = Math.min(1.4, .7 + W / 1800);
    for (const [fx, fy, s, v] of [[.67, .15, 1, 1], [.93, .27, .8, .7], [.79, .36, .5, 1.3]]) if (W > 700) cloud(fx * W + Math.sin(clock * .06 * v) * 40, H * fy, s * cs, gloom);
    ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, surface(x)); ctx.lineTo(W, H); ctx.closePath();
    const m = Math.min(1, stage / 30), gr = ctx.createLinearGradient(0, wl - stage, 0, bedY); gr.addColorStop(0, m > .02 ? `rgb(${62 + m * 50},${176 - m * 16},${184 - m * 40})` : '#3EB0B8'); gr.addColorStop(1, '#0B6072'); ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, surface(x)); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) { const f = (i * 37 % 16) / 16, y = wl - stage + 16 + f * (bedY - wl + stage - 46), x = ((i * 211 + clock * W * .085 * (1 + stage / 26) * (1.1 - f * .4)) % (W + 120)) - 80; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 46 + f * 26, y); ctx.stroke(); }
    fish.forEach(drawFish);
    ctx.fillStyle = 'rgba(255,62,140,.78)'; for (const p of dye) if (!p.b) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, 7); ctx.fill(); }
    ctx.drawImage(front, 0, 0, W, H);
    ctx.fillStyle = 'rgba(176,8,76,.9)'; for (const p of dye) if (p.b) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, 7); ctx.fill(); }
    // staff gauge
    const top = wl - Math.min(74, H * .1), bot = bed(gaugeX) + 8; ctx.fillStyle = '#fff'; ctx.fillRect(gaugeX - 8, top, 16, bot - top); ctx.strokeStyle = '#0B2B33'; ctx.lineWidth = 1.5; ctx.strokeRect(gaugeX - 8, top, 16, bot - top);
    ctx.fillStyle = '#0B2B33'; for (let y = bot - 10, i = 0; y > top + 4; y -= 9, i++) ctx.fillRect(gaugeX - 8, y, i % 5 ? 7 : 13, i % 5 ? 2 : 3.5);
    ctx.strokeStyle = 'rgba(230,246,250,.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (const d of drops) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 1.6, d.y - 15); } ctx.stroke();
    ctx.lineWidth = 1.4; for (const s of splashes) { ctx.strokeStyle = `rgba(255,255,255,${1 - s.t * 2})`; ctx.beginPath(); ctx.ellipse(s.x, surface(s.x) + 2, 3 + s.t * 22, 1 + s.t * 4, 0, 0, 7); ctx.stroke(); }
    const w = strip.width / dpr, h = strip.height / dpr, mx = Math.max(12, ...bins); sx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.clearRect(0, 0, w, h);
    sx.strokeStyle = '#DCE8E9'; sx.lineWidth = 1; sx.beginPath(); for (let i = 1; i < 4; i++) { sx.moveTo(0, h * i / 4 + .5); sx.lineTo(w, h * i / 4 + .5); } sx.stroke();
    const X = i => w - (bins.length - 1 - i) * w / 89, Y = v => h - 2 - v / mx * (h - 8);
    if (bins.length) { const sm = bins.map((v, i) => ((bins[i - 1] ?? v) + v * 2 + (bins[i + 1] ?? v)) / 4); sx.beginPath(); sx.moveTo(X(0), h); sm.forEach((v, i) => sx.lineTo(X(i), Y(v))); sx.lineTo(w, h); sx.fillStyle = '#FFC1D8'; sx.fill(); sx.beginPath(); sm.forEach((v, i) => sx.lineTo(X(i), Y(v))); sx.strokeStyle = '#CF0F5C'; sx.lineWidth = 2.5; sx.stroke(); }
  }
  function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (!paused && visible && !calm.matches) { step(dt); draw(); }
    requestAnimationFrame(loop);
  }
  const act = f => { f(); if (calm.matches) { for (let i = 0; i < 300; i++) step(1 / 30); draw(); } else if (paused) toggle(); };
  const pauseBtn = document.getElementById('pause');
  function toggle() { paused = !paused; pauseBtn.textContent = paused ? 'Play' : 'Pause'; }
  function makeRain() { act(() => { rain = 5; say.textContent = 'Rain is falling. Watch the river rise.'; }); }
  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (y < wl - stage) return makeRain();
    act(() => { release(x, Math.min(y, bed(x) - 14)); if (x > gaugeX) say.textContent = 'That dye is already past the gauge. Try dropping some upstream, to the left.'; });
  });
  document.getElementById('dropDye').addEventListener('click', () => act(() => release(W * (.06 + Math.random() * .2), wl + (bedY - wl) * (.25 + Math.random() * .4))));
  document.getElementById('rain').addEventListener('click', makeRain);
  if (calm.matches) pauseBtn.hidden = true; pauseBtn.addEventListener('click', toggle);
  new ResizeObserver(size).observe(cv); new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  size(); requestAnimationFrame(loop);
})();
