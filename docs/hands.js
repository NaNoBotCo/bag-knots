/* hands.js: the two scenes made in Rive (source in rive/): the opening, and the
   balloon tie you work with your finger. The drawn picture and the film are there
   first and stay if Rive does not load, if the reader asks for less motion, or if
   they are saving data. On Rive's free plan each scene opens with Rive's own
   title card, so the canvas shows from its first frame. */
(function () {
  "use strict";
  var pic = document.querySelector(".hero-pic"), card = document.querySelector('.tie[data-tie="balloon"]');
  var conn = navigator.connection || {}, UI = window.KNOTS_UI, ROOT = window.KNOTS_ROOT || "";
  if (!pic || !card || !window.WebAssembly || !("IntersectionObserver" in window)) return;
  if (conn.saveData || matchMedia("(prefers-reduced-motion:reduce)").matches) return;

  function scene(file, canvas, artboard, machine, layout, ready) {
    var R = window.rive, alive = false, seen = false;
    var r = new R.Rive({
      riveFile: file, canvas: canvas, artboard: artboard, stateMachine: machine, autoplay: true, autoBind: true,
      isTouchScrollEnabled: true, dispatchPointerExit: true, layout: new R.Layout(layout),
      onLoad: function () { r.resizeDrawingSurfaceToCanvas(); ready(r.viewModelInstance, function () { alive = true; if (!seen) r.pause(); }); }
    });
    new IntersectionObserver(function (es) {
      seen = es[es.length - 1].isIntersecting;
      if (alive) { if (seen) r.play(); else r.pause(); }
    }).observe(canvas.parentNode);
    var t;
    addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { r.resizeDrawingSurfaceToCanvas(); }, 120); });
    return r;
  }
  // the page scrolls under a finger, except where the finger is working the scene
  function hold(canvas, working) {
    canvas.addEventListener("touchstart", function (e) {
      var b = canvas.getBoundingClientRect(), t = e.touches[0];
      if (e.touches.length === 1 && working((t.clientX - b.left) / b.width, (t.clientY - b.top) / b.height, b)) e.preventDefault();
    }, {passive: false});
  }

  function opening(file) {
    var R = window.rive, cv = pic.querySelector("canvas");
    scene(file, cv, "Hero", "Opening", {fit: R.Fit.Cover, alignment: R.Alignment.BottomCenter}, function (vm, done) {
      var hx = vm.number("hx"), hy = vm.number("hy");
      pic.classList.add("live"); done();
      hold(cv, function (x, y, b) {
        var k = Math.max(b.width / 1600, b.height / 900);
        var px = 800 + (x - 0.5) * b.width / k, py = 900 - (1 - y) * b.height / k;
        return Math.hypot(px - hx.value, py - hy.value) < 190;
      });
    });
  }

  function balloon(file) {
    var R = window.rive, cv = card.querySelector("canvas.hands"), film = card.knot;
    var tip = card.querySelector(".try"), mine = card.querySelector(".mine");
    scene(file, cv, "Tie", "Hands", {fit: R.Fit.Contain, alignment: R.Alignment.Center}, function (vm, done) {
      var step = vm.number("step"), go = vm.number("jumpTo"), note = vm.number("note"), on = false;
      function say() { tip.textContent = note.value ? UI.above : UI.tries[step.value] || ""; }
      function hands(yes) {
        on = yes;
        card.classList.toggle("by-hand", yes);
        film.hands(yes ? function (k) { go.value = k; } : null);
        if (yes) say();
      }
      step.on(function () { if (on) { film.sync(step.value); say(); } });
      note.on(function () { if (on) say(); });
      // turning the bag takes the belly of it; the strip under it still scrolls the page
      hold(cv, function (x, y) { return y < ([1, 3, 6, 7].indexOf(step.value) < 0 ? 0.5 : 0.78); });
      mine.addEventListener("click", function () { hands(true); go.value = 0; });
      card.querySelector(".play").addEventListener("click", function () { if (on) hands(false); }, true);
      card.classList.add("can"); hands(true); film.sync(0); done();
    });
  }

  function start() {
    var s = document.createElement("script");
    s.src = ROOT + "rive/rive.js";
    s.onload = function () {
      var R = window.rive;
      R.RuntimeLoader.setWasmUrl(ROOT + "rive/rive.wasm");
      R.RuntimeLoader.setWasmFallbackUrl(ROOT + "rive/rive_fallback.wasm");
      var file = new R.RiveFile({
        src: ROOT + "rive/bagknots.riv",
        onLoad: function () { opening(file); balloon(file); }
      });
      file.init();
    };
    document.body.appendChild(s);
  }
  if (document.readyState === "complete") start(); else addEventListener("load", start);
})();
