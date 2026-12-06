/* Small helpers shared by all designs. The page works without them. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Email address, assembled here so robots cannot read it ---------- */
  document.querySelectorAll('a.email').forEach(function (a) {
    var address = a.dataset.user + '@' + a.dataset.domain;
    a.href = 'mailto:' + address;
    a.textContent = address;
  });

  /* ---------- 2. Publication search ---------- */
  var box = document.querySelector('.pub-search');
  if (box) {
    var input = box.querySelector('input');
    var output = box.querySelector('output');
    var section = document.getElementById('publications');
    var items = Array.prototype.slice.call(section.querySelectorAll('.pubs > li'));
    var lists = Array.prototype.slice.call(section.querySelectorAll('.pubs'));
    var fold = function (s) {
      return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
    };
    var texts = items.map(function (li) { return fold(li.textContent); });
    var total = items.filter(function (li) { return li.id; }).length;

    var update = function () {
      var words = fold(input.value).trim().split(' ').filter(Boolean);
      var shown = 0;
      items.forEach(function (li, i) {
        var ok = words.every(function (w) { return texts[i].indexOf(w) !== -1; });
        li.hidden = !ok;
        if (ok && li.id) shown++;
      });
      lists.forEach(function (ol) {
        var any = ol.querySelector('li:not([hidden])');
        ol.hidden = !any;
        var h = ol.previousElementSibling;
        if (h && h.tagName === 'H3') h.hidden = !any;
      });
      output.textContent = words.length ? shown + ' of ' + total : total + ' publications';
    };
    box.hidden = false;
    input.addEventListener('input', update);
    update();
  }

  /* ---------- 3. Highlight the current section in the menu ---------- */
  var links = {};
  document.querySelectorAll('.menu a[href^="#"]').forEach(function (a) {
    links[a.getAttribute('href').slice(1)] = a;
  });
  if ('IntersectionObserver' in window) {
    var sections = Array.prototype.slice.call(document.querySelectorAll('main > section[id]'));
    var visible = {};
    var mark = function () {
      var current = null;
      var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom && sections.length) current = sections[sections.length - 1].id;
      sections.forEach(function (s) { if (!current && visible[s.id]) current = s.id; });
      Object.keys(links).forEach(function (id) {
        if (id === current) links[id].setAttribute('aria-current', 'true');
        else links[id].removeAttribute('aria-current');
      });
    };
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      mark();
    }, { rootMargin: '-30% 0px -60% 0px' });
    sections.forEach(function (s) { spy.observe(s); });
    window.addEventListener('scroll', mark, { passive: true });
  }

  /* ---------- 4. The band of random bits (only drawn by the "tape" design) ---------- */
  var tape = null;

  function startTape(el) {
    var canvas = document.createElement('canvas');
    el.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var css = getComputedStyle(el);
    var size = parseFloat(css.getPropertyValue('--bit-size')) || 13;
    var lineH = size * (parseFloat(css.getPropertyValue('--bit-leading')) || 1.45);
    var cold = css.getPropertyValue('--bit-color').trim() || '#444';
    var hot = css.getPropertyValue('--bit-hot').trim() || '#fff';
    var family = css.getPropertyValue('--bit-font').trim() || 'monospace';
    var cols = 0, rows = 0, cw = 0, bits, heat, raf = 0, dpr = 1, started = 0, revealed = reduceMotion;

    function random(n) {
      var a = new Uint8Array(n);
      (window.crypto || window.msCrypto).getRandomValues(a);
      for (var i = 0; i < n; i++) a[i] &= 1;
      return a;
    }

    function layout() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = el.clientWidth, h = el.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = size + 'px ' + family;
      ctx.textBaseline = 'top';
      cw = ctx.measureText('0').width;
      cols = Math.ceil(w / cw) + 1;
      rows = Math.ceil(h / lineH) + 1;
      bits = random(cols * rows);
      heat = new Float32Array(cols * rows);
    }

    function draw(now) {
      var w = canvas.width / dpr, h = canvas.height / dpr;
      ctx.clearRect(0, 0, w, h);
      var reveal = revealed ? cols : Math.floor(cols * Math.min(1, (now - started) / 900));
      var active = false;
      for (var r = 0; r < rows; r++) {
        var line = '';
        for (var c = 0; c < cols; c++) {
          var k = r * cols + c;
          line += (c < reveal && heat[k] <= 0.02) ? (bits[k] ? '1' : '0') : ' ';
        }
        ctx.fillStyle = cold;
        ctx.globalAlpha = 1;
        ctx.fillText(line, 0, r * lineH);
        for (c = 0; c < reveal; c++) {
          k = r * cols + c;
          if (heat[k] > 0.02) {
            ctx.fillStyle = hot;
            ctx.globalAlpha = 0.35 + 0.65 * heat[k];
            ctx.fillText(bits[k] ? '1' : '0', c * cw, r * lineH);
            heat[k] *= 0.94;
            active = true;
          }
        }
      }
      ctx.globalAlpha = 1;
      if (!revealed && reveal >= cols) revealed = true;
      raf = (active || !revealed) ? requestAnimationFrame(draw) : 0;
    }

    function kick() { if (!raf) raf = requestAnimationFrame(draw); }

    /* Moving the pointer over the band redraws the bits under it. */
    function stir(ev) {
      var box = canvas.getBoundingClientRect();
      var x = (ev.clientX - box.left) / cw, y = (ev.clientY - box.top) / lineH;
      var R = 2.6;
      for (var r = Math.max(0, Math.floor(y - R)); r <= Math.min(rows - 1, Math.ceil(y + R)); r++) {
        for (var c = Math.max(0, Math.floor(x - R * 1.7)); c <= Math.min(cols - 1, Math.ceil(x + R * 1.7)); c++) {
          var dx = (c + 0.5 - x) / 1.7, dy = r + 0.5 - y;
          if (dx * dx + dy * dy < R * R) {
            var k = r * cols + c;
            if (heat[k] < 0.5) bits[k] = Math.random() < 0.5 ? 1 : 0;
            heat[k] = 1;
          }
        }
      }
      kick();
    }

    var host = el.parentElement;
    if (!reduceMotion) host.addEventListener('pointermove', stir);
    var ro = new ResizeObserver(function () { layout(); kick(); });

    (document.fonts ? document.fonts.load(size + 'px ' + family) : Promise.resolve()).then(function () {
      layout();
      started = performance.now();
      ro.observe(el);
      kick();
    });

    return {
      stop: function () {
        if (raf) cancelAnimationFrame(raf);
        ro.disconnect();
        host.removeEventListener('pointermove', stir);
        canvas.remove();
      }
    };
  }

  function refreshTape() {
    var el = document.querySelector('.tape');
    if (!el) return;
    var on = getComputedStyle(el).display !== 'none';
    if (on && !tape) tape = startTape(el);
    if (!on && tape) { tape.stop(); tape = null; }
  }

  function refresh() { refreshTape(); }
  refresh();
  window.Site = { refresh: refresh };
})();
