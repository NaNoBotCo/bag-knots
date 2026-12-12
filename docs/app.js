/* Bag Knots: every tie drawn as keyframes. Data: window.KNOTS (tools/ties.py), words: window.KNOTS_UI. */
(function () {
  "use strict";
  var DATA = window.KNOTS || [], UI = window.KNOTS_UI || {};
  var W = 480, H = 400, CX = 240;
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DEF = {g: 0, air: 0, twist: 0, wraps: 0, lock: 0, fold: 0, over: 99, drop: 0, slide: 0, finger: 0, knot: 0, tuck: 0,
    pull: 0, taut: 0, folds: 0, tab: 0, piggy: 0, pfall: 0, straw: 0, string: 0, ice: 0, bowl: 0, scis: 0, sx: 0, sy: 0,
    sa: 0, sc: 1, slim: 0, sever: 0, corner: 0, pour: 0, level: 168, size: 1, roll: 0, band: 0, k: 0, h: 0, bow: 0, jaw: 0,
    seal: 0, tear: 0, label: 0, staple: 0, lift: 0, plate: 0, hand: 0, hold: 0, whirl: 0, contents: "curry", arrows: "", style: ""};
  var C = {
    curry: ["#E0601F", ["#B3121F", "#2E7D32", "#F4E3B5"]], tomyum: ["#E98A2E", ["#C1272D", "#7CB342", "#F7E7C6"]],
    green: ["#A3B84A", ["#2E5E1E", "#F4E3B5", "#C1272D"]], soup: ["#E8C066", ["#5E8C31", "#F7F0DC", "#B3121F"]],
    tea: ["#E8892B", []], namplaprik: ["#C98A2B", ["#D62828", "#F1E3B4"]], ice: ["#CBEAF6", []],
    fruit: ["#F6C445", []], rice: ["#F4EEDC", ["#E3D9BF"]], soy: ["#5A2E14", []], crackling: ["#E6B771", []]
  };
  var BAND = "#E07A1F", BAND2 = "#B85B10", ARROW = "#1F5FA8", PLASTIC = "rgba(255,255,255,.42)", EDGE = "rgba(70,76,84,.6)";

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function ease(t) { t = clamp(t); return 0.5 - 0.5 * Math.cos(Math.PI * t); }
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) if (k !== "reset") o[k] = b[k]; return o; }
  function mix(a, b, t) {
    var o = {}, k;
    for (k in b) o[k] = (typeof b[k] === "number" && typeof a[k] === "number") ? lerp(a[k], b[k], t) : b[k];
    return o;
  }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---------- the bag ---------- */
  function wTied(u, st) {
    var tab = st.tab > 0.5;
    if (u < 38) return tab ? 46 : 18 + (38 - u) * 1.65;
    var nw = tab ? 26 : 18 + (st.straw > 0.5 ? 4 : 0);
    if (u < 88) return nw;
    if (u < 150) { var e = ease((u - 88) / 62); return nw + (182 - (nw - 18)) * e + 14 * st.air * e; }
    return 200 + 14 * st.air * Math.cos(Math.min(1, (u - 150) / 170) * Math.PI / 2);
  }
  function wOpen(u) { return 150 + 50 * Math.min(1, u / 290); }
  function wAt(u, st) { return lerp(wOpen(u), wTied(u, st), ease(st.g)); }
  function geo(st) { var s = st.size, top = 354 - 324 * s; return {s: s, top: top, y: function (u) { return top + u * s; }}; }

  function bodyPath(ctx, st, G, u0) {
    var s = G.s, u, pts = [];
    ctx.beginPath();
    for (u = u0; u <= 290; u += 3) ctx.lineTo(CX - wAt(u, st) / 2 * s, G.y(u));
    var wb = wAt(290, st) / 2 * s;
    for (var i = 0; i <= 24; i++) { var a = Math.PI - Math.PI * i / 24; ctx.lineTo(CX + wb * Math.cos(a), G.y(290) + 34 * s * Math.sin(a)); }
    for (u = 290; u >= u0; u -= 3) ctx.lineTo(CX + wAt(u, st) / 2 * s, G.y(u));
    ctx.closePath();
  }
  function tipPath(ctx, st, G, u0) {
    var s = G.s, u;
    ctx.beginPath();
    for (u = u0; u <= 40; u += 2) ctx.lineTo(CX - wAt(u, st) / 2 * s, G.y(u));
    for (u = 40; u >= u0; u -= 2) ctx.lineTo(CX + wAt(u, st) / 2 * s, G.y(u));
    if (st.g > 0.6 && st.tab < 0.5) {   // ruffled top edge
      var w0 = wAt(u0, st) * s, n = 8;
      for (var i = n; i >= 0; i--) ctx.lineTo(CX - w0 / 2 + w0 * i / n, G.y(u0) + (i % 2 ? 0 : 5 * s * st.g));
    }
    ctx.closePath();
  }
  function plastic(ctx, s) {
    ctx.fillStyle = PLASTIC; ctx.fill();
    ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max(1.3, 2.2 * s); ctx.lineJoin = "round"; ctx.stroke();
  }
  // How far round the bag has gone: a turn for each turn of band, and three to twist the neck.
  function angle(st) { return 2 * Math.PI * (3 * st.twist + st.wraps); }
  var AMOUNT = {}, BITS = {};
  function volume(st, to) { var v = 0; for (var u = 322; u >= to; u -= 4) { var w = wAt(u, st); v += w * w * 4; } return v; }
  function surface(st) {   // the same amount stands lower in a wider bag
    var key = st.level + (st.tab ? "t" : ""), v = 0;
    var full = AMOUNT[key] || (AMOUNT[key] = volume(merge(DEF, {tab: st.tab}), st.level));
    full *= 1 - 0.75 * st.pour;
    for (var u = 322; u > 90; u -= 4) {
      var w = wAt(u, st), n = v + w * w * 4;
      if (n >= full) return u + 4 - 4 * (full - v) / (n - v);
      v = n;
    }
    return 90;
  }
  function bitsFor(seed, cols) {
    var key = seed + cols.join(), b = BITS[key], r, j;
    if (b) return b;
    b = BITS[key] = []; r = rng(seed);
    for (j = 0; cols.length && j < 44; j++)
      b.push({a: r() * 6.283, u: r(), d: 0.72 + r() * 0.22, r: 2.5 + r() * 2.5, k: j % 3, c: cols[j % cols.length], t: (r() - 0.5) * 2.4});
    return b;
  }
  function contents(ctx, st, G, seed, clipFn) {
    var c = C[st.contents] || C.curry, s = G.s, lv = surface(st), half = wAt(lv, st) / 2, A = angle(st), climb = 18 * st.whirl, i;
    var dip = function (x) { var q = Math.max(-1, Math.min(1, x / half)); return climb * (q * q - 0.5); };
    ctx.save(); clipFn(); ctx.clip();
    ctx.beginPath();
    for (i = 0; i <= 20; i++) { var x = -130 + 13 * i; ctx.lineTo(CX + x * s, G.y(lv - dip(x))); }
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 6 * s; ctx.stroke();
    ctx.lineTo(CX + 130 * s, H + 80); ctx.lineTo(CX - 130 * s, H + 80); ctx.closePath();
    ctx.fillStyle = c[0]; ctx.fill();
    if (st.contents === "tea" || st.ice > 0.5) {   // ice floats
      var r = rng(seed);
      for (i = 0; i < 9; i++) {
        var a = r() * 6.283 + A, d = 0.35 + r() * 0.45, near = Math.cos(a), px = Math.sin(a) * d * half, py = lv + 8 + (i % 3) * 22 + r() * 8, t = r() * 1.5;
        ctx.save(); ctx.translate(CX + px * s, G.y(py)); ctx.rotate(t); ctx.globalAlpha = 0.55 + 0.35 * near;
        ctx.fillStyle = "rgba(255,255,255,.62)"; rr(ctx, -13 * s, -13 * s, 26 * s, 26 * s, 6 * s); ctx.fill(); ctx.restore();
      }
    }
    bitsFor(seed, c[1]).forEach(function (b) {
      var a = b.a + A, near = Math.cos(a);
      if (near < 0.05) return;   // round the back
      var u = lv + 16 + b.u * (306 - lv), q = Math.sin(a) * b.d, bx = CX + q * wAt(u, st) / 2 * s;
      ctx.globalAlpha = Math.min(1, near * 2.4); ctx.fillStyle = b.c; ctx.beginPath();
      if (b.k === 0) ctx.ellipse(bx, G.y(u), 9 * s * (0.35 + 0.65 * near), 4 * s, b.t, 0, 6.283);
      else ctx.ellipse(bx, G.y(u), b.r * s * (0.4 + 0.6 * near), b.r * s, 0, 0, 6.283);
      ctx.fill();
    });
    ctx.globalAlpha = 1; ctx.restore();
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function shine(ctx, G) {
    var s = G.s;
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 7 * s; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(CX - 70 * s, G.y(178)); ctx.quadraticCurveTo(CX - 92 * s, G.y(232), CX - 72 * s, G.y(282)); ctx.stroke();
  }

  /* rubber band turns */
  function ringU(i) { return 82 - i * 7.2; }
  function ring(ctx, x, y, rx, ry, frac, lw, part) {
    // from the finger on the right, round the back, then across the front as the bag turns
    var rest = Math.max(0, frac * 2 - 1);
    ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.beginPath();
    if (part === "back") { ctx.strokeStyle = BAND2; ctx.ellipse(x, y, rx, ry, 0, 0, -Math.PI * Math.min(1, frac * 2), true); ctx.stroke(); }
    else if (rest > 0) { ctx.strokeStyle = BAND; ctx.ellipse(x, y, rx, ry, 0, Math.PI, Math.PI * (1 - rest), true); ctx.stroke(); }
  }
  function beside(st) { return 2 * Math.PI * (st.wraps - 2); }   // what was laid by the neck after two turns goes round with it
  function cutBand(st) { return st.slim > 0.5 && st.size > 0.9; }
  function rings(ctx, st, G, part) {
    var s = G.s, n = Math.ceil(st.wraps - 1e-6), fall = st.drop, sl = st.slide, i;
    if (n <= 0) return;
    if (fall > 0 && cutBand(st)) {   // cut through: every turn is a loose piece, and it falls
      if (part === "back") return;
      for (i = 0; i < n; i++) {
        var side = i % 2 ? 1 : -1, t = Math.min(1, fall * (1.2 + i * 0.06)), y0 = G.y(ringU(i)), y1 = (st.bowl > 0.5 ? 324 : 360) + i * 2;
        var x = CX + side * (12 + (118 + i * 9) * t) * s, y = y0 - 60 * t * (1 - t) + (y1 - y0) * t * t;
        ctx.save(); ctx.translate(x, y); ctx.rotate(side * (0.4 + 5 * t)); ctx.strokeStyle = BAND; ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, 13 * s, 0.4, 3.6); ctx.stroke(); ctx.restore();
      }
      return;
    }
    for (i = 0; i < n; i++) {
      var frac = clamp(st.wraps - i), u = ringU(i), cx = CX, rx;
      if (sl > 0) u -= ease(clamp(sl / 0.75)) * (u + 34 + i * 7);   // pushed up the neck and over the tip
      rx = (wAt(Math.max(0, u), st) / 2 + 2.6) * s;
      if (sl > 0.75) cx += (sl - 0.75) * 1300;
      if (i >= st.over) { var o = Math.max(clamp(st.fold * 2 - 1), clamp(st.piggy * 2 - 1)) * (1 - fall); rx += 7 * s * o; cx += 5 * s * o * Math.cos(beside(st)); }
      if (fall > 0) {   // slack: it slides down until the shoulder is as wide as it is
        u = lerp(u, 113 - i * 3, ease(fall)); rx = lerp(rx, (wAt(113 - i * 3, st) / 2 + 2) * s, ease(fall));
      }
      ring(ctx, cx, G.y(u), rx, 3.6 * s * (1 + fall), frac, 3.4 * s, part);
    }
  }
  // the last turn, going over the tip: how high it is and how wide
  function loopAt(st) {
    var L = st.lock > 1 ? 2 - st.lock : st.lock, u0 = ringU(Math.max(0, Math.ceil(st.wraps - 1e-6) - 1)), e;
    var tip = wAt(0, st) / 2 + 7, nk = wAt(31, st) / 2 + 3;
    if (L < 0.5) { e = ease(L * 2); return [lerp(u0, -12, e), lerp(wAt(u0, st) / 2 + 3, tip, e), u0]; }
    e = ease(L * 2 - 1); return [lerp(-12, 31, e), lerp(tip, nk, e), u0];
  }
  function lockLoop(ctx, st, G, part) {
    if (st.lock <= 0.001 || st.lock >= 1.999 || st.wraps < 0.5 || st.drop > 0) return;
    if (st.slide > 0 && st.lock > 1.5) return;   // it has joined the stack
    var s = G.s, l = loopAt(st), y = G.y(l[0]), rx = l[1] * s, yt = G.y(l[2]), rn = (wAt(l[2], st) / 2 + 2.6) * s;
    if (part === "front") {
      ctx.strokeStyle = BAND; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(CX - rn, yt); ctx.lineTo(CX - rx * 0.96, y); ctx.moveTo(CX + rn, yt); ctx.lineTo(CX + rx * 0.96, y); ctx.stroke();
    }
    ring(ctx, CX, y, rx, 3.6 * s, 1, 3.4 * s, part);
  }
  function folds(ctx, st, G, front) {
    if (st.g < 0.05 || st.tab > 0.5) return;
    var s = G.s, A = angle(st), wound = Math.min(2.3, 2.4 * st.twist) * 2 * Math.PI;
    ctx.lineCap = "round";
    for (var k = 0; k < 6; k++) {
      var on = false, dark = 0;
      ctx.beginPath();
      for (var u = 42; u < 288; u += u < 96 ? 1.5 : 9) {
        var a = 6.283 * k / 6 + 0.4 + A + wound * (ease((u - 26) / 66) - 1), c = Math.cos(a);
        if ((c > 0) === front && (u < 150 || k % 3 === 0)) {
          var x = CX + Math.sin(a) * (wAt(u, st) / 2 - 0.5) * s;
          if (on) ctx.lineTo(x, G.y(u)); else ctx.moveTo(x, G.y(u));
          on = true; dark = Math.max(dark, u < 100 ? 0.9 : Math.abs(c) * 0.6);
        } else on = false;
      }
      ctx.strokeStyle = "rgba(70,76,84," + ((front ? 0.5 : 0.16) * st.g * dark) + ")"; ctx.lineWidth = 1.4 * s; ctx.stroke();
    }
  }
  /* a finger: its tip, and the way back to the hand */
  function digit(ctx, x, y, bx, by, w, nail) {
    var L = Math.hypot(bx - x, by - y);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(by - y, bx - x));
    ctx.beginPath(); ctx.moveTo(L, -w * 0.6); ctx.lineTo(w / 2, -w / 2); ctx.arc(w / 2, 0, w / 2, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(L, w * 0.6);
    ctx.closePath(); ctx.fillStyle = "#E8B48C"; ctx.fill(); ctx.strokeStyle = "#C48A62"; ctx.lineWidth = 1.6; ctx.stroke();
    if (nail) { ctx.fillStyle = "#F8DAC8"; ctx.beginPath(); ctx.ellipse(w * 0.42, 0, w * 0.26, w * 0.27, 0, 0, 6.283); ctx.fill(); }
    ctx.lineWidth = 1.2; ctx.beginPath();
    [1.7, 1.95].forEach(function (k) { ctx.moveTo(w * k, -w * 0.26); ctx.lineTo(w * k, w * 0.26); }); ctx.stroke();
    ctx.restore();
  }
  /* the hand that holds the mouth: a finger behind it, the thumb in front */
  function pinch(ctx, at, on, front, way) {
    if (on < 0.02) return;
    if (way !== undefined) {
      var d = 30 + (1 - ease(on)) * 330, c = Math.cos(way), sn = Math.sin(way), hx = at[0] + c * (d - 30), hy = at[1] - 10 + sn * (d - 30);
      if (front) digit(ctx, hx - c * 6, hy - sn * 6, hx + c * 300 - sn * 40, hy + sn * 300 + c * 40, 22, true); else digit(ctx, hx - c * 10, hy - sn * 10, hx + c * 300 + sn * 40, hy + sn * 300 - c * 40, 20, false);
      return;
    }
    var x = at[0], y = at[1] - (1 - ease(on)) * (at[1] + 60);
    if (front) digit(ctx, x - 3, y + 11, x + 52, y - 260, 25, true); else digit(ctx, x + 5, y + 9, x - 40, y - 260, 23, false);
  }
  /* the finger that holds one end of the band. It stays put; the bag turns. */
  function finger(ctx, st, G) {
    if (st.hold < 0.02) return;
    var s = G.s, n = Math.max(1, Math.ceil(st.wraps - 1e-6)), u = ringU(n - 1), out = (1 - ease(st.hold)) * 260, w = 24;
    var cx = CX + (wAt(u, st) / 2 + 2.6) * s, cy = G.y(u), x = cx + Math.max(30, 128 - 17 * st.wraps) * s, y = cy + 2, over = st.lock > 0.001 && st.lock < 1.999;
    if (over) { var l = loopAt(st); x = CX + l[1] * s - 3; y = G.y(l[0]); }
    else if (st.lock >= 1.999 && st.wraps > 0) x = lerp(CX + (wAt(u, st) / 2 + 3) * s, x, st.hold);
    x += out;
    var tied = st.wraps > 0.12 && !over && out < 200, hx = x + 7;
    ctx.strokeStyle = BAND2; ctx.lineWidth = Math.max(2, 4 - (x - cx) / 60) * Math.sqrt(s); ctx.lineCap = "round";
    if (tied) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(hx, y - 10); ctx.stroke(); ctx.strokeStyle = BAND; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(hx, y + 10); ctx.stroke(); }
    digit(ctx, x, y, x + 280, y + 36, w, true);
    ctx.strokeStyle = BAND; ctx.lineWidth = 3.4;
    if (tied) {
      ctx.beginPath(); ctx.ellipse(hx, y, 5, 13, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      if (st.knot > 0.02) { ctx.globalAlpha = st.knot; ctx.beginPath(); ctx.ellipse(hx + 12, y + 1, 5, 14, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); ctx.globalAlpha = 1; }
    } else if (!over && st.wraps <= 0.12) {   // nothing on it yet, or nothing left: the band hangs from the finger
      ctx.beginPath(); ctx.ellipse(x + 10, y + 14, 12, 25, 0, 0, 6.283); ctx.stroke();
    }
  }
  function knotTail(ctx, st, G) {
    var s = G.s, n = Math.ceil(st.wraps - 1e-6);
    if (n <= 0) return;
    var y = G.y(ringU(n - 1));
    if (st.knot > 0.02 && st.hold < 0.5 && st.drop < 0.02) {   // the little-finger knot, sitting on the top turn
      ctx.globalAlpha = st.knot; ctx.strokeStyle = BAND; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.ellipse(CX + 15 * s, y - 2 * s, 5 * s, 3 * s, 0.5, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (st.drop > 0.02) return;
    if (st.tuck > 0.02) {
      ctx.globalAlpha = st.tuck; ctx.strokeStyle = BAND; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(CX + 14 * s, y); ctx.quadraticCurveTo(CX + 18 * s, y - 16 * s, CX + 8 * s, y - 24 * s * st.tuck); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (st.pull > 0.02) {
      ctx.strokeStyle = BAND; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(CX + 14 * s, y); ctx.lineTo(CX + (14 + 70 * st.pull) * s, y - 30 * s * st.pull); ctx.stroke();
    }
  }
  function straw(ctx, st, G) {
    if (st.straw < 0.02) return;
    var s = G.s, off = (1 - st.straw) * 360, x = CX + 2 * s;
    var y0 = G.y(-70) - off, y1 = G.y(250) - off;
    ctx.save();
    ctx.lineCap = "round"; ctx.strokeStyle = "#F7F7F2"; ctx.lineWidth = 8 * s;
    ctx.beginPath(); ctx.moveTo(x + 10 * s, y0); ctx.lineTo(x, y1); ctx.stroke();
    ctx.strokeStyle = "#E23B5A"; ctx.lineWidth = 8 * s; ctx.setLineDash([7 * s, 9 * s]);
    ctx.beginPath(); ctx.moveTo(x + 10 * s, y0); ctx.lineTo(x, y1); ctx.stroke();
    ctx.restore();
  }
  function string(ctx, st, G) {
    if (st.string < 0.02) return;
    var s = G.s;
    ctx.save(); ctx.strokeStyle = "#EC407A"; ctx.lineWidth = 4 * s; ctx.lineCap = "round";
    ctx.setLineDash([520 * s * st.string, 2000]);
    ctx.beginPath(); ctx.moveTo(CX - 12 * s, G.y(86));
    ctx.bezierCurveTo(CX - 90 * s, G.y(60), CX - 70 * s, G.y(-100), CX, G.y(-104));
    ctx.bezierCurveTo(CX + 70 * s, G.y(-100), CX + 90 * s, G.y(60), CX + 12 * s, G.y(86));
    ctx.stroke(); ctx.restore();
  }
  function bowl(ctx, st, part) {
    if (st.bowl < 0.02) return;
    var y = 318, rx = 168;
    ctx.save(); ctx.translate(-(1 - ease(st.bowl)) * 440, 0);
    if (part === "back") {
      ctx.fillStyle = "#E6DECF"; ctx.beginPath(); ctx.ellipse(CX, y, rx, 24, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.ellipse(CX, y, rx, 24, 0, 0, Math.PI); ctx.lineTo(CX - rx, y);
      ctx.bezierCurveTo(CX - rx + 6, y + 70, CX - 60, y + 80, CX, y + 80); ctx.bezierCurveTo(CX + 60, y + 80, CX + rx - 6, y + 70, CX + rx, y);
      ctx.fill();
      ctx.strokeStyle = "#283A6E"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(CX, y + 14, rx - 6, 26, 0, 0.15, Math.PI - 0.15); ctx.stroke();
      ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(CX, y, rx, 24, 0, 0, Math.PI); ctx.stroke();
    }
    ctx.restore();
  }
  function plate(ctx, st) {   // rice waiting for the sauce
    if (st.plate < 0.02) return;
    ctx.save(); ctx.translate((1 - ease(st.plate)) * 440, 0);
    ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(CX + 30, 364, 150, 22, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = "#283A6E"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#F1E8CF"; ctx.strokeStyle = "#D9CCA6"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(CX + 34, 360, 92, 24, 0, Math.PI, 2 * Math.PI); ctx.ellipse(CX + 34, 360, 92, 9, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (st.pour > 0.12) { ctx.fillStyle = (C[st.contents] || C.curry)[0]; ctx.beginPath(); ctx.ellipse(CX + 52 * st.size, 341, 34 * ease(st.pour), 7 * ease(st.pour), 0, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
  function miniBag(ctx, st, G) {
    if (st.piggy < 0.02) return;
    var s = G.s * 0.36, f = beside(st), out = ease(clamp(st.pfall * 2)), down = ease(clamp(st.pfall * 2 - 1)), up = st.bowl > 0.5;
    var x = CX + 46 * G.s * Math.cos(st.pfall > 0 ? 0 : f) + (1 - ease(st.piggy)) * 190 * G.s + out * (up ? 130 : 118), top = G.y(60) - 50 * s;
    top += up ? -20 * out : (354 - 324 * s - top) * down;
    var held = st.piggy < 0.999 || st.pfall > 0 ? Math.min(1, st.pfall > 0 ? st.pfall * 8 : (1 - st.piggy) * 5) * (up ? 1 : 1 - clamp(st.pfall * 8 - 7)) : 0;
    pinch(ctx, [x, top + 5], held, false);
    ctx.save(); ctx.translate(x, top); ctx.rotate(-0.32 * Math.cos(f) * (1 - out)); ctx.translate(-x, -top);
    var mst = merge(DEF, {g: 1, air: 1, size: s, level: 140});
    var MG = {s: s, top: top, y: function (u) { return top + u * s; }};
    var save = CX; CX = x;
    var clip = function () { bodyPath(ctx, mst, MG, 38); };
    bodyPath(ctx, mst, MG, 38); ctx.fillStyle = PLASTIC; ctx.fill();
    contents(ctx, merge(mst, {contents: "namplaprik"}), MG, 11, clip);
    bodyPath(ctx, mst, MG, 38); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
    tipPath(ctx, mst, MG, 0); plastic(ctx, 1);
    CX = save; ctx.restore();
    pinch(ctx, [x, top + 5], held, true);
  }

  function drawBalloon(ctx, st, seed) {
    var G = geo(st), s = G.s, u0 = st.tab > 0.5 ? Math.min(30, st.folds * 14) * (1 - ease(st.g)) : 0, behind = Math.sin(beside(st)) > 0.02;
    var tip = function () {   // folded down beside the neck when fold > 0, and then it goes round with it
      ctx.save();
      if (st.fold > 0.001) {
        var px = CX, py = G.y(40), ef = ease(st.fold), c = st.drop > 0 ? 1 : Math.cos(beside(st)), cc = Math.abs(c) < 0.12 ? 0.12 : c;
        ctx.translate(px + 4 * s * ef * c, py); ctx.scale(lerp(1, cc, clamp(ef * 4 - 3)), 1); ctx.rotate(ef * Math.PI * 0.96); ctx.scale(1 - 0.55 * ef, 1); ctx.translate(-px, -py);
      }
      tipPath(ctx, st, G, u0); plastic(ctx, s);
      if (st.g > 0.6 && st.tab < 0.5) {   // gathers
        ctx.strokeStyle = "rgba(70,76,84,.22)"; ctx.lineWidth = 1.2 * s; ctx.beginPath();
        for (var i = -2; i <= 2; i++) { ctx.moveTo(CX + i * 3 * s, G.y(38)); ctx.lineTo(CX + i * wAt(4, st) * 0.21 * s, G.y(7)); } ctx.stroke();
      }
      if (st.tab > 0.5) {   // fold lines on the folded mouth
        ctx.strokeStyle = "rgba(70,76,84,.45)"; ctx.lineWidth = 1.5 * s;
        var nf = Math.round(st.folds);
        for (var f = 1; f <= nf; f++) { var uu = u0 + f * 9; var ww = wAt(uu, st) / 2 * s; ctx.beginPath(); ctx.moveTo(CX - ww, G.y(uu)); ctx.lineTo(CX + ww, G.y(uu)); ctx.stroke(); }
        if (st.g > 0.5) { ctx.globalAlpha = (st.g - 0.5) * 2; ctx.beginPath(); ctx.moveTo(CX - 23 * s, G.y(4)); ctx.lineTo(CX - 6 * s, G.y(36)); ctx.moveTo(CX + 23 * s, G.y(4)); ctx.lineTo(CX + 6 * s, G.y(36)); ctx.stroke(); ctx.globalAlpha = 1; }
      }
      ctx.restore();
    };
    var tipBack = st.fold > 0.9 && behind;
    // the far side of the band, and whatever is round the back, go behind the plastic
    if (st.piggy > 0.02 && behind && st.pfall === 0) miniBag(ctx, st, G);
    if (tipBack) tip();
    rings(ctx, st, G, "back"); lockLoop(ctx, st, G, "back");
    var clip = function () { bodyPath(ctx, st, G, 38); };
    bodyPath(ctx, st, G, 38); ctx.fillStyle = PLASTIC; ctx.fill();
    folds(ctx, st, G, false);
    straw(ctx, st, G);
    contents(ctx, st, G, seed, clip);
    bodyPath(ctx, st, G, 38); ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max(1.3, 2.2 * s); ctx.stroke();
    if (!tipBack) tip();
    folds(ctx, st, G, true);
    shine(ctx, G);
    if (st.piggy > 0.02 && !(behind && st.pfall === 0)) miniBag(ctx, st, G);
    if (cutBand(st)) blade(ctx, st, -1);   // one blade goes under the turns
    rings(ctx, st, G, "front"); lockLoop(ctx, st, G, "front");
    knotTail(ctx, st, G);
    string(ctx, st, G);
    if (st.corner > 0.01) {
      ctx.fillStyle = "#FBF6EC"; ctx.globalAlpha = st.corner;
      ctx.beginPath(); ctx.moveTo(CX + 44 * s, G.y(322)); ctx.lineTo(CX + 66 * s, G.y(306)); ctx.lineTo(CX + 72 * s, G.y(330)); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (st.pour > 0.01) {   // sauce running from the snipped corner down to the plate
      var cx2 = CX + 52 * s, cy2 = G.y(316), far = 340 + st.lift - cy2;
      ctx.strokeStyle = (C[st.contents] || C.curry)[0]; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx2, cy2); ctx.lineTo(cx2, cy2 + far * Math.min(1, st.pour * st.pour * 40)); ctx.stroke();
    }
  }

  /* ---------- rolled dry bag ---------- */
  function drawRoll(ctx, st, seed) {
    var yT = 60 + ease(st.roll) * 92, x0 = CX - 88, x1 = CX + 88, yB = 352;
    rr(ctx, x0, yT, x1 - x0, yB - yT, 14); ctx.fillStyle = PLASTIC; ctx.fill();
    ctx.save(); rr(ctx, x0, yT, x1 - x0, yB - yT, 14); ctx.clip();
    ctx.fillStyle = C.rice[0]; ctx.fillRect(x0, 176, x1 - x0, yB);
    var r = rng(seed);
    ctx.fillStyle = "#E1D6B8";
    for (var i = 0; i < 90; i++) { ctx.beginPath(); ctx.ellipse(x0 + r() * 176, 182 + r() * 170, 4, 1.8, r() * 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    rr(ctx, x0, yT, x1 - x0, yB - yT, 14); ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
    if (st.roll > 0.02) {
      ctx.globalAlpha = clamp(st.roll * 3);
      rr(ctx, x0 - 4, yT - 14, x1 - x0 + 8, 28, 14); ctx.fillStyle = "rgba(235,238,242,.95)"; ctx.fill(); ctx.strokeStyle = EDGE; ctx.stroke();
      ctx.strokeStyle = "rgba(70,76,84,.4)"; ctx.lineWidth = 1.5;
      for (var k = 0; k < 4; k++) { var x = x0 + 30 + k * 40; ctx.beginPath(); ctx.arc(x, yT, 9, -1.2, 1.9); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "rgba(255,255,255,.75)"; rr(ctx, x0 + 18, 200, 8, 120, 4); ctx.fill();
    if (st.slim > 0.5) blade(ctx, st, -1);
    if (st.drop > 0) {   // off the bottom, or cut: either way it ends up on the counter
      var d = st.drop, off = clamp((d - 0.55) / 0.45), rise = 64 * Math.sin(Math.PI * d);
      ctx.strokeStyle = BAND; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath();
      if (st.slim > 0.5) {
        var t = Math.min(1, d * 1.2), yy = 248 - 50 * t * (1 - t) + 116 * t * t;
        ctx.moveTo(CX - 92 + 10 * t, yy - 6 * t); ctx.bezierCurveTo(CX - 40, yy + 14 * t, CX + 20, yy - 16 * t, CX + lerp(92, 60, t), yy + 4 * t); ctx.stroke();
      } else if (off <= 0) {
        var b0 = lerp(248, 350, ease(d / 0.55)); ctx.moveTo(CX - 92, b0); ctx.lineTo(CX + 92, b0); ctx.stroke();
      } else { ctx.ellipse(CX + 152 * ease(off), lerp(352, 364 + rise, off * off), lerp(90, 24, ease(off)), lerp(2, 7, off), 0, 0, 6.283); ctx.stroke(); }
    } else if (st.band > 0.02) {
      var b = ease(st.band), by = lerp(-30, 248, Math.min(1, b * 1.15)), ext = lerp(108, 92, clamp(b * 8 - 7));
      var away = clamp(b * 10 - 9) * 260;
      if (b < 0.999) { digit(ctx, CX - ext - 12 - away, by + 2, CX - 300 - away, by - 50, 24, true); digit(ctx, CX + ext + 12 + away, by + 2, CX + 300 + away, by - 50, 24, true); }
      ctx.strokeStyle = BAND; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(CX - ext, by); ctx.lineTo(CX + ext, by); ctx.stroke();
      ctx.strokeStyle = BAND2; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(CX - ext, by - 3, 4, 4, 0, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(CX + ext, by - 3, 4, 4, 0, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- a knot tied in the bag's own neck ---------- */
  function knotStage(i, n) {
    var pts = [], t, k;
    for (k = 0; k < n; k++) {
      t = k / (n - 1);
      var p;
      if (i === 0) p = [3 * Math.sin(t * 6), -t * 160];
      else if (i === 3) {
        if (t < 0.35) p = [0, -t / 0.35 * 30];
        else if (t < 0.8) { var a = Math.PI + (t - 0.35) / 0.45 * 2 * Math.PI * 0.85; p = [8 + 8 * Math.cos(a), -34 + 8 * Math.sin(a)]; }
        else p = [lerp(2, 12, (t - 0.8) / 0.2), lerp(-36, -130, (t - 0.8) / 0.2)];
      } else {
        var cx = 17, cy = -44, R = 17;
        if (t < 0.35) p = [0, -t / 0.35 * 44];
        else if (t < 0.8) { var b = Math.PI + (t - 0.35) / 0.45 * 2 * Math.PI * 0.82; p = [cx + R * Math.cos(b), cy + R * Math.sin(b)]; }
        else {
          var e = (t - 0.8) / 0.2, b2 = Math.PI + 2 * Math.PI * 0.82, sx = cx + R * Math.cos(b2), sy = cy + R * Math.sin(b2);
          p = i === 1 ? [lerp(sx, -34, e), lerp(sy, -32, e)] : [lerp(sx, cx + 12, e), lerp(sy, -120, e)];
        }
      }
      pts.push(p);
    }
    return pts;
  }
  // the same strip of plastic at every stage: n points along a path, cut to one length
  function lengthOf(path, len, n) {
    var out = [path[0]], want = len / (n - 1), i = 1, p = path[0], q, d;
    while (out.length < n) {
      q = path[i]; d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d >= want || i === path.length - 1) { var k = want / (d || 1); p = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; out.push(p); want = len / (n - 1); if (i === path.length - 1 && d < want) { var l = path[i - 1], m = Math.hypot(q[0] - l[0], q[1] - l[1]) || 1; path = path.concat([[q[0] + (q[0] - l[0]) / m * 200, q[1] + (q[1] - l[1]) / m * 200]]); i++; } }
      else { want -= d; p = q; i++; }
    }
    return out;
  }
  var KS = [0, 1, 2, 3].map(function (i) { return lengthOf(knotStage(i, 160), 146, 48); });
  function tailEnd(st) {
    var k = Math.max(0, Math.min(3, st.k)), i = Math.min(2, Math.floor(k)), f = k - i, G = geo({size: 0.8});
    return [CX + lerp(KS[i][47][0], KS[i + 1][47][0], f), G.y(74) + lerp(KS[i][47][1], KS[i + 1][47][1], f) + 10];
  }
  function drawKnot(ctx, st, seed) {
    var bst = merge(st, {g: 1, air: 0.7, size: 0.8}), G = geo(bst), s = G.s;
    var clip = function () { bodyPath(ctx, bst, G, 70); };
    bodyPath(ctx, bst, G, 70); ctx.fillStyle = PLASTIC; ctx.fill();
    contents(ctx, merge(bst, {ice: 1}), G, seed, clip);
    bodyPath(ctx, bst, G, 70); ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
    shine(ctx, G);
    var k = Math.max(0, Math.min(3, st.k)), i = Math.min(2, Math.floor(k)), f = k - i, A = KS[i], B = KS[i + 1];
    var bx = CX, by = G.y(74), sc = 1;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var path = function () { ctx.beginPath(); for (var j = 0; j < A.length; j++) ctx.lineTo(bx + lerp(A[j][0], B[j][0], f) * sc, by + lerp(A[j][1], B[j][1], f) * sc); };
    path(); ctx.strokeStyle = "rgba(70,76,84,.55)"; ctx.lineWidth = 13; ctx.stroke();
    path(); ctx.strokeStyle = "rgba(250,252,255,.96)"; ctx.lineWidth = 9.5; ctx.stroke();
    ctx.strokeStyle = "rgba(70,76,84,.35)"; ctx.lineWidth = 1.2;
    for (var j = 2; j < A.length - 2; j += 3) {
      var x = bx + lerp(A[j][0], B[j][0], f) * sc, y = by + lerp(A[j][1], B[j][1], f) * sc;
      ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x + 4, y - 2); ctx.stroke();
    }
    if (k > 2) { ctx.fillStyle = "rgba(240,243,247,1)"; ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bx + 6, by - 34, 13 * (k - 2), 11 * (k - 2), 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  }

  /* ---------- carrier bag handles ---------- */
  function hStage(i, side, n) {
    var pts = [], bx = CX + side * 80, by = 172;
    for (var k = 0; k < n; k++) {
      var t = k / (n - 1), p;
      if (i === 0) p = [lerp(bx, CX + side * 66, t) + side * 14 * Math.sin(Math.PI * t), lerp(by, 56, t)];
      else if (i === 1) p = [lerp(bx, CX - side * 34, t) + side * 10 * Math.sin(Math.PI * t), lerp(by, 66, t) - 20 * Math.sin(Math.PI * t)];
      else if (i === 2) p = t < 0.7 ? [lerp(bx, CX, t / 0.7), lerp(by, 112, t / 0.7) - 16 * Math.sin(Math.PI * t / 0.7)] : [lerp(CX, CX - side * 34, (t - 0.7) / 0.3), lerp(112, 70, (t - 0.7) / 0.3)];
      else p = t < 0.78 ? [lerp(bx, CX, t / 0.78), lerp(by, 106, t / 0.78) - 14 * Math.sin(Math.PI * t / 0.78)] : [lerp(CX, CX - side * 20, (t - 0.78) / 0.22), lerp(106, 80, (t - 0.78) / 0.22)];
      pts.push(p);
    }
    return pts;
  }
  function handle(i, side) { return lengthOf(hStage(i, side, 120), 150, 30); }
  var HS = {"-1": [0, 1, 2, 3].map(function (i) { return handle(i, -1); }), "1": [0, 1, 2, 3].map(function (i) { return handle(i, 1); })};
  function handEnds(st) {
    var h = Math.max(0, Math.min(3, st.h)), i = Math.min(2, Math.floor(h)), f = h - i;
    return [-1, 1].map(function (sd) { var a = HS[sd][i][29], b = HS[sd][i + 1][29]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f) + 8]; });
  }
  function drawHandles(ctx, st, seed) {
    var x0 = CX - 102, x1 = CX + 102, y0 = 170, y1 = 356;
    var body = function () { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1 + 4, y1 - 20); ctx.quadraticCurveTo(x1 + 4, y1, x1 - 16, y1);
    ctx.lineTo(x0 + 16, y1); ctx.quadraticCurveTo(x0 - 4, y1, x0 - 4, y1 - 20); ctx.closePath(); };
    body();
    ctx.fillStyle = PLASTIC; ctx.fill();
    var r = rng(seed);
    for (var i = 0; i < 6; i++) {   // mangoes
      var mx = CX - 70 + (i % 3) * 70 + (r() - 0.5) * 10, my = 300 - Math.floor(i / 3) * 62 + (r() - 0.5) * 8;
      ctx.save(); ctx.translate(mx, my); ctx.rotate(-0.5 + r());
      ctx.fillStyle = i % 2 ? "#F6C445" : "#F2A93B"; ctx.beginPath(); ctx.ellipse(0, 0, 38, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7BAA3A"; ctx.beginPath(); ctx.ellipse(-34, -4, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    body(); ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
    var h = Math.max(0, Math.min(3, st.h)), i0 = Math.min(2, Math.floor(h)), f = h - i0;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var cut = ease(st.sever), CUT = 15, LIMP = [];   // one handle is snipped beside the knot; its stump folds over
    for (var q = 0; q < 30; q++) { var qa = Math.PI * Math.min(1, q / CUT); LIMP.push([CX - 80 - 24 * (1 - Math.cos(qa)), 172 - 30 * Math.sin(qa) + Math.max(0, q / CUT - 0.5) * 40]); }
    var swing = function (fn) { ctx.save(); if (cut > 0) { ctx.translate(CX + 80, 172); ctx.rotate(cut * 3.6); ctx.translate(-CX - 80, -172); } fn(); ctx.restore(); };
    var strip = function (side, from, to) {
      var A = HS[side][i0], B = HS[side][i0 + 1];
      var path = function () { ctx.beginPath(); for (var j = from; j < to; j++) if (side < 0 && from === 0 && cut > 0) ctx.lineTo(lerp(lerp(A[j][0], B[j][0], f), LIMP[j][0], cut), lerp(lerp(A[j][1], B[j][1], f), LIMP[j][1], cut)); else ctx.lineTo(lerp(A[j][0], B[j][0], f), lerp(A[j][1], B[j][1], f)); };
      path(); ctx.strokeStyle = "rgba(70,76,84,.5)"; ctx.lineWidth = 22; ctx.stroke();
      path(); ctx.strokeStyle = "rgba(250,252,255,.97)"; ctx.lineWidth = 18; ctx.stroke();
      path(); ctx.strokeStyle = "rgba(70,76,84,.25)"; ctx.lineWidth = 3; ctx.stroke();
    };
    if (cut > 0) { strip(-1, 0, CUT); swing(function () { strip(-1, CUT, 30); }); } else strip(-1, 0, 30);
    swing(function () {
    strip(1, 0, 30);
    if (h > 1.5) {
      var a = clamp((h - 1.5) * 2), big = h > 2 ? 1 + (h - 2) * 0.35 : 1;
      ctx.fillStyle = "#F2F4F7"; ctx.strokeStyle = EDGE; ctx.lineWidth = 2; big *= a;
      ctx.beginPath(); ctx.ellipse(CX, h > 2 ? lerp(110, 104, h - 2) : 110, 15 * big, 12 * big, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (h > 2.2) { big = clamp((h - 2.2) * 1.4); ctx.beginPath(); ctx.ellipse(CX, 88, 14 * big, 11 * big, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
    if (st.bow > 0.02) {   // the loop is pulled out through the knot
      var bw = ease(st.bow);
      ctx.save(); ctx.translate(CX, 104); ctx.scale(bw, bw); ctx.translate(-CX, -104); ctx.strokeStyle = "rgba(70,76,84,.5)"; ctx.lineWidth = 14;
      var loops = function (col, lw) {
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.ellipse(CX - 40, 84, 36, 16, -0.35, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(CX + 8, 106); ctx.quadraticCurveTo(CX + 40, 100, CX + 60, 140); ctx.stroke();
      };
      loops("rgba(70,76,84,.5)", 14); loops("rgba(250,252,255,.97)", 10);
      ctx.fillStyle = "#F2F4F7"; ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(CX, 104, 14, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    });
  }

  /* ---------- flat bags: heat seal, staple ---------- */
  function drawFlat(ctx, st, seed) {
    var seal = st.style === "seal", x0 = seal ? CX - 82 : CX - 92, x1 = seal ? CX + 82 : CX + 92;
    var yT = seal ? 92 : 70 + ease(Math.min(st.folds, 2) / 2) * 32, yB = 350;
    var tearY = seal ? 128 : yT + 52;
    var body = function () { rr(ctx, x0, yT, x1 - x0, yB - yT, seal ? 6 : 12); };
    var paint = function () {
      body(); ctx.fillStyle = PLASTIC; ctx.fill();
      ctx.save(); body(); ctx.clip();
      var r = rng(seed);
      if (seal) { ctx.fillStyle = C.soy[0]; ctx.fillRect(x0, 178, x1 - x0, yB); ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(x0, 178, x1 - x0, 4); }
      else {
        for (var i = 0; i < 26; i++) {
          var x = x0 + 14 + r() * (x1 - x0 - 28), y = 190 + r() * 150;
          ctx.fillStyle = i % 2 ? "#E6B771" : "#D99A4E"; ctx.beginPath();
          for (var q = 0; q < 7; q++) { var a = q / 7 * Math.PI * 2, R = 14 + r() * 9; ctx.lineTo(x + R * Math.cos(a), y + R * 0.7 * Math.sin(a)); }
          ctx.fill();
        }
      }
      ctx.restore();
      body(); ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
      if (seal) {   // side seals and the notch
        ctx.strokeStyle = "rgba(70,76,84,.25)"; ctx.lineWidth = 1;
        for (var y = yT + 4; y < yB - 4; y += 5) { ctx.beginPath(); ctx.moveTo(x0 + 2, y); ctx.lineTo(x0 + 10, y); ctx.moveTo(x1 - 10, y); ctx.lineTo(x1 - 2, y); ctx.stroke(); }
        ctx.fillStyle = "#FBF6EC"; ctx.beginPath(); ctx.moveTo(x0 - 1, tearY - 7); ctx.lineTo(x0 + 9, tearY); ctx.lineTo(x0 - 1, tearY + 7); ctx.fill();
        if (st.seal > 0.02) {
          ctx.globalAlpha = st.seal; ctx.fillStyle = "rgba(200,205,212,.7)"; ctx.fillRect(x0, yT, x1 - x0, 22);
          ctx.strokeStyle = "rgba(70,76,84,.45)";
          for (var xx = x0 + 3; xx < x1; xx += 5) { ctx.beginPath(); ctx.moveTo(xx, yT + 2); ctx.lineTo(xx, yT + 20); ctx.stroke(); }
          ctx.globalAlpha = 1;
        } else { ctx.strokeStyle = EDGE; ctx.beginPath(); ctx.moveTo(x0 + 10, yT + 2); ctx.quadraticCurveTo(CX, yT + 14, x1 - 10, yT + 2); ctx.stroke(); }
      } else {
        ctx.strokeStyle = "rgba(70,76,84,.45)"; ctx.lineWidth = 1.5;
        for (var f = 1; f <= Math.round(st.folds); f++) { ctx.beginPath(); ctx.moveTo(x0, yT + f * 9); ctx.lineTo(x1, yT + f * 9); ctx.stroke(); }
        if (st.label > 0.02) {
          var ly = yT - 18 - (1 - ease(st.label)) * 170, hold = st.label < 0.999 ? clamp((1 - st.label) * 8) : 0;
          if (hold) pinch(ctx, [CX, ly + 4], hold, false);
          ctx.fillStyle = "#FFF6DF"; rr(ctx, x0 - 6, ly, x1 - x0 + 12, 58, 4); ctx.fill(); ctx.strokeStyle = "#C9B58A"; ctx.stroke();
          ctx.fillStyle = "#C8102E"; ctx.fillRect(x0 + 18, ly + 14, 110, 9); ctx.fillStyle = "#283A6E"; ctx.fillRect(x0 + 18, ly + 31, 70, 6);
          ctx.fillStyle = "#D6A42C"; ctx.beginPath(); ctx.arc(x1 - 30, ly + 28, 13, 0, Math.PI * 2); ctx.fill();
          if (hold) pinch(ctx, [CX, ly + 4], hold, true);
          [-50, 50].forEach(function (dx, i) {
            var t = st.staple * 2 - i, up = Math.abs(1 - 2 * clamp(t)) * 190;
            if (t >= 0.5) { ctx.strokeStyle = "#7D858F"; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(CX + dx - 12, ly + 46); ctx.lineTo(CX + dx + 12, ly + 46); ctx.stroke(); }
            if (t > 0 && t < 1) { ctx.fillStyle = "#B7243A"; rr(ctx, CX + dx - 20, ly - 170 - up, 40, 208, 7); ctx.fill(); ctx.fillStyle = "#8C96A1"; rr(ctx, CX + dx - 16, ly + 34 - up, 32, 16, 3); ctx.fill(); }
          });
        }
      }
    };
    var bar = function (front) {
      if (!seal || st.jaw < 0.01) return;
      var d = (1 - ease(st.jaw)) * 150, y = yT - 1 + (front ? d * 0.9 : -d);
      ctx.fillStyle = front ? "#3C4149" : "#2C3036"; rr(ctx, x0 - 26, y, x1 - x0 + 52, 24, 4); ctx.fill();
      ctx.fillStyle = "rgba(255,90,40," + (0.35 + 0.5 * st.jaw) + ")"; ctx.fillRect(x0 - 20, front ? y : y + 21, x1 - x0 + 40, 3);
    };
    bar(0);
    if (st.tear > 0.01) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, tearY, W, H); ctx.clip(); paint(); ctx.restore();
      ctx.save();
      ctx.translate(x1, tearY); ctx.rotate(ease(st.tear) * 0.5); ctx.translate(-x1, -tearY - ease(st.tear) * 6);
      ctx.beginPath(); ctx.rect(-W, -H, 3 * W, H + tearY); ctx.clip();
      paint(); ctx.restore();
      ctx.save(); ctx.translate(x1, tearY); ctx.rotate(ease(st.tear) * 0.5); ctx.translate(-x1, -tearY - ease(st.tear) * 6);
      digit(ctx, x0 + 26, yT + 22, x0 - 20, -200, 24, true); ctx.restore();
    } else paint();
    bar(1);
  }

  /* ---------- scissors and arrows ---------- */
  // Blades close on what is between them, so one goes in front and one behind. Seen from that side they look nearly shut.
  function blade(ctx, st, sg) {
    if (st.scis < 0.02) return;
    var L = st.slim ? 130 : 150, open = st.sc * 0.5, far = (1 - ease(st.scis)) * 420;
    ctx.save(); ctx.translate(st.sx, st.sy); ctx.rotate(st.sa * Math.PI / 180); ctx.translate(-far, 0); ctx.scale(1, 0.42);
    ctx.rotate(sg * (0.03 + open / 2));
    ctx.fillStyle = sg < 0 ? "#C6CDD6" : "#DCE1E7"; ctx.beginPath(); ctx.moveTo(-6, -sg * 6); ctx.lineTo(L, sg * 1.5); ctx.lineTo(L * 0.12, sg * 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7C8794"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = sg < 0 ? "#1F5C98" : "#2F6FB0"; ctx.lineWidth = 10; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-28, sg * 14); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-48, sg * 24, 22, 15, sg * 0.2, 0, Math.PI * 2); ctx.stroke();
    if (sg > 0) { ctx.fillStyle = "#1E4F84"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function scissors(ctx, st) {
    blade(ctx, st, 1);
    if (st.sc > 0.5 && st.scis > 0.9 && !st.slim) {   // cut line
      ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = "rgba(200,16,46,.75)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(st.sx + 10, st.sy); ctx.lineTo(st.kind === "handles" ? st.sx + 165 : st.sx + 320, st.sy); ctx.stroke(); ctx.restore();
    }
  }
  function arrow(ctx, pts, a) {
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = ARROW; ctx.fillStyle = ARROW; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    ctx.beginPath(); pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
    var p1 = pts[pts.length - 1], p0 = pts[pts.length - 2], ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    ctx.translate(p1[0], p1[1]); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-10, -8); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function arc(cx, cy, rx, ry, a0, a1) { var p = []; for (var i = 0; i <= 20; i++) { var a = lerp(a0, a1, i / 20); p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return p; }
  function arrows(ctx, st, a) {
    var G = geo(st), s = G.s, k = st.arrows;
    if (!k) return;
    if (k === "spin") arrow(ctx, arc(CX, G.y(220), 130 * s, 22 * s, Math.PI - 0.3, 0.3), a);
    else if (k === "unspin") arrow(ctx, arc(CX, G.y(220), 130 * s, 22 * s, 0.3, Math.PI - 0.3), a);
    else if (k === "up") arrow(ctx, [[CX + 46 * s, G.y(70)], [CX + 46 * s, G.y(-30)]], a);
    else if (k === "out") { arrow(ctx, [[CX - 60, 52], [CX - 120, 40]], a); arrow(ctx, [[CX + 60, 52], [CX + 120, 40]], a); }
    else if (k === "pullend") arrow(ctx, [[CX + 40 * s, G.y(40)], [CX + 120 * s, G.y(10)]], a);
    else if (k === "tug") arrow(ctx, [[CX + 50 * s, G.y(80)], [CX + 50 * s, G.y(-30)]], a);
    else if (k === "down") arrow(ctx, [[CX + 120, 240], [CX + 120, 370]], a);
    else if (k === "sip") arrow(ctx, [[CX + 40, G.y(10)], [CX + 40, G.y(-70)]], a);
    else if (k === "pullknot") arrow(ctx, [[CX + 46, 60], [CX + 46, 10]], a);
    else if (k === "push") { arrow(ctx, [[CX + 70, 40], [CX + 30, 70]], a); }
    else if (k === "pushh") { arrow(ctx, [[CX - 150, 120], [CX - 70, 132]], a); arrow(ctx, [[CX + 150, 120], [CX + 70, 132]], a); }
    else if (k === "pullbow") arrow(ctx, [[CX + 66, 146], [CX + 120, 200]], a);
    else if (k === "tear") arrow(ctx, [[CX - 110, 132], [CX - 40, 118], [CX + 60, 112]], a);
  }

  function drawScene(ctx, st, seed) {
    if (st.kind === "roll") drawRoll(ctx, st, seed);
    else if (st.kind === "knot") drawKnot(ctx, st, seed);
    else if (st.kind === "handles") drawHandles(ctx, st, seed);
    else if (st.kind === "flat") drawFlat(ctx, st, seed);
    else drawBalloon(ctx, st, seed);
  }
  // where the hand takes hold of it
  function grip(st) {
    if (st.kind === "knot") return tailEnd(st);
    if (st.kind === "flat") return [CX, (st.style === "seal" ? 92 : 70 + ease(Math.min(st.folds, 2) / 2) * 32 - 18 * st.label) + 6];
    if (st.kind === "roll") return [CX, 60 + ease(st.roll) * 92];
    return [CX, geo(st).y(st.fold > 0.5 ? 36 : 12)];
  }
  function render(ctx, st, seed, a) {
    var G = geo(st), slimBand = st.slim > 0.5 && (st.kind === "roll" || cutBand(st));
    // up in the hand: to turn, to have a bowl slid under it, or over the plate
    var rise = 10 * ease(st.hang || 0) + 76 * Math.sin(Math.PI * st.bowl) + st.lift + 8 * st.string * (1 - st.bowl) + (st.kind === "roll" && st.slim < 0.5 ? 64 * Math.sin(Math.PI * st.drop) : 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#FBF6EC"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#EFE4CF"; ctx.fillRect(0, 334, W, 66);
    if (st.bowl < 0.5) {
      ctx.save(); ctx.filter = "none"; ctx.translate(CX, 356); ctx.scale(1, 0.1);
      var wide = (st.kind === "knot" ? 92 : st.kind === "balloon" ? 112 * st.size : 112) + rise * 0.2, g = ctx.createRadialGradient(0, 0, wide * 0.55, 0, 0, wide);
      g.addColorStop(0, "rgba(90,60,30," + 0.42 * (1 - Math.min(0.8, rise / 110)) + ")"); g.addColorStop(1, "rgba(90,60,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, wide, 0, 6.283); ctx.fill(); ctx.restore();
    }
    bowl(ctx, st, "back"); plate(ctx, st);
    var at = grip(st), way;
    if (st.kind === "knot") { var WAY = [-1.57, -2.85, -0.75, -1.3], k0 = Math.min(2, Math.floor(st.k)); way = lerp(WAY[k0], WAY[k0 + 1], st.k - k0); }
    ctx.save(); ctx.translate(0, -rise);
    if (st.sever > 0.001 && st.kind !== "handles") {
      var y = st.sy, e = ease(st.sever);
      ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, H); ctx.clip(); drawScene(ctx, st, seed); ctx.restore();
      if (e < 0.995) {   // what came off goes with the hand that held it
        ctx.save(); ctx.translate(-170 * e, -260 * e); ctx.translate(CX, y); ctx.rotate(-0.25 * e); ctx.translate(-CX, -y);
        pinch(ctx, at, 1, false, way);
        ctx.save(); ctx.beginPath(); ctx.rect(-200, -300, W + 400, 300 + y); ctx.clip(); drawScene(ctx, st, seed); ctx.restore();
        pinch(ctx, at, 1, true, way); ctx.restore();
      }
    } else {
      var ends = st.kind === "handles" ? handEnds(st) : null;
      if (ends) ends.forEach(function (p, i) { if (st.hand > 0.02) digit(ctx, p[0] + 4, p[1] - (1 - st.hand) * 200, p[0] + (i ? 60 : -60), p[1] - 260, 22, false); });
      else pinch(ctx, at, st.hand, false, way);
      if (!slimBand) blade(ctx, st, -1);
      drawScene(ctx, st, seed);
      if (st.kind === "balloon") finger(ctx, st, G);
      if (ends) ends.forEach(function (p, i) { if (st.hand > 0.02) digit(ctx, p[0] - 4, p[1] + 2 - (1 - st.hand) * 200, p[0] + (i ? 30 : -30), p[1] - 260, 24, true); });
      else pinch(ctx, at, st.hand, true, way);
    }
    ctx.restore();
    bowl(ctx, st, "front");
    scissors(ctx, st);
    arrows(ctx, st, a);
  }

  /* ---------- players ---------- */
  function Player(el, tie) {
    var cv = el.querySelector("canvas.film"), ctx = cv.getContext("2d"), cap = el.querySelector(".cap"), cnt = el.querySelector(".cnt");
    var lis = el.querySelectorAll("li[data-i]"), chips = el.querySelectorAll("[data-phase]"), playB = el.querySelector(".play");
    var steps = tie.steps, n = steps.length, states = [], froms = [], seed = 0, i;
    for (i = 0; i < tie.id.length; i++) seed = seed * 31 + tie.id.charCodeAt(i);
    var base = merge(merge(DEF, tie.base), {kind: tie.kind});
    states[0] = merge(base, steps[0].s); froms[0] = states[0];
    for (i = 1; i < n; i++) {
      var r = steps[i].s.reset;
      froms[i] = (r !== undefined) ? merge(states[r], {arrows: "", bowl: 0, scis: 0, sever: 0}) : states[i - 1];
      states[i] = merge(froms[i], steps[i].s);
      if (steps[i].s.scis === 1) froms[i] = merge(froms[i], {sx: states[i].sx, sy: states[i].sy, sa: states[i].sa, slim: states[i].slim, sc: 1});
    }
    var turns = function (k) { return k > 0 && k < n && tie.kind === "balloon" && !states[k].slide && (froms[k].twist !== states[k].twist && steps[k].p !== "scis" || froms[k].wraps !== states[k].wraps); };
    var bands = function (k) { return turns(k) && froms[k].wraps !== states[k].wraps; };
    var locks = function (k) { return k > 0 && k < n && froms[k].lock !== states[k].lock && !states[k].slide; };
    var same = function (k) { return k + 1 < n && steps[k + 1].p === steps[k].p && steps[k + 1].s.reset === undefined; };
    var rest = steps.map(function (st, k) {
      var t = states[k], f = {hand: 0, hang: 0, hold: 0}, cutting = st.p === "scis" && t.scis > 0.5 && !t.slim;
      if (t.arrows === "sip") return f;
      if (tie.kind === "balloon") {
        if (same(k) && (turns(k + 1) || turns(k) && (states[k + 1].fold !== t.fold || states[k + 1].piggy !== t.piggy || states[k + 1].knot !== t.knot)) && t.g === 1) f.hand = f.hang = 1;
        if (t.finger || same(k) && t.wraps > 0 && t.lock !== 1 && (bands(k + 1) || locks(k + 1) || bands(k) && f.hand)) f.hold = 1;
        if (cutting || t.lift > 0) f.hand = 1;
      } else if (tie.kind === "knot") f.hand = cutting || st.p !== "scis" && t.k < 3 ? 1 : 0;
      else if (tie.kind === "handles") f.hand = st.p !== "scis" && t.h < 3 && !t.bow ? 1 : 0;
      else if (tie.kind === "flat") f.hand = cutting ? 1 : 0;
      return f;
    });
    function holding(st, k, p) {   // hands come and go at the ends of a step and hold on through the middle
      var b = rest[k], f = k && steps[k].s.reset === undefined ? rest[k - 1] : k ? {hand: 0, hang: 0, hold: 0} : b, inn = clamp(p * 7), out = clamp((1 - p) * 7);
      var via = function (key, on) { return on ? (p < 0.5 ? lerp(f[key], 1, inn) : lerp(b[key], 1, out)) : lerp(f[key], b[key], inn); };
      var T = states[k], F = froms[k], spin = turns(k), act = tie.kind === "knot" ? F.k !== T.k : tie.kind === "handles" ? F.h !== T.h || F.bow !== T.bow : tie.kind === "roll" ? T.drop !== F.drop && !T.slim : F.bowl !== T.bowl || F.slide !== T.slide;
      st.hand = via("hand", spin || act); st.hang = via("hang", spin); st.hold = via("hold", bands(k) || locks(k));
      st.whirl = spin ? Math.min(inn, out) : 0;
    }
    var cur = 0, t0 = 0, playing = false, visible = false, userPaused = false, hands = null, holdUntil = 0, dpr = 1, dirty = true;
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = cv.clientWidth || W; cv.width = Math.round(w * dpr); cv.height = Math.round(w * H / W * dpr);
      ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); dirty = true;
    }
    function show(k, animate, told) {
      if (hands && !told) hands(k);
      cur = k; t0 = performance.now(); holdUntil = 0;
      if (!animate) t0 -= 1e6;
      cap.textContent = steps[k].t; cnt.textContent = (k + 1) + " / " + n;
      lis.forEach(function (li) { li.classList.toggle("on", +li.getAttribute("data-i") === k); });
      chips.forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-phase") === steps[k].p ? "true" : "false"); });
      dirty = true;
    }
    function draw(k, p) {
      var st = mix(froms[k], states[k], ease(p));
      st.kind = tie.kind; holding(st, k, p);
      render(ctx, st, seed, Math.min(1, p * 3));
    }
    function frame(now) {
      if (hands || !dirty && !playing) return;
      var ms = Math.max(1, steps[cur].ms), p = clamp((now - t0) / ms);
      draw(cur, p);
      dirty = p < 1;
      if (playing && p >= 1) {
        if (!holdUntil) holdUntil = now + (cur === n - 1 ? 2600 : 1100);
        else if (now >= holdUntil) show(cur === n - 1 ? 0 : cur + 1, true);
      }
    }
    function setPlay(on) { playing = on; playB.textContent = on ? UI.pause : UI.play; playB.setAttribute("aria-pressed", on ? "true" : "false"); dirty = true; }
    playB.addEventListener("click", function () { userPaused = playing; setPlay(!playing); if (playing && cur === n - 1) show(0, true); });
    el.querySelector(".prev").addEventListener("click", function () { setPlay(false); userPaused = true; show(Math.max(0, cur - 1), true); });
    el.querySelector(".next").addEventListener("click", function () { setPlay(false); userPaused = true; show(Math.min(n - 1, cur + 1), true); });
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        var ph = c.getAttribute("data-phase");
        for (var k = 0; k < n; k++) if (steps[k].p === ph) { show(k, true); break; }
        if (hands) return; setPlay(!REDUCED); userPaused = REDUCED;
      });
    });
    lis.forEach(function (li) { li.addEventListener("click", function () { setPlay(false); userPaused = true; show(+li.getAttribute("data-i"), true); }); });
    var q = /[?&]s=(\d+)/.exec(location.search);
    var ds = el.getAttribute("data-step");
    size(); show(ds !== null ? +ds : q ? Math.min(n - 1, +q[1]) : 0, false);
    if (q || ds !== null) userPaused = true;
    el.knot = {   // hands.js works the balloon through this
      hands: function (go) { hands = go; setPlay(false); if (!go) { size(); dirty = true; } },
      sync: function (k) { show(k, false, true); }, draw: draw
    };
    return {
      frame: frame, size: size, el: el,
      vis: function (v) { visible = v; if (v && !hands && !userPaused && !REDUCED && !playing) setPlay(true); if (!v && playing) setPlay(false); }
    };
  }

  var players = [];
  document.querySelectorAll(".tie[data-tie]").forEach(function (el) {
    var id = el.getAttribute("data-tie"), tie = DATA.filter(function (d) { return d.id === id; })[0];
    if (tie) players.push(Player(el, tie));
  });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { players.forEach(function (p) { if (p.el === e.target) p.vis(e.isIntersecting); }); });
    }, {threshold: 0.45});
    players.forEach(function (p) { io.observe(p.el); });
  }
  var rz;
  addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { players.forEach(function (p) { p.size(); }); }, 120); });
  (function loop(now) { players.forEach(function (p) { p.frame(now); }); requestAnimationFrame(loop); })(performance.now());
})();
