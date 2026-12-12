/* hands.js: puts the two scenes from motion.js in the page: the opening, and the
   balloon tie you undo, and do up again, with your finger. The drawn picture and
   the film are there first and stay if the reader asks for less motion. */
(function () {
  "use strict";
  var pic = document.querySelector(".hero-pic"), card = document.querySelector('.tie[data-tie="balloon"]');
  var UI = window.KNOTS_UI, ROOT = window.KNOTS_ROOT || "", M = window.KNOTS_MOTION;
  if (!pic || !card || !M || !("IntersectionObserver" in window) || !window.PointerEvent) return;
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;

  // runs a scene while it can be seen. cover: fill the canvas, standing on its bottom edge. working: which touches are for the scene; the rest scroll the page.
  function stage(cv, scene, cover, working, sized) {
    var c = cv.getContext("2d"), k = 1, ox = 0, oy = 0, last = 0, on = false, frame = 0;
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2.5), X, Y;
      if (!w || !h) return;
      X = w * d / scene.W; Y = h * d / scene.H; k = cover ? Math.max(X, Y) : Math.min(X, Y);
      if (cover && k > 2) { d *= 2 / k; k = 2; }
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      ox = (cv.width - scene.W * k) / 2; oy = (cv.height - scene.H * k) / (cover ? 1 : 2);
      if (sized) sized(k);
      draw();
    }
    function draw() { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(k, 0, 0, k, ox, oy); scene.draw(c); }
    function tick(now) {
      frame = 0; if (!on) return;
      var t = Math.min(0.1, (now - last) / 1000), n = Math.max(1, Math.round(t * 60));   // small equal steps, so a slow phone gets the same motion
      for (var i = 0; i < n; i++) scene.step(t / n);
      last = now; draw(); frame = requestAnimationFrame(tick);
    }
    function at(e) { var b = cv.getBoundingClientRect(); return {x: ((e.clientX - b.left) * cv.width / b.width - ox) / k, y: ((e.clientY - b.top) * cv.height / b.height - oy) / k}; }
    cv.addEventListener("touchstart", function (e) { if (e.touches.length === 1 && working(at(e.touches[0]))) e.preventDefault(); }, {passive: false});
    cv.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary || e.button > 0) return;
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      scene.down(at(e));
    });
    cv.addEventListener("pointermove", function (e) { if (e.isPrimary) scene.move(at(e)); });
    cv.addEventListener("pointerup", function (e) { if (e.isPrimary) { scene.move(at(e)); scene.up(); if (e.pointerType === "touch" && cover) scene.seen = 1.5; } });
    cv.addEventListener("pointercancel", function () { scene.exit(); });
    cv.addEventListener("pointerleave", function (e) { if (!e.buttons) scene.exit(); });
    new IntersectionObserver(function (es) {
      on = es[es.length - 1].isIntersecting;
      if (on && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    }).observe(cv.parentNode);
    if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else addEventListener("resize", size);
    size();
    return size;
  }

  function opening(parts) {
    var cv = pic.querySelector("canvas"), all = [];
    (function walk(v) { v.forEach(function (p) { if (p.kids) walk(p.kids); else all.push(p); }); })(parts);
    // each part is drawn once at the size it is shown, then moved about as a picture
    function sharp(k) {
      all.forEach(function (p) {
        var s = p.img, w = Math.max(1, Math.round(p.b[2] * k)), h = Math.max(1, Math.round(p.b[3] * k));
        if (s.width === w && s.height === h) return;
        s.width = w; s.height = h; s.getContext("2d").drawImage(p.pic, 0, 0, w, h);
      });
    }
    var left = all.length;
    all.forEach(function (p) {
      p.img = document.createElement("canvas"); p.img.width = p.img.height = 1; p.pic = new Image();
      p.pic.onload = function () {
        URL.revokeObjectURL(p.pic.src);
        if (--left) return;
        var hero = new M.Hero(parts);
        stage(cv, hero, true, function (q) { return Math.hypot(q.x - hero.scis.x, q.y - hero.scis.y) < 190; }, sharp);
        pic.classList.add("live");
      };
      p.pic.src = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + p.b.join(" ") + '" width="' + p.b[2] * 2 + '" height="' + p.b[3] * 2 + '">' + p.s + "</svg>"], {type: "image/svg+xml"}));
    });
  }

  function balloon() {
    var cv = card.querySelector("canvas.hands"), film = card.knot, tip = card.querySelector(".try"), mine = card.querySelector(".mine"), on = false, n = 0;
    var tie = new M.Tie(function (k) { n = k; if (on) { film.sync(k); say(); } });
    function say() { tip.textContent = UI.tries[n] || ""; }
    function hands(yes) {
      on = yes; card.classList.toggle("by-hand", yes); film.hands(yes ? function (k) { tie.jump(k); } : null);
      if (yes) say();
    }
    // where each step is worked: the neck up close, the mouth, the band on the counter, the swing. The rest scrolls the page.
    var REACH = [0.74, 0.74, 0.74, 0.36, 0.36, 0.36, 0, 0.88, 0.74, 0.74];
    stage(cv, tie, false, function (p) { return p.y < REACH[n] * 400 || n === 6 && Math.hypot(p.x - 404, p.y - 366) < 66; });
    mine.addEventListener("click", function () { hands(true); tie.jump(0); });
    card.querySelector(".play").addEventListener("click", function () { if (on) hands(false); }, true);
    card.classList.add("can"); hands(true); film.sync(0);
  }

  balloon();
  fetch(ROOT + "img/scene.json").then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(opening).catch(function () {});   // without it the still picture stays
})();
