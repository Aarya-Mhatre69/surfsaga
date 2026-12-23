// Surfer: an SDF body polygonised with surface nets, auto-skinned, posed each frame with two-bone IK.
const J = {
  pelvis: [0, .95, 0], spine: [0, 1.12, 0], chest: [0, 1.3, 0], neck: [0, 1.5, 0], head: [0, 1.58, .01], top: [0, 1.78, .01],
  shL: [.185, 1.43, -.01], elL: [.46, 1.43, -.01], wrL: [.715, 1.43, 0], haL: [.88, 1.43, 0], shR: [-.185, 1.43, -.01], elR: [-.46, 1.43, -.01], wrR: [-.715, 1.43, 0], haR: [-.88, 1.43, 0],
  hiL: [.095, .92, 0], knL: [.11, .5, .015], anL: [.115, .09, -.01], toL: [.13, .035, .16], hiR: [-.095, .92, 0], knR: [-.11, .5, .015], anR: [-.115, .09, -.01], toR: [-.13, .035, .16]
};
const BONES = [['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['head', 'top'], ['shL', 'elL'], ['elL', 'wrL'], ['wrL', 'haL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrR', 'haR'], ['hiL', 'knL'], ['knL', 'anL'], ['anL', 'toL'], ['hiR', 'knR'], ['knR', 'anR'], ['anR', 'toR']];
function buildBody() {
  // [ax,ay,az, bx,by,bz, ra,rb, blend, material, squashZ]   materials: 0 skin 1 shorts 2 hair
  const P = [], c = (a, b, ra, rb, k = .03, m = 0) => P.push([...a, ...b, ra, rb, k, m]);
  const both = f => { f(1); f(-1); };
  c([0, .98, 0], [0, 1.12, .005], .118, .112, .05); c([-.04, 1.12, .0], [.04, 1.12, .0], .108, .108, .05); c([-.07, 1.3, -.005], [.07, 1.3, -.005], .118, .118, .06); c([-.1, 1.41, -.012], [.1, 1.41, -.012], .078, .078, .05);
  c([0, 1.44, -.01], [0, 1.6, .01], .056, .052, .035);
  both(s => {
    c([s * .06, 1.33, .072], [s * .115, 1.36, .055], .052, .045, .025);                // pecs
    c([s * .085, 1.2, -.05], [s * .145, 1.36, -.045], .05, .052, .03);                 // lats
    c([s * .055, 1.36, -.085], [s * .12, 1.41, -.065], .036, .04, .022);               // shoulder blades
    c([s * .028, 1.02, -.075], [s * .03, 1.3, -.085], .026, .028, .018);               // spinal erectors
    c([s * .032, 1.03, .088], [s * .034, 1.24, .092], .028, .03, .012);                // abs
    c([s * .04, 1.52, -.03], [s * .15, 1.445, -.025], .035, .04, .03);                 // traps
    c([s * .19, 1.432, -.01], [s * .24, 1.425, -.01], .064, .055, .03);                // deltoid
    c([s * .22, 1.43, -.01], [s * .45, 1.43, -.01], .044, .036, .02); c([s * .3, 1.442, .008], [s * .37, 1.442, .008], .036, .036, .02); c([s * .28, 1.42, -.03], [s * .37, 1.42, -.028], .033, .03, .02);
    c([s * .46, 1.43, -.01], [s * .56, 1.43, -.004], .037, .038, .02); c([s * .56, 1.43, -.004], [s * .71, 1.43, 0], .036, .023, .02);
    c([s * .72, 1.43, 0], [s * .8, 1.43, .002], .027, .03, .015); for (let i = -1.5; i < 2; i++) c([s * .8, 1.43, i * .017], [s * .885, 1.425 - Math.abs(i) * .004, i * .026], .0115, .009, .008); c([s * .75, 1.43, .02], [s * .81, 1.42, .06], .013, .01, .012);
    c([s * .105, .52, .012], [s * .112, .47, .012], .054, .05, .025); c([s * .112, .46, .005], [s * .114, .12, -.008], .046, .031, .025); c([s * .118, .4, -.028], [s * .116, .28, -.026], .046, .034, .025);
    c([s * .1, .8, .0], [s * .108, .54, .012], .078, .056, .03);
    c([s * .115, .06, -.035], [s * .125, .035, .1], .034, .03, .025); c([s * .125, .03, .09], [s * .13, .024, .165], .032, .02, .02);
    c([s * .1, .93, -.01], [s * .112, .66, .008], .102, .096, .035, 1);                // board shorts
    c([s * .055, .94, -.055], [s * .06, .9, -.055], .085, .08, .04, 1);
    c([s * .075, 1.655, .0], [s * .078, 1.64, -.002], .017, .013, .008);               // ears
  });
  c([-.05, .985, 0], [.05, .985, 0], .118, .118, .04, 1);
  c([0, 1.68, -.012], [0, 1.665, .012], .092, .082, .03); c([0, 1.6, .045], [0, 1.585, .055], .046, .038, .035); c([0, 1.655, .095], [0, 1.632, .108], .011, .014, .012);
  c([0, 1.7, -.03], [0, 1.715, .02], .099, .088, .02, 2); c([0, 1.63, -.07], [0, 1.68, -.06], .06, .07, .02, 2);
  for (let i = 0; i < 26; i++) { const a = i * 2.399, r = .075 + .02 * Math.sin(i * 7), y = 1.75 - (i % 9) * .012, x = Math.cos(a) * r, z = Math.sin(a) * r - .025; if (z > .05 && y < 1.73) continue; c([x, y, z], [x * 1.28, y - .012 + .02 * Math.sin(i * 3), z * 1.25 - .012], .022, .006, .012, 2); }
  const N = P.length, F = new Float32Array(P.flat()), hs = .0125, ox = -.95, oy = -.02, oz = -.2, nx = 153, ny = 150, nz = 36;
  const seg = (o, x, y, z) => { const bx = F[o + 3] - F[o], by = F[o + 4] - F[o + 1], bz = F[o + 5] - F[o + 2], px = x - F[o], py = y - F[o + 1], pz = z - F[o + 2]; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9); h = h < 0 ? 0 : h > 1 ? 1 : h; const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (F[o + 6] + (F[o + 7] - F[o + 6]) * h); };
  const sdf = (x, y, z) => { let d = 1; for (let i = 0; i < N; i++) { const o = i * 10; if (Math.abs(y - F[o + 1]) > .55 || Math.abs(x - F[o]) > .5) continue; const e = seg(o, x, y, z), k = F[o + 8], h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25; } return d; };
  const mat = (x, y, z) => { const b = [1, 1, 1]; for (let i = 0; i < N; i++) { const e = seg(i * 10, x, y, z), m = F[i * 10 + 9]; if (e < b[m]) b[m] = e; } return b[2] < b[0] + .002 ? 2 : b[1] < b[0] + .001 ? 1 : 0; };
  const G = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[id(i, j, k)] = sdf(ox + i * hs, oy + j * hs, oz + k * hs);
  const vi = new Int32Array(nx * ny * nz).fill(-1), V = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0; const g = (a, b, c) => G[id(i + a, j + b, k + c)];
    const edge = (a, b, c, d, e, f) => { const u = g(a, b, c), v = g(d, e, f); if (u < 0 !== v < 0) { const t = u / (u - v); sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c + (f - c) * t; n++; } };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    if (n) { vi[id(i, j, k)] = V.length / 3; V.push(ox + (i + sx / n) * hs, oy + (j + sy / n) * hs, oz + (k + sz / n) * hs); }
  }
  const quad = (a, b, c, d, f) => f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = G[id(i, j, k)] < 0;
    if (s !== G[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s);
    if (s !== G[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s);
    if (s !== G[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s);
  }
  const nv = V.length / 3, data = new Float32Array(nv * 11);        // pos3 nrm3 mat1 bones2 weight1 ao1
  for (let v = 0; v < nv; v++) {
    const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2], e = .006;
    const n = norm([sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)]);
    const ds = BONES.map(([a, b], i) => { const A = J[a], B = J[b], d = sub(B, A), h = clamp(dot(sub([x, y, z], A), d) / dot(d, d), 0, 1); return [len(sub([x, y, z], add(A, d, h))) + (i >= 10 && y > .95 ? .3 : 0) + (i > 3 && i < 10 ? Math.max(0, .2 - Math.abs(x)) * 1.6 : 0) + (i < 4 ? Math.max(0, Math.abs(x) - .2) * 1.2 : 0) + (i >= 10 && (i < 13) !== (x > 0) ? .5 : 0), i]; }).sort((a, b) => a[0] - b[0]);
    const w0 = 1 / Math.pow(ds[0][0] + .015, 3.4), w1 = 1 / Math.pow(ds[1][0] + .015, 3.4);
    const ao = clamp(sdf(x + n[0] * .05, y + n[1] * .05, z + n[2] * .05) / .05, .25, 1);
    data.set([x, y, z, ...n, mat(x, y, z), ds[0][1], ds[1][1], w0 / (w0 + w1), ao], v * 11);
  }
  return { data, idx: new Uint32Array(I) };
}
function buildBoard() {
  const V = [], I = [], nl = 48, nr = 20, L = 1.02;
  const half = t => { const u = (t + 1) / 2; return .262 * Math.pow(Math.max(0, 1 - Math.pow(u, 3.1)), .62) * (.6 + .4 * sstep(-.02, .34, u)) * (u < .012 ? .8 : 1); };
  const rock = t => .13 * Math.pow(Math.max(0, t), 2.6) + .045 * Math.pow(Math.max(0, -t), 2.2);
  for (let i = 0; i <= nl; i++) for (let j = 0; j < nr; j++) {
    const t = -1 + 2 * i / nl, a = j / nr * Math.PI * 2, w = half(t), th = .034 * Math.pow(Math.max(0, 1 - Math.abs(t) ** 3), .5) + .004;
    const cx = Math.cos(a), sy = Math.sin(a); V.push([Math.sign(cx) * Math.pow(Math.abs(cx), .75) * w, rock(t) + Math.sign(sy) * Math.pow(Math.abs(sy), .8) * th + .03, t * L, 3]);
  }
  for (let i = 0; i < nl; i++) for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr, c = a + nr, d = b + nr; I.push(a, b, d, a, d, c); }
  for (const [x, z, s] of [[.14, -.7, .1], [-.14, -.7, .1], [0, -.86, .1]]) { const o = V.length; for (const side of [-1, 1]) V.push([x + .004 * side, .02, z + .06, 4], [x + .004 * side, .02, z - .05, 4], [x * 1.12 + .002 * side, .02 - s, z - .085, 4]); I.push(o, o + 1, o + 2, o + 3, o + 5, o + 4); }
  const N = V.map(() => [0, 0, 0]); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [V[I[i]], V[I[i + 1]], V[I[i + 2]]], n = cross(sub(b, a), sub(c, a)); for (let k = 0; k < 3; k++) N[I[i + k]] = add(N[I[i + k]], n); }
  const data = new Float32Array(V.length * 11); V.forEach((v, i) => { let n = norm(N[i]); if (v[3] === 3 && n[1] * (v[1] - .03 - rock(v[2] / L)) < 0) n = scl(n, -1); data.set([v[0], v[1], v[2], ...n, v[3], 0, 0, 1, 1], i * 11); });
  return { data, idx: new Uint32Array(I) };
}
// --- posing (board space: +Z nose, +Y up, +X left). Surfer stands regular, facing -X.
const basis = (d, hint) => { d = norm(d); const x = norm(cross(d, hint)), z = cross(x, d); return [x, d, z]; };       // columns x,d,z
const mulBT = (A, B) => { const M = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) M.push(A[0][r] * B[0][c] + A[1][r] * B[1][c] + A[2][r] * B[2][c]); return M; }; // A*B^T column-major
function boneMat(out, i, rest0, rest1, restHint, p0, p1, hint) {
  const R = mulBT(basis(sub(p1, p0), hint), basis(sub(rest1, rest0), restHint)), o = i * 16;
  for (let c = 0; c < 3; c++) { out[o + c * 4] = R[c * 3]; out[o + c * 4 + 1] = R[c * 3 + 1]; out[o + c * 4 + 2] = R[c * 3 + 2]; out[o + c * 4 + 3] = 0; }
  for (let r = 0; r < 3; r++) out[o + 12 + r] = p0[r] - (R[r] * rest0[0] + R[3 + r] * rest0[1] + R[6 + r] * rest0[2]); out[o + 15] = 1;
}
function ik(a, b, l1, l2, pole) { let d = sub(b, a), D = Math.min(len(d), (l1 + l2) * .998); d = norm(d); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = norm(sub(pole, scl(d, dot(pole, d)))); return [add(add(a, d, x), p, h), add(a, d, D)]; }
function pose(M, s) {   // s: crouch, twist, bend, grab, arms, sway, look, tumble
  const face = norm([-Math.cos(s.twist), 0, Math.sin(s.twist)]), t = s.t;
  const up = norm(add([0, 1, 0], face, s.bend)), left = norm(cross(up, face)), fwd = cross(left, up);
  const pel = [.1 * s.crouch + .02, .9 - s.crouch * .4, -.05 + s.sway * .12];
  const at = (o, l, u, f) => add(add(add(o, left, l), up, u), fwd, f);
  const pUp = norm(lerp3([0, 1, 0], up, .45)), spine = add(pel, pUp, .17), chest = add(spine, norm(lerp3(pUp, up, .7)), .18), neck = add(chest, up, .2);
  const hUp = norm(add(lerp3(up, [0, 1, 0], .65), [-.12, 0, .12])), look = norm([-.55 - s.look * .6, -.05, .9]), head = add(neck, hUp, .08);
  boneMat(M, 0, J.pelvis, J.spine, [0, 0, 1], pel, spine, face); boneMat(M, 1, J.spine, J.chest, [0, 0, 1], spine, chest, lerp3(face, fwd, .5)); boneMat(M, 2, J.chest, J.neck, [0, 0, 1], chest, neck, fwd);
  boneMat(M, 3, J.head, J.top, [0, 0, 1], head, add(head, hUp, .2), look);
  const pl = norm(cross(pUp, face));
  [[1, .33, 10], [-1, -.40, 13]].forEach(([sd, fz, bi]) => {
    const hip = add(add(pel, pl, sd * .095), pUp, -.03), n = sd > 0 ? 'L' : 'R', foot = [.01, .155, fz];
    const [k, an] = ik(hip, foot, .42, .41, norm([-1, .1, sd * .42 - .1]));
    boneMat(M, bi, J['hi' + n], J['kn' + n], [0, 0, 1], hip, k, [-1, .3, sd * .3]); boneMat(M, bi + 1, J['kn' + n], J['an' + n], [0, 0, 1], k, an, [-1, .3, sd * .3]);
    boneMat(M, bi + 2, J['an' + n], J['to' + n], [0, 1, 0], an, add(an, norm([-.92, -.33, sd * .28 + .1]), .18), [0, 1, 0]);
  });
  const w = Math.sin(t * 2.3) * .05, tgtL = at(chest, .43 + .10 * s.arms, .02 + .34 * s.arms + w, .27 - .1 * s.arms), tgtR = at(chest, -.47 - .06 * s.arms, .0 + .44 * s.arms - w, .06 + s.sway * .1);
  const grab = [-.27, .1, -.02], dr = s.drag || 0, low = Math.abs(dr) * .8;                 // inside hand skims the water
  [[1, 'L', 4, lerp3(tgtL, [-.95, .22, .42], dr < 0 ? low : 0)], [-1, 'R', 7, lerp3(lerp3(tgtR, [.8, .3, -.55], dr > 0 ? low : 0), grab, s.grab)]].forEach(([sd, n, bi, tg]) => {
    const sh = at(chest, sd * .185, .13, -.01), [e, wr] = ik(sh, tg, .275, .255, add(scl(up, -.7), fwd, -.55));
    const hd = norm(add(sub(wr, e), scl(up, .04)));
    boneMat(M, bi, J['sh' + n], J['el' + n], [0, 1, 0], sh, e, up); boneMat(M, bi + 1, J['el' + n], J['wr' + n], [0, 1, 0], e, wr, up); boneMat(M, bi + 2, J['wr' + n], J['ha' + n], [0, 1, 0], wr, add(wr, hd, .165), up);
  });
}
