/* Bag Knots: every tie drawn as keyframes. Data: window.KNOTS (tools/ties.py), words: window.KNOTS_UI. */
(function () {
  "use strict";
  var DATA = window.KNOTS || [], UI = window.KNOTS_UI || {};
  var W = 480, H = 400, CX = 240;
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // un: opening the band. 0 tied, 1 the crossing loop pulled out, 2 that loop over the mouth and the rest slack, 3 all off.
  var DEF = {g: 0, air: 0, twist: 0, wraps: 0, lock: 0, un: 0, loose: 0, off: 0, fold: 0, over: 99, finger: 0, knot: 0, tuck: 0,
    pull: 0, taut: 0, folds: 0, tab: 0, piggy: 0, pfall: 0, straw: 0, string: 0, ice: 0, scis: 0, sx: 0, sy: 0,
    sa: 0, sc: 1, corner: 0, pour: 0, level: 168, size: 1, roll: 0, band: 0, drop: 0, k: 0, h: 0, bow: 0, jaw: 0,
    seal: 0, tear: 0, label: 0, staple: 0, lift: 0, plate: 0, whirl: 0, contents: "curry", arrows: "", style: ""};
  var C = {
    curry: ["#E0601F", ["#B3121F", "#2E7D32", "#F4E3B5"]], tomyum: ["#E98A2E", ["#C1272D", "#7CB342", "#F7E7C6"]],
    green: ["#A3B84A", ["#2E5E1E", "#F4E3B5", "#C1272D"]], soup: ["#E8C066", ["#5E8C31", "#F7F0DC", "#B3121F"]],
    tea: ["#E8892B", []], namplaprik: ["#C98A2B", ["#D62828", "#F1E3B4"]], ice: ["#CBEAF6", []],
    fruit: ["#F6C445", []], rice: ["#F4EEDC", ["#E3D9BF"]], soy: ["#5A2E14", []], crackling: ["#E6B771", []]
  };
  var BAND = "#E07A1F", BAND2 = "#B85B10", LOOP = "#F6A044", ARROW = "#1F5FA8", PLASTIC = "rgba(255,255,255,.42)", EDGE = "rgba(70,76,84,.6)";

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function ease(t) { t = clamp(t); return 0.5 - 0.5 * Math.cos(Math.PI * t); }
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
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

  // a filled bag stands on its seam, and the seam's two ends poke out as corners
  function foot(st) { var w = wAt(290, st) / 2; return [[w, 290], [w * 0.985, 304], [w + 1, 316], [w + 5, 328], [w - 9, 325], [w * 0.6, 326.5], [0, 327]]; }
  function bodyPath(ctx, st, G, u0) {
    var s = G.s, u, f = foot(st), i;
    ctx.beginPath();
    for (u = u0; u < 290; u += 3) ctx.lineTo(CX - wAt(u, st) / 2 * s, G.y(u));
    for (i = 0; i < f.length; i++) ctx.lineTo(CX - f[i][0] * s, G.y(f[i][1]));
    for (i = f.length - 2; i >= 0; i--) {
      if (i === 3 && st.corner > 0.5) { ctx.lineTo(CX + (f[3][0] - 9) * s, G.y(325.4)); ctx.lineTo(CX + (f[3][0] - 3) * s, G.y(317)); i = 2; continue; }   // a few millimetres off the corner
      ctx.lineTo(CX + f[i][0] * s, G.y(f[i][1]));
    }
    for (u = 289; u >= u0; u -= 3) ctx.lineTo(CX + wAt(u, st) / 2 * s, G.y(u));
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
  // each swing of the bag shows the next side of it, and winds on one turn of band
  function angle(st) { return st.un > 0 || st.off > 0 ? 0 : 2 * Math.PI * st.wraps; }
  var AMOUNT = {};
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
  // the bag as stuff.js sees it: how wide it is inside at each height, its floor, and where the surface stands
  function inside(st) {
    if (st.kind === "handles") return {half: function () { return 101; }, top: 170, floor: 354, level: 200};
    if (st.kind === "roll") return {half: function () { return 87; }, top: 60, floor: 351, level: 176};
    if (st.kind === "flat") { var seal = st.style === "seal"; return {half: function () { return seal ? 81 : 91; }, top: seal ? 92 : 102, floor: 349, level: 178}; }
    return {half: function (u) { return wAt(u, st) / 2 - 1; }, top: 38 * ease(st.g), floor: 323, level: surface(st)};
  }
  function contents(ctx, stuff, G, clipFn) {
    if (!stuff) return;
    ctx.save(); clipFn(); ctx.clip();
    stuff.draw(ctx, function (x, u) { return [CX + x * G.s, G.y(u)]; }, G.s);
    ctx.restore();
  }
  var PLAIN = {s: 1, y: function (u) { return u; }};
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
  function slack(st) { return Math.max(st.loose, ease(clamp((st.un - 1.62) / 0.38))); }
  function away(st) { return Math.max(st.off, clamp(st.un - 2)); }
  function turnsOf(st) { return Math.max(1, Math.ceil(st.wraps - 1e-6)); }
  // the slack turns: where the middle of them is while a hand lifts them off
  function coilsAt(st, G) {
    var o = away(st), a = ease(clamp(o / 0.6)), b = ease(clamp((o - 0.6) / 0.4));
    return [CX + 10 * a * G.s + b * 170 * G.s, G.y(lerp(82 - 3.6 * (turnsOf(st) - 1), -46, a) + 30 * b), a, b];
  }
  function rings(ctx, st, G, part) {
    var s = G.s, n = Math.ceil(st.wraps - 1e-6), i, L = slack(st), c = coilsAt(st, G), o = away(st);
    if (n <= 0) return;
    if (o >= 0.999) {   // off, and dropped on the counter
      if (part === "back") { ctx.strokeStyle = BAND; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.ellipse(CX + 166, 368, 25, 7, 0.1, 0, 6.283); ctx.stroke(); }
      return;
    }
    for (i = 0; i < n; i++) {
      var frac = clamp(st.wraps - i), u = ringU(i), cx = CX, rx = (wAt(u, st) / 2 + 2.6) * s, y = G.y(u), ry = 3.6 * s, tilt = 0;
      if (i >= st.over) { var w = Math.max(clamp(st.fold * 2 - 1), clamp(st.piggy * 2 - 1) * (1 - clamp(st.pfall * 3))); rx += 7 * s * w; cx += 5 * s * w * Math.cos(beside(st)); }
      if (L > 0) {   // nothing holds them now: they open out, each its own way
        rx = lerp(rx, (21 + 5 * (i % 3) + 18 * c[2] * (1 - c[3])) * s, L); ry = lerp(ry, (7 + 3 * (i % 2) + 5 * c[3]) * s, L); tilt = L * (i % 2 ? -0.2 : 0.16) * (1 + i * 0.15);
        cx = lerp(cx, c[0] + (i % 2 ? 5 : -4) * s, L); y = lerp(y, c[1] + (n - 1 - 2 * i) * 4.2 * s * (1 - 0.5 * c[2]), L);
      }
      ctx.save(); ctx.translate(cx, y); ctx.rotate(tilt); ring(ctx, 0, 0, rx, ry, frac, 3.4 * s, part); ctx.restore();
    }
  }
  // tying the last loop: it goes up over the mouth and closes on the neck, across the others
  function loopAt(st) {
    var L = st.lock, n = turnsOf(st), u0 = ringU(n - 1), ue = u0 - 9, e;
    var tip = wAt(0, st) / 2 + 7, nk = wAt(Math.max(39, ue), st) / 2 + 3;
    if (L < 0.5) { e = ease(L * 2); return [lerp(u0, -12, e), lerp(wAt(u0, st) / 2 + 3, tip, e), u0]; }
    e = ease(L * 2 - 1); return [lerp(-12, ue, e), lerp(tip, nk, e), u0];
  }
  function strand(ctx, a, b, w) {
    ctx.lineCap = "round"; ctx.strokeStyle = "#9A4A0A"; ctx.lineWidth = w + 1.6; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = LOOP; ctx.lineWidth = w; ctx.stroke();
  }
  function lockLoop(ctx, st, G, part) {
    if (st.lock <= 0.001 || st.un > 0.001 || st.loose > 0.001 || st.off > 0.001 || st.wraps < 0.5) return;
    var s = G.s, l = loopAt(st), y = G.y(l[0]), rx = l[1] * s, yt = G.y(l[2]), rn = (wAt(l[2], st) / 2 + 2.6) * s, d = ease(clamp(st.lock * 4 - 3));
    ring(ctx, CX, y, rx, 3.6 * s, 1, 3.4 * s, part);
    if (part !== "front") return;
    if (d < 1) {
      ctx.globalAlpha = 1 - d; ctx.strokeStyle = BAND; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(CX - rn, yt); ctx.lineTo(CX - rx * 0.96, y); ctx.moveTo(CX + rn, yt); ctx.lineTo(CX + rx * 0.96, y); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (d > 0) strand(ctx, [CX - rn, G.y(85)], [CX - rn + (rn + rx) * d, lerp(G.y(85), y, d)], 3.8 * s);   // the one strand that crosses over the others
  }
  // untying: where the fingers have that loop
  var OVER = [[112, 46], [92, -26], [8, -58], [-58, -22]];
  function bez(P, t) { var m = 1 - t; return [0, 1].map(function (i) { return m * m * m * P[0][i] + 3 * m * m * t * P[1][i] * 1.1 + 3 * m * t * t * P[2][i] * 1.1 + t * t * t * P[3][i]; }); }
  function loopEnd(st, G) {
    var u = st.un, s = G.s, p;
    if (u <= 1) p = [lerp(14, OVER[0][0], u), lerp(66, OVER[0][1], u)];
    else p = bez(OVER, clamp((u - 1) / 0.72));
    return [CX + p[0] * s, G.y(p[1])];
  }
  function freeLoop(ctx, st, G, part) {
    if (st.un <= 0.001 || st.un >= 2.3 || st.lock < 0.5) return;
    var s = G.s, F = loopEnd(st, G), b = clamp((st.un - 1.72) / 0.2), go = clamp((st.un - 2) * 4), back = [CX - 30 * s, G.y(84)];
    if (go >= 1) return;
    if (b > 0) F = [lerp(F[0], back[0], ease(b)), lerp(F[1], back[1], ease(b))];   // let go: it snaps back and hangs there, slack
    var n = [CX + (b > 0 ? -8 : 8) * s, G.y(part === "back" ? 60 : 76)], w = 3.6 * s * (1 - 0.35 * Math.min(1, st.un) * (1 - b));
    ctx.globalAlpha = 1 - go;
    if (b > 0.5) { if (part === "front") { ctx.strokeStyle = LOOP; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(F[0], F[1], 19 * s, 10 * s, -0.5, 0, 6.283); ctx.stroke(); } }
    else strand(ctx, n, F, w);   // one strand passes in front of the mouth, the other behind
    ctx.globalAlpha = 1;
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
  /* a hand: the first finger goes behind what it holds, the thumb in front, the arm runs off along way */
  function hand(ctx, at, way, on, front) {
    if (on < 0.02) return;
    var far = (1 - ease(on)) * 460;
    ctx.save(); ctx.translate(at[0] + Math.cos(way) * far, at[1] + Math.sin(way) * far); ctx.rotate(way); if (Math.cos(way) < 0) ctx.scale(1, -1);
    if (!front) digit(ctx, -9, -5, 92, -24, 22, false);
    else {
      ctx.fillStyle = "#E8B48C"; ctx.strokeStyle = "#C48A62"; ctx.lineWidth = 1.6; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(64, -36); ctx.bezierCurveTo(92, -46, 128, -40, 152, -32); ctx.lineTo(1100, -62); ctx.lineTo(1100, 62); ctx.lineTo(152, 32);
      ctx.bezierCurveTo(130, 50, 92, 58, 72, 44); ctx.bezierCurveTo(54, 30, 52, -16, 64, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.ellipse(80 + j * 5, 12 + j * 13, 23, 8.5, 0.12, 0, 6.283); ctx.fill(); ctx.stroke(); }
      digit(ctx, -5, 9, 88, 14, 24, true);
    }
    ctx.restore();
  }
  function pinch(ctx, at, on, front, way) { hand(ctx, at, way === undefined ? -1.3 : way, on, front); }
  /* the band, stretched from the neck to the fingers that hold it. The fingers stay put; the bag goes round. */
  function elastic(ctx, st, G, at, on) {
    var s = G.s, n = turnsOf(st), u = ringU(n - 1), rx = (wAt(u, st) / 2 + 2.6) * s;
    if (on < 0.4 || st.lock > 0.001) return;
    if (st.wraps < 0.12) { ctx.strokeStyle = BAND; ctx.lineWidth = 3.4 * s; ctx.beginPath(); ctx.ellipse(at[0] - 4, at[1] + 26 * s, 13 * s, 26 * s, 0, 0, 6.283); ctx.stroke(); return; }
    var c = swing(st, G, [CX + rx, G.y(u)]), w = Math.max(2, 4 - Math.hypot(at[0] - c[0], at[1] - c[1]) / 110) * s;
    ctx.lineCap = "round"; ctx.lineWidth = w; ctx.strokeStyle = BAND2; ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(at[0], at[1] - 8); ctx.stroke();
    ctx.strokeStyle = BAND; ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(at[0], at[1] + 8); ctx.stroke();
    if (st.knot > 0.02) { ctx.globalAlpha = st.knot; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.ellipse(at[0] + 10, at[1], 5, 13, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  /* the swing: the whole bag goes round the fingers that pinch its mouth, and comes toward you at the bottom */
  function swingOf(st) { var a = 2 * Math.PI * st.orbit; return {a: -a, f: 1 - 0.26 * st.whirl * Math.cos(a) * Math.cos(a)}; }
  function swing(st, G, p) {
    if (!(st.whirl > 0)) return p;
    var w = swingOf(st), y0 = G.y(12), x = p[0] - CX, y = (p[1] - y0) * w.f, c = Math.cos(w.a), n = Math.sin(w.a);
    return [CX + x * c - y * n, y0 + x * n + y * c];
  }
  function knotTail(ctx, st, G) {
    var s = G.s, n = Math.ceil(st.wraps - 1e-6);
    if (n <= 0) return;
    var y = G.y(ringU(n - 1));
    if (st.knot > 0.02 && st.held < 0.5 && slack(st) < 0.02 && away(st) < 0.02) {   // the little-finger knot, sitting on the top turn
      ctx.globalAlpha = st.knot; ctx.strokeStyle = BAND; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.ellipse(CX + 15 * s, y - 2 * s, 5 * s, 3 * s, 0.5, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (slack(st) > 0.02 || away(st) > 0.02) return;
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
  function plate(ctx, st) {   // rice waiting for the sauce
    if (st.plate < 0.02) return;
    ctx.save(); ctx.translate((1 - ease(st.plate)) * 440, 0);
    ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(CX + 30, 364, 150, 22, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = "#283A6E"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#F1E8CF"; ctx.strokeStyle = "#D9CCA6"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(CX + 34, 360, 92, 24, 0, Math.PI, 2 * Math.PI); ctx.ellipse(CX + 34, 360, 92, 9, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (st.pour > 0.12) { ctx.fillStyle = (C[st.contents] || C.curry)[0]; ctx.beginPath(); ctx.ellipse(CX + 104 * st.size, 343, 34 * ease(st.pour), 7 * ease(st.pour), 0, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
  var MINI = {g: 1, air: 1, level: 140};
  function miniAt(st, G) {
    var s = G.s * 0.36, f = beside(st), out = ease(clamp(st.pfall * 2)), down = ease(clamp(st.pfall * 2 - 1)), top = G.y(60) - 50 * s;
    return {x: CX + 46 * G.s * Math.cos(st.pfall > 0 ? 0 : f) + (1 - ease(st.piggy)) * 190 * G.s + out * 118, top: top + (354 - 324 * s - top) * down, a: -0.32 * Math.cos(f) * (1 - out), s: s};
  }
  function miniBag(ctx, st, G) {
    if (st.piggy < 0.02) return;
    var m = miniAt(st, G), s = m.s, x = m.x, top = m.top;
    var held = st.piggy < 0.999 || st.pfall > 0 ? Math.min(1, st.pfall > 0 ? st.pfall * 8 : (1 - st.piggy) * 5) * (1 - clamp(st.pfall * 8 - 7)) : 0;
    pinch(ctx, [x, top + 5], held, false);
    ctx.save(); ctx.translate(x, top); ctx.rotate(m.a); ctx.translate(-x, -top);
    var mst = merge(DEF, MINI); mst.size = s;
    var MG = {s: s, top: top, y: function (u) { return top + u * s; }};
    var save = CX; CX = x;
    var clip = function () { bodyPath(ctx, mst, MG, 38); };
    bodyPath(ctx, mst, MG, 38); ctx.fillStyle = PLASTIC; ctx.fill();
    contents(ctx, st.mini, MG, clip);
    bodyPath(ctx, mst, MG, 38); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
    tipPath(ctx, mst, MG, 0); plastic(ctx, 1);
    CX = save; ctx.restore();
    pinch(ctx, [x, top + 5], held, true);
  }

  function drawBalloon(ctx, st) {
    var G = geo(st), s = G.s, u0 = st.tab > 0.5 ? Math.min(30, st.folds * 14) * (1 - ease(st.g)) : 0, behind = Math.sin(beside(st)) > 0.02;
    var tip = function () {   // folded down beside the neck when fold > 0, and then it goes round with it
      ctx.save();
      if (st.fold > 0.001) {
        var px = CX, py = G.y(40), ef = ease(st.fold), c = st.whirl > 0 ? Math.cos(beside(st)) : 1, cc = Math.abs(c) < 0.12 ? 0.12 : c;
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
    rings(ctx, st, G, "back"); lockLoop(ctx, st, G, "back"); freeLoop(ctx, st, G, "back");
    var clip = function () { bodyPath(ctx, st, G, 38); };
    bodyPath(ctx, st, G, 38); ctx.fillStyle = PLASTIC; ctx.fill();
    folds(ctx, st, G, false);
    straw(ctx, st, G);
    contents(ctx, st.stuff, G, clip);
    bodyPath(ctx, st, G, 38); ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max(1.3, 2.2 * s); ctx.stroke();
    if (!tipBack) tip();
    folds(ctx, st, G, true);
    shine(ctx, G);
    if (st.piggy > 0.02 && !(behind && st.pfall === 0)) miniBag(ctx, st, G);
    rings(ctx, st, G, "front"); lockLoop(ctx, st, G, "front"); freeLoop(ctx, st, G, "front");
    knotTail(ctx, st, G);
    string(ctx, st, G);
    if (st.pour > 0.01) {   // sauce running from the snipped corner down to the plate
      var f3 = foot(st)[3], cx2 = CX + (f3[0] - 5) * s, cy2 = G.y(321), far = 341 + st.lift - cy2;
      ctx.strokeStyle = (C[st.contents] || C.curry)[0]; ctx.lineWidth = 2.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx2, cy2); ctx.lineTo(cx2, cy2 + far * Math.min(1, st.pour * st.pour * 40)); ctx.stroke();
      st.stuff.body.forEach(function (b, i) {   // what comes out with it falls, and lies in it on the rice
        if (!b.out) return;
        var y = 40 * b.fell + 1400 * b.fell * b.fell, down = y >= far, q = i * 2.4;
        ctx.fillStyle = b.col; ctx.beginPath();
        ctx.ellipse(cx2 + (down ? Math.cos(q) * (6 + i % 5 * 4) * ease(st.pour) : 0), cy2 + (down ? far + 2 + Math.sin(q) * 4 * ease(st.pour) : y), b.draw === "chili" ? 4 : 2, down ? 1.5 : 1.9, down ? 0 : q + b.fell * 14, 0, 6.283); ctx.fill();
      });
    }
  }

  /* ---------- rolled dry bag ---------- */
  function drawRoll(ctx, st) {
    var yT = 60 + ease(st.roll) * 92, x0 = CX - 88, x1 = CX + 88, yB = 352;
    rr(ctx, x0, yT, x1 - x0, yB - yT, 14); ctx.fillStyle = PLASTIC; ctx.fill();
    contents(ctx, st.stuff, PLAIN, function () { rr(ctx, x0, yT, x1 - x0, yB - yT, 14); });
    rr(ctx, x0, yT, x1 - x0, yB - yT, 14); ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
    if (st.roll > 0.02) {
      ctx.globalAlpha = clamp(st.roll * 3);
      rr(ctx, x0 - 4, yT - 14, x1 - x0 + 8, 28, 14); ctx.fillStyle = "rgba(235,238,242,.95)"; ctx.fill(); ctx.strokeStyle = EDGE; ctx.stroke();
      ctx.strokeStyle = "rgba(70,76,84,.4)"; ctx.lineWidth = 1.5;
      for (var k = 0; k < 4; k++) { var x = x0 + 30 + k * 40; ctx.beginPath(); ctx.arc(x, yT, 9, -1.2, 1.9); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "rgba(255,255,255,.75)"; rr(ctx, x0 + 18, 200, 8, 120, 4); ctx.fill();
    if (st.drop > 0) {   // off the bottom, or cut: either way it ends up on the counter
      var d = st.drop, off = clamp((d - 0.55) / 0.45), rise = 64 * Math.sin(Math.PI * d);
      ctx.strokeStyle = BAND; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath();
      if (off <= 0) {
        var b0 = lerp(248, 350, ease(d / 0.55)); ctx.moveTo(CX - 92, b0); ctx.lineTo(CX + 92, b0); ctx.stroke();
      } else { ctx.ellipse(CX + 152 * ease(off), lerp(352, 364 + rise, off * off), lerp(90, 24, ease(off)), lerp(2, 7, off), 0, 0, 6.283); ctx.stroke(); }
    } else if (st.band > 0.02) {
      var b = ease(st.band), by = lerp(-30, 248, Math.min(1, b * 1.15)), ext = lerp(108, 92, clamp(b * 8 - 7));
      var away = clamp(b * 10 - 9) * 260;
      if (b < 0.999) [-1, 1].forEach(function (d) { var at = [CX + d * (ext + 4 + away), by + 2], w = d < 0 ? Math.PI + 0.2 : -0.2; hand(ctx, at, w, 1, false); hand(ctx, at, w, 1, true); });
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
  var KNOT = {g: 1, air: 0.7, size: 0.8};
  function drawKnot(ctx, st) {
    var bst = merge(st, KNOT), G = geo(bst), s = G.s;
    var clip = function () { bodyPath(ctx, bst, G, 70); };
    bodyPath(ctx, bst, G, 70); ctx.fillStyle = PLASTIC; ctx.fill();
    contents(ctx, st.stuff, G, clip);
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
  function drawHandles(ctx, st) {
    var x0 = CX - 102, x1 = CX + 102, y0 = 170, y1 = 356;
    var body = function () { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1 + 4, y1 - 20); ctx.quadraticCurveTo(x1 + 4, y1, x1 - 16, y1);
    ctx.lineTo(x0 + 16, y1); ctx.quadraticCurveTo(x0 - 4, y1, x0 - 4, y1 - 20); ctx.closePath(); };
    body();
    ctx.fillStyle = PLASTIC; ctx.fill();
    contents(ctx, st.stuff, PLAIN, function () { ctx.beginPath(); ctx.moveTo(x0, -400); ctx.lineTo(x1, -400); ctx.lineTo(x1 + 4, y1 - 20); ctx.quadraticCurveTo(x1 + 4, y1, x1 - 16, y1); ctx.lineTo(x0 + 16, y1); ctx.quadraticCurveTo(x0 - 4, y1, x0 - 4, y1 - 20); ctx.closePath(); });
    body(); ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
    var h = Math.max(0, Math.min(3, st.h)), i0 = Math.min(2, Math.floor(h)), f = h - i0;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var strip = function (side, from, to) {
      var A = HS[side][i0], B = HS[side][i0 + 1];
      var path = function () { ctx.beginPath(); for (var j = from; j < to; j++) ctx.lineTo(lerp(A[j][0], B[j][0], f), lerp(A[j][1], B[j][1], f)); };
      path(); ctx.strokeStyle = "rgba(70,76,84,.5)"; ctx.lineWidth = 22; ctx.stroke();
      path(); ctx.strokeStyle = "rgba(250,252,255,.97)"; ctx.lineWidth = 18; ctx.stroke();
      path(); ctx.strokeStyle = "rgba(70,76,84,.25)"; ctx.lineWidth = 3; ctx.stroke();
    };
    strip(-1, 0, 30); strip(1, 0, 30);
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
  }

  /* ---------- flat bags: heat seal, staple ---------- */
  function drawFlat(ctx, st) {
    var seal = st.style === "seal", x0 = seal ? CX - 82 : CX - 92, x1 = seal ? CX + 82 : CX + 92;
    var yT = seal ? 92 : 70 + ease(Math.min(st.folds, 2) / 2) * 32, yB = 350;
    var tearY = seal ? 128 : yT + 52;
    var body = function () { rr(ctx, x0, yT, x1 - x0, yB - yT, seal ? 6 : 12); };
    var paint = function () {
      body(); ctx.fillStyle = PLASTIC; ctx.fill();
      contents(ctx, st.stuff, PLAIN, function () { if (st.seal > 0.02 || st.folds > 0.02) body(); else rr(ctx, x0, -400, x1 - x0, yB + 400, 12); });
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
      hand(ctx, [x0 + 22, yT + 16], -1.9, 1, false); hand(ctx, [x0 + 22, yT + 16], -1.9, 1, true); ctx.restore();
    } else paint();
    bar(1);
  }

  /* ---------- scissors and arrows ---------- */
  // one blade in front of the plastic and one behind, seen nearly edge-on; only the points do the cutting
  function blade(ctx, st, sg) {
    if (st.scis < 0.02) return;
    var L = 96, open = st.sc * 0.42, far = (1 - ease(st.scis)) * 300;
    ctx.save(); ctx.translate(st.sx, st.sy); ctx.rotate(st.sa * Math.PI / 180); ctx.translate(-far, 0); ctx.scale(1, 0.5);
    ctx.rotate(sg * (0.02 + open / 2));
    ctx.fillStyle = sg < 0 ? "#C6CDD6" : "#DCE1E7"; ctx.beginPath(); ctx.moveTo(-5, -sg * 5); ctx.lineTo(L, sg * 1.2); ctx.lineTo(L * 0.12, sg * 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7C8794"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = sg < 0 ? "#1F5C98" : "#2F6FB0"; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, sg * 12); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-38, sg * 21, 17, 13, sg * 0.2, 0, Math.PI * 2); ctx.stroke();
    if (sg > 0) { ctx.fillStyle = "#1E4F84"; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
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
    if (k === "swing") return;
    if (k === "loop") arrow(ctx, [[CX + 30 * s, G.y(96)], [CX + 120 * s, G.y(80)]], a);
    else if (k === "over") arrow(ctx, arc(CX + 10 * s, G.y(44), 128 * s, 112 * s, -0.1, -2.5), a);
    else if (k === "up") arrow(ctx, [[CX + 70 * s, G.y(70)], [CX + 70 * s, G.y(-30)]], a);
    else if (k === "open") { arrow(ctx, [[CX - 40, 78], [CX - 110, 78]], a); arrow(ctx, [[CX + 40, 78], [CX + 110, 78]], a); }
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

  function drawScene(ctx, st) {
    if (st.kind === "roll") drawRoll(ctx, st);
    else if (st.kind === "knot") drawKnot(ctx, st);
    else if (st.kind === "handles") drawHandles(ctx, st);
    else if (st.kind === "flat") drawFlat(ctx, st);
    else drawBalloon(ctx, st);
  }
  // where the hand takes hold of it
  function grip(st) {
    if (st.kind === "knot") return tailEnd(st);
    if (st.kind === "flat") return [CX, (st.style === "seal" ? 92 : 70 + ease(Math.min(st.folds, 2) / 2) * 32 - 18 * st.label) + 6];
    if (st.kind === "roll") return [CX, 60 + ease(st.roll) * 92];
    return [CX, geo(st).y(st.fold > 0.5 ? 36 : 12)];
  }
  var LEFT = Math.PI + 0.12;
  // every hand on a banded bag: [where, which way its arm runs, how far in it is]
  function handsOn(st, G) {
    var s = G.s, v = [], h = st.hands || {}, at, w, e;
    if (h.neck > 0.02) v.push([[CX - 4 * s, G.y(108)], LEFT, h.neck]);
    if (h.mouth > 0.02) v.push([grip(st), st.lift > 0 ? -1.3 : LEFT + 0.35, h.mouth]);
    if (h.band > 0.02) v.push([bandAt(st, G), 0.22, h.band]);
    if (h.loop > 0.02) {
      if (st.grab === "lock") { e = loopAt(st); at = [CX + e[1] * s, G.y(e[0])]; w = -0.35; }
      else if (st.grab === "fold") { e = Math.PI * 0.96 * ease(st.fold); at = [CX + (4 + 36 * Math.sin(e)) * s, G.y(40 - 36 * Math.cos(e))]; w = lerp(-0.9, 0.1, ease(st.fold)); }
      else if (st.grab === "end") { at = [CX + (14 + 70 * st.pull) * s, G.y(ringU(turnsOf(st) - 1)) - (st.tuck > 0 ? 22 * st.tuck : 0) * s - 30 * s * st.pull]; w = -0.3; }
      else if (st.grab === "straw") { at = [CX + 10 * s, G.y(-52) - (1 - st.straw) * 360]; w = -0.9; }
      else if (away(st) > 0 || st.un >= 2) { e = coilsAt(st, G); at = [e[0] + (16 + 8 * e[2]) * s, e[1]]; w = -0.3; }
      else { at = loopEnd(st, G); w = lerp(0.05, -1.15, ease(clamp(st.un - 1))); }
      v.push([at, w, h.loop]);
    }
    if (h.sides > 0.02) [-1, 1].forEach(function (d) { v.push([[CX + d * (wAt(14, st) / 2 - 3) * s, G.y(14)], d < 0 ? Math.PI + 0.4 : -0.4, h.sides]); });
    return v;
  }
  function bandAt(st, G) { var n = turnsOf(st); return [CX + lerp(120, 236, st.whirl) * G.s, lerp(G.y(ringU(n - 1)) + 4, G.y(12) + 150 * G.s, st.whirl)]; }
  function riseOf(st) { return 70 * st.whirl + st.lift + 8 * st.string + (st.kind === "roll" ? 64 * Math.sin(Math.PI * st.drop) : 0) + (st.kind === "handles" ? 16 * ease(st.hand) : 0); }
  // what it turns about when it is handled: its foot on the counter, or the hand it hangs from
  function hubOf(st, G) { return st.kind === "handles" ? [CX, 100] : st.kind === "roll" ? [CX, 60 + ease(st.roll) * 92] : st.lift > 0 ? [CX, G.y(12)] : [CX, 354]; }
  function render(ctx, st, a) {
    var G = geo(st), cam = st.cam || [1, CX, 200, CX, 200], balloon = st.kind === "balloon";
    var rise = riseOf(st), hub = hubOf(st, G);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#FBF6EC"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(cam[3], cam[4]); ctx.scale(cam[0], cam[0]); ctx.translate(-cam[1], -cam[2]);
    ctx.fillStyle = "#EFE4CF"; ctx.fillRect(-900, 334, W + 1800, 900);
    ctx.save(); ctx.translate(CX, 356); ctx.scale(1, 0.1);
    var wide = (st.kind === "knot" ? 92 : balloon ? 116 * st.size : 112) + rise * 0.2, g = ctx.createRadialGradient(0, 0, wide * 0.55, 0, 0, wide);
    g.addColorStop(0, "rgba(90,60,30," + 0.42 * (1 - Math.min(0.8, rise / 110)) + ")"); g.addColorStop(1, "rgba(90,60,30,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, wide, 0, 6.283); ctx.fill(); ctx.restore();
    plate(ctx, st);
    var at = grip(st), way, ends = st.kind === "handles" ? handEnds(st) : null, hs;
    if (st.kind === "knot") { var WAY = [-1.57, -2.85, -0.75, -1.3], k0 = Math.min(2, Math.floor(st.k)); way = lerp(WAY[k0], WAY[k0 + 1], st.k - k0); }
    hs = balloon ? handsOn(st, G) : ends ? ends.map(function (p, i) { return [p, i ? -0.62 : -2.52, st.hand]; }) : [[at, way === undefined ? -1.3 : way, st.hand]];
    ctx.save(); ctx.translate(0, -rise);
    if (st.rock) { ctx.translate(hub[0], hub[1]); ctx.rotate(st.rock); ctx.translate(-hub[0], -hub[1]); }
    hs.forEach(function (h) { hand(ctx, h[0], h[1], h[2], false); });
    var sw = balloon && st.whirl > 0 ? swingOf(st) : null, ba = balloon ? bandAt(st, G) : null, near = sw && Math.sin(sw.a) > 0;
    if (near) elastic(ctx, st, G, ba, st.hands.band);
    ctx.save();
    if (sw) { ctx.translate(CX, G.y(12)); ctx.rotate(sw.a); ctx.scale(1, sw.f); ctx.translate(-CX, -G.y(12)); }
    if (st.scis > 0.02) { ctx.save(); if (st.rock) { ctx.translate(hub[0], hub[1]); ctx.rotate(-st.rock); ctx.translate(-hub[0], -hub[1]); } ctx.translate(0, rise); blade(ctx, st, -1); ctx.restore(); }
    drawScene(ctx, st);
    ctx.restore();
    if (balloon && !near) elastic(ctx, st, G, ba, st.hands.band);
    hs.forEach(function (h) { hand(ctx, h[0], h[1], h[2], true); });
    ctx.restore();
    if (st.scis > 0.02) {
      var r = st.sa * Math.PI / 180, f = 38 + (1 - ease(st.scis)) * 300;
      blade(ctx, st, 1);
      hand(ctx, [st.sx - Math.cos(r) * f, st.sy - Math.sin(r) * f], r + Math.PI, 1, true);
    }
    ctx.save(); ctx.translate(0, -rise); arrows(ctx, st, a); ctx.restore();
    ctx.restore();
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
      states[i] = merge(states[i - 1], steps[i].s);
      froms[i] = steps[i].ms ? states[i - 1] : states[i];
      if (steps[i].s.scis === 1) froms[i] = merge(froms[i], {sx: states[i].sx, sy: states[i].sy, sa: states[i].sa, sc: 1});
    }
    var ch = function (k, key) { return k > 0 && k < n && froms[k][key] !== states[k][key]; };
    var whirls = function (k) { return tie.kind === "balloon" && ch(k, "wraps") && !ch(k, "finger") && states[k].wraps > froms[k].wraps; };
    var needs = steps.map(function (st, k) {   // which hands each step takes
      var t = states[k], f = {hand: 0, neck: 0, loop: 0, mouth: 0, band: 0, sides: 0, grab: "", cam: 0};
      if (tie.kind === "balloon") {
        if (whirls(k)) { f.mouth = f.band = 1; f.cam = 2; }
        else if (ch(k, "lock")) { f.neck = f.loop = 1; f.grab = "lock"; f.cam = 1; }
        else if (ch(k, "pull") || ch(k, "tuck")) { f.neck = f.loop = 1; f.grab = "end"; f.cam = 1; }
        else if (ch(k, "finger") && t.finger || ch(k, "knot") && t.knot) { f.mouth = f.band = 1; f.cam = 1; }
        else if (ch(k, "fold")) { f.neck = f.loop = 1; f.grab = "fold"; f.cam = 1; }
        else if (ch(k, "straw") && t.g === 1 && !ch(k, "g") || ch(k, "straw") && !t.straw) { f.neck = f.loop = 1; f.grab = "straw"; }
        else if (ch(k, "un") || ch(k, "off") || ch(k, "loose")) { f.neck = f.loop = 1; f.cam = 1; }
        else if (ch(k, "g") || ch(k, "folds") || ch(k, "taut")) f.sides = 1;
        else if (k === 0 && st.p === "hand" && t.wraps && !t.straw) f.cam = 1;
        if (t.lift > 0) { f.mouth = 1; f.cam = t.scis > 0 || ch(k, "scis") ? 3 : 0; }
      } else if (tie.kind === "knot") f.hand = ch(k, "k") ? 1 : 0;
      else if (tie.kind === "roll") f.hand = ch(k, "drop") ? 1 : 0;
      else if (tie.kind === "handles") f.hand = ch(k, "h") || ch(k, "bow") ? 1 : 0;
      return f;
    });
    var KEYS = ["hand", "neck", "loop", "mouth", "band", "sides"], NONE = {hand: 0, neck: 0, loop: 0, mouth: 0, band: 0, sides: 0};
    var rest = steps.map(function (st, k) {   // and which stay on for the next one
      var f = {}, nx = k + 1 < n && steps[k + 1].ms ? needs[k + 1] : NONE;
      KEYS.forEach(function (q) { f[q] = needs[k][q] && nx[q] ? 1 : 0; });
      if (states[k].un === 2 || nx.grab !== needs[k].grab) f.loop = 0;
      if (tie.kind === "balloon" && states[k].lift > 0) f.mouth = 1;
      return f;
    });
    function camera(st, c) {
      var G = geo(st), s = G.s;
      return c === 1 ? [1.22 / s, CX, G.y(50), CX, 166] : c === 2 ? [0.52 / s, CX, G.y(12) - 70, CX, 186] : c === 3 ? [1.9, CX + 70, 300, CX - 20, 210] : [1, CX, 200, CX, 200];
    }
    function holding(st, k, p) {   // hands come and go at the ends of a step and hold on through the middle
      var b = rest[k], f = k && steps[k].ms ? rest[k - 1] : NONE, inn = clamp(p * 7), out = clamp((1 - p) * 7), H = {}, spin = whirls(k);
      KEYS.forEach(function (q) { H[q] = needs[k][q] ? (p < 0.5 ? lerp(f[q], 1, inn) : lerp(b[q], 1, out)) : lerp(f[q], b[q], inn); });
      st.hands = H; st.hand = H.hand; st.held = H.band; st.grab = needs[k].grab || (k ? needs[k - 1].grab : "");
      // a bag that is being worked on does not stand still
      var busy = tie.kind === "handles" || tie.kind === "knot" ? H.hand : tie.kind === "balloon" ? (spin ? 0 : Math.max(H.loop, 0.6 * H.sides)) : tie.kind === "roll" ? H.hand : ch(k, "tear") ? Math.sin(Math.PI * Math.min(1, p * 1.15)) : 0, t = p * (steps[k].ms || 0) / 1000;
      st.rock = busy * (tie.kind === "flat" ? 0.05 * Math.sin(t * 7) : tie.kind === "handles" ? 0.12 * Math.sin(t * 5.2) : tie.kind === "knot" ? 0.04 * Math.sin(t * 6) : tie.kind === "roll" ? 0.15 * Math.sin(t * 6.5) : 0.042 * Math.sin(t * 5)) + (st.lift > 0 ? 0.05 * Math.sin(Math.PI * 2 * p) * Math.min(1, st.lift / 20) * (1 - st.scis) : 0);
      st.whirl = spin ? ease(Math.min(inn, out)) : 0;
      st.orbit = spin ? (st.wraps - froms[k].wraps) / (states[k].wraps - froms[k].wraps) * Math.round(states[k].wraps - froms[k].wraps) : 0;
      var c1 = camera(st, needs[k].cam), c0 = k && steps[k].ms ? camera(st, needs[k - 1].cam % 2 ? needs[k - 1].cam : 0) : c1, ms = steps[k].ms || 1, e = ease(clamp(p * ms / 600));
      if (spin && (1 - p) * ms < 700) { c0 = camera(st, 0); e = ease(clamp((1 - p) * ms / 700)); }   // the far view is for the swing; come back in when it is over
      st.cam = c0.map(function (v, i) { return i ? lerp(v, c1[i], e) : Math.exp(lerp(Math.log(v), Math.log(c1[0]), e)); });
    }
    /* the contents run on their own clock, so they go on moving after the hands have stopped */
    var what = {knot: "ice", roll: "rice", handles: "fruit"}[tie.kind] || (tie.kind === "flat" ? (base.style === "seal" ? "soy" : "crackling") : base.contents === "tea" || base.ice > 0.5 ? "tea" : base.contents);
    var stuff = new window.KNOTS_STUFF(what, seed), mini = tie.steps.some(function (q, k) { return states[k].piggy > 0; }) ? new window.KNOTS_STUFF("namplaprik", 11) : null, drawn = -1, last = 0, filled = -1;
    function carry(st, dt) {
      var G = geo(st.kind === "knot" ? merge(st, KNOT) : st), bag = st.kind === "balloon" || st.kind === "knot", sh = inside(st.kind === "knot" ? merge(st, KNOT) : st), y = -riseOf(st), hub = hubOf(st, G), sw = st.whirl > 0 ? swingOf(st) : null;
      var m = sw ? {x: CX, y: G.y(12) + y, a: sw.a, px: 0, pu: 12, s: G.s} : {x: hub[0], y: hub[1] + y, a: st.rock, px: 0, pu: bag ? (hub[1] - G.top) / G.s : hub[1], s: bag ? G.s : 1};
      stuff.drain = st.pour > 0.02 && st.pour < 0.98 ? [foot(st)[3][0] - 6, 320] : null;
      if (filled >= 0 && !(st.g > 0.5 && st.kind === "balloon")) stuff.pour(sh); else if (filled >= 0) stuff.settle(sh, m);
      filled = -1; stuff.step(sh, m, dt);
      stuff.body.forEach(function (b) { if (b.out) b.fell += dt; else if (stuff.drain && Math.hypot(b.x - stuff.drain[0], b.u - stuff.drain[1]) < 17) { b.out = true; b.fell = 0; } });
      if (mini && st.piggy > 0.02) {
        var q = miniAt(st, G), o = swing(st, G, [q.x, q.top]), mst = merge(DEF, MINI);
        mini.step(inside(mst), {x: o[0], y: o[1] + y, a: q.a + (sw ? sw.a : st.rock), px: 0, pu: 0, s: q.s}, dt);
      }
      st.stuff = stuff; st.mini = mini;
    }
    var cur = 0, t0 = 0, playing = false, visible = false, near = !("IntersectionObserver" in window), userPaused = false, hands = null, holdUntil = 0, dpr = 1, dirty = true;
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = cv.clientWidth || W; cv.width = Math.round(w * dpr); cv.height = Math.round(w * H / W * dpr);
      ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); dirty = true;
    }
    function show(k, animate, told) {
      if (hands && !told) hands(k);
      if (animate && !REDUCED && !steps[k].ms && steps[k].p === "make") { filled = k; drawn = k; }   // the shop fills it
      cur = k; t0 = performance.now(); holdUntil = 0;
      if (!animate) t0 -= 1e6;
      cap.textContent = steps[k].t; cnt.textContent = (k + 1) + " / " + n;
      lis.forEach(function (li) {
        var on = +li.getAttribute("data-i") === k, b = li.firstElementChild; li.classList.toggle("on", on);
        if (on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
      chips.forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-phase") === steps[k].p ? "true" : "false"); });
      dirty = true;
    }
    function draw(k, p, dt) {
      var st = mix(froms[k], states[k], ease(clamp(p * 1.16 - 0.08)));
      st.kind = tie.kind; holding(st, k, p);
      if (k !== drawn && (k !== drawn + 1 || !steps[k].ms)) { stuff.put = false; if (mini) mini.put = false; }
      drawn = k; carry(st, dt || 0);
      render(ctx, st, Math.min(1, p * 3));
    }
    function frame(now) {
      if (hands || !near || !dirty && !playing) { last = now; return; }
      var dt = Math.min(0.1, (now - last) / 1000); last = now;
      var ms = Math.max(1, steps[cur].ms), p = clamp((now - t0) / ms);
      draw(cur, p, REDUCED ? 0 : dt);
      dirty = p < 1 || !REDUCED && (stuff.awake() || mini && mini.awake());
      if (playing && p >= 1) {
        if (!holdUntil) holdUntil = now + (cur === n - 1 ? 2600 : !steps[cur].ms && steps[cur].p === "make" ? 2300 : 1100);
        else if (now >= holdUntil) show(cur === n - 1 ? 0 : cur + 1, true);
      }
    }
    function setPlay(on) { playing = on; playB.textContent = on ? UI.pause : UI.play; cap.setAttribute("aria-live", on ? "off" : "polite"); dirty = true; }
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
      close: function (v) { near = v; dirty = true; },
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
    var by = new IntersectionObserver(function (es) {   // nothing is worked out for a bag that is off the screen
      es.forEach(function (e) { players.forEach(function (p) { if (p.el === e.target) p.close(e.isIntersecting); }); });
    }, {rootMargin: "300px"});
    players.forEach(function (p) { io.observe(p.el); by.observe(p.el); });
  }
  var rz;
  addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { players.forEach(function (p) { p.size(); }); }, 120); });
  (function loop(now) { players.forEach(function (p) { p.frame(now); }); requestAnimationFrame(loop); })(performance.now());
})();
