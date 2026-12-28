// The footer scene: the app's mark in one ink, floating, with waves round it, all in square dots. Tap or drag it to make waves.
(function () {
  var box = document.querySelector('.jf-scene'), canvas = box && box.querySelector('canvas'), ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], DOT = 4;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, mark = new Image(), on = false, raf = 0, last = 0, cut = null, size = 0;
  var pokes = [], lean = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  function poke(e) {
    var r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now() / 1000;
    aim.x = (x / r.width - 0.5) * 2; aim.y = (y / r.height - 0.5) * 2;
    if (e.type === 'pointerdown' || !pokes.length || now - pokes[pokes.length - 1].t > 0.14) pokes.push({ x: x / DOT, y: y / DOT, t: now });
    if (pokes.length > 6) pokes.shift();
  }
  function draw(t) {
    var w = Math.ceil(box.clientWidth / DOT), h = Math.ceil(box.clientHeight / DOT), s = Math.round(h * 0.62);
    if (!w || !h) return;
    canvas.width = w * DOT; canvas.height = h * DOT;
    if (s !== size) { // the mark, once, at dot resolution
      var c = document.createElement('canvas'); c.width = c.height = size = s;
      var x = c.getContext('2d'); x.drawImage(mark, 0, 0, s, s); cut = x.getImageData(0, 0, s, s).data;
    }
    lean.x += (aim.x - lean.x) * 0.18; lean.y += (aim.y - lean.y) * 0.18;
    pokes = pokes.filter(function (p) { return t - p.t < 1.6; });
    var ox = Math.round((w - s) / 2 + lean.x * 10), oy = Math.round((h - s) / 2 + Math.sin(t * 0.8) * 1.6 + lean.y * 5);
    ctx.fillStyle = getComputedStyle(box).getPropertyValue('--acc').trim() || '#0062cc';
    for (var y = 0; y < h; y++) for (var i = 0; i < w; i++) {
      var th = (BAYER[(y & 3) * 4 + (i & 3)] + 0.5) / 16, mx = i - ox, my = y - oy, lit = false;
      if (mx >= 0 && my >= 0 && mx < s && my < s && cut[(my * s + mx) * 4 + 3] > 128) lit = th < 0.82 + 0.3 * Math.sin((mx + my) / 9 - t * 0.9);
      else {
        var dx = (i - w / 2) / (h * 0.8), dy = (y - h / 2) / (h * 0.5), d = Math.sqrt(dx * dx + dy * dy);
        var wave = Math.pow(0.5 + 0.5 * Math.cos((d * 2.3 - t * 0.36) * 6.2832), 5) * Math.exp(-(d - 1) * 0.95) * 0.42;
        var rim = Math.min(1, i / (w * 0.3), (w - i) / (w * 0.3), y / (h * 0.2), (h - y) / (h * 0.2));
        lit = d > 0.75 && th < wave * rim;
      }
      for (var k = 0; k < pokes.length && !lit; k++) {
        var age = t - pokes[k].t, off = Math.abs(Math.hypot(i - pokes[k].x, y - pokes[k].y) - age * 70);
        lit = off < 4 && th < (1 - age / 1.6) * (1 - off / 4);
      }
      if (lit) ctx.fillRect(i * DOT, y * DOT, DOT - 1, DOT - 1);
    }
  }
  function loop(now) {
    raf = on && !still ? requestAnimationFrame(loop) : 0;
    if (now - last < 66) return; // ponytail: 15 fps on the CPU; a shader if it ever costs battery
    last = now; draw(now / 1000);
  }
  mark.onload = function () {
    new IntersectionObserver(function (es) { on = es[0].isIntersecting; if (on && !raf) raf = requestAnimationFrame(loop); }).observe(box);
    if (still) { draw(0); addEventListener('resize', function () { draw(0); }); return; }
    box.addEventListener('pointerdown', poke); box.addEventListener('pointermove', poke);
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (n) { box.addEventListener(n, function () { aim.x = aim.y = 0; }); });
  };
  mark.src = box.dataset.mark;
})();
