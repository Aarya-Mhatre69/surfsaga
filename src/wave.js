// The wave: a designed cross-section, morphed along the crest from open face -> pitching lip -> barrel -> whitewater.
// The same table drives the GPU mesh and the CPU physics, so the board always sits on the water you see.
const H0 = 14, FLOW = 7, TQ = 512, TB = 65, NCP = 22;
const STAGES = (() => {
  const back = [[-5, 0], [-3.6, .05], [-2.4, .2], [-1.4, .5], [-.7, .8], [-.25, .96]];
  const front = [[1.6, -.02], [2.4, 0], [3.4, 0]];
  const s0 = [...back, [0, 1.0], [.05, 1.005], [.09, .99], [.125, .965], [.15, .935], [.17, .9], [.19, .86], [.215, .81], [.25, .73], [.34, .56], [.5, .36], [.76, .17], [1.12, .04], ...front];
  const s1 = [...back, [.03, 1.02], [.16, 1.05], [.34, 1.05], [.52, .99], [.64, .83], [.52, .89], [.36, .92], [.2, .87], [.1, .74], [.11, .53], [.25, .31], [.52, .13], [.92, .02], ...front];
  const s2 = [...back, [.05, 1.02], [.3, 1.07], [.7, 1.0], [1.05, .68], [1.24, -.3], [1.09, .32], [.88, .7], [.5, .89], [.14, .81], [-.02, .52], [.1, .24], [.4, .05], [.8, -.02], ...front];
  const col = [1.3, 1.31, 1.32, 1.34, 1.36, 1.4, 1.46, 1.54];
  const s3 = [[-5, 0], [-3.6, .05], [-2.4, .19], [-1.4, .45], [-.7, .7], [-.25, .82], [.05, .87], [.36, .92], [.76, .83], [1.08, .5], [1.26, .06], ...col.map(z => [z, -.02]), ...front];
  const s4 = [[-5, 0], [-3.6, .05], [-2.4, .16], [-1.4, .32], [-.7, .47], [-.25, .56], [.05, .6], [.36, .63], [.76, .56], [1.08, .35], [1.26, .06], ...col.map(z => [z, -.02]), ...front];
  return [s0, s1, s2, s3, s4];
})();
const TAB = new Float32Array(TQ * TB * 4);
(function bake() {
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let j = 0; j < TB; j++) {
    const f = j / (TB - 1) * 4, i0 = Math.min(3, f | 0), t = f - i0, S = k => STAGES[Math.max(0, Math.min(4, k))];
    const cp = [];
    for (let i = 0; i < NCP; i++) cp.push([0, 1].map(c => cr(S(i0 - 1)[i][c], S(i0)[i][c], S(i0 + 1)[i][c], S(i0 + 2)[i][c], t)));
    const get = i => i < 0 ? [2 * cp[0][0] - cp[1][0], 0] : i >= NCP ? [2 * cp[NCP - 1][0] - cp[NCP - 2][0], 0] : cp[i];
    for (let i = 0; i < TQ; i++) {
      const u = i / (TQ - 1) * (NCP - 1), k = Math.min(NCP - 2, u | 0), w = u - k;
      const B = [(1 - w) ** 3 / 6, (3 * w ** 3 - 6 * w * w + 4) / 6, (-3 * w ** 3 + 3 * w * w + 3 * w + 1) / 6, w ** 3 / 6];
      let z = 0, y = 0; for (let m = 0; m < 4; m++) { const p = get(k - 1 + m); z += p[0] * B[m]; y += p[1] * B[m]; }
      const o = (j * TQ + i) * 4; TAB[o] = z * H0; TAB[o + 1] = y;
    }
    const at = i => (j * TQ + i) * 4, anchor = Math.round(19 / (NCP - 1) * (TQ - 1));
    TAB[at(0) + 2] = 0;
    for (let i = 1; i < TQ; i++) TAB[at(i) + 2] = TAB[at(i - 1) + 2] + Math.hypot(TAB[at(i)] - TAB[at(i - 1)], (TAB[at(i) + 1] - TAB[at(i - 1) + 1]) * H0);
    const a = TAB[at(anchor) + 2]; for (let i = 0; i < TQ; i++) TAB[at(i) + 2] -= a;
  }
})();
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const qi = i => i / (NCP - 1);               // control-point index -> q
const Q_CREST = qi(6.2), Q_TROUGH = qi(19);
const W = {
  t: 0, xl: -170, xr: 170,
  ramp(d) { return d < 0 ? Math.pow(sstep(-75, 0, d), 1.6) : 1 + sstep(38, 95, d); },
  b(x) {
    const b = Math.max(this.ramp(this.xl - x), this.ramp(x - this.xr));
    return clamp(b + .09 * Math.sin(x * .05 + this.t * .4) * Math.sin(x * .017 - .3) + .05, 0, 2);
  },
  H(x) { return H0 * (1 - .9 * sstep(60, 240, Math.max(this.xl - x, x - this.xr))) * (1 + .07 * Math.sin(x * .011 + 1) + .035 * Math.sin(x * .027 + this.t * .05) + .013 * Math.sin(x * .083 + this.t * .2) + .008 * Math.sin(x * .19 - this.t * .3)); },
  tab(q, b, out) {
    const fx = clamp(q, 0, 1) * (TQ - 1), fy = clamp(b, 0, 2) / 2 * (TB - 1), x0 = Math.min(TQ - 2, fx | 0), y0 = Math.min(TB - 2, fy | 0), u = fx - x0, v = fy - y0;
    const o = (y0 * TQ + x0) * 4, p = o + TQ * 4;
    for (let c = 0; c < 3; c++) out[c] = (TAB[o + c] * (1 - u) + TAB[o + 4 + c] * u) * (1 - v) + (TAB[p + c] * (1 - u) + TAB[p + 4 + c] * u) * v;
    return out;
  },
  swell(x, z) {
    const t = this.t; let h = 0;
    h += .34 * Math.sin(x * .083 + z * .11 + t * 1.1); h += .22 * Math.sin(-x * .17 + z * .13 + t * 1.5 + 1.3);
    h += .13 * Math.sin(x * .31 + z * .22 + t * 2.1 + 4); h += .08 * Math.sin(-x * .23 + z * .51 + t * 2.7 + 2);
    return h;
  },
  mask(q) { const c = q * (NCP - 1); return mix(1, .16, sstep(3, 6, c) * (1 - sstep(16.5, 19.5, c))); },
  pos(x, q, o) {                            // -> [x, y, z, S]
    const b = this.b(x), r = this.tab(q, b, _r);
    o[0] = x; o[1] = r[1] * this.H(x); o[2] = r[0]; o[3] = r[2];
    if (q > 1) { const d = (q - 1) * 60; o[2] += d; o[3] += d; } else if (q < 0) { o[2] += q * 60; o[3] += q * 60; }
    o[1] += this.swell(x, o[2]) * this.mask(clamp(q, 0, 1)); return o;
  },
  frame(x, q, F) {                          // tangents, normal, metres-per-q
    const e = .003, X = .4, a = this.pos(x, q - e, _a), b = this.pos(x, q + e, _b);
    let d = [0, b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[1], d[2]) || 1e-6; F.dq = l / (2 * e); F.td = d.map(v => v / l);
    this.pos(x - X, q, _a); this.pos(x + X, q, _b);
    let tx = [2 * X, _b[1] - _a[1], _b[2] - _a[2]]; const k = tx[1] * F.td[1] + tx[2] * F.td[2];
    tx = [tx[0], tx[1] - F.td[1] * k, tx[2] - F.td[2] * k]; l = Math.hypot(...tx); F.tx = tx.map(v => v / l);
    F.n = cross(F.td, F.tx); this.pos(x, q, F.p); return F;
  },
  nearest(x, y, z) {                        // closest point on the section, signed distance (air side +)
    let best = 1e9, bq = 0; const p = _c;
    for (let i = 0; i <= 170; i++) { const q = i / 170; this.pos(x, q, p); const d = (p[1] - y) ** 2 + (p[2] - z) ** 2; if (d < best) { best = d; bq = q; } }
    const F = this.frame(x, bq, _F), s = (y - F.p[1]) * F.n[1] + (z - F.p[2]) * F.n[2];
    return { q: bq, d: s < 0 ? -Math.sqrt(best) : Math.sqrt(best), n: F.n };
  },
  topQ(x, z) {                              // where a falling surfer meets the water
    let q = 1, best = -1e9; const p = _c;
    for (let i = 60; i <= 340; i++) { const v = i / 340; this.pos(x, v, p); if (Math.abs(p[2] - z) < .45 && p[1] > best) { best = p[1]; q = v; } }
    return { q, y: best > -1e8 ? best : this.swell(x, z) };
  },
  lit(p) {                                  // is this point above the wave's own shadow?
    if (p[2] <= 0) return 1; const t = p[2] / -SUN[2], x = p[0] + SUN[0] * t, b = this.b(x);
    return sstep(-1.5, 1.5 + t * .04, p[1] + SUN[1] * t - this.H(x) * (.98 - .4 * sstep(1.1, 2, b)));
  }
};
const _r = [0, 0, 0], _a = [0, 0, 0, 0], _b = [0, 0, 0, 0], _c = [0, 0, 0, 0], _F = { p: [0, 0, 0, 0] };
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => add(a, b, -1), scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const SUN = norm([-.55, .36, -.8]);
