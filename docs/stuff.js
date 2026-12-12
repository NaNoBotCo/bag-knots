/* stuff.js: what is inside the bags, and how it moves. app.js (the films) and
   motion.js (the scenes you work) both use it.

   Everything is worked out in the bag's own frame: x from its middle, u down
   from the tip of its mouth. When the bag swings, stops, lifts or drops, the
   contents feel gravity plus the push of that movement, so the sauce runs to
   the outside of a swing, the surface answers late and rocks itself level, and
   what is in it is carried along, sinks, floats, knocks together and lands. */
(function () {
  "use strict";
  var TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, exp = Math.exp, hyp = Math.hypot;
  var G = 7500;   // a 20 cm bag drawn about 290 high, at seven-tenths of true speed
  var H = 1 / 240, MODES = 7;
  function clamp(t, a, b) { return t < a ? a : t > b ? b : t; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function turn(a) { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var SOUP = {bits: 44, thick: 1};
  var KINDS = {
    curry: {top: "#EC742C", mid: "#E0601F", low: "#BA4210", film: "rgba(255,214,150,.75)", cols: ["#B3121F", "#2E7D32", "#F4E3B5"], bits: 46, thick: 1},
    tomyum: {top: "#F0A048", mid: "#E98A2E", low: "#C9661A", film: "rgba(255,226,170,.75)", cols: ["#C1272D", "#7CB342", "#F7E7C6"], bits: 44, thick: 0.7},
    green: {top: "#B4C85C", mid: "#A3B84A", low: "#7E9432", film: "rgba(238,245,200,.75)", cols: ["#2E5E1E", "#F4E3B5", "#C1272D"], bits: 44, thick: 1},
    soup: {top: "#F0CE7C", mid: "#E8C066", low: "#CDA044", film: "rgba(255,244,206,.8)", cols: ["#5E8C31", "#F7F0DC", "#B3121F"], bits: 44, thick: 0.7},
    namplaprik: {top: "#D69A3A", mid: "#C98A2B", low: "#A66C18", film: "rgba(255,226,160,.7)", cols: ["#D62828", "#F1E3B4"], bits: 40, thick: 0.6},
    tea: {top: "#F09A3C", mid: "#E8892B", low: "#CC6C16", film: "rgba(255,226,180,.7)", cols: [], bits: 0, cubes: 10, thick: 0.6},
    ice: {top: "#DCF2FA", mid: "#CBEAF6", low: "#A9D6E8", film: "rgba(255,255,255,.8)", cols: [], bits: 0, cubes: 15, thick: 0.5},
    soy: {top: "#6E3A1C", mid: "#5A2E14", low: "#3E1D0A", film: "rgba(214,160,110,.55)", cols: [], bits: 0, bubbles: 5, thick: 1.3},
    fruit: {dry: true, mango: 6}, crackling: {dry: true, chips: 30}, rice: {dry: true, rice: 92}
  };

  /* kind: a key of KINDS. shape, given at every step: {half(u): half the width
     there, top, floor, level: where the surface stands when all is still, full:
     the share of it that is in the bag} */
  function Stuff(kind, seed) {
    this.k = KINDS[kind] || KINDS.curry; this.rnd = rng(seed || 7);
    this.a = this.av = 0;              // the surface: how far its down leans from the bag's
    this.wave = []; this.waveV = []; for (var i = 0; i < MODES; i++) this.wave.push(0), this.waveV.push(0);
    this.eddy = this.mix = this.t = 0; this.calm = 0; this.mid = [0, 200]; this.long = 100; this.deep = 100; this.wet = !this.k.dry; this.gone = 0;
    this.was = null; this.gx = 0; this.gy = G; this.om = this.al = 0; this.stream = 0; this.left = 0; this.still = 0; this.put = false;
    this.make();
  }
  Stuff.prototype = {
    make: function () {
      var k = this.k, r = this.rnd, v = this.body = [], i, n, a;
      function add(b) {   // discs: where they sit on the thing, and how big
        var m = 0, I = 0, far = 0;
        b.d.forEach(function (d) { var q = d[2] * d[2]; m += q; I += q * (d[2] * d[2] * 0.5 + d[0] * d[0] + d[1] * d[1]); far = max(far, hyp(d[0], d[1]) + d[2]); });
        b.im = 1 / m; b.ii = 1 / I; b.r = far; b.x = b.u = b.vx = b.vy = b.w = 0; b.a = b.a === undefined ? r() * TAU : b.a; b.order = v.length; b.late = 0; v.push(b);
      }
      for (i = 0; i < (k.bits || 0); i++) {
        n = 2.6 + r() * 2.6; a = i % 3;
        // chilies lie low, leaves ride high, the rest hang where the sauce is as heavy as they are
        add({draw: a === 0 ? "chili" : i % 6 === 1 ? "leaf" : "dot", s: n, col: k.cols[i % k.cols.length], d: a === 0 ? [[-4.5, 0, 3.6], [4.5, 0, 3.6]] : [[0, 0, n]],
          lift: 1, own: a === 0 ? 0.35 + r() * 0.75 : i % 6 === 1 ? r() * 0.35 : r(), drag: 9 + r() * 8, back: i % 5 > 2 ? 1 : 0});
      }
      for (i = 0; i < (k.cubes || 0); i++) { n = 11 + r() * 3.5; add({draw: "ice", s: n, d: [[-n * 0.36, -n * 0.36, n * 0.6], [n * 0.36, -n * 0.36, n * 0.6], [-n * 0.36, n * 0.36, n * 0.6], [n * 0.36, n * 0.36, n * 0.6]], lift: 1.13, drag: 3.2, back: i % 3 === 2 ? 1 : 0}); }
      for (i = 0; i < (k.bubbles || 0); i++) { n = 2 + r() * 2.4; add({draw: "bubble", s: n, d: [[0, 0, n]], lift: 1.9, drag: 14, back: 0}); }
      for (i = 0; i < (k.mango || 0); i++) { n = 0.94 + r() * 0.1; add({draw: "mango", s: n, col: i % 2 ? "#F6C445" : "#F2A93B", a: -0.5 + r(), d: [[-15 * n, 1, 21 * n], [0, 0, 25.5 * n], [15 * n, 0, 22.5 * n]], back: 0, rub: 0.3, hop: 0.12}); }
      for (i = 0; i < (k.chips || 0); i++) {
        n = 14 + r() * 8; var pts = []; for (a = 0; a < 7; a++) { var R = n * (0.82 + r() * 0.4); pts.push([R * cos(a / 7 * TAU), R * 0.72 * sin(a / 7 * TAU)]); }
        add({draw: "chip", s: n, pts: pts, col: i % 2 ? "#E6B771" : "#D99A4E", d: [[-n * 0.34, 0, n * 0.62], [n * 0.34, 0, n * 0.62]], back: 0, rub: 0.45, hop: 0.22});
      }
      for (i = 0; i < (k.rice || 0); i++) { n = 6.6 + r() * 3.6; add({draw: "rice", s: n, d: [[0, 0, n]], back: 0, rub: 0.5, hop: 0, g: [r() * 3, r() * 3, r() * 8 - 4, r() * 8 - 4]}); }
    },

    // what the contents feel at a place in the bag: gravity, and the bag's own movement
    feel: function (x, u) { var X = x - this.px, U = u - this.pu, w = this.om, l = this.al; return [this.gx + w * w * X + l * U, this.gy + w * w * U - l * X]; },

    /* how the bag is carried. x, y: where its pivot is in the picture; a: how far it
       is turned; px, pu: the pivot in the bag; s: how big it is drawn */
    ride: function (m, dt) {
      var s = m.s || 1, w = this.was, f, ax = 0, ay = 0, al = 0, om = 0, e;
      if (w && dt > 0) {
        var vx = (m.x - w.x) / dt, vy = (m.y - w.y) / dt; om = turn(m.a - w.a) / dt;
        if (abs(vx) > 4000 || abs(vy) > 4000 || abs(om) > 60) { vx = w.vx; vy = w.vy; om = w.om; }   // a cut, not a movement
        e = 1 - exp(-dt / 0.02);
        ax = w.ax + ((vx - w.vx) / dt - w.ax) * e; ay = w.ay + ((vy - w.vy) / dt - w.ay) * e; al = w.al + ((om - w.om) / dt - w.al) * e;
        ax = clamp(ax, -16000, 16000); ay = clamp(ay, -16000, 16000); al = clamp(al, -140, 140);
        this.was = {x: m.x, y: m.y, a: m.a, vx: vx, vy: vy, om: om, ax: ax, ay: ay, al: al};
      } else this.was = {x: m.x, y: m.y, a: m.a, vx: 0, vy: 0, om: 0, ax: 0, ay: 0, al: 0};
      var X = -(ax + (m.ax || 0)) / s, Y = (G - ay - (m.ay || 0)) / s, c = cos(m.a), n = sin(m.a); f = min(1, 1.5 * G / (G / s));
      this.gx = (X * c + Y * n) * f; this.gy = (-X * n + Y * c) * f; this.om = om; this.al = al; this.px = m.px || 0; this.pu = m.pu || 0;
    },

    /* ---------- the sauce ---------- */
    outline: function (sh) {
      var v = [], u, w; for (u = sh.top; u < sh.floor; u += 7) { w = sh.half(u); v.push([w, u]); }
      w = sh.half(sh.floor); v.push([w, sh.floor]); this.wall = v;
    },
    under: function (dx, du, c) {   // how much of the bag lies below the line dx x + du u = c, and where the line crosses it
      var v = this.wall, n = v.length, A = 0, lo = 1e9, hi = -1e9, i, p, q, a, b, fx, fu, px, pu, has = false, sx, su, t;
      function go(x, u) { if (has) A += px * u - x * pu; else { sx = x; su = u; has = true; } px = x; pu = u; }
      for (i = 0; i < 2 * n; i++) {
        p = i < n ? v[i] : v[2 * n - 1 - i]; var X = i < n ? p[0] : -p[0];
        var j = (i + 1) % (2 * n); q = j < n ? v[j] : v[2 * n - 1 - j]; var Q = j < n ? q[0] : -q[0];
        a = dx * X + du * p[1] - c; b = dx * Q + du * q[1] - c;
        if (a >= 0) go(X, p[1]);
        if (a >= 0 !== b >= 0) { t = a / (a - b); fx = X + (Q - X) * t; fu = p[1] + (q[1] - p[1]) * t; go(fx, fu); t = du * fx - dx * fu; lo = min(lo, t); hi = max(hi, t); }
      }
      if (has) A += px * su - sx * pu;
      return [abs(A) / 2, lo, hi];
    },
    surface: function (sh) {
      this.outline(sh);
      var full = this.under(0, 1, sh.level)[0] * (sh.full === undefined ? 1 : sh.full), dx = sin(this.a), du = cos(this.a), lo = -700, hi = 700, c, r, i;
      this.dry0 = full < 60;
      for (i = 0; i < 15; i++) { c = (lo + hi) / 2; r = this.under(dx, du, c); if (r[0] > full) lo = c; else hi = c; }
      if (r[2] > r[1]) { var m = (r[1] + r[2]) / 2; this.long = max(12, (r[2] - r[1]) / 2); this.mid = [dx * c + du * m, du * c - dx * m]; }
      this.deep = clamp(full / (2 * this.long), 8, 260);
    },
    ripple: function (q) { var h = 0; for (var i = 0; i < MODES; i++) h += this.wave[i] * cos((i + 2) * Math.PI * q); return h; },
    // how far under the surface a place is, and how far along it
    depth: function (x, u) {
      var X = x - this.mid[0], U = u - this.mid[1], d = X * sin(this.a) + U * cos(this.a), t = X * cos(this.a) - U * sin(this.a);
      return [d + this.ripple(clamp((t / this.long + 1) / 2, 0, 1)), t];
    },
    splash: function (t, push) { var q = clamp((t / this.long + 1) / 2, 0, 1); for (var i = 0; i < MODES; i++) this.waveV[i] += push * cos((i + 2) * Math.PI * q) * (1 - i * 0.1); },
    // a finger through the plastic: it carries what is near it along, or, with no movement, knocks it away
    push: function (x, u, dx, du, r) {
      var me = this, tap = !dx && !du; this.still = this.calm = 0;
      this.body.forEach(function (b) {
        var X = b.x - x, U = b.u - u, d = hyp(X, U), k; if (d > r || b.late > 0) return; k = 1 - d / r;
        if (tap) { d = max(4, d); b.vx += X / d * 420 * k; b.vy += U / d * 420 * k; b.w += (me.rnd() - 0.5) * 26 * k; }
        else { b.vx += (dx - b.vx) * k * 0.6; b.vy += (du - b.vy) * k * 0.6; b.w += dx * (U < 0 ? 1 : -1) * 0.012 * k; }
      });
      if (this.wet) { var z = this.depth(x, u); if (z[0] > -30) { this.splash(z[1], tap ? 46 : clamp(du * -0.05, -12, 12)); this.av = clamp(this.av + (tap ? (x < 0 ? -1.2 : 1.2) : -dx * 0.0012), -8, 8); } }
    },
    slosh: function (h) {
      var x = this.mid[0] + sin(this.a) * this.deep * 0.4, u = this.mid[1] + cos(this.a) * this.deep * 0.4, g = this.feel(x, u), mag = hyp(g[0], g[1]), k = Math.PI / (2 * this.long), thick = this.k.thick, i, n, w;
      var off = turn(Math.atan2(g[0], g[1]) - this.a), rate = mag * k * Math.tanh(k * 2 * this.deep);
      this.av += (rate * sin(off) * (abs(off) > 1.57 ? 1.4 : 1) - this.av * 2.9 * thick + this.al * 0.35) * h; this.av = clamp(this.av, -26, 26); this.a += this.av * h;
      var stir = this.av * this.av * this.long * 0.05;
      for (i = 0; i < MODES; i++) {
        n = i + 2; w = mag * k * n;
        this.waveV[i] += (-w * this.wave[i] - this.waveV[i] * (1.5 + n * 0.75) * thick + (i === 1 ? this.av * abs(this.av) * this.long * 0.06 : i === 0 ? stir * sin(off) : 0)) * h;
        this.wave[i] += this.waveV[i] * h; this.wave[i] = clamp(this.wave[i], -22 / n, 22 / n);
      }
      // sauce has no hold on the bag: turn the bag and it is left behind, going round inside
      this.eddy += (-this.al - this.eddy * 1.5 * thick) * h; this.eddy = clamp(this.eddy, -9, 9);
      // rough handling breaks into small whirls that carry things about and die away
      this.t += h; this.mix += (min(420, (this.warm || 0) + abs(this.av) * this.long * 0.3 + abs(this.eddy) * 14 + this.stream * 420) - this.mix) * (1 - exp(-(this.stream ? 12 : 1.5) * h)); 
    },
    flow: function (x, u) {   // which way the sauce is going there, in the bag's frame
      var z = clamp(this.depth(x, u)[0], 0, this.deep * 1.4), c = cos(this.a), n = sin(this.a), X = x - this.mid[0], U = u - this.mid[1], t = X * c - U * n, L = this.long, q = clamp(t / L, -1, 1);
      var along = this.av * L * L * (1 - q * q) / (2 * this.deep), down = -this.av * L * q * max(0, 1 - z / this.deep);   // the rocking, with nothing made or lost
      var cx = this.mid[0] + n * this.deep * 0.5, cu = this.mid[1] + c * this.deep * 0.5, ex = x - cx, eu = u - cu, e = this.eddy * max(0, 1 - hyp(ex / (L * 1.15), eu / (this.deep * 0.75 + 10)));
      var vx = along * c + down * n - e * eu, vy = -along * n + down * c + e * ex;
      if (this.mix > 1) {
        var k = 0.052, t1 = this.t * 1.9, t2 = this.t * 1.3, M = this.mix, k2 = k * 1.75, a1 = k * x + sin(t2) * 2, b1 = k * u + t1, a2 = k2 * x - t1 * 1.4, b2 = k2 * u + cos(t1) * 2;
        vx += M * (sin(a1) * cos(b1) + 0.7 * sin(a2) * cos(b2)); vy -= M * (cos(a1) * sin(b1) + 0.7 * cos(a2) * sin(b2));
      }
      if (this.drain) { var gx = this.drain[0] - x, gu = this.drain[1] - u, far = max(14, hyp(gx, gu)), pull = 3800 / far; vx += gx / far * pull; vy += gu / far * pull; }
      return [vx, vy];
    },

    /* ---------- what is in it ---------- */
    force: function (b, h) {
      var g = this.feel(b.x, b.u), gx = g[0], gy = g[1], k;
      gx += 2 * this.om * b.vy; gy -= 2 * this.om * b.vx;   // and it curves as the bag turns under it
      if (this.wet && !this.dry0) {
        var z = this.depth(b.x, b.u), in_ = clamp((z[0] + b.r * 0.6) / (b.r * 1.2), 0, 1);
        if (in_ > 0) {
          if (!b.in && in_ > 0.5) { this.splash(z[1], clamp(hyp(b.vx, b.vy) * 0.05, 0, 22) * min(1, b.r / 10)); b.in = 1; }
          var lift = b.lift * in_; gx -= gx * lift; gy -= gy * lift;
          if (b.own !== undefined) {   // settles to where it belongs
            k = clamp((b.own * this.deep * 1.06 - z[0]) * 2.2, -70, 70) * in_; gx += sin(this.a) * k * 3; gy += cos(this.a) * k * 3;
          }
          var f = this.flow(b.x, b.u); k = 1 - exp(-b.drag * in_ * h); b.vx += (f[0] - b.vx) * k; b.vy += (f[1] - b.vy) * k;
          b.w += (this.eddy * 0.8 + this.av * (b.draw === "ice" ? 0.5 : 0.9) - b.w) * (1 - exp(-4 * h));
        } else b.in = 0;
      }
      b.vx += gx * h; b.vy += gy * h;
      var v = hyp(b.vx, b.vy); if (v > 2600) { b.vx *= 2600 / v; b.vy *= 2600 / v; }
      b.x += b.vx * h; b.u += b.vy * h; b.a += b.w * h;
    },
    // dry things lie on each other: they are moved apart, and how far they were moved is their new speed, so a heap holds still
    lie: function (b, o, rx, ru, sx, su, nx, nu, deep) {
      var tx = -nu, tu = nx, rn = rx * nu - ru * nx, rt = rx * tu - ru * tx, sn = 0, st = 0, k = b.im + b.ii * rn * rn, kt = b.im + b.ii * rt * rt, j, t, q, slid;
      if (o) { sn = sx * nu - su * nx; st = sx * tu - su * tx; k += o.im + o.ii * sn * sn; kt += o.im + o.ii * st * st; }
      j = deep * 0.8 / k; b.x += nx * j * b.im; b.u += nu * j * b.im; b.a += rn * j * b.ii;
      if (o) { o.x -= nx * j * o.im; o.u -= nu * j * o.im; o.a -= sn * j * o.ii; }
      slid = (b.x - b.x0) * tx + (b.u - b.u0) * tu + (b.a - b.a0) * rt - (o ? (o.x - o.x0) * tx + (o.u - o.u0) * tu + (o.a - o.a0) * st : 0);
      q = o ? b.rub : b.rub * 0.35; t = clamp(-slid / kt, -q * j, q * j);   // plastic is slippery
      b.x += tx * t * b.im; b.u += tu * t * b.im; b.a += rt * t * b.ii;
      if (o) { o.x -= tx * t * o.im; o.u -= tu * t * o.im; o.a -= st * t * o.ii; }
    },
    // a push at a point of one thing, or between two
    hit: function (b, o, rx, ru, sx, su, nx, nu, deep) {
      if (!this.wet) { this.lie(b, o, rx, ru, sx, su, nx, nu, deep); return; }
      var bx = b.vx - b.w * ru, bu = b.vy + b.w * rx, ox = 0, ou = 0, k, kt, rn, rt, sn, st, tx = -nu, tu = nx, v, j, t, rub, hop;
      if (o) { ox = o.vx - o.w * su; ou = o.vy + o.w * sx; }
      rn = rx * nu - ru * nx; rt = rx * tu - ru * tx; k = b.im + b.ii * rn * rn; kt = b.im + b.ii * rt * rt;
      if (o) { sn = sx * nu - su * nx; st = sx * tu - su * tx; k += o.im + o.ii * sn * sn; kt += o.im + o.ii * st * st; }
      v = (bx - ox) * nx + (bu - ou) * nu; hop = b.hop === undefined ? 0.1 : b.hop; rub = b.rub || 0.25;
      if (v < 0) {
        j = -(1 + (v < -130 ? hop : 0)) * v / k; t = clamp(-((bx - ox) * tx + (bu - ou) * tu) / kt, -rub * j, rub * j);
        var jx = nx * j + tx * t, ju = nu * j + tu * t;
        b.vx += jx * b.im; b.vy += ju * b.im; b.w += (rx * ju - ru * jx) * b.ii;
        if (o) { o.vx -= jx * o.im; o.vy -= ju * o.im; o.w -= (sx * ju - su * jx) * o.ii; }
      }
      k = b.im + (o ? o.im : 0); v = max(0, deep - 0.25) * 0.45 / k;
      b.x += nx * v * b.im; b.u += nu * v * b.im; if (o) { o.x -= nx * v * o.im; o.u -= nu * v * o.im; }
    },
    walls: function (b, sh) {
      for (var i = 0, c = cos(b.a), n = sin(b.a); i < b.d.length; i++) {
        var d = b.d[i], rx = d[0] * c - d[1] * n, ru = d[0] * n + d[1] * c, r = d[2], x = b.x + rx, u = b.u + ru, side = x < 0 ? -1 : 1, w, k, l, gap;
        if (u + r > sh.floor) this.hit(b, null, rx, ru + r, 0, 0, 0, -1, u + r - sh.floor);
        w = sh.half(clamp(u, sh.top, sh.floor)); k = u > sh.top && u < sh.floor ? (sh.half(min(sh.floor, u + 3)) - sh.half(max(sh.top, u - 3))) / 6 : 0;
        l = hyp(1, k); gap = (w - abs(x)) / l - r;
        if (gap < 0) this.hit(b, null, rx + side * r / l, ru - k * r / l, 0, 0, -side / l, k / l, min(14, -gap));
      }
    },
    pairs: function () {
      var v = this.body, n = v.length, i, j, a, b, p, q, ca, sa, cb, sb;
      for (i = 0; i < n; i++) {
        a = v[i]; if (a.late > 0 || a.out) continue; ca = cos(a.a); sa = sin(a.a);
        for (j = i + 1; j < n; j++) {
          b = v[j]; if (b.late > 0 || b.out || a.back !== b.back || !this.wet && a.vy > 500 && b.vy > 500) continue;
          var X = a.x - b.x, U = a.u - b.u, R = a.r + b.r; if (X > R || X < -R || U > R || U < -R || X * X + U * U > R * R) continue;
          cb = cos(b.a); sb = sin(b.a);
          for (p = 0; p < a.d.length; p++) for (q = 0; q < b.d.length; q++) {
            var d = a.d[p], e = b.d[q], ax = d[0] * ca - d[1] * sa, au = d[0] * sa + d[1] * ca, bx = e[0] * cb - e[1] * sb, bu = e[0] * sb + e[1] * cb;
            X = a.x + ax - b.x - bx; U = a.u + au - b.u - bu; R = d[2] + e[2]; var l = X * X + U * U; if (l >= R * R) continue;
            l = Math.sqrt(l) || 0.01; X /= l; U /= l; this.hit(a, b, ax - X * d[2], au - U * d[2], bx + X * e[2], bu + U * e[2], X, U, R - l);
          }
        }
      }
    },

    place: function (sh) {   // somewhere to start from: spread through the sauce, or stacked up from the floor
      var v = this.body, r = this.rnd, me = this, u = sh.floor, x = 0, row = 0; this.put = true; this.surface(sh);
      v.forEach(function (b) {
        b.vx = b.vy = b.w = 0; b.late = 0; b.out = false; b.in = 1;
        if (me.wet) { b.u = clamp(sh.level + (b.lift > 1.05 ? 4 + r() * 30 : (0.08 + 0.84 * (b.own === undefined ? r() : b.own)) * (sh.floor - sh.level)), sh.level, sh.floor - b.r); b.x = (r() * 2 - 1) * max(0, sh.half(b.u) - b.r - 2); }
        else {
          var w = sh.half(sh.floor) - 2; if (!row || x + b.r * 2 > w) { x = -w + r() * 5; u -= row; row = 0; }
          b.x = x + b.r; x += b.r * 1.94; row = max(row, b.r * (b.d.length > 1 ? 1.35 : 1.8)); b.u = u - b.r * 0.8;
        }
      });
    },
    settle: function (sh, m) {
      this.was = null; this.ride(m || {x: 0, y: 0, a: 0, px: 0, pu: 0, s: 1}, 0); this.a = Math.atan2(this.gx, this.gy); this.av = this.eddy = this.stream = 0; this.left = 0;
      for (var i = 0; i < MODES; i++) this.wave[i] = this.waveV[i] = 0;
      this.place(sh); this.mix = 0; this.calm = 0; var g = this.gx, n = this.wet ? 60 : 420; for (i = 0; i < n; i++) { if (!this.wet) { this.gx = g + (i < n * 0.55 ? G * 0.75 * sin(i * 0.11) : 0); this.calm = i < n * 0.7 ? 0 : 1; } this.tick(sh, 1 / 180); } this.gx = g; this.calm = 2;
      this.body.forEach(function (b) { b.vx = b.vy = b.w = 0; }); this.av = 0; this.still = 1;
    },
    pour: function (sh) {   // the bag is empty and the shop fills it
      var me = this, n = this.body.length, r = this.rnd; this.settle(sh); this.left = this.span = this.wet ? 1.15 : 0.95; this.still = 0;
      this.body.forEach(function (b, i) {
        b.late = 0.04 + (me.wet ? 0.95 : 0.75) * i / n; b.x = (r() - 0.5) * min(60, sh.half(sh.top) * (me.wet ? 0.3 : 0.9)); b.u = sh.top - 46 - b.r; b.vx = (r() - 0.5) * 40; b.vy = 700; b.w = (r() - 0.5) * 9; b.in = 0;
      });
    },
    tick: function (sh, h) {
      var v = this.body, i, j, b, q;
      if (this.wet && !this.dry0) this.slosh(h);
      for (i = 0; i < v.length; i++) { b = v[i]; b.x0 = b.x; b.u0 = b.u; b.a0 = b.a; if (b.late > 0) b.late -= h; if (b.late <= 0 && !b.out) this.force(b, h); }
      for (j = this.wet ? 1 : 3; j--;) { this.pairs(); for (i = 0; i < v.length; i++) { b = v[i]; if (b.late <= 0 && !b.out) this.walls(b, sh); } }
      if (this.wet) return;
      q = exp(-h * (0.6 + 9 * clamp(this.calm - 0.4, 0, 1)));
      for (i = 0; i < v.length; i++) {
        b = v[i]; if (b.late > 0) continue;
        var x = (b.x - b.x0) / h, u = (b.u - b.u0) / h, w = (b.a - b.a0) / h, was = hyp(b.vx, b.vy) * 1.02 + 30, now = hyp(x, u);
        if (now > was) { x *= was / now; u *= was / now; }   // being moved apart never throws a thing
        b.vx = x * q; b.vy = u * q; b.w = clamp(w, -40, 40) * q;
      }
    },
    step: function (sh, m, dt) {
      if (!this.put) this.settle(sh, m);
      if (!(dt > 0)) { this.ride(m, 0); if (this.wet) this.surface(this.filling(sh)); return; }
      dt = min(dt, 1 / 20); this.ride(m, dt);
      if (this.left > 0) { this.left = max(0, this.left - dt); this.stream = this.wet ? clamp(this.left / 0.12, 0, 1) : 0; if (this.wet) this.splash((this.rnd() - 0.5) * 20, 9 * this.stream); } else this.stream = 0;
      var f = this.filling(sh), n = Math.ceil(dt / H), i, fast = 0, v = this.body, k;
      if (this.wet) { if (this.lv !== undefined) { k = clamp((f.level - this.lv) / dt, -300, 300); this.waveV[0] += k * dt * 0.5; } this.lv = f.level; this.surface(f); }
      // once the bag is still and everything has had time to land, dry things stay where they are
      var w = this.was; this.calm = !this.left && abs(w.ax) + abs(w.ay) + abs(w.al) * 60 + abs(w.om) * 900 < 60 ? this.calm + dt : 0;
      if (this.wet || this.calm < 1.6) for (i = 0; i < n; i++) this.tick(f, dt / n); else v.forEach(function (b) { b.vx = b.vy = b.w = 0; });
      if (this.wet) this.surface(f);
      for (i = 0; i < v.length; i++) if (!v[i].out) fast = max(fast, abs(v[i].vx) + abs(v[i].vy));
      for (i = 0; i < MODES; i++) fast = max(fast, abs(this.waveV[i]) * 2);
      this.still = fast < 9 && abs(this.av) < 0.03 && !this.left ? this.still + dt : 0;
    },
    awake: function () { return this.still < 0.4; },
    filling: function (sh) { return this.left > 0 && this.wet ? {half: sh.half, top: sh.top, floor: sh.floor, level: sh.level, full: (sh.full === undefined ? 1 : sh.full) * max(0.03, 1 - this.left / this.span)} : sh; },

    /* ---------- drawing. at(x, u) is that place in the picture; s its scale. The picture is already cut to the bag. */
    draw: function (c, at, s) {
      var me = this, k = this.k, i, p, v = this.body;
      if (k.rice) {
        var loose = function (b) { return hyp(b.vx, b.vy) > 260; };
        c.fillStyle = "#F4EEDC"; c.beginPath(); v.forEach(function (b) { if (b.late > 0 || loose(b)) return; p = at(b.x, b.u); c.moveTo(p[0] + b.s * 1.3 * s, p[1]); c.arc(p[0], p[1], b.s * 1.3 * s, 0, TAU); }); c.fill();
        v.forEach(function (b) {
          if (b.late > 0) return; p = at(b.x, b.u); var far = loose(b), o, q; c.fillStyle = far ? "#E9DEC0" : "#DCD0B0";
          for (i = 0; i < (far ? 6 : 2); i++) { o = far ? 2 + i * 1.5 : b.g[2 + i]; q = b.a + i * 2.2; c.beginPath(); c.ellipse(p[0] + o * cos(q) * s, p[1] + (o * sin(q) + (i % 2 ? 4 : -3)) * s, 4 * s, 1.8 * s, b.a + b.g[i % 2] + i, 0, TAU); c.fill(); }
        }); return;
      }
      if (this.wet && !this.dry0) {
        var dx = sin(this.a), du = cos(this.a), L = this.long, n = 30, top = [], m = this.mid;
        for (i = 0; i <= n; i++) { var q = i / n, t = (q * 2 - 1) * (L + 12), h = this.ripple(clamp((t / L + 1) / 2, 0, 1)); top.push(at(m[0] + du * t - dx * h, m[1] - dx * t - du * h)); }
        top.unshift(at(m[0] - du * 500, m[1] + dx * 500)); top.push(at(m[0] + du * 500, m[1] - dx * 500));
        v.forEach(function (b) { if (b.back && me.depth(b.x, b.u)[0] < 0) me.thing(c, b, at, s, 0.6); });
        if (this.stream > 0.01) { p = at(0, -90); var e = at(m[0] * 0.2, m[1] + 6), w = (7 + 4 * this.stream) * s; c.fillStyle = k.mid; c.beginPath(); c.moveTo(p[0] - w, p[1]); c.lineTo(p[0] + w, p[1]); c.quadraticCurveTo(e[0] + w * 0.5, lerp(p[1], e[1], 0.5), e[0] + w * 0.75, e[1]); c.lineTo(e[0] - w * 0.75, e[1]); c.quadraticCurveTo(e[0] - w * 0.5, lerp(p[1], e[1], 0.5), p[0] - w, p[1]); c.fill(); }
        var a0 = at(m[0], m[1]), a1 = at(m[0] + dx * 156, m[1] + du * 156), f = c.createLinearGradient(a0[0], a0[1], a1[0], a1[1]);
        f.addColorStop(0, k.top); f.addColorStop(0.35, k.mid); f.addColorStop(1, k.low);
        c.beginPath(); top.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
        p = at(m[0] + du * 500 + dx * 700, m[1] - dx * 500 + du * 700); c.lineTo(p[0], p[1]); p = at(m[0] - du * 500 + dx * 700, m[1] + dx * 500 + du * 700); c.lineTo(p[0], p[1]); c.closePath();
        c.fillStyle = f; c.fill();
        v.forEach(function (b) { if (b.back) me.thing(c, b, at, s, b.draw === "ice" ? 0.5 : 0.42); });   // further in, the sauce dims them
        c.beginPath(); top.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.strokeStyle = k.film; c.lineWidth = 5 * s; c.lineJoin = c.lineCap = "round"; c.stroke();
        v.forEach(function (b) { if (!b.back) me.thing(c, b, at, s, 1); });
      } else v.forEach(function (b) { me.thing(c, b, at, s, 1); });
    },
    thing: function (c, b, at, s, show) {
      if (b.late > 0 || b.out) return;
      var p = at(b.x, b.u), q = at(b.x, b.u + 10), z = b.s * s, i;
      c.save(); c.translate(p[0], p[1]); c.rotate(b.a + Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2); c.globalAlpha *= show; c.fillStyle = b.col; c.beginPath();
      if (b.draw === "chili") { c.ellipse(0, 0, 8.5 * s, 3.9 * s, 0, 0, TAU); c.fill(); c.strokeStyle = "rgba(255,255,255,.28)"; c.lineWidth = 1.2 * s; c.lineCap = "round"; c.beginPath(); c.moveTo(-5 * s, -1.3 * s); c.lineTo(3 * s, -1.6 * s); c.stroke(); }
      else if (b.draw === "leaf") { c.moveTo(-9 * s, 0); c.quadraticCurveTo(0, -6.5 * s, 9 * s, 0); c.quadraticCurveTo(0, 6.5 * s, -9 * s, 0); c.fill(); }
      else if (b.draw === "dot") { c.arc(0, 0, z, 0, TAU); c.fill(); }
      else if (b.draw === "bubble") { c.arc(0, 0, z, 0, TAU); c.strokeStyle = "rgba(255,235,210,.5)"; c.lineWidth = 1.2 * s; c.stroke(); }
      else if (b.draw === "ice") {
        var r = z * 0.96, o = z * 0.42; c.moveTo(-r + o, -r); c.arcTo(r, -r, r, r, o); c.arcTo(r, r, -r, r, o); c.arcTo(-r, r, -r, -r, o); c.arcTo(-r, -r, r, -r, o); c.closePath();
        c.fillStyle = "rgba(255,255,255,.58)"; c.fill(); c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 1.4 * s; c.stroke();
        c.beginPath(); c.moveTo(-r * 0.5, -r * 0.45); c.lineTo(r * 0.1, -r * 0.62); c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = 2 * s; c.stroke();
      } else if (b.draw === "mango") {
        z = b.s * s; c.ellipse(0, 0, 37 * z, 25.5 * z, 0, 0, TAU); c.fill(); c.fillStyle = "rgba(255,255,255,.2)"; c.beginPath(); c.ellipse(6 * z, -9 * z, 20 * z, 8 * z, 0.1, 0, TAU); c.fill();
        c.fillStyle = "#7BAA3A"; c.beginPath(); c.ellipse(-34 * z, -2 * z, 5.5 * z, 4 * z, 0, 0, TAU); c.fill();
      } else if (b.draw === "chip") { for (i = 0; i < b.pts.length; i++) c.lineTo(b.pts[i][0] * s, b.pts[i][1] * s); c.closePath(); c.fill(); c.strokeStyle = "rgba(140,84,26,.3)"; c.lineWidth = 1.2 * s; c.stroke(); }
      c.restore();
    }
  };
  window.KNOTS_STUFF = Stuff;
})();
