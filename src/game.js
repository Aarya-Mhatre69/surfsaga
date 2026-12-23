const cv = document.getElementById('c');
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
const fail = m => { document.getElementById('load').textContent = m; throw new Error(m); };
if (!gl) fail('SurfSaga needs WebGL 2. Try a current Chrome, Edge or Firefox.');
if (!gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('OES_texture_float_linear')) fail('This graphics driver lacks float textures, which the water needs.');
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
// ---------- GL helpers ----------
function prog(vs, fs) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p[t] = h; }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) fail('Shader error: ' + (gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p)));
  p.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); p.u[nm] = { l: gl.getUniformLocation(p, a.name), t: a.type, unit: a.type === gl.SAMPLER_2D ? unit++ : -1 }; }
  return p;
}
function use(p, o) {
  gl.useProgram(p); for (const k in o) {
    const u = p.u[k], v = o[k]; if (!u) continue;
    if (u.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v.t || v); gl.uniform1i(u.l, u.unit); }
    else if (u.t === gl.FLOAT) gl.uniform1f(u.l, v); else if (u.t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v); else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v); else if (u.t === gl.FLOAT_VEC4) gl.uniform4fv(u.l, v); else if (u.t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.l, false, v);
  }
}
function tex(w, h, f, { data = null, mip = false, wrap = gl.CLAMP_TO_EDGE, wrapT = wrap, near = false, an = 0 } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const F = { rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[f];
  gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], data); const n = near || f === 'depth';
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, n ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, n ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT); if (an && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, an);
  return { t, w, h };
}
function fbo(c, d) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d.t, 0); return f; }
const target = (w, h, f = 'rgba16f', o) => { const c = tex(w, h, f, o); return { ...c, f: fbo(c) }; };
const emptyVAO = gl.createVertexArray();
function tri(p, t, u) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : cv.width, t ? t.h : cv.height); use(p, u); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); }
const mipgen = t => { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); };
// ---------- matrices (column major) ----------
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp = (fy, as, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const view = (e, x, y, z) => new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
function inv(m) { const a = Array.from(m), o = new Float32Array(16), M = []; for (let r = 0; r < 4; r++) M.push([a[r], a[4 + r], a[8 + r], a[12 + r], +(r === 0), +(r === 1), +(r === 2), +(r === 3)]); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;[M[i], M[p]] = [M[p], M[i]]; const k = M[i][i]; for (let c = 0; c < 8; c++) M[i][c] /= k; for (let r = 0; r < 4; r++) if (r !== i) { const f = M[r][i]; for (let c = 0; c < 8; c++) M[r][c] -= f * M[i][c]; } } for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = M[r][4 + c]; return o; }
// ---------- geometry ----------
function vao(attrs, idx) { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [d, st, list] of attrs) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); for (const [l, n, o] of list) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); } } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: idx.length }; }
function grid(xs, ys) { const d = new Float32Array(xs.length * ys.length * 2), I = new Uint32Array((xs.length - 1) * (ys.length - 1) * 6); let k = 0; for (const y of ys) for (const x of xs) { d[k++] = x; d[k++] = y; } k = 0; for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + xs.length; I.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; } return vao([[d, 8, [[0, 2, 0]]]], I); }
const lin = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const oceanMesh = grid(lin(560, -1, 1).map(k => 34 * Math.sinh(k * 5.4)), [...lin(120, 1, 0).slice(0, -1).map(k => -12 * (Math.exp(k * 6.6) - 1) / 60), ...lin(250, 0, 1), ...lin(70, 0, 1).slice(1).map(k => 1 + 14 * (Math.exp(k * 4.5) - 1) / 60)]);
const terrMesh = grid(lin(900, 0, 1), lin(220, 0, 1));
const bodyD = buildBody(), boardD = buildBoard(), LAY = [[0, 3, 0], [1, 3, 12], [2, 1, 24], [3, 4, 28]];
const bodyMesh = vao([[bodyD.data, 44, LAY]], bodyD.idx), boardMesh = vao([[boardD.data, 44, LAY]], boardD.idx);
const mesh = d => vao([[d.data, 44, LAY]], d.idx), dolphinMesh = mesh(buildDolphin()), whaleMesh = mesh(buildWhale()), duckMesh = mesh(buildDuck()), bergMesh = [1, 2, 3, 4].map(i => mesh(buildBerg(i)));
let spot = SPOTS[0], here = 0, want = 0, dim = false, baking = false;
const BERGS = [[60, 128, 44, .95], [330, 300, 88, 1], [640, 110, 30, .8], [900, 360, 120, .8], [1180, 140, 52, 1.05], [1520, 420, 130, .9], [1800, 118, 36, .9], [2120, 250, 84, .95], [2440, 400, 125, .75], [2720, 135, 48, 1.1], [3020, 320, 96, .9], [3330, 112, 32, 1], [3640, 230, 76, 1], [3960, 130, 42, .9], [4280, 390, 118, .85], [4600, 150, 58, 1], [4920, 260, 80, .8], [900, -330, 95, .8], [2500, -420, 115, .8], [4100, -300, 80, 1]].map(([x, z, s, h], i) => ({ x, z, s, h, a: i * 2.1, m: i % 4 }));
// ---------- programs + static textures ----------
const P = { ocean: prog(VS_OCEAN, FS_OCEAN), terr: prog(VS_TERR, FS_TERR), isle: prog(VS_ISLE, FS_ISLE), sky: prog(VS_FULL, FS_SKYDRAW), surf: prog(VS_SURF, FS_SURF), sh: prog(VS_SURF, FS_DEPTH), foam: prog(VS_FULL, FS_FOAM), part: prog(VS_PART, FS_PART), blur: prog(VS_FULL, FS_BLUR), down: prog(VS_FULL, FS_DOWN), up: prog(VS_FULL, FS_UP), fin: prog(VS_FULL, FS_FINAL) };
const R = gl.REPEAT, tabT = tex(TQ, TB, 'rgba32f', { data: TAB });
const waveT = target(1024, 1024, 'rgba16f', { mip: true, wrap: R, an: 8 }), noiseT = target(1024, 1024, 'rgba8', { mip: true, wrap: R, an: 8 });
const hT = target(2048, 512, 'rgba16f'), bakeT = target(2048, 512, 'rgba8', { mip: true, an: 8 }), skyT = target(6144, 1024, 'rgba16f', { mip: true, wrap: R, wrapT: gl.CLAMP_TO_EDGE });
tri(prog(VS_FULL, FS_WAVETEX), waveT, {}); mipgen(waveT); tri(prog(VS_FULL, FS_NOISETEX), noiseT, {}); mipgen(noiseT);
tri(prog(VS_FULL, FS_HEIGHT), hT, {});
let foamA = target(2048, 2048, 'rgba16f', { wrap: R }), foamB = target(2048, 2048, 'rgba16f', { wrap: R });
const shD = tex(1024, 1024, 'depth'), shF = fbo(null, shD);
// ---------- particles ----------
const MAXP = 9000, pa = new Float32Array(MAXP * 16), inst = new Float32Array(MAXP * 10); let pn = 0, pHead = 0;   // x y z size vx vy vz life max type seed grow drag grav alpha
const pBuf = gl.createBuffer(), pVAO = gl.createVertexArray(); gl.bindVertexArray(pVAO); gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
[[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
const rnd = (a = 1, b) => b === undefined ? (Math.random() * 2 - 1) * a : a + Math.random() * (b - a);
function emit(p, v, size, life, type, alpha, grow = 1, drag = .8, grav = 1) { const o = pHead * 16; pHead = (pHead + 1) % MAXP; pa.set([p[0], p[1], p[2], size, v[0], v[1], v[2], life, life, type, Math.random(), grow, drag, grav, alpha, 0], o); }
function stepParticles(dt) {
  pn = 0; for (let i = 0; i < MAXP; i++) {
    const o = i * 16; if (pa[o + 7] <= 0) continue; pa[o + 7] -= dt; if (pa[o + 7] <= 0) continue;
    const dr = Math.exp(-pa[o + 12] * dt), ty = pa[o + 9], wy = pa[o + 1] > 1.5 ? 2.2 : 0; pa[o + 4] *= dr; pa[o + 5] = (pa[o + 5] - wy * (1 - ty)) * dr + wy * (1 - ty) - 9.8 * pa[o + 13] * dt; pa[o + 6] = (pa[o + 6] + 5.5) * dr - 5.5;
    pa[o] += pa[o + 4] * dt; pa[o + 1] += pa[o + 5] * dt; pa[o + 2] += pa[o + 6] * dt; pa[o + 3] += pa[o + 11] * dt; if (pa[o + 1] < -1) { pa[o + 7] = 0; continue; }
    const f = pa[o + 7] / pa[o + 8], al = pa[o + 14] * Math.min(1, (1 - f) * 9) * Math.min(1, f * (ty ? 3 : 1.5)) * (ty ? 1 : sstep(1.5, 6.5, Math.hypot(pa[o] - C.e[0], pa[o + 1] - C.e[1], pa[o + 2] - C.e[2]))), k = pn++ * 10;   // mist thins out right by the lens
    inst[k] = pa[o]; inst[k + 1] = pa[o + 1]; inst[k + 2] = pa[o + 2]; inst[k + 3] = pa[o + 3]; inst[k + 4] = pa[o + 4]; inst[k + 5] = pa[o + 5]; inst[k + 6] = pa[o + 6]; inst[k + 7] = al; inst[k + 8] = pa[o + 10]; inst[k + 9] = ty;
  }
}
let acc = { crest: 0, imp: 0, shore: 0, bore: 0 }; const _p = [0, 0, 0, 0];
function ambientSpray(dt, cx) {
  const run = (k, rate, f) => { acc[k] += rate * dt; while (acc[k] > 1) { acc[k]--; f(); } };
  run('crest', S.mode === 'air' ? 170 : 380, () => { const x = cx + rnd(1) * rnd(20, 270), b = W.b(x), g = Math.sin(x * .043 + W.t * .5) + Math.sin(x * .017 - W.t * .33) + b * 1.1; if (g < rnd(-1, 1.1) || b > 1.25) return; W.pos(x, qi(6.6 + b * 2), _p); emit(_p, [rnd(1.6), rnd(2.5, 6.5) + b * 1.5, rnd(-5, 1)], rnd(.7, 2), rnd(1.3, 3), 0, rnd(.20, .55), 1.7, .8, .24); if (Math.random() < .5) emit(_p, [rnd(2), rnd(3, 8), rnd(-4, 3)], rnd(.012, .03), rnd(.7, 1.3), 1, .7, 0, .5, 1); });
  for (const s of [-1, 1]) { const x0 = s < 0 ? W.xl : W.xr; if (Math.abs(x0 - cx) > 420) continue;
    run('imp', 300, () => { const x = x0 + s * rnd(-6, 62), b = W.b(x); if (b < .85) return; W.pos(x, qi(10), _p); _p[1] = Math.max(.3, _p[1] - 1); _p[2] += rnd(1.5); emit(_p, [rnd(3) - s * 2, rnd(3, 13), rnd(-3, 6)], rnd(1.4, 4), rnd(1.2, 2.8), 0, rnd(.4, .85), 2.4, .7, .55); if (Math.random() < .6) emit(_p, [rnd(5), rnd(5, 14), rnd(-2, 7)], rnd(.03, .08), rnd(.8, 1.6), 1, .9, 0, .3, 1); });
    run('bore', 170, () => { const x = x0 + s * rnd(55, 260); W.pos(x, qi(rnd(6, 10)), _p); emit(_p, [rnd(2), rnd(1, 6), rnd(-2, 3)], rnd(2.4, 6), rnd(1.5, 3), 0, rnd(.25, .55), 2.2, .7, .35); }); }
  run('shore', 120, () => emit([cx + rnd(1700), rnd(2, 7), rnd(690, 755)], [rnd(2), rnd(1, 5), rnd(5, 9)], rnd(8, 19), rnd(4, 8), 0, rnd(.16, .46), 2.8, .3, .06));
}
// ---------- game state ----------
const S = { mode: 'ride', x: 0, q: qi(16), vx: -13, vd: 2, phi: 2.6, steer: 0, p: [0, 5, 10], v: [0, 0, 0], spin: 0, flip: 0, up: [0, 1, 0], fwd: [-1, 0, 0], crouch: .5, lean: 0, grab: 0, wipeT: 0, under: 0, score: 0, best: (() => { try { return +(localStorage.surfsagaBest || 0); } catch { return 0; } })(), tube: 0, airT: 0, wet: 0, speed: 14, sprayK: 0, land: 0, lives: 0, charge: 0, jw: false, slide: 0, lead: 0, wy: 0, wf: 0, kick: 0, kicks: 0, crV: 0, shake: 0, hop: false };
const TAU = Math.PI * 2, K = {}; let playing = false, paused = false, auto = { on: true, dir: -1, hi: false, n: 0 }, inBarrel = 0, secT = 14, secSide = 0;
const F = { p: [0, 0, 0, 0] }, wrapA = a => a - Math.round(a / 6.2831853) * 6.2831853;
function input() {
  if (auto.on) return autopilot();
  const fly = S.mode === 'air', pull = K.up && !K.upUsed; if (pull && !fly && S.charge >= 1) K.upUsed = 1;     // a full upward drag pops by itself, then becomes a grab
  return { st: (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + (K.tx || 0), go: K.KeyW || K.ArrowUp || (K.hold && !fly), slow: K.KeyS || K.ArrowDown, jump: !!(K.Space || (K.tap && fly) || (pull && !fly && !K.upUsed)), grab: K.KeyE || K.ShiftLeft || K.ShiftRight || (K.up && fly) };
}
function autopilot() {
  if (S.mode !== 'ride') return { st: S.mode === 'air' && auto.n % 2 && Math.abs(S.spin) < 5 ? auto.dir : 0, grab: true };
  const i = S.q * (NCP - 1); if (S.x - W.xl < 70 && auto.dir < 0) { auto.dir = 1; } if (W.xr - S.x < 70 && auto.dir > 0) { auto.dir = -1; }
  if (auto.hi && i < (auto.n % 3 === 2 ? 6 : 14.4)) { auto.hi = false; auto.n++; } if (!auto.hi && i > 17.7) auto.hi = true;
  const al = auto.hi ? -.85 : .72, v = Math.max(9, S.speed), want = Math.atan2(v * Math.sin(al) + FLOW * .9, v * Math.cos(al) * auto.dir);
  return { st: clamp(wrapA(want - S.phi) * 2.6, -1, 1), go: true };
}
// ---------- modes, combos, little secrets ----------
const fun = { zen: false, duck: false, float: false, slow: 1, combo: 0, comboT: 0, sinceTube: 9, over: 0, withPod: false, carve: 0, moonRun: false };
function toast(t) { hud.pop.textContent = t; hud.pop.classList.remove('on'); void hud.pop.offsetWidth; hud.pop.classList.add('on'); }
function keepBest() { if (!fun.moonRun && S.score > S.best) { S.best = S.score; try { localStorage.surfsagaBest = S.best; } catch { } } }
function setZen(z) { if (z) keepBest(); S.tube = S.grabT = 0; fun.combo = fun.comboT = 0; fun.zen = z; document.body.classList.toggle('zen', z); toast(z ? 'Zen. Just waves.' : 'Zen off'); if (z && S.mode === 'wipe') respawn(); }
const CODES = { duck: () => { fun.duck = !fun.duck; audio.quack(); toast(fun.duck ? 'Quack' : 'Back on the board'); }, float: () => { fun.float = !fun.float; fun.moonRun = true; toast(fun.float ? 'Moon gravity' : 'Back to Earth'); }, echo: () => { callPod(5); toast('They heard you'); } };
let typed = ''; function secret(code) { if (!/^Key[A-Z]$/.test(code)) return; typed = (typed + code[3].toLowerCase()).slice(-8); for (const k in CODES) if (typed.endsWith(k)) { typed = ''; CODES[k](); } }
function popup(t, pts) { if (auto.on) return; if (fun.zen) return toast(t); fun.combo = fun.comboT > 0 ? Math.min(fun.combo + 1, 5) : 1; fun.comboT = 9; pts *= fun.combo; S.score += pts; hud.pop.textContent = `${t}  +${pts.toLocaleString('en-IN')}${fun.combo > 1 ? '  x' + fun.combo : ''}`; hud.pop.classList.remove('on'); void hud.pop.offsetWidth; hud.pop.classList.add('on'); }
function wipe() { fun.combo = fun.comboT = 0; S.mode = 'wipe'; S.wipeT = 0; keepBest(); burst(S.p, 90, 7); audio.splash(1); if (!auto.on) { hud.pop.textContent = 'Wipeout'; hud.pop.classList.remove('on'); void hud.pop.offsetWidth; hud.pop.classList.add('on'); } }
function burst(p, n, k) { for (let i = 0; i < n; i++) { emit(add(p, [rnd(.7), .1, rnd(.7)]), [rnd(k * .7) + S.v[0] * .35, rnd(k * .3, k * 1.25), rnd(k * .7)], rnd(.3, .8), rnd(.8, 1.7), 0, rnd(.3, .7), 1.7, 1.3, .6); emit(add(p, [rnd(.5), .2, rnd(.5)]), [rnd(k) + S.v[0] * .4, rnd(k * .4, k * 1.7), rnd(k)], rnd(.007, .02), rnd(.6, 1.3), 1, .9, 0, .3, 1); } }
function respawn() { let x = S.x; x = clamp(x, W.xl + 105, W.xr - 105); if (W.xr - W.xl < 215) { x = (W.xl + W.xr) / 2; W.xl = x - 130; W.xr = x + 130; } const d = x - W.xl > W.xr - x ? -1 : 1; auto.dir = d; Object.assign(S, { mode: 'ride', x, q: qi(15.4), vx: 12 * d, vd: 3, phi: d > 0 ? .55 : Math.PI - .55, steer: 0, spin: 0, flip: 0, wy: 0, wf: 0, kick: 0, kicks: 0, charge: 0, slide: 0, crV: 0, under: 0, tube: 0, score: auto.on ? 0 : S.score, land: .5 }); if (!auto.on) { S.score = 0; fun.moonRun = fun.float; } }
function step(dt) {
  W.t += dt; fun.comboT -= dt; fun.sinceTube += dt; stepLife(dt); const I = input(), st = clamp(I.st, -1, 1), tap = I.jump && !S.jw; S.jw = I.jump;
  S.steer += (st - S.steer) * (1 - Math.exp(-(st * S.steer < -.01 ? 15 : Math.abs(st) > Math.abs(S.steer) ? 9 : 11) * dt)); S.lead += (st - S.lead) * (1 - Math.exp(-17 * dt)); S.shake *= Math.exp(-5 * dt);   // head and shoulders go first, the board follows
  // breakers hem the open face in from both ends; now and then a section throws right at you
  secT -= dt; if (secT < 0) { if (secSide) { secSide = 0; secT = rnd(16, 24); } else { secSide = auto.on || fun.zen ? 0 : Math.sign(S.vx) || 1; secT = 9; } }
  for (const s of [-1, 1]) { const k = s < 0 ? 'xl' : 'xr', d = (W[k] - S.x) * s, tgt = secSide === s ? -12 : 165 + 40 * Math.sin(W.t * .13 + s); let sp = clamp((tgt - d) * .35, secSide === s ? -13 : -7, 9); if (d > 235) sp = Math.min(sp, -26); W[k] += sp * s * dt; if (fun.zen && !auto.on) W[k] = s < 0 ? Math.min(W[k], S.x - 1) : Math.max(W[k], S.x + 1); }
  if (S.mode === 'ride') {
    W.frame(S.x, S.q, F); const G = 13.5, i = S.q * (NCP - 1), b = W.b(S.x), fl = FLOW;
    S.spin *= Math.exp(-11 * dt); S.flip *= Math.exp(-13 * dt); const hard = I.slow && Math.abs(S.steer) > .35; S.slide += ((hard ? 1 : 0) - S.slide) * (1 - Math.exp(-7 * dt));                    // turn + S breaks the fins loose
    S.phi = wrapA(S.phi + S.steer * dt * (3.1 - .04 * S.speed) * (1 + .6 * S.slide));
    if (!auto.on && Math.abs(st) < .1) S.phi = wrapA(S.phi + wrapA(Math.atan2(FLOW * .9, Math.max(8, Math.abs(S.vx)) * (Math.sign(S.vx) || 1)) - S.phi) * (1 - Math.exp(-.55 * dt)));   // let go and the board settles down the line
    let rx = S.vx - G * F.tx[1] * dt, rd = S.vd + fl - G * F.td[1] * dt, u = Math.hypot(rx, rd), psi = Math.atan2(rd, rx), dl = wrapA(S.phi - psi);
    if (Math.abs(dl) > 2.4) dl = Math.sign(dl) * 2.4; psi += dl * (1 - Math.exp(-mix(8, 3.4, S.slide) * dt)); u *= 1 - Math.min(.9, Math.abs(dl)) * mix(.24, .6, S.slide) * dt;
    u += (-.0098 * u * u - .06 * u + (I.go ? 3.4 + clamp(S.vd * .35, 0, 3) : 1.6) + (u < 15 ? (15 - u) * 1.3 : 0) - (I.slow ? u * (hard ? .12 : .45) : 0)) * dt;
    S.vx = Math.cos(psi) * u; S.vd = Math.sin(psi) * u - fl; S.x += S.vx * dt; S.q += S.vd * dt / F.dq; S.speed = Math.hypot(S.vx, S.vd);
    W.frame(S.x, S.q, F); S.p = add(F.p, F.n, .0).slice(0, 3); S.v = add(scl(F.tx, S.vx), F.td, S.vd);
    const cp = Math.cos(S.phi), sp = Math.sin(S.phi), fw = add(scl(F.tx, cp), F.td, sp), rt = add(scl(F.tx, -sp), F.td, cp), a = 1 - Math.exp(-14 * dt); S.up = norm(lerp3(S.up, norm(add(F.n, [0, 1, 0], .36 * clamp(1 - F.n[1], 0, 1))), a)); S.fwd = norm(lerp3(S.fwd, fw, a));
    let ln = S.steer * mix(.55, .92, sstep(8, 20, S.speed)); { const l = cross(S.up, S.fwd); for (let k = 0; k < 6 && S.up[1] * Math.cos(ln) - l[1] * Math.sin(ln) < Math.min(.3, S.up[1]); k++) ln *= .72; }   /* never tip past the horizon */ S.lean += (ln - S.lean) * (1 - Math.exp(-9 * dt)); const pow = Math.min(1, Math.abs(dl) * 1.9 + Math.abs(S.steer) * .6 + S.slide * .4) * clamp((S.speed - 6) / 14, 0, 1.25);
    legs(dt, (I.go ? .60 + .15 * Math.sin(W.t * 6.2) : .52) + .30 * Math.abs(S.steer) + S.land * .45 + S.charge * .5 + inBarrel * .2); S.land *= Math.exp(-3.4 * dt); S.grab += ((inBarrel > .5 ? .9 : 0) - S.grab) * (1 - Math.exp(-6 * dt)); S.pow = pow;
    S.sprayK += dt * (50 + pow * 900); while (S.sprayK > 1) {                               // rooster tail off the buried rail
      S.sprayK--; const s = Math.sign(S.steer || 1), base = add(add(S.p, fw, -rnd(.35, .95)), rt, s * .16), j = pow * rnd(.4, 1.1), v = add(add(add(scl(S.v, .30), rt, -s * j * S.speed * .52 + rnd(.8)), F.n, .7 + j * S.speed * .40), fw, -j * 2);
      if (Math.random() < .24) emit(base, v, rnd(.10, .32), rnd(.45, 1.2), 0, .08 + pow * rnd(.14, .34), .8 + pow * 1.3, 1.5, .7); else emit(base, add(v, [rnd(1.4), rnd(1.6), rnd(1.4)]), rnd(.004, .017) * rnd(.6, 1.3), rnd(.4, .95), 1, .85, 0, .4, 1);
    }
    const tb = b > .55 && b < 1.28 && i > 13.4 && i < 18.4; inBarrel += ((tb ? 1 : 0) - inBarrel) * (1 - Math.exp(-3 * dt));
    if (tb) { S.tube += dt; S.wet = Math.min(1, S.wet + dt * .5); } else if (S.tube > 0) { fun.sinceTube = 0; if (S.tube > .6) popup(`Barrel ${S.tube.toFixed(1)}s`, Math.round(S.tube * 900)); S.tube = 0; }
    if (!auto.on && !fun.zen) { fun.carve += S.speed * pow * dt * 6; const w = fun.carve | 0; S.score += w; fun.carve -= w; }
    if (b > 1.33 && i < 18.8 && !fun.zen) return wipe();
    if (I.jump) S.charge = Math.min(1, S.charge + dt / .42); else if (S.charge > 0) { const c = Math.max(.12, S.charge); S.charge = 0; if (popUp(c, b, i)) return; }
    const top = mix(6.3, 13.7, sstep(.35, .62, b)), hang = F.n[1] < -.12 && i > 6.3 && i < 17; if (i < top || hang) { if (-S.vd > 4.2 && b < .75) { const c = S.charge; S.charge = 0; launch(b, c); } else { if (hang) S.q += .7 * dt; else S.q = Math.min(qi(top), S.q + .75 * dt); S.vd = Math.max(S.vd, 1.5); const c = Math.cos(S.phi); if (Math.sin(S.phi) < .3) S.phi = Math.atan2(.45, Math.sign(c || 1)); } }
    if (S.q > .985) { S.q = .985; S.vd = Math.min(S.vd, -2); }
  } else if (S.mode === 'air') {
    S.airT += dt; S.v[1] -= (fun.float ? 5 : 13.5) * dt; fun.over = Math.max(fun.over, W.b(S.x)); S.p = add(S.p, S.v, dt); S.x = S.p[0];
    const tuck = 1 + .25 * S.grab, whirl = (a, w, want, rate) => { if (want) w += (want * rate * tuck - w) * (1 - Math.exp(-8 * dt)); else w += ((Math.round((a + w * .16) / TAU) * TAU - a) * 38 - w * 11) * dt; return w; };   // spins wind up, tuck tighter and square up on release
    S.wy = whirl(S.spin, S.wy, Math.abs(st) > .1 ? st : 0, 7.6); S.spin += S.wy * dt;
    if (!I.go) S.noW = 0; if (!I.slow) S.noS = 0; const fi = auto.on ? 0 : I.slow && !S.noS ? 1 : I.go && !S.noW ? -1 : 0; /* keys held at take-off must not flip you */ S.wf = whirl(S.flip, S.wf, fi, 7.4); S.flip += S.wf * dt;
    if (tap && !S.kick && timeLeft() > .45) { S.kick = .001; audio.splash(.12); } if (S.kick) { S.kick += dt / .52; if (S.kick >= 1) { S.kick = 0; S.kicks++; } }
    S.grab += ((I.grab ? 1 : 0) - S.grab) * (1 - Math.exp(-9 * dt)); if (I.grab) S.grabT += dt; legs(dt, (S.airT < .16 ? .1 : .72) + .2 * S.grab + (S.kick ? .15 : 0)); S.lean *= Math.exp(-3 * dt);
    const h = norm([S.v[0], S.v[1] * .45, S.v[2] * .4]), a = 1 - Math.exp(-4 * dt); S.fwd = norm(lerp3(S.fwd, h, a)); S.up = norm(lerp3(S.up, norm([0, 1, .35]), a)); S.speed = len(S.v);
    if (Math.random() < .5 * Math.exp(-2.5 * S.airT)) emit(add(S.p, [rnd(.5), rnd(.2), rnd(.5)]), add(scl(S.v, rnd(.5, .9)), [rnd(1.6), rnd(1.6), rnd(1.6)]), rnd(.005, .014), .8, 1, .7, 0, .3, 1);
    const T = W.topQ(S.p[0], S.p[2]); if (S.airT > .25 && S.p[1] <= T.y + .02) {
      if (!fun.zen && (Math.abs(wrapA(S.spin)) > 1.25 || Math.abs(wrapA(S.flip)) > 1.15 || (S.kick && S.kick < .7) || W.b(S.x) > 1.2)) return wipe();
      if (S.kick) { S.kick = 0; S.kicks++; }
      const clean = Math.abs(wrapA(S.spin)) < .22 && Math.abs(wrapA(S.flip)) < .22;
      S.q = clamp(T.q, qi(6.5), .96); W.frame(S.x, S.q, F); S.vx = dot(S.v, F.tx); S.vd = Math.max(dot(S.v, F.td), 4); S.phi = Math.atan2(S.vd + FLOW, S.vx || .1); S.mode = 'ride'; const hit = clamp(-dot(S.v, F.n) / 13, .25, 1); S.land = hit; S.crV += 6 * hit; S.shake = hit; punch(-1.5 * hit); S.jw = I.jump; S.wet = Math.min(1, S.wet + .5 * hit); burst(S.p, 12 + 26 * hit | 0, 3 + 3 * hit); audio.splash(.3 + .4 * hit); if (fun.duck) audio.quack();
      const sp = Math.round(Math.abs(S.spin) / 6.2831853) * 360, fr = Math.round(S.flip / 6.2831853), fl = Math.abs(fr), side = fr > 0 ? 'backflip' : 'frontflip';
      let nm = sp && fl ? `${fr > 0 ? 'Rodeo' : 'Misty'} ${sp}` : sp ? sp + '' : fl ? (fl > 1 ? 'Double ' + side : side[0].toUpperCase() + side.slice(1)) : '', pts = 250 + S.airT * 260 + sp * 2.2 + fl * 900 + (sp && fl ? 800 : 0) + S.grabT * 250 + S.kicks * 700; if (S.hop && !sp && !fl && !S.kicks && S.grabT < .35) { S.spin = wrapA(S.spin); S.flip = wrapA(S.flip); S.wy = S.wf = 0; return; }
      if (S.kicks) { const k = S.kicks > 1 ? (S.kicks > 2 ? 'triple' : 'double') + ' kickflip' : 'kickflip'; nm = nm ? nm + ' ' + k : k[0].toUpperCase() + k.slice(1); }
      if (S.grabT > .35) nm = nm ? nm + ' grab' : 'Grab'; if (!nm) nm = 'Air';
      if (fun.over > .62) { nm += ' over the barrel'; pts += 1500; } else if (fun.barrelAir) { nm = 'Barrel to ' + nm.toLowerCase(); pts += 1200; }
      if (fun.withPod) { nm += ' with dolphins'; pts += 1500; } if (clean && (sp || fl)) { nm += ', clean'; pts += 400; } popup(nm, Math.round(pts / 10) * 10); S.spin = wrapA(S.spin); S.flip = wrapA(S.flip); S.wy = S.wf = 0;
    }
  } else {
    S.wipeT += dt; S.v = [S.v[0] * Math.exp(-1.5 * dt), S.v[1] * Math.exp(-2 * dt) - 6 * dt, S.v[2] * Math.exp(-2 * dt)]; const sf = W.topQ(S.p[0], S.p[2]).y; S.p = add(S.p, S.v, dt); if (S.p[1] < sf - .5) { S.p[1] = mix(S.p[1], sf - .6, .12); S.v[1] = Math.max(S.v[1], 0); } S.x = S.p[0]; S.spin += 5 * dt; S.flip += 3.5 * dt; S.under = Math.min(1, S.wipeT); S.wet = 1; if (S.wipeT > 1.9) respawn();
  }
  S.wet = Math.max(0, S.wet - dt * .22);
}
const timeLeft = () => { const g = fun.float ? 5 : 13.5, h = Math.max(0, S.p[1] - W.topQ(S.p[0], S.p[2]).y); return (S.v[1] + Math.sqrt(S.v[1] * S.v[1] + 2 * g * h)) / g; };
const legs = (dt, want) => { S.crV += ((want - S.crouch) * 130 - S.crV * 15) * dt; S.crouch = clamp(S.crouch + S.crV * dt, -.05, 1.05); };        // knees are a spring, so landings sink and rebound
function popUp(c, b, i) {                              // release the jump key: how far it was held is how high you go
  if (b > .5 && W.topQ(S.x, S.p[2]).y > S.p[1] + 1.2) { S.vx += (Math.sign(S.vx) || 1) * 3.5 * c; S.crV -= 5; return false; }   // under the lip there is no room, so it drives you forward
  if (i < 10.5 && S.vd < -1.5 && b < .75) { launch(b, c); return true; }
  const v = S.v; launch(b, c, true); S.v = add(add(v, F.n, 2.2 + 2.2 * c), [0, 1, 0], 4.2 + 4.3 * c); return true;
}
function launch(b, c = 0, hop = false) { const held = input(); Object.assign(S, { mode: 'air', airT: 0, hop, noW: !!held.go, noS: !!held.slow, grabT: 0, spin: 0, flip: 0, wy: 0, wf: 0, kick: 0, kicks: 0, slide: 0, crV: S.crV - 7 }); punch(hop ? .5 : 1.3); fun.over = 0; fun.barrelAir = fun.sinceTube < 3; fun.withPod = false; const v = S.v, up = clamp(-S.vd * .98 + 1.5, 7, 15.5) + 3 * c; if (!hop) S.v = [v[0] * .86, up, 3.1 + b * 5]; S.p[1] += .15; burst(S.p, hop ? 9 : 22, hop ? 3 : 4.5); audio.splash(hop ? .2 : .4); tip(); if (!hop && (++pod.airs % 3 === 1 || fun.podLove > 0)) flyPod(); }
let tips = 0; function tip() { if (auto.on || tips >= 3) return; tips++; hud.tip.classList.remove('on'); void hud.tip.offsetWidth; hud.tip.classList.add('on'); }
// ---------- sea life ----------
const pod = { d: [], airs: 0, next: 9, leaps: 0 }, whale = { on: false, next: 26, p: [0, 0, 0], v: [0, 0, 0], t: 0, dir: 1 };
const surfY = (x, z) => z < 34 && z > -20 ? W.topQ(x, z).y : W.swell(x, z);
function flyPod() {                                    // they burst through the back of the wave and fly beside you
  fun.withPod = true; audio.chirp(); pod.d = [[5, .1, -2.6], [7.6, .26, .8], [-4.6, .34, -1.6]].map(([ox, wait, oz]) => ({ wait, ox: ox * (Math.sign(S.v[0]) || 1), oz, air: true, follow: S.airT, left: 0, k: rnd(.92, 1.05), out: false, p: S.p, v: S.v, f: S.fwd, t: 0 }));
}
function callPod(n = 3) { const dir = Math.sign(S.vx) || 1; audio.chirp(); pod.d = Array.from({ length: n }, (_, i) => ({ wait: .25 + i * .38, ox: dir * (3 + i * 2.1), oz: 3.6 + (i % 2) * 2.2, air: false, left: 3, k: rnd(.9, 1.1), out: false, p: [0, -9, 0], v: [0, 0, 0], f: [dir, 0, 0], t: 0 })); }
function splashAt(p, n, k, sz = 1) { for (let i = 0; i < n; i++) { emit(add(p, [rnd(.5) * sz, .1, rnd(.5) * sz]), [rnd(k * .5), rnd(k * .3, k), rnd(k * .5)], rnd(.25, .7) * sz, rnd(.7, 1.6) * Math.sqrt(sz), 0, rnd(.35, .75), 1.5 * sz, 1.1, .6); if (sz < 3) emit(add(p, [rnd(.4), .1, rnd(.4)]), [rnd(k * .7), rnd(k * .4, k * 1.4), rnd(k * .7)], rnd(.007, .018), rnd(.5, 1.1), 1, .9, 0, .3, 1); } }
function stepLife(dt) {
  if (S.mode === 'ride' && (pod.next -= dt) < 0) { pod.next = rnd(22, 34); if (inBarrel < .2) callPod(); }
  for (const d of pod.d) {
    if (d.done) continue;
    if (!d.out) { if ((d.wait -= dt) > 0) continue; d.out = true; d.t = 0;
      if (d.air) { d.p = add(S.p, [d.ox, 0, d.oz]); d.p[1] = Math.min(d.p[1], surfY(d.p[0], d.p[2])); d.v = [S.v[0], Math.max(S.v[1], 5) * d.k + 1.4, S.v[2]]; }
      else { const x = S.x + d.ox + S.vx * .3, z = clamp(S.p[2] + d.oz, 19.5, 32); d.p = [x, surfY(x, z) - .4, z]; d.v = [(Math.sign(S.vx) || 1) * Math.max(10, Math.abs(S.vx)) * d.k, 6.6 * d.k, rnd(.7)]; }
      splashAt(d.p, 16, 4.5); }
    d.t += dt; d.v[1] -= (fun.float ? 5 : d.air ? 13.5 : 9.8) * dt; d.p = add(d.p, d.v, dt); d.f = norm([d.v[0], d.v[1] * .9, d.v[2]]);
    if (Math.random() < 14 * dt) emit(d.p, scl(d.v, .5), rnd(.006, .014), .7, 1, .7, 0, .3, 1);
    if (d.t > .35 && d.p[1] < surfY(d.p[0], d.p[2]) - .5) { splashAt(add(d.p, [0, .5, 0]), 22, 5); if (--d.left > 0) { d.out = false; d.wait = .55; } else d.done = true; }
  }
  const w = whale; if (!w.on && (w.next -= dt) < 0) { const dir = Math.sign(S.vx) || 1, sea = S.mode === 'air'; Object.assign(w, { on: true, t: 0, dir, p: [S.x + dir * rnd(105, 135), -11, sea ? -58 : rnd(46, 64)], v: [dir * 3.5, 15.5, sea ? 0 : 1], fell: false }); audio.whale(); }
  if (w.on) { w.t += dt; w.v[1] -= 9.8 * dt; w.p = add(w.p, w.v, dt); if (w.p[1] > -5 && Math.random() < 16 * dt) splashAt([w.p[0] + rnd(3), .2, w.p[2] + rnd(2)], 1, 5, 1.6);
    if (w.v[1] < -7 && w.p[1] < 1 && !w.fell) { w.fell = true; for (let i = 0; i < 11; i++) splashAt([w.p[0] + w.dir * (i - 3) * 1.5, .3, w.p[2] + rnd(3.5)], 4, 13, 2.3); audio.splash(.8); } if (w.p[1] < -14) { w.on = false; w.next = rnd(45, 75); } }
}
const beast = (p, f, roll, s = 1) => { let l = norm(cross([0, 1, 0], f)), u = cross(f, l); const c = Math.cos(roll), k = Math.sin(roll), l2 = add(scl(l, c), u, k); u = add(scl(u, c), l, -k); l = l2; return new Float32Array([l[0] * s, l[1] * s, l[2] * s, 0, u[0] * s, u[1] * s, u[2] * s, 0, f[0] * s, f[1] * s, f[2] * s, 0, p[0], p[1], p[2], 1]); };
// ---------- camera ----------
// Filmed by hand: the shot glides between a few framings, zooms with what happens, and never sits quite still.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, SHOTS = [[0, 0, 0, 0], [-.8, -.40, .25, .15], [2.7, .25, .6, -.27], [1.3, 1.0, -.3, -.06]];   // back, up, side, zoom
const shot = { now: [0, 0, 0, 0], i: 0, t: 7, kick: 0, kv: 0, slow: 0, o: [0, 0, 0], a: [0, 0], roll: 0, c: 0, tilt: 0 };
const punch = v => { if (!calm) shot.kv += v; }, wob = (n, f) => { const x = shot.c * f; return Math.sin(x * 6.283 + n * 1.7) * .5 + Math.sin(x * 9.87 + n * 4.1) * .3 + Math.sin(x * 15.1 + n * 7.7) * .2; };
function film(real) {
  shot.c += real; if ((shot.t -= real) < 0) { shot.t = rnd(6, 10); shot.i = (shot.i + 1 + (Math.random() * (SHOTS.length - 1) | 0)) % SHOTS.length; }
  const want = calm || S.mode !== 'ride' || inBarrel > .3 || S.charge > 0 || S.slide > .3 ? SHOTS[0] : SHOTS[shot.i], a = 1 - Math.exp(-1.1 * real); shot.now = shot.now.map((v, i) => v + (want[i] - v) * a);
  shot.kv += (-shot.kick * 55 - shot.kv * 9) * real; shot.kick += shot.kv * real; shot.slow += (clamp((1 - fun.slow) / .64, 0, 1) - shot.slow) * (1 - Math.exp(-6 * real));
  const h = calm ? 0 : .5 + .5 * sstep(8, 26, S.speed), z = C.fov; shot.o = [.075 * h * wob(1, .21), .05 * h * wob(2, .33) + .010 * h * wob(3, 1.7), .075 * h * wob(4, .17)];
  shot.a = [z * h * (.013 * wob(5, .24) + .0032 * wob(6, .95) + .0008 * wob(7, 2.6)), z * h * (.008 * wob(8, .3) + .0024 * wob(9, 1.1) + .0007 * wob(10, 2.9))]; shot.roll = h * (.011 * wob(11, .3) + .0025 * wob(12, 1.2));
}
const C = { e: [8, 9, 24], d: [-1, 0, 0], l: [0, 5, 10], fov: 1.02, roll: 0 }; let prevVP = null, camFix = null;
function camera(dt, real = dt) { film(real);
  if (camFix) { C.e = camFix.e; C.l = camFix.l; C.fov = camFix.fov || 1.02; C.roll = 0; return; }
  let d = norm(add(S.v, S.fwd, 5)); d = norm([d[0], clamp(d[1], -.42, .34), d[2] * .8]); if (S.mode === 'air') d = norm([d[0] || .1, 0, -.42]);
  C.d = norm(lerp3(C.d, d, 1 - Math.exp(-(S.mode === 'air' ? 1.6 : 2.6) * dt)));
  const back = S.mode === 'air' ? (S.hop ? 5.6 : 7.2) : mix(4.3, 4.0, inBarrel) + clamp(S.speed - 14, 0, 14) * .05 + shot.now[0] - (calm ? 0 : .5 * S.charge + 1.7 * shot.slow * (S.mode === 'air')), side = mix(1.35, .3, inBarrel) + shot.now[2];
  let e = add(S.p, C.d, -back); e = add(e, S.up, mix(1.2, .5, inBarrel)); e[1] += mix(1.05, .6, inBarrel) + shot.now[1] - S.land * .5; e[2] += side; if (S.mode === 'ride' && inBarrel < .5) { e[2] = Math.max(e[2], S.p[2] + 1.35); e[1] = Math.min(e[1], S.p[1] + 3.6); }
  C.e = lerp3(C.e, e, 1 - Math.exp(-7.5 * dt)); C.e[0] += (S.v[0] * .86) * dt;
  for (let i = 0; i < 2; i++) { const n = W.nearest(C.e[0], C.e[1], C.e[2]), m = mix(1.35, .9, inBarrel); if (n.d < m && C.e[2] > -8) C.e = add(C.e, n.n, Math.min(m - n.d, 6)); }
  C.e[1] = Math.max(C.e[1], 1.3 + W.swell(C.e[0], C.e[2])); const L = add(add(S.p, C.d, mix(8, 7, inBarrel)), [0, 1, 0], mix(1.5, .9, inBarrel)); C.l = lerp3(C.l, L, 1 - Math.exp(-10 * dt)); C.l[0] += S.v[0] * .9 * dt;
  { const o = sub(C.e, S.p), m = S.mode === 'air' ? 11.5 : 8.6 + Math.max(0, shot.now[0]); if (len(o) > m) C.e = add(S.p, norm(o), m); }           // never lose the surfer, even on a hard reversal
  { const D = len(sub(C.l, C.e)), a = norm(sub(C.l, C.e)), s = norm(sub(add(S.p, [0, .8, 0]), C.e)), an = Math.acos(clamp(dot(a, s), -1, 1)), mx = .36 * clamp(C.fov, .5, 1) * mix(1, .4, shot.slow); if (an > mx) C.l = add(C.e, norm(lerp3(s, a, mx / an)), D); }
  { const w = S.mode === 'wipe' ? .66 : .96 + clamp(S.speed - 13, 0, 14) * .020 + inBarrel * .16 + shot.now[3] - (calm ? 0 : .20 * S.charge + .50 * shot.slow); C.fov += (w - C.fov) * (1 - Math.exp(-(S.charge > 0 || shot.slow > .1 ? 5 : 2) * real)); } C.roll += (-S.steer * .15 * (S.mode === 'ride') - C.roll) * (1 - Math.exp(-4 * dt));
  const sh = calm ? 0 : S.shake * .16 + (S.mode === 'ride' ? clamp(S.speed - 17, 0, 12) * .0016 : 0); if (sh > .001) { C.e[1] += Math.sin(W.t * 47) * sh * .5; C.e[0] += Math.sin(W.t * 39 + 1) * sh * .3; }
}
// ---------- sound (all synthesised) ----------
const audio = {
  on: false, clock: null, song: true, bar: 0, nextBar: 0,
  now() { return this.clock ?? this.a.currentTime; },
  start(ctx) {
    if (this.on) return; try {
      const A = this.a = ctx || new AudioContext(), n = this.n = A.createBuffer(1, A.sampleRate * 4, A.sampleRate), d = n.getChannelData(0); let l = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = l * .97 + w * .03; d[i] = w * .35 + l * 2.2; }
      const gain = v => { const g = A.createGain(); g.gain.value = v; return g; }, filt = (t, f, q) => { const b = A.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; };
      const mk = (t, f, q) => { const s = A.createBufferSource(); s.buffer = n; s.loop = true; const b = filt(t, f, q), g = gain(0); s.connect(b).connect(g).connect(this.m); s.start(0, Math.random() * 3); return { b, g }; };
      this.out = gain(1); const lim = A.createDynamicsCompressor(); this.out.connect(lim).connect(A.destination);
      this.hush = filt('lowpass', 18000, .4); this.hush.connect(this.out); this.m = gain(.5); this.m.connect(this.hush);
      this.tune = filt('lowpass', 1500, .3); this.vol = gain(0); this.tune.connect(this.vol).connect(this.out);                 // music
      const e = this.echo = A.createDelay(2), fb = gain(.42), wet = gain(.5); e.delayTime.value = .56; e.connect(fb).connect(e); e.connect(wet).connect(this.tune);
      this.rum = mk('lowpass', 170, .6); this.wind = mk('bandpass', 700, .5); this.carve = mk('highpass', 1900, .4); this.nextBar = this.now() + .4; this.on = true;
    } catch { }
  },
  music() { this.song = !this.song; toast(this.song ? 'Music on' : 'Music off'); },
  tone(type, f, t, a, hold, r, v, to) { const A = this.a, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + hold); g.gain.exponentialRampToValueAtTime(.0001, t + a + hold + r); o.connect(g).connect(to); o.start(t); o.stop(t + a + hold + r + .05); return o; },
  score() {                                              // four slow chords and a few drifting notes, never the same twice
    const t = this.nextBar, hz = m => 440 * Math.pow(2, (m - 69) / 12), C4 = [[38, 57, 61, 64, 66], [35, 57, 62, 66, 69], [43, 59, 62, 66, 69], [45, 57, 59, 64, 69]][this.bar++ % 4], bar = 7;
    C4.forEach((m, i) => { for (const det of i ? [-4, 4] : [0]) this.tone(i ? 'triangle' : 'sine', hz(m), t, 2.6, 2.4, 4.5, i ? .022 : .085, this.tune).detune.value = det; });
    const penta = [66, 69, 71, 74, 76, 78, 81]; for (let k = 0; k < 7; k++) if (Math.random() < .5) { const u = t + k + (Math.random() < .3 ? .5 : 0), f = hz(penta[Math.random() * penta.length | 0]); this.tone('sine', f, u, .012, .02, 1.8, .05, this.tune); this.tone('sine', f, u, .012, .02, .9, .045, this.echo); }
    this.nextBar += bar;
  },
  upd() {
    if (!this.on) return; const t = this.now(), s = (p, v) => p.setTargetAtTime(v, t, .12), D = Math.min(S.x - W.xl, W.xr - S.x), r = S.mode === 'ride';
    if (this.nextBar < t - 1) this.nextBar = t; while (this.nextBar < t + .6) this.score();
    s(this.m.gain, paused ? 0 : fun.zen ? .34 : .5); s(this.vol.gain, !this.song ? 0 : paused ? .3 : .75); s(this.hush.frequency, fun.slow < .8 ? 900 : 18000); s(this.tune.frequency, mix(1700, 520, inBarrel));
    s(this.rum.g.gain, .35 + clamp(1 - D / 160, 0, 1) * .8 + inBarrel * .5); s(this.rum.b.frequency, S.mode === 'wipe' ? 90 : 170 + inBarrel * 160); s(this.wind.g.gain, clamp(S.speed / 60, 0, .4) * (S.mode === 'wipe' ? 0 : 1)); s(this.wind.b.frequency, 420 + S.speed * 26); s(this.carve.g.gain, r ? .03 + (S.pow || 0) * .16 : 0);
  },
  splash(k) { if (!this.on) return; const A = this.a, t = this.now(), s = A.createBufferSource(), g = A.createGain(), f = A.createBiquadFilter(); s.buffer = this.n; f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(300, t + 1.1); g.gain.setValueAtTime(.7 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.2); s.connect(f).connect(g).connect(this.m); s.start(t, Math.random() * 2, 1.3); },
  chirp() { if (!this.on) return; for (let i = 0; i < 5; i++) { const t = this.now() + i * .13 + Math.random() * .05, f = rnd(1900, 2900), o = this.tone('sine', f, t, .01, .02, .1, .05, this.echo); o.frequency.exponentialRampToValueAtTime(f * rnd(1.2, 1.7), t + .1); } },
  whale() { if (!this.on) return; const t = this.now() + .3, o = this.tone('sine', 150, t, .5, 1.1, 1.8, .16, this.echo); o.frequency.exponentialRampToValueAtTime(310, t + 1.1); o.frequency.exponentialRampToValueAtTime(95, t + 3); },
  quack() { if (!this.on) return; for (const d of [0, .17]) { const t = this.now() + d, b = this.a.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1150; b.Q.value = 3; b.connect(this.m); const o = this.tone('sawtooth', 330, t, .01, .05, .09, .5, b); o.frequency.exponentialRampToValueAtTime(210, t + .14); } }
};
// ---------- frame targets ----------
let T = null, scale = 1; function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(320, Math.round(innerWidth * dpr)), h = Math.max(200, Math.round(innerHeight * dpr)), rw = Math.round(w * scale), rh = Math.round(h * scale); if (T && T.w === rw && T.h === rh && cv.width === w && cv.height === h) return;
  cv.width = w; cv.height = h; if (T) { T.kill.forEach(k => k()); } const kill = [], tg = (a, b, f) => { const t = target(Math.max(2, a), Math.max(2, b), f); kill.push(() => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }); return t; };
  const ms = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer(), sm = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.RGBA16F, rw, rh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.DEPTH_COMPONENT24, rw, rh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
  const depth = tex(rw, rh, 'depth'), hdr = tg(rw, rh), rf = fbo(null, depth); kill.push(() => { gl.deleteFramebuffer(ms); gl.deleteRenderbuffer(rc); gl.deleteRenderbuffer(rd); gl.deleteTexture(depth.t); gl.deleteFramebuffer(rf); });
  T = { w: rw, h: rh, ms, depth, rf, hdr, blur: tg(rw, rh), bl: [1, 2, 3, 4, 5, 6].map(i => tg(rw >> i, rh >> i)), kill }; prevVP = null;
}
addEventListener('resize', () => resize());
const bones = new Float32Array(256); let prevW = null;
function boardM() { let u = S.up, f = norm(add(S.fwd, u, -dot(S.fwd, u))), l = cross(u, f); const ro = (a, b, t) => [add(scl(a, Math.cos(t)), b, Math.sin(t)), add(scl(b, Math.cos(t)), a, -Math.sin(t))];[u, l] = ro(u, l, -S.lean); [f, l] = ro(f, l, -S.spin);[u, f] = ro(u, f, -S.flip); const p = add(S.p, u, S.mode === 'ride' ? .01 + .07 * Math.abs(S.lean) : 0); return new Float32Array([...l, 0, ...u, 0, ...f, 0, ...p, 1]); }
let titleShift = 1;
function render(dt) {
  const eye = camFix ? C.e : add(C.e, shot.o), roll = C.roll + (camFix ? 0 : shot.roll); let z = norm(sub(eye, C.l)); if (!camFix) { const s = norm(cross([0, 1, 0], z)); z = norm(add(add(z, s, shot.a[0]), [0, 1, 0], shot.a[1])); }
  if (!camFix && S.mode !== 'wipe') { const s = norm(cross([0, 1, 0], z)), u = cross(z, s), q = sub(add(S.p, S.up, -.25), eye), a = Math.atan2(dot(q, u), -dot(q, z)), e = -a - clamp(C.fov, .42, 1.45) * .41; shot.tilt += (Math.max(0, e) - shot.tilt) * (1 - Math.exp(-14 * dt)); z = norm(add(scl(z, Math.cos(shot.tilt)), u, Math.sin(shot.tilt))); }   // the whole board stays in the picture
  let x = norm(cross([Math.sin(roll), Math.cos(roll), 0], z)); if (Math.abs(z[1]) < .98) x = norm(cross(norm(add([0, 1, 0], norm(cross([0, 1, 0], z)), Math.sin(roll))), z)); const y = cross(z, x), as = T.w / T.h, NEAR = .2, FAR = 14000;
  const PM = persp(clamp(C.fov + (camFix ? 0 : shot.kick), .42, 1.45), as, NEAR, FAR); titleShift += ((playing || camFix ? 0 : 1) - titleShift) * (1 - Math.exp(-3 * dt)); PM[as > 1 ? 8 : 9] -= .42 * titleShift;   // lens shift keeps the surfer clear of the title
  const VP = mul(PM, view(eye, x, y, z)), IVP = inv(VP), PV = prevVP || VP;
  const com = { uT: W.t, uXL: W.xl, uXR: W.xr, uH0: H0, uFlow: FLOW, uCam: eye, uL: SUN, uTab: tabT, uSky: skyT, uVP: VP, uNoise: noiseT, uWave: waveT, uSC: spot.SC, uPA: spot.PA, uDe: spot.De, uMi: spot.Mi, uTe: spot.Te, uFx: spot.fx };
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  // foam field: stamp the board's track into water space
  const w = [S.x, S.mode === 'ride' ? W.pos(S.x, S.q, _p)[3] + W.t * FLOW : (prevW ? prevW[1] : 0)], on = S.mode === 'ride', pw = prevW && Math.hypot(prevW[0] - w[0], prevW[1] - w[1]) < 8 ? prevW : w;
  if (dt > 0) { tri(P.foam, foamB, { uPrev: foamA, uNoise: noiseT, uSeg: [...w, ...pw], uAmt: [on ? 1.0 + .2 * (S.pow || 0) + S.land : 0, .55 + .8 * (S.pow || 0) + S.land * .55, 0, 0], uDt: dt });[foamA, foamB] = [foamB, foamA]; prevW = w; }
  // surfer pose + shadow map
  pose(bones, { crouch: clamp(S.crouch, 0, 1), twist: .55 + S.lead * .5 - S.wy * .03, bend: .28 + S.crouch * .42 - S.steer * .16, grab: S.grab, arms: S.mode === 'air' ? .75 : .28 + .45 * Math.abs(S.lead), sway: S.steer * .75, look: S.lead * .9, drag: S.mode === 'ride' ? sstep(.5, .95, Math.abs(S.steer)) * Math.sign(S.steer) : 0, t: W.t });
  const M = boardM(), ka = S.kick * TAU, kc = Math.cos(ka), ks = Math.sin(ka), MB = S.kick ? mul(M, new Float32Array([kc, ks, 0, 0, -ks, kc, 0, 0, 0, 0, 1, 0, 0, -.22 * Math.sin(S.kick * Math.PI), 0, 1])) : M, lz = SUN, lx = norm(cross([0, 1, 0], lz)), ly = cross(lz, lx), ce = add(S.p, S.up, .8), le = add(ce, lz, 6), r = 2.6, sv = view(le, lx, ly, lz), so = new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / 66, 0, 0, 0, -1, 1]), SVP = mul(so, sv); com.uSVP = SVP; com.uShadow = shD;
  gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); const surf = (p, o) => { use(p, { ...o, uM: M, uB: bones, uSkin: 1 }); gl.bindVertexArray(bodyMesh.v); gl.drawElements(gl.TRIANGLES, bodyMesh.n, gl.UNSIGNED_INT, 0); const bd = fun.duck ? duckMesh : boardMesh; use(p, { uSkin: 0, uBend: 0, uM: MB }); gl.bindVertexArray(bd.v); gl.drawElements(gl.TRIANGLES, bd.n, gl.UNSIGNED_INT, 0); };
  surf(P.sh, { uVP: SVP });
  // opaque pass, multisampled HDR
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, T.w, T.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); use(P.sky, { ...com, uIVP: IVP }); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
  surf(P.surf, { ...com, uUnder: S.under * .8 });
  { const draw = (m, M, bend) => { use(P.surf, { uUnder: 0, uSkin: 0, uM: M, uBend: bend }); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
    for (const d of pod.d) if (d.out && !d.done) draw(dolphinMesh, beast(d.p, d.f, .25 * Math.sin(d.t * 3 + d.k * 40), 1.2), .1 + .1 * Math.sin(d.t * 7));
    if (whale.on) { const w = whale, a = mix(1.25, -.15, sstep(.7, 3, w.t)); draw(whaleMesh, beast(w.p, norm([w.dir * Math.cos(a), Math.sin(a), .1]), w.dir * sstep(.6, 2.8, w.t) * 2.2), -.006); } }
  if (spot.bergs) for (const b of BERGS) { const x = b.x + 5200 * Math.round((C.e[0] - b.x) / 5200), k = b.s * sstep(2600, 2150, Math.abs(x - C.e[0])), c = Math.cos(b.a) * k, s = Math.sin(b.a) * k; if (k < 1) continue;
    use(P.surf, { uUnder: 0, uSkin: 0, uBend: 0, uM: new Float32Array([c, 0, -s, 0, 0, k * b.h, 0, 0, s, 0, c, 0, x, -1 + .5 * Math.sin(W.t * .4 + b.a), b.z, 1]) }); const m = bergMesh[b.m]; gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
  use(P.ocean, { ...com, uFoam: foamA, uPW: w }); gl.bindVertexArray(oceanMesh.v); gl.drawElements(gl.TRIANGLES, oceanMesh.n, gl.UNSIGNED_INT, 0);
  const off = [C.e[0] - 420 * Math.sin(C.e[0] / 3600), 0, 772]; use(P.terr, { ...com, uH: hT, uBake: bakeT, uOff: off }); gl.bindVertexArray(terrMesh.v); gl.drawElements(gl.TRIANGLES, terrMesh.n, gl.UNSIGNED_INT, 0);
  use(P.isle, com); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 4 * 96 * 6);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.hdr.f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.rf); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  // particles, soft against depth; alpha (blur mask) is preserved
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.hdr.f); gl.disable(gl.DEPTH_TEST); if (pn) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); use(P.part, { ...com, uR: x, uU: y, uDepth: T.depth, uNF: [NEAR, FAR] }); gl.bindVertexArray(pVAO); gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst.subarray(0, pn * 10)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pn); gl.disable(gl.BLEND); }
  tri(P.blur, T.blur, { uC: T.hdr, uDepth: T.depth, uIVP: IVP, uPVP: PV, uK: dt > 0 ? clamp(.34 / 60 / dt, .14, .6) : 0, uDtF: dt, uFl: FLOW });
  let src = T.blur; T.bl.forEach((b, i) => { tri(P.down, b, { uC: src, uFirst: i ? 0 : 1 }); src = b; }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.bl.length - 1; i > 0; i--) tri(P.up, T.bl[i - 1], { uC: T.bl[i] }); gl.disable(gl.BLEND);
  const s = add(C.e, SUN, 1000), cw = VP[3] * s[0] + VP[7] * s[1] + VP[11] * s[2] + VP[15], sx = (VP[0] * s[0] + VP[4] * s[1] + VP[8] * s[2] + VP[12]) / cw * .5 + .5, sy = (VP[1] * s[0] + VP[5] * s[1] + VP[9] * s[2] + VP[13]) / cw * .5 + .5, k = cw > 0 ? 1 - sstep(.5, 1.2, Math.max(Math.abs(sx - .5), Math.abs(sy - .5))) : 0;
  tri(P.fin, null, { uC: T.blur, uBloom: T.bl[0], uRay: T.bl[1], uSun: [sx, sy, k], uT: W.t, uWet: S.wet, uAsp: as, uFade: fade, uExp: spot.exp }); prevVP = VP; dbg.vp = VP;
}
// ---------- interface ----------
const $ = i => document.getElementById(i), hud = { pop: $('pop'), score: $('score'), best: $('best'), tip: $('tip'), spd: $('spd'), pw: $('pw') }; let fade = 0, last = 0, ms = 16, perfT = 0;
function begin() { if (playing || !ready) return; playing = true; auto.on = false; document.body.classList.add('play'); audio.start(); S.score = 0; if (S.mode !== 'ride') respawn(); secT = 14; secSide = 0; }
function setPause(p) { paused = p; S.charge = 0; K.Space = 0; if (p) keepBest(); document.body.classList.toggle('paused', p); audio.upd(); }
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; if ((!playing || paused) && (e.code === 'Tab' || e.target.closest?.('#by, #spots') && /^(Enter|Space)$/.test(e.code))) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (playing) setPause(!paused); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (/^Digit[1-4]$/.test(e.code)) { goSpot(e.code[5] - 1); return; } if (dim || baking || (paused && fade < .8)) return; if (e.code === 'KeyM') { audio.music(); return; } if (e.code === 'KeyZ') { if (paused) setPause(false); setZen(!fun.zen); if (!playing) begin(); return; } if (/^(Alt|Control|Meta|Shift|Caps)/.test(e.code) && (paused || !playing)) return; if (paused || !playing) { if (paused) setPause(false); else begin(); if (e.code !== 'Space') K[e.code] = 1; } else K[e.code] = 1; secret(e.code); });
addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; K.sx = undefined; if (playing && !paused && !dbg.hold) setPause(true); });
$('hold').onclick = e => { if (playing) setPause(true); e.currentTarget.blur(); };
addEventListener('hashchange', () => { const h = location.hash.slice(1), i = SPOTS.findIndex(s => s.id === h); if (i >= 0) goSpot(i); else if (Object.hasOwn(CODES, h)) CODES[h](); });
cv.addEventListener('pointerdown', e => { if (dim || baking || (paused && fade < .8)) return; if (paused) setPause(false); if (!playing) begin(); if (!playing) return; if (!e.isPrimary) return setZen(!fun.zen); cv.setPointerCapture(e.pointerId); K.sx = e.clientX; K.sy = e.clientY; K.hold = 1; K.tap = S.mode === 'air' ? 1 : 0; });
cv.addEventListener('pointermove', e => { if (K.sx === undefined || !e.isPrimary) return; K.tx = clamp((e.clientX - K.sx) / 90, -1, 1); const up = K.sy - e.clientY; K.up = up > 55 ? 1 : 0; if (!K.up) K.upUsed = 0; K.KeyS = up < -60 ? 1 : 0; K.hold = K.KeyS ? 0 : 1; });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (!e.isPrimary) return; K.sx = undefined; K.tx = 0; K.hold = K.tap = K.KeyS = K.up = K.upUsed = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) setPause(true); });
let ready = false, carry = 0;
function tick(real) {
  const turn = Math.abs(S.spin) + Math.abs(S.flip), hang = S.mode === 'air' && S.airT > .3 && S.v[1] < 3.2 && S.v[1] > -4.5 && timeLeft() > .6 && (turn > 4 || fun.withPod || S.kicks + S.kick > .3); fun.tubeT = inBarrel > .75 ? (fun.tubeT || 0) + real : inBarrel < .1 ? 0 : fun.tubeT; const deep = S.mode === 'ride' && fun.tubeT > .1 && fun.tubeT < 1.5, to = hang ? .36 : deep ? .5 : 1;
  fun.slow += (to - fun.slow) * (1 - Math.exp(-(to < 1 ? 9 : 5) * real)); const dt = real * fun.slow; carry += dt; let n = 0; while (carry >= 1 / 120 && n++ < 8) { step(1 / 120); carry -= 1 / 120; } if (n >= 8) carry = 0; if (carry > 1e-4) { step(carry); carry = 0; }   /* the remainder too, or slow motion stutters */ ambientSpray(dt, S.x); stepParticles(dt); camera(dt, real); return dt; }
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (raw > .5 || raw <= 0) return; const dt = Math.min(raw, 1 / 20); if (baking || dbg.hold) return; const still = paused && !dim && fade >= 1; if (still) return; resize(); fade = dim ? Math.max(0, fade - dt * 3.5) : Math.min(1, fade + dt * (paused ? 2.5 : .9)); render(paused ? 0 : tick(dt)); audio.upd(); if (paused) return;
  ms = ms * .95 + raw * 1000 * .05; perfT += raw; if (perfT > 2.5) { perfT = 0; if (ms > 21 && scale > .6) { scale = Math.max(.6, scale - .12); resize(); } else if (ms < 12 && scale < 1) { scale = Math.min(1, scale + .06); resize(); } }
  hud.score.textContent = S.score.toLocaleString('en-IN'); hud.spd.textContent = Math.round(S.speed * 3.6); hud.pw.style.transform = `scaleX(${S.charge.toFixed(3)})`; hud.best.textContent = S.best ? 'Best ' + S.best.toLocaleString('en-IN') : '';
}
const dbg = { hold: false, goSpot, shot, get spot() { return SPOTS[here].id; }, get baking() { return baking; }, fun, pod, whale, CODES, setZen, callPod, audio, tick, render, begin, S, W, C, K, auto, get ms() { return ms; }, get scale() { return scale; }, setScale(s) { scale = s; resize(); }, get pn() { return pn; }, advance(t) { for (let i = 0; i < t * 60; i++) tick(1 / 60); }, cam(e, l, fov) { camFix = e ? { e, l, fov } : null; prevVP = null; }, draw(n = 3) { resize(); fade = 1; for (let i = 0; i < n; i++) render(tick(1 / 60)); gl.finish(); } };
if (location.hash === '#debug') window.surf = dbg; else if (CODES[location.hash.slice(1)]) CODES[location.hash.slice(1)]();   // secrets work as links too
// ---------- spots ----------
const skyP = prog(VS_FULL, FS_SKY), bakeP = prog(VS_FULL, FS_TERRBAKE), frame = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
async function light(i, seen) {   // the cloudscape is ray-marched once per spot, in tiles so the GPU never stalls
  spot = SPOTS[i]; norm(spot.sun).forEach((v, k) => SUN[k] = v); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); tri(bakeP, bakeT, { uH: hT, uL: SUN }); mipgen(bakeT);
  const n = 48, u = { uL: SUN, uZen: spot.zen, uMid: spot.mid, uHa: spot.ha, uHb: spot.hb, uGl: spot.gl, uCS: spot.cs, uCA: spot.ca, uCov: spot.cov, uAur: spot.aur };
  for (let k = 0; k < n; k++) { gl.enable(gl.SCISSOR_TEST); gl.scissor(k * skyT.w / n, 0, skyT.w / n, skyT.h); tri(skyP, skyT, u); gl.disable(gl.SCISSOR_TEST); seen && seen((k + 1) / n); if (k % 2) await frame(); }
  mipgen(skyT);
}
const mark = () => [...$('spots').children].forEach((b, i) => b.setAttribute('aria-pressed', i === want));
async function goSpot(i) {
  if (!ready || !SPOTS[i] || i === want) return; if (playing && !paused && !dbg.hold) setPause(true); want = i; mark(); if (SPOTS.some(s => '#' + s.id === location.hash)) history.replaceState(null, '', '#' + SPOTS[i].id); try { localStorage.surfsagaSpot = SPOTS[i].id; } catch { } if (dim || baking) return;
  while (here !== want) { dim = true; for (let k = 0; k < 40 && fade > 0 && !dbg.hold; k++) await frame(); baking = true; here = want; await light(here); baking = dim = false; prevVP = null; last = performance.now(); fade = 0; }
}
SPOTS.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.name; b.onclick = e => { goSpot(i); if (e.detail) b.blur(); }; $('spots').append(b); });
(async () => {
  let id = location.hash.slice(1); try { if (!SPOTS.some(s => s.id === id)) id = localStorage.surfsagaSpot; } catch { } want = here = Math.max(0, SPOTS.findIndex(s => s.id === id)); mark();
  await light(here, k => $('bar').style.transform = `scaleX(${k})`);
  resize(); respawn(); C.e = add(S.p, [9, 4, 4]); for (let i = 0; i < 200; i++) tick(1 / 60); ready = true; document.body.classList.add('ready'); last = performance.now(); requestAnimationFrame(loop);
})();
