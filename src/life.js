// Sea life and one large bath toy, all lofted from rings of points. Same vertex layout as the surfer.
function lofted() {
  const V = [], I = [];
  return {
    // rings: [centre, axisA, axisB] where the axes already carry their radii
    loft(rings, m, nr = 16) {
      const o = V.length; rings.forEach(([c, a, b]) => { for (let j = 0; j < nr; j++) { const t = j / nr * Math.PI * 2; V.push([...add(add(c, a, Math.cos(t)), b, Math.sin(t)), m]); } });
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < nr; j++) { const a = o + i * nr + j, b = o + i * nr + (j + 1) % nr; I.push(a, b, b + nr, a, b + nr, a + nr); }
    },
    ball(c, r, m, n = 14) { this.loft(Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * i / n, s = Math.max(Math.sin(t), .002); return [[c[0], c[1], c[2] - Math.cos(t) * r[2]], [r[0] * s, 0, 0], [0, r[1] * s, 0]]; }), m, 20); },
    // a swept fin: root to tip, chord shrinking, lens-thin
    fin(root, dir, sweep, chord, thick, m, power = 1.5) { this.loft(Array.from({ length: 9 }, (_, i) => { const t = i / 8, k = Math.max(.02, 1 - Math.pow(t, power)); return [add(add(root, dir, t), sweep, t * t), [0, 0, chord * k], scl(thick, k)]; }), m, 10); },
    done() {
      const N = V.map(() => [0, 0, 0]); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [V[I[i]], V[I[i + 1]], V[I[i + 2]]], n = cross(sub(b, a), sub(c, a)); for (let k = 0; k < 3; k++) N[I[i + k]] = add(N[I[i + k]], n); }
      const data = new Float32Array(V.length * 11); V.forEach((v, i) => data.set([v[0], v[1], v[2], ...norm(N[i]), v[3], 0, 0, 1, 1], i * 11)); return { data, idx: new Uint32Array(I) };
    }
  };
}
const spline = (K, u) => { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = sstep(a[0], b[0], u); return a.slice(1).map((v, c) => mix(v, b[c + 1], t)); };
function buildDolphin() {                    // 2.6 m, nose at +Z
  const L = lofted(), K = [[0, .03, .05, .0], [.12, .045, .085, .0], [.35, .16, .19, 0], [.56, .225, .245, 0], [.72, .2, .22, 0], [.83, .135, .16, .01], [.875, .075, .085, -.03], [.9, .05, .042, -.05], [.97, .034, .027, -.055], [1, .008, .006, -.055]];
  L.loft(Array.from({ length: 57 }, (_, i) => { const u = i / 56, [rx, ry, y] = spline(K, u); return [[0, y, (u - .45) * 2.6], [rx, 0, 0], [0, ry, 0]]; }), 5, 22);
  L.fin([0, .2, .12], [0, .3, -.1], [0, .02, -.2], .19, [.028, 0, 0], 5);
  for (const s of [-1, 1]) { L.fin([s * .15, -.1, .5], [s * .3, -.17, -.12], [0, -.02, -.16], .1, [0, .018, 0], 5); L.fin([0, 0, -1.12], [s * .34, 0, -.08], [0, 0, -.15], .13, [0, .018, 0], 5); }
  return L.done();
}
function buildWhale() {                      // humpback, 13 m, long white-edged flippers
  const L = lofted(), K = [[0, .12, .22, 0], [.14, .28, .45, 0], [.38, 1.05, 1.1, 0], [.6, 1.55, 1.5, -.05], [.76, 1.45, 1.35, -.12], [.9, 1.0, .8, -.1], [.97, .55, .4, -.05], [1, .1, .08, -.03]];
  L.loft(Array.from({ length: 65 }, (_, i) => { const u = i / 64, [rx, ry, y] = spline(K, u); return [[0, y, (u - .5) * 13], [rx, 0, 0], [0, ry, 0]]; }), 6, 30);
  L.fin([0, 1.05, -1.6], [0, .5, -.3], [0, 0, -.3], .6, [.1, 0, 0], 6);
  for (const s of [-1, 1]) { L.fin([s * 1.2, -.5, 2.2], [s * 3.3, -.7, -1.1], [0, .3, -1.2], .5, [0, .1, 0], 7, 2.4); L.fin([0, 0, -6.2], [s * 2, 0, -.3], [0, 0, -.7], .62, [0, .07, 0], 6); }
  return L.done();
}
function buildDuck() {                       // stands in for the board: the deck is at y = .1
  const L = lofted(); L.ball([0, -.2, -.08], [.52, .33, .95], 8, 20); L.ball([0, -.06, -.88], [.2, .17, .34], 8);
  L.ball([0, .5, .74], [.3, .29, .3], 8); L.ball([0, .16, .66], [.24, .3, .24], 8);
  L.ball([0, .45, 1.07], [.17, .05, .17], 9); for (const s of [-1, 1]) { L.ball([s * .17, .6, .945], [.05, .06, .04], 10, 10); L.ball([s * .47, -.12, -.12], [.1, .17, .46], 8); }
  return L.done();
}
