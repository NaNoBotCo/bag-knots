/* motion.js: the two scenes you work with your finger, drawn on a canvas: the
   balloon bag you undo and do up again (Tie), and the opening (Hero). hands.js
   puts them in the page. No libraries. */
(function () {
  "use strict";
  var TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, exp = Math.exp;
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(t, a, b) { return max(a, min(b, t)); }
  function ease(t) { return 0.5 - 0.5 * cos(Math.PI * clamp(t, 0, 1)); }
  function V(x, y) { return {x: x, y: y}; }
  function add(a, b, k) { if (k === undefined) k = 1; return V(a.x + b.x * k, a.y + b.y * k); }
  function sub(a, b) { return V(a.x - b.x, a.y - b.y); }
  function mul(a, k) { return V(a.x * k, a.y * k); }
  function len(a) { return Math.hypot(a.x, a.y); }
  function near(a, b, d) { return len(sub(a, b)) < d; }
  function rgb(r, g, b, a) { return "rgba(" + r + "," + g + "," + b + "," + (a === undefined ? 1 : clamp(a, 0, 1)) + ")"; }
  function copy(s) { return {g: s.g, air: s.air, turn: s.turn, wraps: s.wraps, lock: s.lock}; }
  function mix(a, b, t) { var o = {}; for (var k in a) o[k] = lerp(a[k], b[k], t); return o; }
  function spring(x, v, to, k, c, dt) { var n = v + ((to - x) * k - v * c) * dt; return [x + n * dt, n]; }

  /* ---------- pen ---------- */
  function trace(c, v, closed) { c.beginPath(); c.moveTo(v[0].x, v[0].y); for (var i = 1; i < v.length; i++) c.lineTo(v[i].x, v[i].y); if (closed) c.closePath(); }
  function fill(c, v, col) { trace(c, v, true); c.fillStyle = col; c.fill(); }
  function line(c, v, col, w, closed) { if (v.length < 2) return; trace(c, v, closed); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.stroke(); }
  // a soft-edged line: the same line at several widths, each faint
  function soft(c, v, r, g, b, a, w, blur) { for (var i = 0; i < 6; i++) line(c, v, rgb(r, g, b, a / 6 * 1.15), max(1, w + blur * (1 - i / 2.5))); }
  function arc(cx, cy, rx, ry, a0, a1, n) { var v = []; for (var i = 0; i <= n; i++) { var a = lerp(a0, a1, i / n); v.push(V(cx + rx * cos(a), cy + ry * sin(a))); } return v; }
  function oval(cx, cy, rx, ry) { return arc(cx, cy, rx, ry, 0, TAU * 31 / 32, 31); }
  function glow(c, x, y, rx, ry, blur, r, g, b, a) {   // a blurred ellipse
    var X = rx + blur, Y = ry + blur, f = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    [0, 0.35, 0.6, 0.8, 0.92, 1].forEach(function (q) { f.addColorStop(q, rgb(r, g, b, a * (1 - ease(clamp((q - 0.25) / 0.75, 0, 1))))); });
    c.save(); c.translate(x, y); c.scale(X, Y); c.fillStyle = f; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
  }

  /* ---------- the curry bag both scenes share ----------
     Unscaled it is 480 x 400, its middle at x 240 and the tip of its mouth at y 30.
     The band: wound on the neck, then its last loop goes over the mouth and lies
     across the other turns. That loop is the lock. Curry turns late, and its
     amount never changes. */
  var CX = 240, TOP = 30, FULL = 168;
  var BAND = "rgb(224,122,31)", BANDD = "rgb(184,91,16)", LOOP = "rgb(246,160,68)", EDGE = rgb(70, 76, 84, 0.59);
  var SKIN = "rgb(232,180,140)", SKIND = "rgb(196,138,98)", NAIL = "rgb(248,218,200)";

  function tight(s) { return clamp(s.turn / 3, 0, 1); }
  function wTied(u, s) {
    var neck = 19 - 4 * tight(s);
    if (u < 38) return neck + (38 - u) * 1.65;
    if (u < 88) return neck;
    if (u < 150) return neck + (200 - neck + 14 * s.air) * ease((u - 88) / 62);
    return 200 + 14 * s.air * cos(min(1, (u - 150) / 170) * Math.PI / 2);
  }
  function wAt(u, s) { return lerp(150 + 50 * min(1, u / 290), wTied(u, s), ease(s.g)); }
  function ringU(i) { return 82 - i * 7.2; }
  function volume(u0, s) { var v = 0, w; for (var u = 322; u >= u0; u -= 4) { w = wAt(u, s); v += w * w * 4; } return v; }
  var AMOUNT = volume(FULL, {g: 0, air: 0, turn: 0, wraps: 0, lock: 0});
  function level(s) {   // a wider bag has a lower surface
    var v = 0, w, n;
    for (var u = 322; u >= 90; u -= 4) { w = wAt(u, s); n = v + w * w * 4; if (n >= AMOUNT) return u + 4 - 4 * (AMOUNT - v) / (n - v); v = n; }
    return 90;
  }

  function Sack() {
    var seed = 77, rnd = function () { seed = (seed * 16645 + 10139) % 65536; return seed / 65536; };
    var cols = [[179, 18, 31], [46, 125, 50], [244, 227, 181]];
    this.lean = this.leanV = this.slosh = this.sloshV = this.squash = this.squashV = this.t = this.hung = this.rise = 0;
    this.band = "tied"; this.loop = V(CX, TOP + 66); this.coil = V(CX, TOP + 72); this.slack = 0; this.snap = 1;
    this.angle = this.omega = this.curryA = this.curryW = 0; this.bits = [];
    for (var j = 0; j < 46; j++) this.bits.push({a: rnd() * TAU, u: rnd(), d: 0.72 + rnd() * 0.22, r: 2.5 + rnd() * 2.6, kind: j % 3, col: cols[j % 3], rot: (rnd() - 0.5) * 2.4});
  }
  Sack.prototype = {
    // a point of the bag: offset from the middle, height u. Standing, its foot stays and the top leans; hanging, the top stays and the foot swings.
    pt: function (dx, u, s) {
      var k = 1 + this.squash * 0.10 * clamp(u / 200, 0, 1), up = clamp((324 - u) / 324, 0, 1);
      var sway = this.lean * lerp(up * up, -(1 - up), this.hung), y = TOP + 324 - (324 - u) * (1 - this.squash * 0.06) - this.rise;
      return V(CX + dx * k + sway, y - 8 * tight(s) * this.hung * clamp((u - 40) / 48, 0, 1));
    },
    step: function (leanTo, turned, dt) {   // the bag swings, and the curry answers late
      var before = this.leanV, q;
      this.t += dt; this.omega = (turned - this.angle) / max(0.001, dt); this.angle = turned;
      this.curryW += (this.omega - this.curryW) * (1 - exp(-2.6 * dt)); this.curryA += this.curryW * dt;
      q = spring(this.lean, this.leanV, leanTo, 120, 7, dt); this.lean = clamp(q[0], -40, 40); this.leanV = q[1];
      this.sloshV -= (this.leanV - before) * 0.02;
      q = spring(this.slosh, this.sloshV, 0, 46, 1.7, dt); this.slosh = clamp(q[0], -0.7, 0.7); this.sloshV = q[1];
      q = spring(this.squash, this.squashV, 0, 190, 9, dt); this.squash = q[0]; this.squashV = q[1];
    },
    body: function (s) {
      var v = [], u, i, w = wAt(290, s) / 2;
      // it stands on its seam, and the seam's two ends poke out as corners
      var foot = [[w * 0.985, 304], [w + 1, 314], [w + 5, 325], [w - 9, 322], [w * 0.6, 323.5], [0, 324]];
      for (u = 38; u <= 290; u += 4) v.push(this.pt(wAt(u, s) / 2, u, s));
      for (i = 0; i < 6; i++) v.push(this.pt(foot[i][0], foot[i][1], s));
      for (i = 4; i >= 0; i--) v.push(this.pt(-foot[i][0], foot[i][1], s));
      for (u = 290; u >= 38; u -= 4) v.push(this.pt(-wAt(u, s) / 2, u, s));
      return v;
    },
    mouth: function (s) {
      var v = [], u, w0 = wAt(0, s);
      for (u = 40; u >= 0; u -= 4) v.push(this.pt(-wAt(u, s) / 2, u, s));
      if (s.g > 0.5) for (var i = 1; i < 10; i++) v.push(this.pt(-w0 / 2 + w0 * i / 10, (i % 2 ? 6 : 0) * (s.g - 0.5) * 2 * (0.75 + 0.5 * ((i * 7) % 5) / 4), s));   // crumpled, no two waves alike
      for (u = 0; u <= 40; u += 4) v.push(this.pt(wAt(u, s) / 2, u, s));
      return v;
    },
    contents: function (c, s, outline) {
      var me = this, lv = level(s), half = wAt(lv, s) / 2, climb = clamp(this.curryW * this.curryW * 0.22, 0, 30), v = [], i;
      c.save(); trace(c, outline, true); c.clip();
      for (i = 0; i <= 24; i++) {
        var x = -140 + 280 * i / 24, q = clamp(x / half, -1, 1), p = this.pt(x, lv, s);
        var wave = this.slosh * 0.30 * x + 2.4 * sin(x * 0.045 + this.t * 2.2) * (0.2 + min(1.6, abs(this.sloshV) * 1.6));
        v.push(V(p.x, p.y + wave - climb * (q * q - 0.5)));
      }
      var y0 = this.pt(0, lv, s).y, f = c.createLinearGradient(0, y0, 0, y0 + 156);
      f.addColorStop(0, "rgb(236,116,44)"); f.addColorStop(0.35, "rgb(224,96,31)"); f.addColorStop(1, "rgb(186,66,16)");
      fill(c, v.concat([V(CX + 190, 420), V(CX - 190, 420)]), f);
      line(c, v, rgb(255, 214, 150, 0.745), 5);
      this.bits.forEach(function (b) {
        var a = b.a + me.curryA, n = cos(a);
        if (n <= 0.05) return;   // the curry hides what is at the back
        var u = lv + 16 + b.u * (306 - lv), q = sin(a) * b.d, p = me.pt(q * wAt(u, s) / 2, u, s);
        var y = p.y + me.slosh * 22 * q * (1 - b.u) - climb * (q * q - 0.5) * (1 - b.u);
        c.fillStyle = rgb(b.col[0], b.col[1], b.col[2], min(1, n * 2.4)); c.beginPath();
        if (b.kind === 0) { c.save(); c.translate(p.x, y); c.scale(0.3 + 0.7 * n, 1); c.rotate(b.rot); c.ellipse(0, 0, 9, 4, 0, 0, TAU); c.restore(); }
        else c.ellipse(p.x, y, b.r * (0.4 + 0.6 * n), b.r, 0, 0, TAU);
        c.fill();
      });
      soft(c, outline, 90, 24, 10, 0.275, 20, 16);
      c.restore();
    },
    // the folds of the plastic: straight down the body, wound up in the neck
    folds: function (c, s, front) {
      if (s.g < 0.05) return;
      var me = this, wound = min(2.3, s.turn * 0.8) * TAU, a = min(1, s.g), run = [], shade = 0;
      function flush() { line(c, run, rgb(70, 76, 84, (front ? 0.49 : 0.157) * a * shade), front ? 1.5 : 1.2); run = []; shade = 0; }
      for (var k = 0; k < 6; k++) {
        for (var u = 26; u < 288; u += u < 96 ? 1.5 : 9) {
          var g = TAU * k / 6 + 0.4 + me.angle + wound * (ease((u - 26) / 66) - 1), q = cos(g);
          if ((q > 0) === front && (u < 150 || k % 3 === 0)) { run.push(me.pt(sin(g) * (wAt(u, s) / 2 - 0.5), u, s)); shade = max(shade, u < 100 ? 0.9 : abs(q) * 0.6); } else flush();
        }
        flush();
      }
    },
    rings: function (c, s, front) {
      var n = Math.ceil(s.wraps - 1e-6), L = this.band === "slack" ? this.slack : 0;
      var wide = L > 0 ? clamp((TOP + 78 - this.coil.y) / 60, 0, 1) : 0;   // over the mouth the turns have to open wide
      for (var i = 0; i < n; i++) {
        var frac = clamp(s.wraps - i, 0, 1), o = this.pt(0, ringU(i), s), rx = wAt(ringU(i), s) / 2 + 2.6, ry = 3.4, tilt = 0, odd = i % 2;
        if (L > 0) {   // nothing holds them now: they open out, each its own way
          rx = lerp(rx, 21 + 5 * (i % 3) + 19 * wide, L); ry = lerp(ry, 7 + 3 * odd, L); tilt = L * (odd ? -0.2 : 0.16) * (1 + i * 0.15);
          o = V(lerp(o.x, this.coil.x + (odd ? 5 : -4), L), lerp(o.y, this.coil.y + (n - 1 - 2 * i) * 4.2 * (1 - 0.4 * wide), L));
        }
        var first = min(1, frac * 2), rest = max(0, frac * 2 - 1), v = front ? (rest > 0 ? arc(0, 0, rx, ry, Math.PI, Math.PI * (1 - rest), 12) : null) : arc(0, 0, rx, ry, 0, -Math.PI * first, 12);
        if (!v) continue;
        c.save(); c.translate(o.x, o.y); c.rotate(tilt); line(c, v, front ? BAND : BANDD, 4.5); line(c, v, rgb(120, 52, 6, 0.35), 0.8); c.restore();
      }
    },
    // tying: where the last loop is while it goes over the mouth: height and half-width
    loopAt: function (s) {
      var ut = ringU(max(0, Math.ceil(s.wraps - 1e-6) - 1)), tipR = wAt(0, s) / 2 + 7, neckR = wAt(ut - 9, s) / 2 + 3, e;
      if (s.lock < 0.5) { e = ease(s.lock / 0.5); return [lerp(ut, -12, e), lerp(wAt(ut, s) / 2 + 3, tipR, e)]; }
      e = ease((s.lock - 0.5) / 0.5); return [lerp(-12, ut - 9, e), lerp(tipR, neckR, e)];
    },
    cross: function (c, a, b, w) { line(c, [a, b], "rgb(154,74,10)", w + 1.8); line(c, [a, b], LOOP, w); },
    lockLoop: function (c, s, front) {
      if (this.band !== "wind" && this.band !== "tied" || s.lock <= 0.001 || s.wraps < 0.5) return;
      var ut = ringU(Math.ceil(s.wraps - 1e-6) - 1), l = this.loopAt(s), rx = l[1], o = this.pt(0, l[0], s), n = wAt(ut, s) / 2 + 2.6;
      var thin = 4.4 - clamp((rx - 10) / 40, 0, 1) * 1.6, down = ease(clamp(s.lock * 4 - 3, 0, 1));   // stretched, it thins
      if (!front) { line(c, arc(o.x, o.y, rx, 4, Math.PI, TAU, 12), BANDD, thin); return; }
      if (down < 1) { var col = rgb(224, 122, 31, 1 - down); line(c, [this.pt(-n, ut, s), V(o.x - rx * 0.96, o.y)], col, thin); line(c, [this.pt(n, ut, s), V(o.x + rx * 0.96, o.y)], col, thin); }
      line(c, arc(o.x, o.y, rx, 4, 0, Math.PI, 12), BAND, thin);
      if (down > 0) { var a = this.pt(-n, 85, s); this.cross(c, a, add(a, sub(V(o.x + rx, o.y), a), down), 4.6); }   // the one strand that lies across the others
    },
    // untying: that loop, stretched from the neck to the fingers. One strand passes in front of the mouth and one behind.
    freeLoop: function (c, s, front) {
      if (this.band === "loop" || this.band === "slack" && this.snap < 1) {
        var to = this.loop;
        if (this.band === "slack") to = add(to, sub(add(this.coil, V(-30, -2)), to), 1 - Math.pow(1 - this.snap, 3));
        var at = this.pt(clamp((to.x - CX) / 6, -8, 8), front ? 76 : 60, s);
        this.cross(c, at, to, lerp(4.4, 2.6, clamp(len(sub(to, at)) / 130, 0, 1)));
      } else if (this.band === "slack" && front) line(c, oval(this.coil.x - 27, this.coil.y + 3, 17, 9), LOOP, 4, true);
    },
    draw: function (c, s) {
      var out = this.body(s), tip = this.mouth(s), i, k, sh = [];
      this.rings(c, s, false); this.lockLoop(c, s, false); this.freeLoop(c, s, false);
      fill(c, out, rgb(255, 255, 255, 0.47)); this.folds(c, s, false); this.contents(c, s, out); line(c, out, EDGE, 2.2);
      fill(c, tip, rgb(255, 255, 255, 0.51));
      if (s.g > 0.6) for (i = -2; i < 3; i++) line(c, [this.pt(i * 3, 38, s), this.pt(i * wAt(4, s) * 0.21, 7, s)], rgb(70, 76, 84, 0.235), 1.2);   // gathers fan out of the neck
      line(c, tip, EDGE, 2.2); this.folds(c, s, true);
      for (k = 0; k <= 12; k++) sh.push(this.pt(-(wAt(170, s) / 2 - 30) - 14 * sin(Math.PI * k / 12), 178 + 104 * k / 12, s));
      line(c, sh, rgb(255, 255, 255, 0.8), 7); line(c, [this.pt(wAt(200, s) / 2 - 16, 190, s), this.pt(wAt(230, s) / 2 - 14, 226, s)], rgb(255, 255, 255, 0.47), 4);
      this.rings(c, s, true); this.lockLoop(c, s, true); this.freeLoop(c, s, true);
    }
  };

  /* ---------- a hand ---------- */
  function finger(c, at, back, w, nail) {   // its tip, the way back to the hand, its width
    var d = sub(back, at), L = max(1, len(d)), k;
    c.save(); c.translate(at.x, at.y); c.rotate(Math.atan2(d.y, d.x));
    c.beginPath(); c.arc(w / 2, 0, w / 2, Math.PI / 2, Math.PI * 1.5); c.lineTo(L, -w * 0.6); c.lineTo(L, w * 0.6); c.closePath();
    c.fillStyle = SKIN; c.fill(); c.strokeStyle = SKIND; c.lineWidth = 1.6; c.lineJoin = c.lineCap = "round"; c.stroke();
    if (nail) { c.fillStyle = NAIL; c.beginPath(); c.ellipse(w * 0.42, 0, w * 0.26, w * 0.27, 0, 0, TAU); c.fill(); }
    c.lineWidth = 1.2; for (k = 1.7; k < 2; k += 0.25) { c.beginPath(); c.moveTo(w * k, -w * 0.26); c.lineTo(w * k, w * 0.26); c.stroke(); }
    c.restore();
  }
  // the first finger goes behind what it holds, the thumb in front, the arm runs off along way
  function hand(c, at, way, on, front) {
    if (on < 0.02) return;
    c.save(); c.translate(at.x, at.y); c.rotate(way); c.translate((1 - ease(on)) * 420, 0); if (cos(way) < 0) c.scale(1, -1);
    if (!front) finger(c, V(-9, -5), V(92, -24), 22, false);
    else {
      c.fillStyle = SKIN; c.strokeStyle = SKIND; c.lineWidth = 1.6; c.lineJoin = "round";
      c.beginPath(); c.moveTo(64, -36); c.bezierCurveTo(92, -46, 128, -40, 152, -32); c.lineTo(1100, -62); c.lineTo(1100, 62); c.lineTo(152, 32);
      c.bezierCurveTo(130, 50, 92, 58, 72, 44); c.bezierCurveTo(54, 30, 52, -16, 64, -36); c.closePath(); c.fill(); c.stroke();
      for (var j = 0; j < 3; j++) { c.beginPath(); c.ellipse(80 + j * 5, 12 + j * 13, 23, 8.5, 0.12, 0, TAU); c.fill(); c.stroke(); }
      finger(c, V(-5, 9), V(88, 14), 24, true);
    }
    c.restore();
  }

  /* ---------- the balloon tie, worked by hand ----------
     It starts tied. Pinch the strand that lies across the others, pull it out,
     take it over the mouth: the rest goes slack. Lift it off, pull the mouth
     apart. Then tie it again: gather the mouth, hook the band, and swing the
     whole bag round the hand that pinches it, one turn of band for each swing.
     Steps are numbered as in tools/ties.py: 0-4 untie, 5-9 tie. */
  var REST = V(CX + 12, TOP + 68);   // where the crossing strand lies
  var OVER = [V(CX + 112, TOP + 46), V(CX + 101, TOP - 32), V(CX + 9, TOP - 66), V(CX - 58, TOP - 22)];
  var COIL = V(CX, TOP + 72), TABLE = V(404, 366), LEFT = Math.PI + 0.12, SWINGS = 4;
  var DUR = [0, 0.9, 1.4, 1.2, 1.2, 0.02, 1.1, 1.1, 1, 1.3];
  function st(g, air, turn, wraps, lock) { return {g: g, air: air, turn: turn, wraps: wraps, lock: lock}; }
  var S = [st(1, 1, 3, 4, 1), st(1, 1, 3, 4, 1), st(1, 1, 3, 4, 1), st(1, 1, 1, 0, 0), st(0, 0, 0, 0, 0), st(0, 0, 0, 0, 0), st(1, 1, 0, 0, 0), st(1, 1, 0, 0.3, 0), st(1, 1, 3, 4, 0), st(1, 1, 3, 4, 1)];
  function after(n) { return n === 9 ? 1 : n + 1; }
  function bez(v, t) { var q = 1 - t; return add(add(add(mul(v[0], q * q * q), v[1], 3 * q * q * t), v[2], 3 * q * t * t), v[3], t * t * t); }

  function Tie(said) {
    this.W = 480; this.H = 400; this.said = said || function () {};
    this.at = 0; this.goal = -1; this.p = 0; this.auto = 0; this.from = copy(S[0]); this.shown = copy(S[0]);
    this.swap = 0; this.swapTo = 0; this.slide = 0; this.held = false; this.grab = "";
    this.start = this.last = this.ptr = this.off = this.raw = V(0, 0);
    this.over = false; this.coilV = 0; this.orbit = this.spin = this.aim = 0; this.way = 1; this.toward = false;
    this.band = TABLE; this.bandV = V(0, 0); this.bandAt = "neck"; this.idle = 0; this.sack = new Sack();
    this.l = {at: V(CX, TOP + 108), way: LEFT, on: 0, stick: 0, job: ""}; this.r = {at: REST, way: 0, on: 0, stick: 0, job: ""};
    this.cam = this.view();
  }
  Tie.prototype = {
    pinchAt: function () { return this.sack.pt(0, 12, this.shown); },
    view: function () {
      var n = this.at;
      if (n === 7) return {k: 0.5, w: V(CX, TOP + 12 - 60), s: V(240, 180)};
      if (n <= 2 || n >= 8) return {k: 1.5, w: V(CX, 80), s: V(240, 190)};
      return {k: 1, w: V(CX, 200), s: V(240, 200)};
    },
    toScreen: function (p) { return add(this.cam.s, sub(p, this.cam.w), this.cam.k); },
    toWorld: function (p) { return add(this.cam.w, sub(p, this.cam.s), 1 / this.cam.k); },
    // the swing: the bag goes round the fingers that pinch its mouth, out to the right, up, over, and down toward you, where it looks shorter
    squeeze: function () { return 1 - 0.26 * clamp(abs(this.spin) / 6, 0, 1) * Math.pow(cos(this.orbit), 2); },
    swung: function (p) {
      if (this.orbit === 0) return p;
      var o = this.pinchAt(), x = p.x - o.x, y = (p.y - o.y) * this.squeeze(), q = cos(-this.orbit), n = sin(-this.orbit);
      return V(o.x + x * q - y * n, o.y + x * n + y * q);
    },

    elastic: function (c) {   // the band, stretched from the neck to the fingers that hold it
      var s = this.shown, k = this.sack;
      if (k.band !== "wind" || s.wraps < 0.05 || s.lock > 0.001 || this.r.on < 0.5) return;
      var u = ringU(max(0, Math.ceil(s.wraps - 1e-6) - 1)), a = this.swung(k.pt(wAt(u, s) / 2 + 2.6, u, s)), b = this.r.at, w = max(2.6, 4.6 - len(sub(b, a)) / 110);
      line(c, [a, add(b, V(0, -8))], BANDD, w); line(c, [a, add(b, V(0, 8))], BAND, w);
    },
    looseBand: function (c) {
      if (this.bandAt === "neck") return;
      var f = this.bandAt === "table" ? 1 : 0, v = oval(this.band.x, this.band.y, lerp(21, 25, f), lerp(13, 7, f));
      line(c, v, BANDD, 5, true); line(c, v, BAND, 3, true);
    },
    steam: function (c) {
      for (var i = 0; i < 3; i++) {
        var v = [], t = this.sack.t, rise = (t * 0.45 + i / 3) % 1;
        for (var k = 0; k <= 16; k++) v.push(V(CX - 30 + i * 30 + (3 + k * 0.4) * sin(k * 0.42 - t * 2 + i * 2), 96 - rise * 60 - k * 3.4));
        soft(c, v, 160, 150, 140, 0.59 * sin(Math.PI * rise), 9, 6);
      }
    },
    hint: function (c) {   // a fingertip that shows the next move
      if (this.held || this.goal >= 0 || this.swap > 0 || this.auto || this.toward || abs(this.spin) > 0.3 || this.idle < 0.9) return;
      var me = this, n = this.at, a = clamp((this.idle - 0.9) * 2, 0, 1), k = ease(clamp(this.idle % 2.4 / 2.4 * 1.35, 0, 1)), v = [], i;
      function trail(v) {
        var f = clamp(k, 0, 0.9999) * (v.length - 1), i = Math.floor(f), at = add(v[i], sub(v[i + 1], v[i]), f - i);
        line(c, v, rgb(31, 95, 168, 0.3 * a), 3);
        c.beginPath(); c.arc(at.x, at.y, 17, 0, TAU); c.fillStyle = rgb(31, 95, 168, 0.2 * a); c.fill();
        c.beginPath(); c.arc(at.x, at.y, 10, 0, TAU); c.fillStyle = rgb(31, 95, 168, 0.85 * a); c.fill(); c.strokeStyle = rgb(255, 255, 255, 0.9 * a); c.lineWidth = 2; c.stroke();
      }
      function go() { trail([].map.call(arguments, function (p) { return me.toScreen(p); })); }
      if (n === 0 || n === 9) go(REST, OVER[0]);
      else if (n === 1) { for (i = 0; i <= 16; i++) v.push(bez([this.sack.loop, OVER[1], OVER[2], OVER[3]], i / 16)); go.apply(null, v); }
      else if (n === 2) go(add(COIL, V(22, 0)), V(CX + 22, TOP - 36));
      else if (n === 3) { go(V(CX - 14, 44), V(CX - 84, 44)); go(V(CX + 14, 44), V(CX + 84, 44)); }
      else if (n === 4) go(V(CX, 230), V(CX, 231));
      else if (n === 5) { go(V(CX - 80, 44), V(CX - 14, 44)); go(V(CX + 80, 44), V(CX + 14, 44)); }
      else if (n === 6) go(TABLE, V(CX + 130, 170), V(CX + 14, TOP + 76));
      else if (n === 7) { for (i = 0; i <= 18; i++) { var t = Math.PI * 1.5 * i / 18; v.push(V(240 + 122 * sin(t), 180 + 122 * cos(t))); } trail(v); }
      else if (n === 8) go(this.r.at, V(CX + 46, TOP - 12), V(CX + 6, TOP - 26));
    },
    draw: function (c) {
      var k = this.sack, m = this.cam, both = [this.l, this.r], high = clamp(k.rise / 60, 0, 1), front = this.orbit === 0 || sin(this.orbit) < 0;
      c.fillStyle = "rgb(251,246,236)"; c.fillRect(-4, -4, 488, 408);
      c.save(); c.translate(m.s.x, m.s.y); c.scale(m.k, m.k); c.translate(-m.w.x, -m.w.y);
      c.fillStyle = "rgb(239,228,207)"; c.fillRect(-900, 334, 2300, 1066);
      if (this.bandAt === "table") this.looseBand(c);
      c.save(); c.translate(this.slide, 0);
      glow(c, CX, 356, 104 - 24 * high, 9, 14 + 16 * high, 90, 60, 30, 0.36 - 0.23 * high);
      both.forEach(function (h) { hand(c, h.at, h.way, h.on, false); });
      if (!front) this.elastic(c);
      c.save();
      if (this.orbit !== 0) { var o = this.pinchAt(); c.translate(o.x, o.y); c.rotate(-this.orbit); c.scale(1, this.squeeze()); c.translate(-o.x, -o.y); }
      k.draw(c, this.shown); c.restore();
      if (front) this.elastic(c);
      if (this.at === 4 || this.at === 5) this.steam(c);
      both.forEach(function (h) { hand(c, h.at, h.way, h.on, true); });
      c.restore();
      if (this.bandAt !== "table") this.looseBand(c);
      c.restore(); this.hint(c);
    },

    // the hands have got to step n; what is still settling goes on settling
    arrive: function (n) {
      var k = this.sack, turn = this.shown.turn;
      this.at = n; this.shown = copy(S[n]); this.p = 0; this.auto = 0; this.idle = 0;
      if (n === 0 || n === 9) k.band = "tied";
      else if (n === 1) { k.band = "loop"; this.over = false; }
      else if (n === 2) { if (k.band !== "slack") { k.band = "slack"; k.slack = 0; k.snap = 0; k.leanV -= 60; } k.coil = COIL; this.coilV = 0; }
      else { k.band = "wind"; if (n === 3) this.shown.turn = turn; }   // the neck unwinds by itself
      if (n >= 7 || n <= 2) this.bandAt = "neck";
      this.orbit = this.spin = this.aim = 0; this.toward = false;
      if (this.goal === n) this.goal = -1;
      if (this.goal < 0) this.said(n); else this.auto = 1 / DUR[after(n)];
    },
    rest: function (n) {   // exactly as step n looks when everything is at rest
      var k = this.sack;
      this.goal = -1; k.band = "wind"; this.arrive(n); this.shown = copy(S[n]);
      k.slack = k.snap = 1; k.loop = n === 1 ? OVER[0] : REST;
      if (n >= 3 && n <= 6) { this.bandAt = "table"; this.band = TABLE; }
      k.curryW = k.slosh = k.angle = 0; this.cam = this.view(); this.l.on = this.r.on = 0;
    },
    jump: function (n) {   // the page asks for step n
      this.held = false; this.grab = ""; this.idle = 0; this.said(n);
      if (this.swap > 0) { this.swapTo = n; return; }
      if (this.goal < 0 && !this.auto && !this.toward) {
        if (n === this.at) return;
        if (n === 0 && this.at === 9) { this.at = 0; return; }
        for (var m = this.at, i = 0; i < 3; i++) {   // close enough: do the steps in between
          m = after(m);
          if (m === n) { this.goal = n; this.auto = 1 / DUR[after(this.at)]; this.p = 0; this.from = copy(this.shown); return; }
        }
      }
      this.goal = -1; this.auto = 0; this.toward = false; this.swap = 0.001; this.swapTo = n;   // otherwise a fresh bag slides in
    },
    liftOff: function () { var at = this.sack.coil; this.arrive(3); this.bandAt = "fall"; this.band = at; this.bandV = V(250, -60); this.sack.squashV += 2; },
    hook: function () { this.sack.leanV += 25; this.arrive(7); },
    let: function () { this.held = false; this.grab = ""; },

    down: function (q) {
      if (q.x < 0 || q.y < 0 || q.x > 480 || q.y > 400 || this.goal >= 0 || this.swap > 0 || this.auto) return;
      var p = this.toWorld(q), n = this.at, k = this.sack, mouth = p.y < 110 && abs(p.x - CX) < 130;
      this.raw = q; this.ptr = this.last = this.start = p; this.idle = 0; this.held = true; this.off = V(0, 0); this.grab = "poke";
      if ((n === 0 || n === 9) && near(p, REST, 52)) { this.grab = "loop"; k.band = "loop"; k.loop = REST; this.off = mul(sub(REST, p), 0.5); }
      else if (n === 1 && (near(p, k.loop, 60) || near(p, REST, 50))) { this.grab = "loop"; if (near(p, k.loop, 60)) this.off = mul(sub(k.loop, p), 0.6); }
      else if (n === 2 && near(p, k.coil, 60)) { this.grab = "coil"; this.off = sub(k.coil, p); }
      else if (n === 3 && mouth) { this.grab = "open"; this.from = copy(this.shown); }
      else if ((n === 4 || n === 5) && mouth) { this.grab = "gather"; this.from = copy(this.shown); }
      else if (n === 6 && near(p, this.band, 54)) { this.grab = "band"; this.bandAt = "held"; }
      else if (n === 7 && !this.toward) { this.grab = "swing"; this.aim = this.orbit; }
      else if (n === 8 && p.y < 150) { this.grab = "lock"; this.from = copy(this.shown); }
    },
    moved: function () {
      var p = this.ptr, g = this.grab, k = this.sack, off = sub(p, this.start);
      if (g === "loop") {
        var o = V(CX, TOP + 70), d = sub(add(p, this.off), o), far = len(d);
        if (far > 110) d = mul(d, (110 + 60 * (1 - exp(-(far - 110) / 90))) / far);   // rubber: the further, the harder
        var f = add(o, d);
        if (this.at === 1) { if (f.y > TOP - 2) f.x = this.over ? min(f.x, CX - 10) : max(f.x, CX + 10); else this.over = f.x < CX; }   // the mouth is in the way unless the loop is above it
        k.loop = f;
        if (this.at !== 1 && len(sub(f, REST)) > 34) { this.arrive(1); k.loop = f; }
        else if (this.at === 1 && this.over && (f.y > TOP + 4 || f.x < CX - 80)) { this.let(); this.arrive(2); }
      } else if (g === "coil") {
        var q = add(p, this.off), y = min(COIL.y + 4, q.y), room = y > TOP + 2 ? 11 : 400;
        k.coil = V(clamp(q.x, CX - room, CX + room), y); this.coilV = 0;
        if (y < TOP - 4 && abs(q.x - CX) > 90) { this.let(); this.liftOff(); }
      } else if (g === "open") this.p = clamp(abs(off.x) / 72, 0, 1);
      else if (g === "gather") this.p = clamp((this.start.x < CX ? off.x : -off.x) / 62, 0, 1);
      else if (g === "band") { this.band = p; if (near(p, V(CX, TOP + 78), 46)) { this.let(); this.hook(); } }
      else if (g === "lock") this.p = clamp(-off.y / 84, 0, 1) * 0.5;
      else if (g === "poke") { var m = p.x - this.last.x; k.leanV += m * 2; k.sloshV += m * 0.02; }
    },
    move: function (q) {
      if (!this.held) return;
      this.idle = 0;
      if (this.grab === "swing") {
        var a = sub(this.raw, this.cam.s), b = sub(q, this.cam.s), d;
        if (len(b) > 14 && len(a) > 4) { d = Math.atan2(b.x, b.y) - Math.atan2(a.x, a.y); this.aim += d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; }
      }
      this.raw = q; this.ptr = this.toWorld(q); this.moved(); this.last = this.ptr;
    },
    up: function () {
      if (!this.held) return;
      var g = this.grab, k = this.sack;
      this.let(); this.idle = 0;
      if (g === "loop") { if (this.at === 1) { if (this.over) this.arrive(2); } else { k.band = "tied"; k.leanV -= 30; } }   // let go too soon: it snaps shut again
      else if (g === "coil") { if (k.coil.y < TOP - 4) this.liftOff(); }
      else if (g === "band") { this.bandAt = "fall"; this.band = this.ptr; this.bandV = V(0, 0); }
      else if (g === "swing") { if (abs(this.spin) > 5 || abs(this.orbit) > 2.4) { this.toward = true; this.way = this.spin < 0 ? -1 : 1; } }
      else if (g === "open" || g === "gather" || g === "lock") this.auto = this.p >= (g === "lock" ? 0.24 : 0.42) ? 2.4 : -4;
      else if (g === "poke" && near(this.ptr, this.start, 8)) {
        if (this.at === 4 && this.ptr.y > 110) this.arrive(5);
        else { k.squashV += 7; k.sloshV += this.ptr.x < CX ? 2 : -2; }
      }
    },

    play: function (hop) {   // a hand does the step by itself; p is how far along it is
      var k = this.sack, e = ease(this.p), b = V(CX + 14, TOP + 78);
      if (hop === 1) { k.band = "loop"; k.loop = add(REST, sub(OVER[0], REST), e); }
      else if (hop === 2) k.loop = bez(OVER, e);
      else if (hop === 3) k.coil = add(COIL, V(10 * e, (TOP - 34 - COIL.y) * e));
      else if (hop === 7) { this.bandAt = "held"; this.band = V(lerp(TABLE.x, b.x, e), lerp(TABLE.y, b.y, e) - 40 * sin(Math.PI * e)); }
      this.pose(hop);
    },
    pose: function (hop) {
      if (hop !== 4 && hop !== 6 && hop !== 9) return;
      this.shown = mix(this.from, S[hop], this.goal >= 0 || hop === 9 ? ease(this.p) : this.p);
      if (hop === 9 && this.goal < 0) this.shown.lock = this.p;
      if (hop === 4) this.shown.air = this.from.air * (1 - clamp(this.p * 2, 0, 1));
    },
    swinging: function (dt) {
      var full = SWINGS * TAU, before = this.spin;
      if (this.grab === "swing") {   // the bag follows the finger round, with its weight behind it
        this.spin = clamp(this.spin + ((this.aim - this.orbit) * 130 - this.spin * 15) * dt, -16, 16);
        if (abs(this.orbit) > TAU * 1.1) { this.toward = true; this.way = this.orbit < 0 ? -1 : 1; this.let(); }
      } else if (this.toward) this.spin += (this.way * min(10.5, Math.sqrt(32 * max(0, full - this.way * this.orbit)) + 0.3) - this.spin) * (1 - exp(-7 * dt));
      else this.spin += (-34 * sin(this.orbit) - 1.3 * this.spin) * dt;   // let go too soon and it hangs there, swinging
      this.orbit += this.spin * dt; this.sack.sloshV -= (this.spin - before) * 0.05;
      var done = clamp(abs(this.orbit) / full, 0, 1);
      this.shown.wraps = 0.3 + 3.7 * done; this.shown.turn = 3 * done;
      if (!this.toward && !this.grab && abs(this.orbit) < 0.004 && abs(this.spin) < 0.02) this.orbit = this.spin = 0;
      if (this.toward && full - this.way * this.orbit < 0.02) { this.sack.sloshV += 0.6; this.arrive(8); this.from = copy(this.shown); }
    },
    follow: function (h, job, at, way, dt) {
      if (job) {
        if (h.job !== job) { if (h.on < 0.05) { h.at = at; h.way = way; h.stick = 1; } else h.stick = 0; h.job = job; }
        h.stick = min(1, h.stick + dt / 0.22); var e = h.stick * h.stick;
        h.at = add(h.at, sub(at, h.at), e); h.way += (way - h.way) * e;
      }
      h.on += ((job ? 1 : 0) - h.on) * (1 - exp(-9 * dt));
      if (!job && h.on < 0.02) h.job = "";
    },
    hands: function (dt) {
      var n = this.at, k = this.sack, s = this.shown, hop = this.auto ? after(n) : 0, g = this.grab, L = ["", this.l.at, this.l.way], R = ["", this.r.at, this.r.way];
      var neck = function () { L = ["neck", k.pt(-5, 108, s), LEFT]; };
      if (this.swap > 0) {}   // no one is holding it
      else if (n === 7) { L = ["mouth", this.pinchAt(), LEFT + 0.35]; R = ["band", add(this.pinchAt(), V(230, 140)), 0.22]; }
      else if (n === 8) {
        neck(); var l = k.loopAt(s), out = 1 - clamp(s.lock * 5, 0, 1);
        if (s.lock < 0.96) R = ["lock", add(k.pt(0, l[0], s), V(l[1] + 56 * out, 4 * out)), -0.3];
      } else if (g === "loop" || n === 1 || hop === 1 || hop === 2) { neck(); R = ["loop", k.loop, lerp(0.05, -1.15, ease(clamp((OVER[0].y - k.loop.y + 14) / 80, 0, 1)))]; }
      else if (n === 2) { neck(); if (g === "coil" || hop === 3) R = ["coil", add(k.coil, V(24 + 12 * clamp((COIL.y - k.coil.y) / 60, 0, 1), 0)), -0.3]; }
      else if (g === "open" || g === "gather" || hop === 4 || hop === 6) { var w = wAt(14, s) / 2 - 3; L = ["side", k.pt(-w, 14, s), LEFT + 0.28]; R = ["side", k.pt(w, 14, s), -0.4]; }
      else if (hop === 7 || g === "band") { L = ["mouth", this.pinchAt(), LEFT + 0.35]; R = ["band", add(this.band, V(18, 0)), 0.22]; }
      this.follow(this.l, L[0], L[1], L[2], dt); this.follow(this.r, R[0], R[1], R[2], dt);
    },
    step: function (dt) {
      dt = min(dt, 1 / 24); this.idle += dt;
      var k = this.sack, hop, n;
      if (this.swap > 0) {
        var was = this.slide, before = this.swap;
        this.swap += dt * 2.4;
        if (before < 1 && this.swap >= 1) { this.rest(this.swapTo); was = 560; }
        if (this.swap >= 2) { this.swap = this.slide = 0; if (this.swapTo !== this.at) this.rest(this.swapTo); this.idle = 0; }
        else this.slide = this.swap < 1 ? -560 * this.swap * this.swap : 560 * (2 - this.swap) * (2 - this.swap);
        if (abs(this.slide - was) < 200) k.sloshV -= (this.slide - was) * 0.0012;
      } else if (this.auto) {
        hop = after(this.at);
        if (hop === 8) { this.auto = 0; this.toward = true; this.way = 1; }
        else {
          this.p = clamp(this.p + this.auto * dt, 0, 1); this.play(hop);
          if (this.p >= 1) {
            this.let();
            if (hop === 3) this.liftOff(); else if (hop === 7) this.hook(); else { if (hop === 6) k.squashV = 5; this.arrive(hop); }
            this.from = copy(this.shown);
          } else if (this.p <= 0 && this.auto < 0) this.auto = 0;
        }
      } else if (this.held && (this.grab === "open" || this.grab === "gather" || this.grab === "lock")) {
        if (this.grab === "gather" && this.at === 4) { this.at = 5; this.said(5); }   // gathering from step 4 goes by way of 5
        this.pose(after(this.at)); if (this.p >= 0.999) this.auto = 5;
      }
      if (this.at === 7 && !this.auto && !this.swap) this.swinging(dt);

      n = this.at;
      if (n === 2) {   // the loop snaps back, and nothing holds the other turns any more
        k.snap = min(1, k.snap + dt * 5); k.slack = min(1, k.slack + dt * 3.2);
        if (this.grab !== "coil" && !this.auto) {
          this.coilV += 900 * dt; var y = k.coil.y + this.coilV * dt;
          if (y > COIL.y) { y = COIL.y; this.coilV = this.coilV > 60 ? -0.3 * this.coilV : 0; }
          k.coil = V(k.coil.x + (COIL.x - k.coil.x) * (1 - exp(-8 * dt)), y);
        }
      } else if (n === 3 && !this.grab && !this.auto) this.shown.turn += (S[3].turn - this.shown.turn) * (1 - exp(-3 * dt));
      k.hung += ((n === 7 ? 1 : 0) - k.hung) * (1 - exp(-9 * dt)); k.rise += ((n === 7 && !this.swap ? 60 : 0) - k.rise) * (1 - exp(-7 * dt));
      this.hands(dt);

      if (this.bandAt === "fall") {
        this.bandV = V(this.bandV.x, this.bandV.y + 1500 * dt); this.band = add(this.band, this.bandV, dt); this.band.x = min(TABLE.x, this.band.x);
        if (this.band.y > TABLE.y) this.bandAt = "table";
      } else if (this.bandAt === "table") this.band = add(this.band, sub(TABLE, this.band), 1 - exp(-9 * dt));

      var to = this.view(), m = this.cam, e = 1 - exp(-6 * dt);
      this.cam = {k: m.k * Math.pow(to.k / m.k, e), w: add(m.w, sub(to.w, m.w), e), s: add(m.s, sub(to.s, m.s), e)};
      if (this.held && this.grab !== "swing" && abs(to.k / this.cam.k - 1) > 0.002) { this.ptr = this.toWorld(this.raw); this.moved(); }   // the view is still moving under the finger
      k.step(this.held && this.grab === "poke" && this.start.y > 120 && n !== 7 ? clamp((this.ptr.x - this.start.x) * 0.35, -34, 34)
        : k.band === "loop" ? (k.loop.x - CX) * 0.05 : this.grab === "coil" ? (k.coil.x - CX) * 0.3 : 0, 0, dt);
    }
  };
  Tie.prototype.exit = Tie.prototype.up;

  /* ---------- the opening ----------
     NaN and Beer watch your finger and blink, the hanging bags sway, the big bag
     can be poked, and the scissors cut the ribbon wherever you take them. The
     people, the counter and the food are pictures from img/scene.json, one for
     each part that moves; the bag, the ribbon, the scissors and the steam are
     drawn here. */
  var Z = 1.55, BAG = st(1, 1, 3, 4, 1), HTOP = 301, HOME = V(456, 634), SHOULDER = V(398, 770), BONE = 240, HOLD = 112;
  var HSKIN = "rgb(230,174,134)", HSKIND = "rgb(207,144,104)", ANGLE = -0.907, AX = V(cos(ANGLE), sin(ANGLE)), BL = 300, N = 28, LINK = 860 / N, GOLD = "rgb(214,164,44)";
  function wall(side) { return V(800 + side * 850, 205); }
  function hang(side, i) { var t = i / N, a = V(800 + side * 8, 386), p = add(a, sub(wall(side), a), t); return V(p.x, p.y + 160 * t * (1 - t)); }
  function Rope(side) { this.side = side; this.cut = -1; this.since = 0; this.show = 1; this.fresh(); }
  Rope.prototype.fresh = function () { this.cut = -1; this.since = 0; this.p = []; this.q = []; for (var i = 0; i <= N; i++) { this.p.push(hang(this.side, i)); this.q.push(hang(this.side, i)); } };
  function reach(to) { var h = add(SHOULDER, AX, HOLD), d = sub(to, h), L = len(d); return L <= BONE * 1.97 ? to : add(h, d, BONE * 1.97 / L); }

  function Hero(parts) {
    var me = this;
    this.W = 1600; this.H = 900; this.parts = parts; this.by = {};
    (function walk(v) { v.forEach(function (p) { p.dx = p.dy = p.a = p.v = 0; p.sx = p.sy = 1; if (p.n) me.by[p.n] = p; if (p.kids) walk(p.kids); }); })(parts);
    this.hangs = []; this.stars = [];
    for (var i = 0; i < 9; i++) this.hangs.push(this.by["hang_" + i]);
    for (i = 0; i < 5; i++) this.stars.push(this.by["star_" + i]);
    this.faces = ["nan", "beer"].map(function (w, i) { return {who: w, look: V(800, 560), at: V(0, 0), blink: 0, next: i ? 2.3 : 1.2, lean: 0, leanV: 0}; });
    this.sack = new Sack(); this.ropes = [new Rope(-1), new Rope(1)]; this.flecks = [];
    this.scis = HOME; this.jaw = 1; this.snip = 0; this.held = false; this.grab = ""; this.start = this.off = V(0, 0); this.ptr = this.last = V(800, 560);
    this.seen = 10; this.target = this.aimed = null; this.joy = this.t = this.quiet = this.count = 0; this.seed = 4711;
  }
  Hero.prototype = {
    rnd: function () { this.seed = (this.seed * 16645 + 10139) % 65536; return this.seed / 65536; },
    bowAt: function () { var p = this.sack.pt(0, 62, BAG); return V(800 + (p.x - 240) * Z, HTOP + (p.y - 30) * Z); },   // the neck follows the bag when it leans
    ropeStep: function (r, dt) {
      var bow = this.bowAt(), push = this.seen < 0.15 ? this.ptr.x - this.last.x : 0, i, j, p, v, w, d, L, m, me = this;
      for (i = 0; i <= N; i++) {
        p = r.p[i]; v = mul(sub(p, r.q[i]), 0.985); r.q[i] = p; w = 26 * sin(this.t * 1.7 + (i + 1) * 0.5 + r.side);
        r.p[i] = V(p.x + v.x + (w * 0.6 + (abs(p.x - me.ptr.x) < 60 && abs(p.y - me.ptr.y) < 60 ? push * 10 : 0)) * dt * dt, p.y + v.y + (900 + w) * dt * dt);
      }
      for (j = 0; j < 22; j++) {
        r.p[0] = add(bow, V(r.side * 8, -4)); r.p[N] = wall(r.side);
        for (i = 0; i < N; i++) {
          if (i === r.cut) continue;
          d = sub(r.p[i + 1], r.p[i]); L = max(0.001, len(d));
          if (L <= LINK) continue;
          m = mul(d, 0.5 * (L - LINK) / L);
          if (i === 0) r.p[1] = add(r.p[1], m, -2); else if (i === N - 1) r.p[i] = add(r.p[i], m, 2); else { r.p[i] = add(r.p[i], m); r.p[i + 1] = add(r.p[i + 1], m, -1); }
        }
        for (i = 1; i < N; i++) if (r.p[i].y > 792) { r.p[i] = V(r.p[i].x, 792); r.q[i] = V(lerp(r.q[i].x, r.p[i].x, 0.3), 792); }   // the counter stops what falls
      }
      if (r.cut >= 0) r.since += dt;
    },
    cutRope: function (r, i) {
      r.cut = clamp(i, 1, N - 2); r.since = 0; this.count++; this.snip = this.joy = 1; this.quiet = 0; this.sack.squashV += 7; this.sack.leanV -= r.side * 60;
      var cols = [[214, 164, 44], [246, 235, 214], [200, 16, 46], [243, 210, 122]], R = this.rnd.bind(this);
      for (var j = 1; j <= 46; j++) this.flecks.push({p: V(330 + R() * 960, -20 - R() * 420), v: V((R() - 0.5) * 90, 160 + R() * 120), r: R() * 6, w: 3 + R() * 6, life: 7, size: 7 + R() * 9, col: cols[j % 4], floor: 804 + R() * 46});
    },
    between: function (r) {   // where a ribbon runs between the blades, if it does
      if (r.cut >= 0 || r.show < 1) return -1;
      for (var i = 1; i < N; i++) {
        var a = sub(r.p[i], this.scis), b = sub(r.p[i + 1], this.scis), sa = a.x * AX.y - a.y * AX.x, sb = b.x * AX.y - b.y * AX.x;
        if (sa * sb <= 0) { var along = lerp(a.x * AX.x + a.y * AX.y, b.x * AX.x + b.y * AX.y, sa === sb ? 0 : sa / (sa - sb)); if (along > BL * 0.3 && along < BL * 0.84) return i; }
      }
      return -1;
    },

    ribbon: function (c, r, i0, i1) {
      if (i1 - i0 < 1 || r.show <= 0) return;
      var top = [], low = [], shine = [];
      for (var i = i0; i <= i1; i++) {
        var d = sub(r.p[min(i1, i + 1)], r.p[max(i0, i - 1)]), L = max(0.001, len(d)), n = V(-d.y / L * 11, d.x / L * 11);
        if (n.y < 0) n = mul(n, -1);
        top.push(sub(r.p[i], n)); low.unshift(add(r.p[i], n)); shine.push(add(r.p[i], n, -0.55));
      }
      fill(c, top.concat(low), rgb(200, 16, 46, r.show)); line(c, shine, rgb(242, 107, 107, 0.745 * r.show), 3);
    },
    bow: function (c) {
      var at = this.bowAt(), k = this.sack, f = 1 + 0.07 * sin(this.t * 2.1) + this.joy * 0.14 * sin(this.t * 20), sway = k.slosh * 26 + 4 * sin(this.t * 1.6);
      c.save(); c.translate(at.x, at.y); c.rotate(k.lean * 0.006); c.scale(0.9, 0.9);
      [-1, 1].forEach(function (s) { fill(c, [V(0, 0), V(s * 48 + sway, 110), V(s * 25 + sway, 100), V(s * 13 + sway, 118)], "rgb(160,13,37)"); });
      c.fillStyle = "rgb(200,16,46)";
      [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 90, -70 * f, s * 120, 40 * f, 0, 0); c.fill(); });
      fill(c, oval(0, 0, 16, 13), "rgb(224,35,63)"); c.restore();
    },
    arm: function (c) {   // each half can look shorter than it is when it points at you, never longer
      var h = add(this.scis, AX, -HOLD), d = sub(V(SHOULDER.x, SHOULDER.y + 230), h), L = max(1, len(d)), e = add(h, d, min(BONE, L) / L), a, b, v;
      for (var i = 0; i < 4; i++) { a = sub(e, SHOULDER); if (len(a) > BONE) e = add(SHOULDER, a, BONE / len(a)); b = sub(e, h); if (len(b) > BONE) e = add(h, b, BONE / len(b)); }
      d = sub(e, h); L = max(1, len(d));
      c.save(); c.beginPath(); c.rect(-10, -10, 1620, 810); c.clip();   // the rest is behind the counter
      v = [SHOULDER, e, add(h, d, 0.3)]; line(c, v, "rgb(112,16,32)", 70); line(c, v, "rgb(158,27,44)", 64);
      v = [h, add(h, d, 0.26)]; line(c, v, HSKIND, 44); line(c, v, HSKIN, 40);
      a = add(h, d, 0.32); b = V(-d.y / L * 33, d.x / L * 33); line(c, [sub(a, b), add(a, b)], GOLD, 13); c.restore();
    },
    blade: function (c, g) {
      c.save(); c.translate(this.scis.x, this.scis.y); c.rotate(ANGLE + g * (0.015 + 0.21 * this.jaw));
      fill(c, [V(-10, -g * 10), V(BL, g * 2), V(30, g * 22)], g < 0 ? "rgb(206,212,220)" : "rgb(221,226,232)"); line(c, [V(-10, -g * 10), V(BL, g * 2)], "rgb(154,163,173)", 3); c.restore();
    },
    handles: function (c) {
      var open = 0.015 + 0.21 * this.jaw;
      function skin(v, w) { line(c, v, HSKIND, w + 4); line(c, v, HSKIN, w); }
      c.save(); c.translate(this.scis.x, this.scis.y); c.rotate(ANGLE);
      skin([V(-HOLD - 22, -24), V(-HOLD - 22, 24)], 58);   // the palm, behind the rings
      [-1, 1].forEach(function (g) {
        c.save(); c.rotate(g * open); line(c, [V(0, 0), V(-84, g * 40)], GOLD, 20); line(c, oval(-114, g * 58, 39, 30), GOLD, 20, true); line(c, arc(-114, g * 58, 39, 30, 3.4, 5.2, 10), "rgb(243,210,122)", 4);
        if (g < 0) skin([V(-122, -26), V(-104, -60), V(-100, -78)], 22);   // the thumb in one ring
        else for (var j = 0; j < 3; j++) skin([V(-136 + j * 22, 30), V(-132 + j * 20, 66)], 19);   // three fingers through the other
        c.restore();
      });
      skin([V(-66, 30), V(-60, 52)], 18); fill(c, oval(0, 0, 13, 13), GOLD); fill(c, oval(0, 0, 5, 5), "rgb(122,26,44)"); c.restore();
    },
    picture: function (c, v) {
      for (var i = 0; i < v.length; i++) {
        var p = v[i], o = p.o;
        if (!o) { c.drawImage(p.img, p.b[0], p.b[1], p.b[2], p.b[3]); continue; }
        c.save(); c.translate(o[0] + p.dx * p.k, o[1] + p.dy * p.k); c.rotate(p.a); c.scale(p.sx, p.sy); c.translate(-o[0], -o[1]);
        if (p.kids) this.picture(c, p.kids); else c.drawImage(p.img, p.b[0], p.b[1], p.b[2], p.b[3]);
        c.restore();
      }
    },
    draw: function (c) {
      var me = this, i, j, v, rise;
      this.picture(c, this.parts);
      glow(c, 800, 806, 170, 9, 16, 60, 20, 30, 0.3);
      c.save(); c.translate(800 - 240 * Z, HTOP - 30 * Z); c.scale(Z, Z); this.sack.draw(c, BAG); c.restore();
      for (i = 0; i < 3; i++) {   // steam off the bowl
        for (v = [], rise = (this.t * 0.28 + i / 3) % 1, j = 0; j <= 12; j++) v.push(V(490 + i * 11 + (2 + j * 0.5) * sin(j * 0.55 - this.t * 1.8 + i), 756 - rise * 34 - j * 5));
        line(c, v, rgb(255, 255, 255, 0.67 * sin(Math.PI * rise)), 4);
      }
      this.blade(c, -1);   // the ribbon goes between the blades
      this.ropes.forEach(function (r) { if (r.cut < 0) me.ribbon(c, r, 0, N); else { me.ribbon(c, r, 0, r.cut); me.ribbon(c, r, r.cut + 1, N); } });
      this.bow(c); this.arm(c); this.blade(c, 1); this.handles(c);
      this.flecks.forEach(function (f) {
        var t = f.p.y >= f.floor ? 0.35 : 0.25 + 0.75 * abs(cos(f.r)), q = cos(f.r * 0.4) * f.size, n = sin(f.r * 0.4) * f.size, a = V(q, n * t), b = V(-n * 0.55, q * 0.55 * t);
        fill(c, [add(f.p, a), add(f.p, b), sub(f.p, a), sub(f.p, b)], rgb(f.col[0], f.col[1], f.col[2], min(1, f.life)));
      });
    },

    onScissors: function (p) { var q = sub(p, this.scis), along = q.x * AX.x + q.y * AX.y, side = abs(q.x * AX.y - q.y * AX.x); return along > -175 && along < BL * 0.9 && side < (along < 0 ? 110 : 46); },
    flyTo: function (r, at) { this.aimed = r; this.target = reach(add(at, AX, -BL * 0.55)); },
    down: function (p) {
      this.ptr = this.last = this.start = p; this.seen = 0; this.held = true; this.grab = "";
      if (this.target) return;
      if (this.onScissors(p)) { this.grab = "scissors"; this.off = sub(this.scis, p); this.snip = 0.6; return; }
      for (var j = 0; j < 2; j++) for (var r = this.ropes[j], i = 2; r.cut < 0 && i < N; i++) if (near(r.p[i], p, 42.4)) { this.flyTo(r, r.p[r.side > 0 ? min(i, 5) : i]); return; }
      if (abs(p.x - 800) < 170 && p.y > 440 && p.y < 810) { this.grab = "bag"; this.sack.squashV += 8; this.sack.sloshV += p.x < 800 ? 2 : -2; }
    },
    move: function (p) { this.ptr = p; this.seen = 0; },
    up: function () {
      if (this.grab === "scissors") {
        if (near(this.ptr, this.start, 10)) {   // a tap: they go and cut by themselves
          for (var j = 0; j < 2; j++) { var r = this.ropes[j]; if (r.cut < 0 && r.show >= 1) { this.flyTo(r, r.p[r.side > 0 ? 5 : 7]); break; } }
        } else { this.target = reach(add(this.ptr, this.off)); this.aimed = null; }   // a quick flick still gets there
      }
      this.held = false; this.grab = "";
    },
    exit: function () { this.held = false; this.grab = ""; this.seen = 10; },

    face: function (f, dt) {
      var B = this.by, w = f.who, isNan = w === "nan", bust = B[w], to = f.look, happy = this.joy * this.joy, beat = isNan ? 0 : 1.1, q;
      if (this.seen < 2.5) to = this.ptr;
      else if (this.target || this.joy > 0.2) to = add(this.scis, AX, BL * 0.6);
      else if (this.t % 9 > 6.4) to = isNan ? V(1322, 590) : V(277, 570);   // a glance across
      f.look = to;
      var o = V(bust.o[0], isNan ? 563 : 585), d = sub(to, o), L = len(d), far = min(1, L / 260), want = L < 1 ? V(0, 0) : V(d.x / L * 9 * far, d.y / L * 6 * far);
      f.at = add(f.at, sub(want, f.at), 1 - exp(-11 * dt));
      f.next -= dt; if (f.next < 0) { f.blink = 1; f.next = 1.6 + this.rnd() * 3.6; }
      f.blink = max(0, f.blink - dt * 6);
      var lid = min(1 - 0.92 * sin(Math.PI * f.blink), 1 - 0.45 * happy);
      ["_eye_l", "_eye_r"].forEach(function (e) { e = B[w + e]; e.dx = f.at.x; e.dy = f.at.y; e.sy = lid; });
      if (isNan) ["nan_brow_l", "nan_brow_r"].forEach(function (b) { B[b].dy = -12 * happy - 0.5 * max(0, -f.at.y); });
      B[w + "_mouth"].sy = 1 + 0.32 * happy; B[w + "_mouth"].sx = 1 + 0.08 * happy;
      q = spring(f.lean, f.leanV, clamp((to.x - o.x) / 1600, -0.5, 0.5) * 0.085, 40, 7, dt); f.lean = q[0]; f.leanV = q[1];
      bust.a = f.lean + 0.006 * sin(this.t * 0.9 + beat); bust.sy = 1 + 0.004 * sin(this.t * 1.5 + beat); bust.dy = -26 * happy * abs(sin(this.t * 8 + beat));
      if (isNan) B.nan_feather.a = 0.05 * sin(this.t * 1.9) - f.leanV * 0.6;
    },
    step: function (dt) {
      dt = min(dt, 1 / 30); this.t += dt; this.seen += dt; this.quiet += dt; this.joy = max(0, this.joy - dt * 0.5);
      var me = this, dx = this.ptr.x - this.last.x, to = add(HOME, V(0, 5 * sin(this.t * 1.3))), g = this.grab === "scissors", T = this.target, j, i, r;
      // the scissors: in the hand, on their way to a tap, or home
      if (g) to = reach(add(this.ptr, this.off));
      else if (T) to = this.aimed && abs(this.scis.x - T.x) > 50 ? reach(add(T, V(0, 190))) : T;   // sent to one ribbon, they pass under the others
      this.scis = add(this.scis, sub(to, this.scis), 1 - exp(-(g ? 22 : T ? 12 : 6) * dt));
      if (g || T) {
        for (j = 0; j < 2; j++) {
          r = this.ropes[j];
          i = T && this.aimed && !g && (r !== this.aimed || !near(this.scis, T, 17.3)) ? -1 : this.between(r);
          if (i >= 0) { this.cutRope(r, i); this.target = null; break; }
        }
        if (this.target && near(this.scis, this.target, 2)) this.target = null;
      } else if (this.count === 0 && this.quiet > 3.2) { this.snip = 1; this.quiet = 0; }   // a snip in the air, to show they work
      this.snip = max(0, this.snip - dt * 2.6);
      this.jaw += ((!g && !T && this.snip <= 0 ? 0.5 : 1 - sin(Math.PI * min(1, this.snip * 1.2))) - this.jaw) * (1 - exp(-30 * dt));
      this.sack.step(this.grab === "bag" ? clamp((this.ptr.x - this.start.x) * 0.2, -26, 26) : 0, 6 * Math.PI, dt);

      this.ropes.forEach(function (r) {
        me.ropeStep(r, dt);
        if (r.cut >= 0) { r.show = 1 - clamp((r.since - 5) / 0.6, 0, 1); if (r.since > 5.8) r.fresh(); } else r.show = min(1, r.show + dt * 1.8);   // then a new ribbon
      });
      this.flecks = this.flecks.filter(function (f) {
        f.life -= dt;
        if (f.p.y < f.floor) {   // paper: it reaches its falling speed at once and slips from side to side
          f.v = V(f.v.x * (1 - 0.8 * dt), f.v.y + (190 + f.size * 6 - f.v.y) * 2 * dt); f.p = add(f.p, V(f.v.x + 70 * sin(f.r * 0.8), f.v.y), dt); f.r += f.w * dt;
        } else f.p = V(f.p.x, f.floor);
        return f.life > 0;
      });
      this.hangs.forEach(function (h, i) {
        if (me.seen < 0.1 && abs(me.ptr.x - h.o[0]) < 60 && me.ptr.y < 180) h.v -= clamp(dx, -30, 30) * 0.05;
        var q = spring(h.a, h.v, 0.035 * sin(me.t * 1.1 + (i + 1) * 0.9) + me.joy * 0.12 * sin(me.t * 9 + i + 1), 34, 1.6, dt); h.a = clamp(q[0], -0.9, 0.9); h.v = q[1];
      });
      this.stars.forEach(function (s, i) { s.sx = s.sy = 1 + 0.28 * sin(me.t * 2 + (i + 1) * 1.7) + 0.5 * me.joy; s.a = 0.2 * sin(me.t * 0.7 + i + 1); });
      this.faces.forEach(function (f) { me.face(f, dt); });
      this.last = this.ptr;
    }
  };

  window.KNOTS_MOTION = {Tie: Tie, Hero: Hero};
})();
