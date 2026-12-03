/* 2Symm2Flow project page: interactive figures. No dependencies besides KaTeX (optional). */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var IMG = 'images/2symm2flow/';
  var SVGNS = 'http://www.w3.org/2000/svg';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function onVisible(node, enter, leave, threshold) {
    if (!node || !('IntersectionObserver' in window)) { if (enter) enter(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { if (enter) enter(); } else if (leave) leave();
      });
    }, { threshold: threshold == null ? 0.3 : threshold });
    io.observe(node);
  }
  function once(node, fn, threshold) {
    var done = false;
    onVisible(node, function () { if (!done) { done = true; fn(); } }, null, threshold);
  }
  function setPressed(buttons, active) {
    buttons.forEach(function (b) {
      var on = b === active;
      if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('active', on);
    });
  }
  function fmt(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  /* ---------------- Theme, top bar, reveal, math ---------------- */

  function initChrome() {
    var btn = $('#theme-toggle');
    var label = function (t) { btn.textContent = t === 'dark' ? '☀' : '☾'; };
    label(document.documentElement.dataset.theme);
    btn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      label(next);
    });

    var bar = $('#topbar');
    var prog = $('#progress');
    var onScroll = function () {
      var y = window.scrollY;
      bar.classList.toggle('scrolled', y > 8);
      var h = document.documentElement.scrollHeight - window.innerHeight;
      prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var links = $$('.topbar nav a');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id); });
        });
      }, { rootMargin: '-40% 0px -55% 0px' });
      ['idea', 'method', 'results', 'gallery', 'bibtex'].forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });

      var rv = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } });
      }, { threshold: 0.12 });
      $$('.reveal').forEach(function (n) { rv.observe(n); });
    } else {
      $$('.reveal').forEach(function (n) { n.classList.add('in'); });
    }

    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false
      });
    }

    var copy = $('#copy-bib');
    if (copy) copy.addEventListener('click', function () {
      var text = $('#bib-text').textContent;
      var ok = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () {});
    });
  }

  /* ---------------- Tooltip ---------------- */

  var tip = null;
  function showTip(html, x, y) {
    tip = tip || $('#tooltip');
    tip.innerHTML = html;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
    tip.classList.add('show');
  }
  function hideTip() { if (tip) tip.classList.remove('show'); }

  /* ---------------- Hero: shared-time flow ---------------- */

  function initFlow() {
    var root = $('#flow-demo');
    if (!root) return;
    var N = 256, P = N * N;
    var cx = $('#flow-img'), cm = $('#flow-mask');
    var gx = cx.getContext('2d'), gm = cm.getContext('2d');
    var ox = gx.createImageData(N, N), om = gm.createImageData(N, N);
    var panelImg = $('#panel-img'), panelMask = $('#panel-mask');
    var stateImg = $('#state-img'), stateMask = $('#state-mask');
    var status = $('#flow-status');
    var range = $('#t-range'), thumb = $('#thumb'), timeline = $('#timeline'), arc = $('#arc');
    var btnSynth = $('#btn-synth'), btnSeg = $('#btn-seg'), btnAuto = $('#btn-auto');

    function rng(seed) {
      return function () {
        seed = (seed + 0x6d2b79f5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function gauss(n, seed) {
      var r = rng(seed), a = new Float32Array(n);
      for (var i = 0; i < n; i += 2) {
        var u = Math.max(r(), 1e-9), v = r(), m = Math.sqrt(-2 * Math.log(u));
        a[i] = m * Math.cos(2 * Math.PI * v);
        if (i + 1 < n) a[i + 1] = m * Math.sin(2 * Math.PI * v);
      }
      return a;
    }
    var ex = gauss(P * 3, 7), em = gauss(P * 3, 21);
    var X = null, M = null;
    var tImg = 1, tMask = 1;

    // ticks for the 25 synthesis steps
    var ticksBox = $('#ticks'), ticks = [];
    for (var k = 0; k <= 25; k++) {
      var tk = document.createElement('div');
      tk.className = 'tick';
      tk.style.left = (k / 25) * 100 + '%';
      ticksBox.appendChild(tk);
      ticks.push(tk);
    }
    function setTicks(t) {
      ticks.forEach(function (tk, i) { tk.classList.toggle('on', t != null && i / 25 >= t - 1e-6); });
    }

    // one-step arc
    var arcPath = null, arcText = null, arcLen = 0;
    function buildArc() {
      var w = timeline.clientWidth;
      arc.setAttribute('viewBox', '0 0 ' + w + ' 42');
      arc.innerHTML = '';
      arcPath = svgEl('path', { d: 'M0 38 Q ' + w / 2 + ' -18 ' + w + ' 38' }, arc);
      arcText = svgEl('text', { x: w / 2, y: 8, 'text-anchor': 'middle' }, arc);
      arcText.textContent = '1 NFE';
      arcLen = arcPath.getTotalLength();
      arcPath.style.strokeDasharray = arcLen;
      arcPath.style.strokeDashoffset = arcLen;
      arc.style.opacity = 0;
    }
    function showArc() {
      arc.style.transition = 'opacity .2s';
      arc.style.opacity = 1;
      arcPath.style.transition = 'none';
      arcPath.style.strokeDashoffset = arcLen;
      arcPath.getBoundingClientRect();
      arcPath.style.transition = 'stroke-dashoffset .45s cubic-bezier(.2,.8,.2,1)';
      arcPath.style.strokeDashoffset = 0;
    }
    function hideArc() { arc.style.opacity = 0; }
    buildArc();
    window.addEventListener('resize', buildArc);

    function paint(ctx, out, clean, noise, wClean) {
      var d = out.data, wn = 1 - wClean;
      for (var i = 0, j = 0; i < P * 3; i += 3, j += 4) {
        d[j] = (wClean * clean[i] + wn * noise[i] + 1) * 127.5;
        d[j + 1] = (wClean * clean[i + 1] + wn * noise[i + 1] + 1) * 127.5;
        d[j + 2] = (wClean * clean[i + 2] + wn * noise[i + 2] + 1) * 127.5;
        d[j + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
    }
    function word(wClean) {
      if (wClean > 0.999) return 'clean';
      if (wClean < 0.001) return 'pure noise';
      return Math.round(wClean * 100) + '% signal';
    }
    function draw() {
      if (!X || !M) return;
      paint(gx, ox, X, ex, 1 - tImg); // image is clean at t = 0
      paint(gm, om, M, em, tMask); // mask is clean at t = 1
      stateImg.textContent = word(1 - tImg);
      stateMask.textContent = word(tMask);
      thumb.style.left = tImg * 100 + '%';
      range.value = tImg;
    }
    function say(html) { status.innerHTML = html; }
    function flash(panel) {
      panel.classList.remove('pulse');
      void panel.offsetWidth;
      panel.classList.add('pulse');
    }

    // cancellable sequences
    var run = { dead: true };
    function newRun() { run.dead = true; run = { dead: false }; return run; }
    function sleep(r, ms) { return new Promise(function (res) { setTimeout(function () { res(!r.dead); }, ms); }); }
    function tween(r, to, ms) {
      return new Promise(function (res) {
        var fi = tImg, fm = tMask;
        var ti = to.img != null ? to.img : tImg, tm = to.mask != null ? to.mask : tMask;
        if (!ms) { tImg = ti; tMask = tm; draw(); return res(!r.dead); }
        var t0 = performance.now();
        function frame(now) {
          if (r.dead) return res(false);
          var p = Math.min(1, (now - t0) / ms);
          var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          tImg = fi + (ti - fi) * e;
          tMask = fm + (tm - fm) * e;
          draw();
          if (p < 1) requestAnimationFrame(frame); else res(true);
        }
        requestAnimationFrame(frame);
      });
    }

    function synthesize(r) {
      hideArc();
      setTicks(null);
      var needReset = tImg < 0.999 || tMask < 0.999;
      if (needReset) say('Back to <b>t = 1</b>: the mask is clean, the image is pure noise');
      return tween(r, { img: 1, mask: 1 }, needReset ? 700 : 0)
        .then(function (ok) { return ok && sleep(r, needReset ? 450 : 250); })
        .then(function (ok) {
          if (!ok) return false;
          var k = 0;
          function step() {
            k += 1;
            if (k > 25) {
              flash(panelImg);
              say('<b>Synthesis</b> done: 25 steps from the mask to a new image');
              return Promise.resolve(true);
            }
            say('<b>Synthesis</b> · mask → image · step ' + k + ' / 25');
            var t = 1 - k / 25;
            return tween(r, { img: t, mask: t }, 105).then(function (ok2) {
              if (!ok2) return false;
              setTicks(t);
              return step();
            });
          }
          return step();
        });
    }

    function segment(r) {
      setTicks(null);
      var p = Promise.resolve(true);
      if (tImg > 0.001) {
        say('Start from the clean image at <b>t = 0</b>');
        p = tween(r, { img: 0, mask: 0 }, 700).then(function (ok) { return ok && sleep(r, 300); });
      } else if (tMask > 0.001) {
        p = tween(r, { mask: 0 }, 400);
      }
      return p.then(function (ok) {
        if (!ok) return false;
        say('<b>Segmentation</b> · image → mask in a single step');
        showArc();
        return sleep(r, 420);
      }).then(function (ok) {
        if (!ok) return false;
        return tween(r, { mask: 1 }, 280);
      }).then(function (ok) {
        if (ok) flash(panelMask);
        return ok;
      });
    }

    var autoOn = !reduceMotion, visible = false;
    function setAuto(on) {
      autoOn = on;
      btnAuto.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    function autoplay(r) {
      return synthesize(r)
        .then(function (ok) { return ok && sleep(r, 1500); })
        .then(function (ok) { return ok && segment(r); })
        .then(function (ok) { return ok && sleep(r, 2200); })
        .then(function (ok) { if (ok) return autoplay(r); });
    }
    function startAuto() { if (autoOn && visible && X) autoplay(newRun()); }

    btnSynth.addEventListener('click', function () { setAuto(false); synthesize(newRun()); });
    btnSeg.addEventListener('click', function () { setAuto(false); segment(newRun()); });
    btnAuto.addEventListener('click', function () {
      if (autoOn) { setAuto(false); newRun(); } else { setAuto(true); startAuto(); }
    });
    range.addEventListener('input', function () {
      newRun();
      setAuto(false);
      hideArc();
      setTicks(null);
      tImg = tMask = parseFloat(range.value);
      draw();
      say('<b>Shared time</b> t = ' + tImg.toFixed(2) + ': both modalities on one trajectory');
    });

    onVisible(root, function () { if (!visible) { visible = true; startAuto(); } },
      function () { visible = false; if (autoOn) newRun(); }, 0.2);

    function load(src) {
      return new Promise(function (res, rej) {
        var im = new Image();
        im.onload = function () { res(im); };
        im.onerror = rej;
        im.src = src;
      });
    }
    function toArr(im) {
      var c = document.createElement('canvas');
      c.width = c.height = N;
      var g = c.getContext('2d');
      g.drawImage(im, 0, 0, N, N);
      var d = g.getImageData(0, 0, N, N).data, a = new Float32Array(P * 3);
      for (var i = 0; i < P; i++) {
        a[i * 3] = d[i * 4] / 127.5 - 1;
        a[i * 3 + 1] = d[i * 4 + 1] / 127.5 - 1;
        a[i * 3 + 2] = d[i * 4 + 2] / 127.5 - 1;
      }
      return a;
    }
    Promise.all([load(IMG + 'hero/image.jpg'), load(IMG + 'hero/mask.png')]).then(function (ims) {
      X = toArr(ims[0]);
      M = toArr(ims[1]);
      if (reduceMotion) {
        tImg = 0; tMask = 1;
        say('Use the buttons or drag along <i>t</i> to run the model in either direction');
      } else {
        tImg = 1; tMask = 1;
        say('At <b>t = 1</b> the mask is clean and the image is pure noise');
      }
      draw();
      startAuto();
    }).catch(function () { say('Could not load the demo images.'); });
  }

  /* ---------------- Gap chart (FID vs mIoU) ---------------- */

  var GAP = {
    celeba: {
      x: [45, 84], y: [3, 100], xt: [50, 55, 60, 65, 70, 75, 80], yt: [5, 10, 20, 50],
      pts: [
        { n: 'SemFlow', k: 'prev', x: 69.4, y: 32.6, l: [10, 4, 'start'] },
        { n: 'SymmFlow', k: 'prev', x: 69.3, y: 11.9, l: [-10, 4, 'end'] },
        { n: 'SN-Vision (0-shot)', k: 'prev', x: 14.5, y: 71.8, l: [10, 4, 'start'] },
        { n: 'SN-Vision + Ours (LoRA)', k: 'ours', x: 77.6, y: 11.7, l: [-6, 22, 'middle'] },
        { n: 'SN-Vision + Ours (Full)', k: 'ours', x: 78.6, y: 6.6, l: [-12, 4, 'end'] },
        { n: '2Symm2Flow', k: 'ours main', x: 80.5, y: 4.9, l: [0, -15, 'middle'] }
      ],
      seg: [{ n: 'DML-CSR', x: 77.8 }, { n: 'SegFace', x: 81.6 }],
      gen: [{ n: 'BBDM', y: 21.4 }, { n: 'ControlNet', y: 24.0 }, { n: 'SDM', y: 18.8 }, { n: 'SCDM', y: 17.4 }]
    },
    coco: {
      x: [31, 50], y: [3, 130], xt: [32, 36, 40, 44, 48], yt: [5, 10, 20, 50, 100],
      pts: [
        { n: 'SemFlow', k: 'prev', x: 35.7, y: 90.0, l: [-10, 4, 'end'] },
        { n: 'SN-Vision (0-shot)', k: 'prev', x: 36.2, y: 79.1, l: [10, 8, 'start'] },
        { n: 'SymmFlow', k: 'prev', x: 39.6, y: 7.0, l: [10, 4, 'start'] },
        { n: 'SN-Vision + Ours (LoRA)', k: 'ours', x: 48.0, y: 6.9, l: [0, 20, 'middle'] },
        { n: 'SN-Vision + Ours (Full)', k: 'ours', x: 49.2, y: 5.3, l: [8, -12, 'end'] },
        { n: '2Symm2Flow', k: 'ours main', x: 46.2, y: 5.9, l: [-12, 4, 'end'] }
      ],
      seg: [{ n: 'MaskFormer', x: 37.1 }, { n: 'FlowSeg', x: 44.9 }, { n: 'SegFormer-B5', x: 46.7 }, { n: 'SegMan-L', x: 48.8 }],
      gen: [{ n: 'ControlNet', y: 36.6 }, { n: 'SDM', y: 15.9 }, { n: 'SCDM', y: 15.3 }, { n: 'SCP-Diff', y: 11.3 }]
    }
  };

  function starPath(r) {
    var d = '';
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
      d += (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(2) + ' ' + (Math.sin(a) * rr).toFixed(2);
    }
    return d + 'Z';
  }

  function initGap() {
    var svg = $('#gap-svg');
    if (!svg) return;
    var W = 640, H = 380, ml = 58, mr = 26, mt = 16, mb = 46, band = 26, gapPx = 6;
    var x0 = ml + band + gapPx, x1 = W - mr, y0 = mt, y1 = H - mb - band - gapPx;
    var buttons = $$('#gap-chart [data-ds]');
    var current = 'celeba', shown = false;

    function build(ds, animate) {
      var D = GAP[ds];
      var xs = function (v) { return x0 + ((Math.max(v, D.x[0]) - D.x[0]) / (D.x[1] - D.x[0])) * (x1 - x0); };
      var ly0 = Math.log(D.y[0]), ly1 = Math.log(D.y[1]);
      var ys = function (v) { return y0 + ((Math.log(v) - ly0) / (ly1 - ly0)) * (y1 - y0); };
      svg.innerHTML = '';

      var grid = svgEl('g', { class: 'grid' }, svg);
      var axis = svgEl('g', { class: 'axis' }, svg);
      D.xt.forEach(function (v) {
        svgEl('line', { x1: xs(v), x2: xs(v), y1: y0, y2: y1 }, grid);
        var t = svgEl('text', { x: xs(v), y: H - mb + 14, 'text-anchor': 'middle' }, axis);
        t.textContent = v;
      });
      D.yt.forEach(function (v) {
        svgEl('line', { x1: x0, x2: x1, y1: ys(v), y2: ys(v) }, grid);
        var t = svgEl('text', { x: ml - 8, y: ys(v) + 4, 'text-anchor': 'end' }, axis);
        t.textContent = v;
      });
      var xtitle = svgEl('text', { class: 'axis-title', x: (x0 + x1) / 2, y: H - 6, 'text-anchor': 'middle' }, svg);
      xtitle.textContent = 'Segmentation mIoU →';
      var ytitle = svgEl('text', { class: 'axis-title', x: 0, y: 0, 'text-anchor': 'middle', transform: 'translate(14 ' + (y0 + y1) / 2 + ') rotate(-90)' }, svg);
      ytitle.textContent = 'Synthesis FID (log) · lower is better ↑';

      // bands
      svgEl('rect', { class: 'band', x: ml, y: y0, width: band, height: y1 - y0, rx: 8 }, svg);
      svgEl('rect', { class: 'band', x: x0, y: y1 + gapPx, width: x1 - x0, height: band, rx: 8 }, svg);
      var bl = svgEl('text', { class: 'band-label', x: 0, y: 0, 'text-anchor': 'middle', transform: 'translate(' + (ml + band / 2 + 3.5) + ' ' + (y0 + 48) + ') rotate(-90)' }, svg);
      bl.textContent = 'GENERATIVE';
      var bb = svgEl('text', { class: 'band-label', x: x0 + 10, y: y1 + gapPx + band / 2 + 4 }, svg);
      bb.textContent = 'SEGMENTATION';

      var pts = [];
      function add(node, x, y, html) {
        node.setAttribute('style', 'transform: translate(' + x + 'px,' + y + 'px) scale(' + (animate ? 0.3 : 1) + '); opacity:' + (animate ? 0 : 1));
        node.addEventListener('mouseenter', function (e) { var b = node.getBoundingClientRect(); showTip(html, b.left + b.width / 2, b.top); });
        node.addEventListener('mouseleave', hideTip);
        pts.push({ node: node, x: x, y: y });
      }
      D.gen.forEach(function (p) {
        var g = svgEl('g', { class: 'pt other' }, svg);
        svgEl('circle', { r: 4.5 }, g);
        add(g, ml + band / 2, ys(p.y), '<b>' + p.n + '</b><br>FID ' + fmt(p.y) + ' · no segmentation');
      });
      D.seg.forEach(function (p) {
        var g = svgEl('g', { class: 'pt other' }, svg);
        svgEl('circle', { r: 4.5 }, g);
        add(g, xs(p.x), y1 + gapPx + band / 2, '<b>' + p.n + '</b><br>' + fmt(p.x) + ' mIoU · no synthesis');
      });
      D.pts.forEach(function (p) {
        var g = svgEl('g', { class: 'pt ' + p.k }, svg);
        if (p.k.indexOf('ours') === 0) svgEl('path', { d: starPath(p.k.indexOf('main') > 0 ? 11 : 8.5) }, g);
        else svgEl('circle', { r: 6 }, g);
        var lab = svgEl('text', { class: 'pt-label', x: p.l[0], y: p.l[1], 'text-anchor': p.l[2] }, g);
        lab.textContent = p.n;
        if (p.x < D.x[0]) {
          var more = svgEl('text', { class: 'pt-label', x: p.l[0], y: p.l[1] + 14, 'text-anchor': p.l[2], opacity: 0.75 }, g);
          more.textContent = '(' + fmt(p.x) + ' mIoU, off scale)';
        }
        add(g, xs(p.x), ys(p.y), '<b>' + p.n + '</b><br>' + fmt(p.x) + ' mIoU · FID ' + fmt(p.y));
      });

      if (animate) {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            pts.forEach(function (p, i) {
              p.node.style.transitionDelay = (reduceMotion ? 0 : i * 45) + 'ms';
              p.node.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) scale(1)';
              p.node.style.opacity = 1;
            });
          });
        });
      }
    }

    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.ds === current) return;
        current = b.dataset.ds;
        setPressed(buttons, b);
        build(current, true);
      });
    });
    build(current, false);
    $$('.pt', svg).forEach(function (n) { n.style.opacity = 0; });
    once(svg, function () { if (!shown) { shown = true; build(current, true); } }, 0.35);
  }

  /* ---------------- Architecture stepper ---------------- */

  var ARCH = [
    {
      t: 'SymmFlow: channel concatenation',
      d: 'Image and mask latents are concatenated along the channel axis, so every token mixes both modalities. The pretrained patch embedding has to be replaced, and one token cannot represent two opposite noise levels.',
      lat: 'image ⊕ mask (channels)', tok: 'N tokens, each mixing image and mask',
      m: [64.0, 10.5, 28.6, 20.5]
    },
    {
      t: 'Token separation',
      d: 'Latents are concatenated along the spatial axis into one canvas. The pretrained patch embedding turns it into N image tokens followed by N mask tokens, which interact through joint attention.',
      lat: 'image above mask', tok: 'N image tokens + N mask tokens',
      m: [63.7, 7.1, 29.6, 9.1]
    },
    {
      t: 'Shared positions + modality embeddings',
      d: 'Over the whole canvas, a mask token would get different coordinates from the image token at the same location. Instead, both get the positional embedding of a single grid, and a learned embedding tells the modalities apart.',
      lat: 'image above mask', tok: 'image + mask token n share position n',
      m: [64.1, 6.9, 30.3, 8.9]
    },
    {
      t: 'Representation alignment with the image',
      d: 'Hidden states after block 8 of both image and mask tokens are aligned with spatially normalized DINOv2 features of the image (iREPA), anchoring each mask token to the semantics of the scene it labels. Aligning mask tokens to features of the color-coded mask instead hurts both tasks.',
      lat: 'image above mask', tok: 'image + mask token n align to feature n',
      m: [64.2, 6.4, 34.6, 7.4]
    }
  ];

  function initArch() {
    var root = $('#arch');
    if (!root) return;
    var svg = $('#arch-svg');
    var gImg = $('#a-img'), gMask = $('#a-mask'), tokBox = $('#a-tokens');
    var emb = $('#a-emb'), dino = $('#a-dino'), barG = $('#a-bar');
    var latLabel = $('#a-lat-label'), tokLabel = $('#a-tok-label');
    var title = $('#arch-title'), desc = $('#arch-desc');
    var vals = $$('[data-m]', root), deltas = $$('[data-d]', root);
    var buttons = $$('[data-step]', root);

    var toks = [];
    for (var i = 0; i < 8; i++) {
      var g = svgEl('g', { class: 'mv' }, tokBox);
      svgEl('rect', { class: i < 4 ? 'tok-img' : 'tok-mask', x: 0, y: 0, width: 24, height: 48, rx: 6 }, g);
      var split = null;
      if (i < 4) {
        split = svgEl('g', { class: 'fade' }, g);
        svgEl('rect', { class: 'tok-mask', x: 0, y: 24, width: 24, height: 24, rx: 6 }, split);
        svgEl('rect', { class: 'tok-mask', x: 0, y: 24, width: 24, height: 8 }, split);
      }
      var txt = svgEl('text', { class: 'tok-text', x: 12, y: 24 }, g);
      toks.push({ g: g, split: split, txt: txt });
    }

    // DINOv2 features and alignment lines
    var feats = $('#a-feats'), lines = $('#a-lines');
    for (var j = 0; j < 4; j++) {
      svgEl('rect', { class: 'feat', x: 229 + 32 * j, y: 20, width: 24, height: 24, rx: 5 }, feats);
      svgEl('path', { class: 'align', d: 'M' + (177 + 32 * j) + ' 99 L' + (241 + 32 * j) + ' 46' }, lines);
      svgEl('path', { class: 'align', d: 'M' + (305 + 32 * j) + ' 99 L' + (241 + 32 * j) + ' 46' }, lines);
    }

    function place(node, x, y) { node.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }

    var step = -1, shownVals = ARCH[0].m.slice();
    function animateVals(target) {
      var from = shownVals.slice(), t0 = performance.now(), ms = reduceMotion ? 0 : 650;
      function frame(now) {
        var p = ms ? Math.min(1, (now - t0) / ms) : 1;
        var e = 1 - Math.pow(1 - p, 3);
        vals.forEach(function (v, k) { shownVals[k] = from[k] + (target[k] - from[k]) * e; v.textContent = fmt(shownVals[k]); });
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    function go(s) {
      if (s === step) return;
      step = s;
      var A = ARCH[s];
      setPressed(buttons, buttons[s]);
      place(gImg, 40, s === 0 ? 95 : 65);
      place(gMask, s === 0 ? 50 : 40, s === 0 ? 105 : 125);
      toks.forEach(function (t, i) {
        if (s === 0) {
          place(t.g, 165 + (i % 4) * 32, 101);
          t.g.style.opacity = i < 4 ? 1 : 0;
        } else {
          place(t.g, 165 + i * 32, 101);
          t.g.style.opacity = 1;
        }
        if (t.split) t.split.style.opacity = s === 0 ? 1 : 0;
        t.txt.textContent = i < 4 ? i + 1 : s >= 2 ? i - 3 : i + 1;
      });
      emb.style.opacity = s === 2 ? 1 : 0;
      dino.style.opacity = s === 3 ? 1 : 0;
      barG.style.opacity = s === 3 ? 1 : 0;
      latLabel.textContent = A.lat;
      tokLabel.textContent = A.tok;
      title.textContent = A.t;
      desc.textContent = A.d;
      animateVals(A.m);
      deltas.forEach(function (d, k) {
        var delta = A.m[k] - ARCH[0].m[k];
        var lowerBetter = k % 2 === 1;
        var good = lowerBetter ? delta < 0 : delta > 0;
        d.textContent = (delta > 0 ? '+' : delta < 0 ? '−' : '±') + fmt(Math.abs(delta));
        d.className = 'delta' + (s > 0 ? ' show ' + (good ? 'up' : 'down') : '');
      });
    }

    var timer = null, userTook = false;
    function stop() { clearInterval(timer); timer = null; }
    buttons.forEach(function (b, i) {
      b.addEventListener('click', function () { userTook = true; stop(); go(i); });
    });
    go(0);
    if (!reduceMotion) {
      onVisible(root, function () {
        if (userTook || timer) return;
        timer = setInterval(function () { go((step + 1) % ARCH.length); }, 3800);
      }, stop, 0.45);
    }
  }

  /* ---------------- Decoder bars, latency bars ---------------- */

  function initBars() {
    var dec = $('#dec-bars');
    if (dec) once(dec, function () {
      $$('.hbar', dec).forEach(function (h, i) {
        var s = h.querySelector('span');
        s.style.transitionDelay = (reduceMotion ? 0 : i * 70) + 'ms';
        s.style.width = h.dataset.v + '%';
      });
    }, 0.3);

    var lat = $('#latency');
    if (!lat) return;
    var lo = 1, hi = Math.log10(20000);
    var frac = function (ms) { return (Math.log10(ms) - lo) / (hi - lo); };
    var tickBox = $('#lat-ticks');
    [[10, '10 ms'], [100, '100 ms'], [1000, '1 s'], [10000, '10 s']].forEach(function (t) {
      var s = document.createElement('span');
      s.style.left = frac(t[0]) * 100 + '%';
      s.textContent = t[1];
      tickBox.appendChild(s);
    });
    var bars = $$('.hbar', lat);
    bars.forEach(function (h) {
      h.style.setProperty('--w', '0%');
      if (frac(+h.dataset.ms) > 0.72) h.classList.add('inside');
    });
    once(lat, function () {
      bars.forEach(function (h, i) {
        var w = frac(+h.dataset.ms) * 100 + '%', s = h.querySelector('span');
        s.style.transitionDelay = (reduceMotion ? 0 : i * 60) + 'ms';
        h.querySelector('em').style.transitionDelay = s.style.transitionDelay;
        s.style.width = w;
        h.style.setProperty('--w', w);
      });
    }, 0.3);
  }

  /* ---------------- Training stages ---------------- */

  var STAGES = {
    1: { on: ['zt', 'tr', 'lflow', 'irepa', 'dino', 'e-in', 'e-flow', 'e-h8', 'e-dino'], train: ['tr'], frozen: ['dino'] },
    2: { on: ['zt', 'tr', 'dec', 'lseg', 'e-in', 'e-zm', 'e-seg'], train: ['dec'], frozen: ['tr'] },
    3: { on: ['zt', 'tr', 'lflow', 'irepa', 'dino', 'dec', 'lseg', 'e-in', 'e-flow', 'e-h8', 'e-dino', 'e-zm', 'e-seg'], train: ['tr', 'dec'], frozen: ['dino'] }
  };

  function initStages() {
    var root = $('#stages');
    if (!root) return;
    var svg = $('#stages-svg'), badgeBox = $('#badges');
    var buttons = $$('[data-stage]', root), texts = $$('[data-stage-text]', root);
    var parts = $$('[data-id]', svg);
    var flame = 'M0 -7 C3 -3 6 -1 5 3 C4.5 6 2 7.5 0 7.5 C-2 7.5 -5 6 -5 2.5 C-5 0 -3 -1 -2 -3 C-1.5 -1 -0.5 0 0.5 0 C1 -2.5 0 -5 0 -7 Z';
    var badges = {};
    [['tr', 230, 60], ['dec', 357, 84], ['dino', 96, 180]].forEach(function (b) {
      var g = svgEl('g', { class: 'badge', transform: 'translate(' + b[1] + ' ' + b[2] + ')' }, badgeBox);
      svgEl('circle', { r: 10.5 }, g);
      var f = svgEl('path', { class: 'ic ic-flame', d: flame, transform: 'scale(1.05)' }, g);
      var l = svgEl('g', { class: 'ic' }, g);
      svgEl('rect', { class: 'ic-lock', x: -4.5, y: -1, width: 9, height: 7, rx: 1.5 }, l);
      var sh = svgEl('path', { d: 'M-2.7 -1 V-3.3 a2.7 2.7 0 0 1 5.4 0 V-1', fill: 'none', 'stroke-width': 1.5 }, l);
      sh.style.stroke = 'var(--muted)';
      badges[b[0]] = { g: g, flame: f, lock: l };
    });

    var stage = 0;
    function go(s) {
      if (s === stage) return;
      stage = s;
      var S = STAGES[s];
      setPressed(buttons, buttons[s - 1]);
      texts.forEach(function (t) { t.hidden = +t.dataset.stageText !== s; });
      parts.forEach(function (p) {
        var id = p.dataset.id, on = S.on.indexOf(id) >= 0;
        p.classList.toggle('off', !on);
        if (p.classList.contains('edge')) p.classList.toggle('on', on);
        if (p.classList.contains('node')) p.classList.toggle('frozen', S.frozen.indexOf(id) >= 0);
      });
      Object.keys(badges).forEach(function (id) {
        var b = badges[id], on = S.on.indexOf(id) >= 0;
        b.g.style.opacity = on ? 1 : 0.18;
        b.flame.style.opacity = S.train.indexOf(id) >= 0 ? 1 : 0;
        b.lock.style.opacity = S.frozen.indexOf(id) >= 0 || (!on && id !== 'dec') ? 1 : 0;
        if (id === 'dec' && !on) b.g.style.opacity = 0;
      });
    }

    var timer = null, userTook = false;
    function stop() { clearInterval(timer); timer = null; }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { userTook = true; stop(); go(+b.dataset.stage); });
    });
    go(1);
    if (!reduceMotion) {
      onVisible(root, function () {
        if (userTook || timer) return;
        timer = setInterval(function () { go((stage % 3) + 1); }, 4600);
      }, stop, 0.45);
    }
  }

  /* ---------------- NFE explorer ---------------- */

  var NFES = [1, 2, 5, 10, 20, 25];
  var NFE_FID = [
    { v: [90.7, 67.3, 31.7, 13.0, 6.7, 5.9], c: 'var(--ours)', dash: false, label: true, name: 'CelebAMask-HQ' },
    { v: [108.9, 67.9, 22.0, 11.8, 8.7, 8.3], c: 'var(--ours)', dash: true, label: true, name: 'COCO-Stuff' }
  ];
  var NFE_MIOU = [
    { v: [68.1, 71.2, 72.0, 71.7, 71.4, 71.3], c: 'var(--faint)', dash: false, name: 'Stage 1 + SD3 VAE, CelebAMask-HQ' },
    { v: [25.8, 28.1, 32.7, 34.6, 36.3, 36.8], c: 'var(--faint)', dash: true, name: 'Stage 1 + SD3 VAE, COCO-Stuff' },
    { v: [80.5, 79.0, 78.5, 78.1, 77.7, 77.3], c: 'var(--ours)', dash: false, label: true, name: '2Symm2Flow-L, CelebAMask-HQ' },
    { v: [45.8, 36.9, 36.9, 38.4, 39.2, 39.3], c: 'var(--ours)', dash: true, label: true, name: '2Symm2Flow-L, COCO-Stuff' }
  ];

  function lineChart(svg, series, opt) {
    var W = 320, H = 190, ml = 34, mr = 14, mt = 14, mb = 26;
    var xs = function (i) { return ml + (i / (NFES.length - 1)) * (W - ml - mr); };
    var ys = opt.log
      ? function (v) { return H - mb - ((Math.log(v) - Math.log(opt.y[0])) / (Math.log(opt.y[1]) - Math.log(opt.y[0]))) * (H - mt - mb); }
      : function (v) { return H - mb - ((v - opt.y[0]) / (opt.y[1] - opt.y[0])) * (H - mt - mb); };
    var grid = svgEl('g', { class: 'grid' }, svg), axis = svgEl('g', { class: 'axis' }, svg);
    opt.yt.forEach(function (v) {
      svgEl('line', { x1: ml, x2: W - mr, y1: ys(v), y2: ys(v) }, grid);
      var t = svgEl('text', { x: ml - 6, y: ys(v) + 3.5, 'text-anchor': 'end' }, axis);
      t.textContent = v;
    });
    NFES.forEach(function (n, i) {
      var t = svgEl('text', { x: xs(i), y: H - 8, 'text-anchor': 'middle' }, axis);
      t.textContent = n;
    });
    var marker = svgEl('line', { class: 'marker', x1: 0, x2: 0, y1: mt, y2: H - mb }, svg);
    var dots = [];
    series.forEach(function (s) {
      var d = s.v.map(function (v, i) { return (i ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + ys(v).toFixed(1); }).join('');
      var p = svgEl('path', { class: 'ln' + (s.dash ? ' dashed' : ''), d: d }, svg);
      p.style.stroke = s.c;
      var dot = svgEl('circle', { class: 'dot', r: 4.5, cx: 0, cy: 0 }, svg);
      dot.style.fill = s.c;
      var lab = null;
      if (s.label) {
        lab = svgEl('text', { class: 'val-label', x: 0, y: 0 }, svg);
        lab.style.fill = s.c;
      }
      dots.push({ s: s, dot: dot, lab: lab });
    });
    return function (idx) {
      marker.style.transform = 'translateX(' + xs(idx) + 'px)';
      dots.forEach(function (o, k) {
        var x = xs(idx), y = ys(o.s.v[idx]);
        o.dot.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        if (o.lab) {
          var right = idx < 3;
          // the higher of the two labelled series gets its label above, the lower one below
          var above = dots.every(function (p) { return p === o || !p.lab || ys(p.s.v[idx]) >= y; });
          o.lab.setAttribute('text-anchor', right ? 'start' : 'end');
          o.lab.textContent = fmt(o.s.v[idx]);
          o.lab.style.transform = 'translate(' + (x + (right ? 8 : -8)) + 'px,' + (y + (above ? -7 : 14)) + 'px)';
        }
      });
    };
  }

  function initNfe() {
    var root = $('#nfe');
    if (!root) return;
    var btnBox = $('#nfe-buttons'), grid = $('#nfe-grid');
    var buttons = NFES.map(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = n;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', n + (n === 1 ? ' NFE' : ' NFEs'));
      btnBox.appendChild(b);
      return b;
    });
    var stacks = [];
    for (var c = 0; c < 4; c++) {
      var col = document.createElement('div');
      col.className = 'nfe-col';
      var m = document.createElement('img');
      m.className = 'mask';
      m.alt = 'Conditioning mask';
      m.loading = 'lazy';
      m.src = IMG + 'nfe/mask-' + c + '.png';
      col.appendChild(m);
      var st = document.createElement('div');
      st.className = 'stack';
      var imgs = NFES.map(function (n) {
        var im = document.createElement('img');
        im.alt = '2Symm2Flow sample after ' + n + (n === 1 ? ' NFE' : ' NFEs');
        im.loading = 'lazy';
        im.src = IMG + 'nfe/n' + n + '-' + c + '.jpg';
        st.appendChild(im);
        return im;
      });
      col.appendChild(st);
      grid.appendChild(col);
      stacks.push(imgs);
    }
    var updFid = lineChart($('#nfe-fid'), NFE_FID, { log: true, y: [4, 130], yt: [5, 10, 20, 50, 100] });
    var updMiou = lineChart($('#nfe-miou'), NFE_MIOU, { log: false, y: [20, 85], yt: [20, 40, 60, 80] });

    var idx = -1;
    function go(i) {
      if (i === idx) return;
      idx = i;
      setPressed(buttons, buttons[i]);
      stacks.forEach(function (imgs) { imgs.forEach(function (im, k) { im.classList.toggle('on', k === i); }); });
      updFid(i);
      updMiou(i);
    }
    var timer = null, userTook = false;
    function stop() { clearInterval(timer); timer = null; }
    buttons.forEach(function (b, i) { b.addEventListener('click', function () { userTook = true; stop(); go(i); }); });
    go(0);
    if (!reduceMotion) {
      onVisible(root, function () {
        if (userTook || timer) return;
        timer = setInterval(function () { go((idx + 1) % NFES.length); }, 1700);
      }, stop, 0.4);
    }
  }

  /* ---------------- Legend typing ---------------- */

  function initLegend() {
    var box = $('#legend-code');
    if (!box) return;
    var lines = [
      { name: 'grass', rgb: '255, 255, 255', sw: '#ffffff' },
      { name: 'zebra', rgb: '0, 0, 0', sw: '#000000' },
      { name: 'tree', rgb: '…', sw: null }
    ];
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function render(chars) {
      var html = '', left = chars;
      for (var i = 0; i < lines.length && left > 0; i++) {
        var L = lines[i];
        var parts = [['<p>', 'tag'], [L.name, ''], ['<color>', 'tag'], ['(' + L.rgb + ')', ''], ['</color></p>', 'tag']];
        var lineHtml = '', done = true;
        for (var k = 0; k < parts.length; k++) {
          var txt = parts[k][0], take = Math.min(left, txt.length);
          var piece = esc(txt.slice(0, take));
          lineHtml += parts[k][1] ? '<span class="tag">' + piece + '</span>' : piece;
          left -= take;
          if (take < txt.length) { done = false; break; }
        }
        if (done && L.sw) lineHtml += '<span class="sw" style="background:' + L.sw + '"></span>';
        html += lineHtml + (done ? '\n' : '');
      }
      box.innerHTML = html + '<span class="caret"></span>';
    }
    var total = lines.reduce(function (a, L) { return a + ('<p>' + L.name + '<color>(' + L.rgb + ')</color></p>').length; }, 0);
    if (reduceMotion) { render(total); return; }
    var n = 0, timer = null;
    function tick() {
      n += 1;
      render(n);
      if (n >= total) { clearInterval(timer); timer = null; setTimeout(function () { n = 0; start(); }, 3200); }
    }
    function start() { if (!timer) timer = setInterval(tick, 38); }
    render(0);
    onVisible(box, start, function () { clearInterval(timer); timer = null; }, 0.5);
  }

  /* ---------------- Segmentation explorer ---------------- */

  var LAYERS = { ours: '2Symm2Flow', snv: 'SN-Vision + Ours', gt: 'Ground truth', err: 'Error', unc: 'Uncertainty' };

  function initSeg() {
    var root = $('#seg-explorer');
    if (!root) return;
    var cmp = $('#compare'), base = $('#cmp-base'), top = $('#cmp-top'), tag = $('#cmp-tag'), range = $('#cmp-range');
    var thumbBox = $('#seg-thumbs'), layerBtns = $$('[data-layer]', root);
    var img = 0, layer = 'ours';
    var thumbs = [];
    for (var i = 0; i < 8; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.setAttribute('aria-label', 'Example ' + (i + 1) + (i < 4 ? ' (CelebAMask-HQ)' : ' (COCO-Stuff)'));
      var t = document.createElement('img');
      t.src = IMG + 'seg/photo-' + i + '.jpg';
      t.alt = '';
      t.loading = 'lazy';
      b.appendChild(t);
      thumbBox.appendChild(b);
      thumbs.push(b);
    }
    function show() {
      base.src = IMG + 'seg/photo-' + img + '.jpg';
      top.src = IMG + 'seg/' + layer + '-' + img + '.jpg';
      top.alt = LAYERS[layer];
      tag.textContent = LAYERS[layer];
    }
    thumbs.forEach(function (b, i) { b.addEventListener('click', function () { img = i; setPressed(thumbs, b); show(); }); });
    layerBtns.forEach(function (b) { b.addEventListener('click', function () { layer = b.dataset.layer; setPressed(layerBtns, b); show(); }); });
    function setPos(p) { cmp.style.setProperty('--pos', p + '%'); range.value = p; }
    range.addEventListener('input', function () { setPos(+range.value); });
    setPos(50);
    if (!reduceMotion) once(cmp, function () {
      var t0 = performance.now(), keys = [[0, 50], [700, 82], [1500, 18], [2200, 50]];
      function frame(now) {
        var t = now - t0, k = 1;
        while (k < keys.length - 1 && t > keys[k][0]) k++;
        var a = keys[k - 1], b = keys[k], p = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
        var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        setPos(a[1] + (b[1] - a[1]) * e);
        if (t < keys[keys.length - 1][0]) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }, 0.5);
  }

  /* ---------------- Synthesis diversity ---------------- */

  function initSynth() {
    var root = $('#synth');
    if (!root) return;
    var maskImg = $('#synth-mask'), box = $('#synth-samples'), picker = $('#mask-picker');
    var modelBtns = $$('[data-model]', root);
    var mask = 0, model = 'ours';
    var imgs = [];
    for (var s = 0; s < 4; s++) {
      var st = document.createElement('div');
      st.className = 'stack';
      var im = document.createElement('img');
      im.alt = 'Sample ' + (s + 1);
      im.className = 'on';
      im.loading = 'lazy';
      st.appendChild(im);
      box.appendChild(st);
      imgs.push(im);
    }
    var picks = [];
    for (var k = 0; k < 8; k++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', k === 0 ? 'true' : 'false');
      b.setAttribute('aria-label', 'Mask ' + (k + 1) + (k < 4 ? ' (CelebAMask-HQ)' : ' (COCO-Stuff)'));
      var t = document.createElement('img');
      t.src = IMG + 'div/mask-' + k + '.png';
      t.alt = '';
      t.loading = 'lazy';
      b.appendChild(t);
      picker.appendChild(b);
      picks.push(b);
    }
    function show(animate) {
      maskImg.src = IMG + 'div/mask-' + mask + '.png';
      imgs.forEach(function (im, i) {
        var src = IMG + 'div/' + model + '-' + mask + '-' + i + '.jpg';
        if (!animate) { im.src = src; return; }
        im.classList.remove('on');
        setTimeout(function () {
          im.onload = function () { im.classList.add('on'); };
          im.src = src;
          if (im.complete) im.classList.add('on');
        }, 180 + i * 90);
      });
    }
    var timer = null, userTook = false;
    function stop() { clearInterval(timer); timer = null; }
    picks.forEach(function (b, i) { b.addEventListener('click', function () { userTook = true; stop(); mask = i; setPressed(picks, b); show(!reduceMotion); }); });
    modelBtns.forEach(function (b) { b.addEventListener('click', function () { userTook = true; stop(); model = b.dataset.model; setPressed(modelBtns, b); show(!reduceMotion); }); });
    show(false);
    if (!reduceMotion) {
      onVisible(root, function () {
        if (userTook || timer) return;
        timer = setInterval(function () { mask = (mask + 1) % 8; setPressed(picks, picks[mask]); show(true); }, 4200);
      }, stop, 0.4);
    }
  }

  function init() {
    initChrome();
    initFlow();
    initGap();
    initArch();
    initBars();
    initStages();
    initNfe();
    initLegend();
    initSeg();
    initSynth();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
