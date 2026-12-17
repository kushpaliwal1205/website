/* The science behind the Water Lab, kept apart from the drawing code.
   Every function is plain arithmetic on SI units unless a name says otherwise. */
(function (root) {
  'use strict';
  const g = 9.81;

  /* 1. Rain to runoff: SCS curve number + SCS unit hydrograph (TR-55, NEH-630).
     Grass is CN 61 (open space, good condition, soil group B). Paving is CN 98. */
  const BASIN = { area: 10, storm: 1, lagTime: 2, grass: 61, paved: 98 }; // km2, h, h
  function storm(rainMm, pavedFrac, captureMm) {
    const cn = BASIN.grass * (1 - pavedFrac) + BASIN.paved * pavedFrac;
    const S = 25400 / cn - 254;
    const Ia = 0.2 * S;
    let runoff = rainMm > Ia ? Math.pow(rainMm - Ia, 2) / (rainMm + 0.8 * S) : 0;
    const held = Math.min(runoff, captureMm * pavedFrac); // rain gardens treat paved land only
    runoff -= held;
    const tc = BASIN.lagTime * (1 - 0.6 * pavedFrac); // illustrative: pipes and streets are quicker
    const tp = BASIN.storm / 2 + 0.6 * tc;
    const peak = 0.208 * BASIN.area * runoff / tp; // m3/s
    return { cn, runoff, held, tp, peak, flow: (t) => peak * unitShape(t / tp) };
  }
  // gamma form of the SCS dimensionless hydrograph
  function unitShape(x) { return x <= 0 ? 0 : Math.pow(x * Math.exp(1 - x), 3.7); }

  /* 2. Open channel: Manning normal depth in a rectangular channel, and the Froude number. */
  function channel(Q, slope, n, width) {
    const q = (y) => { const A = width * y, R = A / (width + 2 * y); return A * Math.pow(R, 2 / 3) * Math.sqrt(slope) / n; };
    let lo = 1e-4, hi = 60;
    for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (q(mid) < Q) lo = mid; else hi = mid; }
    const depth = (lo + hi) / 2, speed = Q / (width * depth), wave = Math.sqrt(g * depth);
    return { depth, speed, wave, froude: speed / wave };
  }

  /* 3. Tracer: 1-D advection and dispersion with transient storage (Bencala and Walters, 1983).
     Explicit upwind scheme; its own numerical mixing is subtracted from D. */
  function tracer(o) {
    const u = o.u, D = o.D, a = o.alpha || 0, ratio = o.ratio || 0.4, k = o.decay || 0;
    const gauge = o.gauge || 300, dx = 1, x0 = 80, N = gauge + x0 + 70, T = o.T || 7200;
    const dt = Math.min(0.4 * dx * dx / D, 0.5 * dx / u, 1);
    const cr = u * dt / dx, dn = (D - u * dx / 2 * (1 - cr)) * dt / (dx * dx);
    let c = new Float64Array(N + 2), cNew = new Float64Array(N + 2);
    const s = new Float64Array(N + 2);
    c[x0] = 1 / dx;
    const every = 20, curve = [], frames = [];
    const steps = Math.ceil(T / dt); let next = 0, out = 0;
    for (let n = 0; n <= steps; n++) {
      const t = n * dt;
      if (t >= next) {
        curve.push([t, c[x0 + gauge]]);
        frames.push([Float32Array.from(c), Float32Array.from(s)]);
        next += every;
      }
      for (let i = 1; i <= N; i++) {
        const ex = a * (s[i] - c[i]);
        cNew[i] = c[i] - cr * (c[i] - c[i - 1]) + dn * (c[i + 1] - 2 * c[i] + c[i - 1]) + dt * (ex - k * c[i]);
        s[i] += dt * (-ex / ratio - k * s[i]);
      }
      cNew[N + 1] = cNew[N]; cNew[0] = 0;
      out += (cr * cNew[N]) * dx;
      const tmp = c; c = cNew; cNew = tmp;
    }
    let pk = 0, tpk = 0; curve.forEach(([t, v]) => { if (v > pk) { pk = v; tpk = t; } });
    let tEnd = tpk; for (const [t, v] of curve) if (t > tpk && v >= 0.01 * pk) tEnd = t;
    return { curve, frames, peak: pk, peakTime: tpk, linger: tEnd - tpk, clipped: tEnd >= T - 2 * every, every, gauge, x0, out };
  }

  /* 4. Pumping well: Theis (1935) drawdown. */
  function wellFunction(u) {
    if (u <= 0) return Infinity;
    if (u < 1) {
      let sum = -0.5772156649 - Math.log(u), term = 1;
      for (let i = 1; i < 25; i++) { term *= -u / i; sum -= term / i; }
      return sum;
    }
    const a = u * u * u * u + 8.5733287401 * u * u * u + 18.0590169730 * u * u + 8.6347608925 * u + 0.2677737343;
    const b = u * u * u * u + 9.5733223454 * u * u * u + 25.6329561486 * u * u + 21.0996530827 * u + 3.9584969228;
    return Math.exp(-u) / u * a / b;
  }
  function drawdown(Q, T, S, r, t) { // m3/d, m2/d, -, m, d
    return Q <= 0 ? 0 : Q / (4 * Math.PI * T) * wellFunction(r * r * S / (4 * T * t));
  }

  const api = { storm, channel, tracer, drawdown, wellFunction, BASIN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Physics = api;
})(typeof window !== 'undefined' ? window : globalThis);
