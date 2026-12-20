/* The stream drawing at the top of the home page.
   Click the water to release tracer, or above it to start a storm. */
(() => {
  const cv = document.getElementById('river'); if (!cv) return;
  const strip = document.getElementById('strip'), say = document.getElementById('riverSay');
  const ctx = cv.getContext('2d'), sx = strip.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const INK = '#14232B', LINE = '#1E4E5C', SOFT = '#4F5F66', DYE = '#B4233A', COND = "'IBM Plex Sans Condensed','Arial Narrow',sans-serif";
  let W = 0, H = 0, dpr = 1, back, front, wl = 0, bedY = 0, zoneY = 0, injX = 0, gaugeX = 0, paused = false, visible = true, last = 0, clock = 0;
  let stage = 0, rain = 0, bins = [], binT = 0, passed = 0, told = {};
  const dye = [], drops = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());
  let DUNE = 210, AMP = 14;
  function bed(x) { // gentle stoss side, steep lee side, as current ripples form
    const p = (((x + 40) % DUNE) + DUNE) % DUNE / DUNE, e = t => t * t * (3 - 2 * t);
    return bedY - AMP * (p < .78 ? e(p / .78) : 1 - e((p - .78) / .22));
  }
  // Bedform pumping (after Elliott & Brooks 1997): the current raises the pressure on each ripple's
  // upstream face (peak about a third of the way up) and lowers it just past the crest. Taking that
  // pressure as a sine along the bed, Darcy flow in a bed of finite depth D has head
  //   h = hm sin(phi) cosh(k(D - z)) / cosh(kD),  phi = 2 pi (x/L - offset),  z = depth below the bed.
  // Pore water goes in where the pressure is high and comes back out where it is low, along loops that
  // slow down roughly as exp(-kz) with depth, plus a weak downstream underflow.
  const frac = x => (((x + 40) % DUNE) + DUNE) % DUNE / DUNE;
  const phase = x => 6.2832 * (frac(x) - .05); // pressure peak at 0.30 of the ripple, low at 0.80 (crest at 0.78)
  let V0 = 16, UG = 1.2, DB = 100;
  function pore(x, z) { // pore-water velocity (px/s), z measured downward from the bed surface
    const k = 6.2832 / DUNE, ph = phase(x), c = Math.cosh(k * DB);
    return [-V0 * Math.cos(ph) * Math.cosh(k * (DB - z)) / c + UG, V0 * Math.sin(ph) * Math.sinh(k * (DB - z)) / c];
  }
  const surface = x => wl - stage + Math.sin(x * .02 + clock * 1.4) * 1.1;
  const layer = () => { const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); return [c, x]; };
  function label(c, s, x, y, a = 'left', col = SOFT, size = 13) {
    c.font = `400 ${size}px ${COND}`; c.textAlign = a; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.92)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y);
  }
  function arrow(c, x1, y1, x2, y2, head = 6) {
    const a = Math.atan2(y2 - y1, x2 - x1); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - head * Math.cos(a - .4), y2 - head * Math.sin(a - .4)); c.lineTo(x2 - head * Math.cos(a + .4), y2 - head * Math.sin(a + .4)); c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
  }

  function paintScene() {
    seed = 7; let c; [back, c] = layer();
    c.fillStyle = '#F6F9FA'; c.fillRect(0, 0, W, H);

    [front, c] = layer();
    const narrow = W < 640;
    // sediment, in section
    c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 4; x += 4) c.lineTo(x, bed(x)); c.lineTo(W, H); c.closePath();
    c.fillStyle = '#F4F0E8'; c.fill(); c.save(); c.clip();
    c.strokeStyle = '#A2967F'; c.lineWidth = 1;
    for (let i = 0; i < W * (H - bedY) / 150; i++) {
      const x = rnd() * W, y = bedY - AMP + rnd() * (H - bedY + AMP), r = 1.2 + rnd() * rnd() * 5;
      c.beginPath(); c.ellipse(x, y, r * 1.25, r, rnd() * 3, 0, 7); c.stroke();
    }
    c.fillStyle = '#B5AA95'; for (let i = 0; i < W * (H - bedY) / 60; i++) c.fillRect(rnd() * W, bedY - AMP + rnd() * (H - bedY + AMP), 1, 1);
    // pore-water flow paths: streamlines of the same field the dye follows
    c.strokeStyle = '#6F8F9B'; c.fillStyle = '#6F8F9B'; c.lineWidth = 1.1;
    for (let x0 = -40 - DUNE; x0 < W + DUNE; x0 += DUNE) for (const f of [.12, .2, .27, .33, .4, .48]) {
      let x = x0 + f * DUNE, z = .5; const pts = [[x, bed(x) + z]];
      for (let n = 0; n < 3000 && z > 0 && z < DB; n++) { // midpoint steps of a fixed length
        const [u1, v1] = pore(x, z), m1 = Math.hypot(u1, v1) || 1, [u2, v2] = pore(x + u1 / m1, z + v1 / m1), m2 = Math.hypot(u2, v2) || 1;
        x += 2 * u2 / m2; z += 2 * v2 / m2; pts.push([x, bed(x) + Math.max(z, 0)]);
      }
      c.setLineDash([4, 4]); c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke(); c.setLineDash([]);
      const m = pts[Math.floor(pts.length / 2)], q = pts[Math.min(pts.length - 1, Math.floor(pts.length / 2) + 3)];
      if (q !== m) arrow(c, m[0], m[1], q[0], q[1], 5);
    }
    c.setLineDash([]); c.restore();
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= W + 4; x += 4) c.lineTo(x, bed(x)); c.stroke();
    label(c, narrow ? 'Gravel bed' : 'Gravel bed: water dips in on each ripple\u2019s upstream face and comes back up near the crest', 12, H - 14);
  }
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width || (r.width === W && r.height === H)) return;
    W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
    wl = H * .3; bedY = H * .66; zoneY = H * .86; DUNE = Math.max(150, W / 5.2); AMP = Math.max(9, H * .035); DB = H - bedY + 6; V0 = 16 * DUNE / 210; UG = .07 * V0;
    injX = W * (W < 640 ? .2 : .16); gaugeX = W * (W < 640 ? .84 : .8); dye.length = 0;
    const s = strip.getBoundingClientRect(); strip.width = s.width * dpr; strip.height = s.height * dpr;
    paintScene();
    release(injX, (wl + bedY) / 2);
    if (calm.matches) { for (let i = 0; i < 260; i++) step(1 / 30); }
    draw();
  }
  function release(x, y, n = 320) {
    if (dye.length > 2600) dye.splice(0, n);
    for (let i = 0; i < n; i++) dye.push({ x: x + gauss() * 6, y: y + gauss() * 8, b: 0, z: 0 });
  }
  function step(dt) {
    clock += dt;
    rain = Math.max(0, rain - dt);
    const wet = rain > 0 ? Math.min(1, rain) : 0;
    stage += dt * (wet * 9 - stage / 5.5); // the stream rises, then recedes
    const U = W * .07 * (1 + stage / 24), depth = bedY - AMP / 2 - (wl - stage);
    let inBed = 0;
    for (let i = dye.length - 1; i >= 0; i--) {
      const p = dye[i], x0 = p.x;
      if (p.b) { // pore water: follows the pumping flow, with a little dispersion
        const [u, v] = pore(p.x, p.z);
        p.x += u * dt + gauss() * Math.sqrt(dt) * 1.2; p.z += v * dt + gauss() * Math.sqrt(dt) * 1.2;
        if (p.z > DB) p.z = 2 * DB - p.z;
        if (p.z <= 0) { if (Math.sin(phase(p.x)) < 0) { p.b = 0; p.y = bed(p.x) - 3; } else p.z = -p.z; } // out only where water wells up
        if (p.b) { p.y = bed(p.x) + p.z; inBed++; }
      } else {
        const b = bed(p.x), h = Math.max(.02, Math.min(1, (b - p.y) / depth));
        p.x += dt * U * 1.15 * Math.pow(h, .22) + gauss() * Math.sqrt(dt) * 6;
        p.y += gauss() * Math.sqrt(dt) * 12;
        const top = surface(p.x) + 3; if (p.y < top) p.y = 2 * top - p.y;
        if (p.y > b - 2) { // drawn in only where the bed pressure is high (the upstream face)
          const down = Math.sin(phase(p.x));
          if (down > 0 && Math.random() < .55 * down) { p.b = 1; p.z = 1; p.y = b + 1; } else p.y = 2 * (b - 2) - p.y;
        }
      }
      if (x0 < gaugeX && p.x >= gaugeX) { bins[bins.length - 1]++; passed++; }
      if (p.x > W + 20 || p.x < -60) dye.splice(i, 1);
    }
    binT += dt; if (!bins.length) bins = [0]; if (binT > .5) { binT = 0; bins.push(0); if (bins.length > 90) bins.shift(); }
    if (wet) for (let i = 0; i < W * dt * .45; i++) drops.push({ x: Math.random() * (W + 80), y: -10 - Math.random() * 30, v: 520 + Math.random() * 140 });
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.y += d.v * dt; d.x -= 60 * dt; if (d.y > surface(d.x)) drops.splice(i, 1); }
    if (inBed > 60 && passed > 40) tell('bed', 'Some dye slipped into the gravel. It comes out late, so watch the sensor reading after the main peak.');
    if (stage > 18) tell('rain', 'The river rises fast and drains slowly. Dye released now travels faster.');
  }
  function tell(k, t) { if (!told[k]) { told[k] = 1; say.textContent = t; } }
  function draw() {
    const narrow = W < 640;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.drawImage(back, 0, 0, W, H);
    // water body
    ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, surface(x)); ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = '#E4EEF2'; ctx.fill();
    ctx.strokeStyle = 'rgba(30,78,92,.16)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let y = wl - stage + 14; y < bedY - AMP; y += 14) for (let x = (y * 7) % 90; x < W; x += 90) { ctx.moveTo(x, y + .5); ctx.lineTo(x + 34, y + .5); }
    ctx.stroke();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.6; ctx.beginPath(); for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, surface(x)); ctx.stroke();
    // water level symbol
    const vx = W * (narrow ? .58 : .5), vy = surface(vx) - 3; ctx.fillStyle = LINE; ctx.beginPath(); ctx.moveTo(vx - 7, vy - 11); ctx.lineTo(vx + 7, vy - 11); ctx.lineTo(vx, vy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(vx - 10, vy + 7); ctx.lineTo(vx + 10, vy + 7); ctx.moveTo(vx - 6, vy + 11); ctx.lineTo(vx + 6, vy + 11); ctx.stroke();
    if (stage > 2 && !narrow) label(ctx, 'River rising', vx + 14, vy - 6);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; arrow(ctx, 16 + 40, 22, 16 + 84, 22, 6); label(ctx, 'Flow', 16, 22, 'left', INK, 14);
    // tracer
    ctx.fillStyle = 'rgba(180,35,58,.72)'; for (const p of dye) if (!p.b) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.9, 0, 7); ctx.fill(); }
    ctx.drawImage(front, 0, 0, W, H);
    ctx.fillStyle = 'rgba(120,18,34,.9)'; for (const p of dye) if (p.b) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 7); ctx.fill(); }
    // injection point
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; arrow(ctx, injX, surface(injX) - 30, injX, surface(injX) + 16, 7);
    label(ctx, 'Dye goes in', injX + 8, surface(injX) - 26, 'left', INK, 14);
    // station B
    const sy = surface(gaugeX); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(gaugeX, sy - 30); ctx.lineTo(gaugeX, (sy + bedY) / 2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gaugeX, (sy + bedY) / 2 + 6, 6, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gaugeX - 4, (sy + bedY) / 2 + 2); ctx.lineTo(gaugeX + 4, (sy + bedY) / 2 + 10); ctx.moveTo(gaugeX + 4, (sy + bedY) / 2 + 2); ctx.lineTo(gaugeX - 4, (sy + bedY) / 2 + 10); ctx.stroke();
    const sR = gaugeX + 80 > W; label(ctx, 'Sensor', sR ? gaugeX - 8 : gaugeX + 8, sy - 26, sR ? 'right' : 'left', INK, 14);
    // rain
    if (drops.length) { ctx.strokeStyle = 'rgba(79,95,102,.55)'; ctx.lineWidth = 1; ctx.beginPath(); for (const d of drops) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 2, d.y - 13); } ctx.stroke(); }
    // chart recorder
    const w = strip.width / dpr, h = strip.height / dpr, mx = Math.max(12, ...bins), L = 6, B = h - 6; sx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.clearRect(0, 0, w, h);
    sx.strokeStyle = '#E3E9EB'; sx.lineWidth = 1; sx.beginPath(); for (let i = 1; i < 4; i++) { sx.moveTo(L, B * i / 4 + .5); sx.lineTo(w, B * i / 4 + .5); } for (let x = L + 30; x < w; x += 30) { sx.moveTo(x + .5, 0); sx.lineTo(x + .5, B); } sx.stroke();
    sx.strokeStyle = INK; sx.beginPath(); sx.moveTo(L + .5, 0); sx.lineTo(L + .5, B + .5); sx.lineTo(w, B + .5); sx.stroke();
    const X = i => w - (bins.length - 1 - i) * (w - L) / 89, Y = v => B - 1 - v / mx * (B - 8);
    if (bins.length > 1) { const sm = bins.map((v, i) => ((bins[i - 1] ?? v) + v * 2 + (bins[i + 1] ?? v)) / 4); sx.beginPath(); sm.forEach((v, i) => sx.lineTo(X(i), Y(v))); sx.strokeStyle = DYE; sx.lineWidth = 1.8; sx.stroke(); }
  }
  function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (!paused && visible && !calm.matches) { step(dt); draw(); }
    requestAnimationFrame(loop);
  }
  const act = f => { f(); if (calm.matches) { for (let i = 0; i < 300; i++) step(1 / 30); draw(); } else if (paused) toggle(); };
  const pauseBtn = document.getElementById('pause');
  function toggle() { paused = !paused; pauseBtn.textContent = paused ? 'Resume' : 'Pause'; }
  function storm() { act(() => { rain = 5; say.textContent = 'Rain is falling. Watch the river rise.'; }); }
  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (y < surface(x)) return storm();
    act(() => { release(x, Math.min(y, bed(x) - 10)); if (x > gaugeX) say.textContent = 'That dye is already past the sensor. Try releasing some upstream, to the left.'; });
  });
  document.getElementById('dropDye').addEventListener('click', () => act(() => release(injX, wl + (bedY - wl) * (.3 + Math.random() * .35))));
  document.getElementById('rain').addEventListener('click', storm);
  if (calm.matches) pauseBtn.hidden = true; pauseBtn.addEventListener('click', toggle);
  new ResizeObserver(size).observe(cv); new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  size(); document.fonts?.ready.then(() => { W = 0; size(); }); requestAnimationFrame(loop);
})();
