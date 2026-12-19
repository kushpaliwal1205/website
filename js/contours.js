// Drifting topographic contours behind the page header. The pointer pulls the surface down like a pumping well.
(() => {
  const c = document.getElementById('sky'), end = document.querySelector('[data-sky-end]');
  if (!c || !end) return;
  const x = c.getContext('2d');
  Object.assign(c.style, { position: 'absolute', top: '0', left: '0', zIndex: '0', pointerEvents: 'none' });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const P = new Uint8Array(512), G = new Float32Array(256);
  { let s = 7; const p = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255];
    s = 11; for (let i = 0; i < 256; i++) { s = (s * 16807) % 2147483647; G[i] = s / 2147483647; } }
  const sm = t => t * t * (3 - 2 * t);
  const h = (i, j) => G[P[(i & 255) + P[j & 255]]];
  function vn(X, Y) {
    const i = Math.floor(X), j = Math.floor(Y), u = sm(X - i), v = sm(Y - j);
    const a = h(i, j), b = h(i + 1, j), d = h(i, j + 1), e = h(i + 1, j + 1);
    return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v;
  }

  let W = 0, H = 0, dpr = 1, cell = 12, nx = 0, ny = 0, F = null, t = 0, last = 0, run = false, seen = true;
  const pt = { x: -1e4, y: -1e4, a: 0, goal: 0 };

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = c.parentElement.clientWidth;
    H = Math.ceil(end.getBoundingClientRect().bottom + scrollY);
    c.style.width = W + 'px'; c.style.height = H + 'px';
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    cell = W < 700 ? 10 : 12;
    nx = Math.ceil(W / cell) + 1; ny = Math.ceil(H / cell) + 1;
    F = new Float32Array((nx + 1) * (ny + 1));
    draw();
  }

  const LV = [], N = 17;
  for (let k = 0; k < N; k++) LV.push(0.14 + k * 0.045);

  function field() {
    const s = 1 / 300, R2 = 110 * 110;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const px = i * cell, py = j * cell;
      let f = vn(px * s + 3.1, py * s + t) * 0.68 + vn(px * s * 2.3 + 9.7, py * s * 2.3 - t * 0.7) * 0.32;
      f += (px / W - 0.5) * 0.08;
      if (pt.a > 0.002) { const dx = px - pt.x, dy = py - pt.y; f -= pt.a * Math.exp(-(dx * dx + dy * dy) / R2); }
      F[j * (nx + 1) + i] = f;
    }
  }

  function seg(p, k, a, b, ax, ay, bx, by) { const q = (LV[k] - a) / (b - a); p.push(ax + (bx - ax) * q, ay + (by - ay) * q); }

  function draw() {
    if (!F) return;
    field();
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, W, H);
    const minor = [], major = [];
    for (let k = 0; k < N; k++) {
      const L = LV[k], out = k % 4 === 2 ? major : minor;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const o = j * (nx + 1) + i;
        const a = F[o], b = F[o + 1], d = F[o + nx + 1], e = F[o + nx + 2];
        const m = (a > L) | ((b > L) << 1) | ((e > L) << 2) | ((d > L) << 3);
        if (m === 0 || m === 15) continue;
        const X0 = i * cell, Y0 = j * cell, X1 = X0 + cell, Y1 = Y0 + cell, p = [];
        if ((m & 1) !== ((m >> 1) & 1)) seg(p, k, a, b, X0, Y0, X1, Y0);
        if (((m >> 1) & 1) !== ((m >> 2) & 1)) seg(p, k, b, e, X1, Y0, X1, Y1);
        if (((m >> 2) & 1) !== ((m >> 3) & 1)) seg(p, k, e, d, X1, Y1, X0, Y1);
        if (((m >> 3) & 1) !== (m & 1)) seg(p, k, d, a, X0, Y1, X0, Y0);
        for (let n = 0; n + 3 < p.length; n += 4) out.push(p[n], p[n + 1], p[n + 2], p[n + 3]);
      }
    }
    const stroke = (arr, col, w) => {
      x.beginPath();
      for (let n = 0; n < arr.length; n += 4) { x.moveTo(arr[n], arr[n + 1]); x.lineTo(arr[n + 2], arr[n + 3]); }
      x.strokeStyle = col; x.lineWidth = w; x.stroke();
    };
    stroke(minor, 'rgba(150,205,218,.17)', 1);
    stroke(major, 'rgba(150,205,218,.36)', 1.25);
  }

  function frame(now) {
    if (!run) return;
    requestAnimationFrame(frame);
    if (now - last < 40) return;
    const dt = Math.min(now - last, 100); last = now;
    t += dt * 0.000035;
    pt.a += (pt.goal - pt.a) * 0.08;
    draw();
  }
  function go() {
    const want = !reduce && seen && !document.hidden;
    if (want && !run) { run = true; last = performance.now(); requestAnimationFrame(frame); }
    if (!want) run = false;
  }

  addEventListener('pointermove', ev => {
    const r = c.getBoundingClientRect();
    pt.x = ev.clientX - r.left; pt.y = ev.clientY - r.top;
    pt.goal = ev.pointerType === 'mouse' && pt.y > 0 && pt.y < H ? 0.2 : 0;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pt.goal = 0; });
  document.addEventListener('visibilitychange', go);
  new IntersectionObserver(es => { seen = es[0].isIntersecting; go(); }).observe(end);
  new ResizeObserver(size).observe(end);
  addEventListener('resize', size);
  size(); go();
})();
