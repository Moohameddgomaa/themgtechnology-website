(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var rm = root.classList.contains("rm");
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  // The slash in the logo: angle and the point it crosses, as fractions of the logo box.
  var TH = (37.4 * Math.PI) / 180;
  var DX = Math.cos(TH), DY = -Math.sin(TH);   // along the slash (up and to the right)
  var NX = -Math.sin(TH), NY = -Math.cos(TH);  // across the slash (up and to the left)
  var PIVOT_X = 300 / 600, PIVOT_Y = 236 / 564;

  var header = $(".site-header");
  var footer = $(".site-footer");
  var menuBtn = $(".menu-btn");
  var ptr = { x: 0, y: 0, cx: 0, cy: 0, on: false, t: 0 };
  var curtain = false;
  var footerH = 0;
  var stopSmooth = function () {};

  /* ------------------------------------------------------------------ */
  /* Menu and anchors                                                    */
  /* ------------------------------------------------------------------ */

  function setMenu(open) {
    root.classList.toggle("menu-open", open);
    if (menuBtn) menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      setMenu(!root.classList.contains("menu-open"));
    });
  }

  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && root.classList.contains("menu-open")) {
      setMenu(false);
      if (menuBtn) menuBtn.focus();
    }
  });

  doc.addEventListener("click", function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (!link) return;

    var id = link.getAttribute("href").slice(1);
    var target = id ? doc.getElementById(id) : null;
    if (!target) return;
    if (id === "contact") target = $(".cta-band") || target;

    event.preventDefault();
    setMenu(false);
    stopSmooth();

    if (curtain && footer && footer.contains(target)) {
      window.scrollTo({ top: doc.documentElement.scrollHeight, behavior: rm ? "auto" : "smooth" });
    } else {
      target.scrollIntoView({ behavior: rm ? "auto" : "smooth" });
    }

    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    history.replaceState(null, "", window.location.pathname + window.location.search);
  });

  /* ------------------------------------------------------------------ */
  /* Split headings into characters                                      */
  /* ------------------------------------------------------------------ */

  function splitChars(el) {
    var text = el.textContent.replace(/\s+/g, " ").trim();
    var words = text.split(" ");
    var n = 0;
    var wrap = doc.createElement("span");
    wrap.setAttribute("aria-hidden", "true");
    el.textContent = "";
    el.setAttribute("aria-label", text);
    words.forEach(function (word, wi) {
      var w = doc.createElement("span");
      w.className = "sw";
      Array.from(word).forEach(function (ch) {
        var c = doc.createElement("span");
        var s = doc.createElement("span");
        c.className = "ch";
        s.textContent = ch;
        c.style.setProperty("--c", String(n++));
        c.appendChild(s);
        w.appendChild(c);
      });
      wrap.appendChild(w);
      if (wi < words.length - 1) wrap.appendChild(doc.createTextNode(" "));
    });
    el.appendChild(wrap);
    el.classList.add("split");
  }

  if (!rm) $$(".door-title, .about-title").forEach(splitChars);

  /* ------------------------------------------------------------------ */
  /* Scroll-driven bits                                                  */
  /* ------------------------------------------------------------------ */

  var progressBar = $(".progress");
  var bgfx = $(".bgfx");
  var navLinks = $$(".site-nav a");
  var navTargets = navLinks.map(function (a) { return doc.getElementById(a.getAttribute("href").slice(1)); });
  var doorMedia = $$(".door-media");

  // About lead: every word is lit as you read down the paragraph.
  var fillEl = $("[data-fill]");
  var fillWords = [];
  if (fillEl && !rm) {
    var text = fillEl.textContent.trim().split(/\s+/);
    fillEl.textContent = "";
    text.forEach(function (w, i) {
      var s = doc.createElement("span");
      s.className = "fw";
      s.textContent = w;
      fillEl.appendChild(s);
      if (i < text.length - 1) fillEl.appendChild(doc.createTextNode(" "));
      fillWords.push(s);
    });
  }

  var dirty = true;

  function scrollWork() {
    var y = window.pageYOffset || 0;
    var vh = window.innerHeight;
    var max = Math.max(1, doc.documentElement.scrollHeight - vh);

    header.classList.toggle("is-solid", y > 40);
    if (progressBar) progressBar.style.setProperty("--prog", clamp(y / max, 0, 1).toFixed(4));
    if (bgfx) bgfx.style.setProperty("--sy", y.toFixed(0));

    // current section in the menu
    var current = -1;
    var last = curtain ? navTargets.length - 1 : navTargets.length;
    for (var i = 0; i < last; i++) {
      var t = navTargets[i];
      if (t && t.getBoundingClientRect().top < vh * 0.45) current = i;
    }
    if (curtain ? max - y < footerH * 0.55 : y >= max - 4) current = navTargets.length - 1;
    navLinks.forEach(function (a, k) { a.classList.toggle("is-current", k === current); });

    // footer rises as the curtain opens
    if (curtain && footer) {
      footer.style.setProperty("--fp", clamp(1 - (max - y) / footerH, 0, 1).toFixed(3));
    }

    // the pictures drift against the scroll
    if (!rm) {
      doorMedia.forEach(function (m) {
        var r = m.getBoundingClientRect();
        if (r.bottom < -60 || r.top > vh + 60) return;
        var k = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2);
        m.style.setProperty("--spy", (k * -18).toFixed(1) + "px");
      });
    }

    if (fillWords.length) {
      var fr = fillEl.getBoundingClientRect();
      var start = vh * 0.82;
      var end = vh * 0.38;
      var kk = clamp((start - fr.top) / (start - end + fr.height * 0.6), 0, 1);
      var lit = Math.round(kk * fillWords.length);
      for (var j = 0; j < fillWords.length; j++) {
        var on = j < lit;
        if (fillWords[j]._on !== on) {
          fillWords[j]._on = on;
          fillWords[j].classList.toggle("on", on);
        }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* The gate: the hero opens along the slash of the logo                */
  /* ------------------------------------------------------------------ */

  var gate = $(".gate");
  var stage = $(".gate-stage");
  var halfA = $(".half-a");
  var G = null;
  var gateVisible = false;
  var tilt = { rx: 0, ry: 0 };

  function poly(px, py, sign, L, shift) {
    // half-plane on one side of the slash line through (px, py)
    var qx = px + NX * shift, qy = py + NY * shift;
    var ax = qx - DX * L, ay = qy - DY * L;
    var bx = qx + DX * L, by = qy + DY * L;
    var cx = bx + NX * L * sign, cy = by + NY * L * sign;
    var dx = ax + NX * L * sign, dy = ay + NY * L * sign;
    var pts = [[ax, ay], [bx, by], [cx, cy], [dx, dy]].map(function (q) {
      return q[0].toFixed(1) + "px " + q[1].toFixed(1) + "px";
    });
    return "polygon(" + pts.join(", ") + ")";
  }

  function cornerRange(w, h, px, py) {
    var min = Infinity, max = -Infinity;
    [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (c) {
      var s = (c[0] - px) * NX + (c[1] - py) * NY;
      if (s < min) min = s;
      if (s > max) max = s;
    });
    return { min: min, max: max };
  }

  function setupGate() {
    if (rm || !gate || !stage || !halfA) return;
    var halfB = halfA.cloneNode(true);
    halfB.className = "half half-b";
    halfB.setAttribute("aria-hidden", "true");
    halfB.setAttribute("inert", "");
    $$("[id]", halfB).forEach(function (e) { e.removeAttribute("id"); });
    // keep a single h1 in the document: the visual copy uses a plain div
    $$("h1", halfB).forEach(function (h) {
      var d = doc.createElement("div");
      d.className = h.className;
      d.innerHTML = h.innerHTML;
      h.parentNode.replaceChild(d, h);
    });
    $$("a, button", halfB).forEach(function (e) { e.setAttribute("tabindex", "-1"); });
    halfB.style.visibility = "hidden";
    stage.appendChild(halfB);

    G = { a: halfA, b: halfB, slot: $(".logo-slot", halfA), ax: 0, ay: 0, p: -1, px: 0, py: 0, dA: 0, dB: 0, w: 0, h: 0 };
    layout();
    setupDust();
    setupTunnel();
    setupGL();

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        gateVisible = es[0].isIntersecting;
        if (gateVisible) request();
      }, { rootMargin: "100px 0px" }).observe(gate);
    } else {
      gateVisible = true;
    }
  }

  function layout() {
    if (!G) return;
    var w = stage.clientWidth, h = stage.clientHeight;
    var sr = stage.getBoundingClientRect();
    var r = G.slot.getBoundingClientRect();
    var px = r.left - sr.left - G.ax + r.width * PIVOT_X;
    var py = r.top - sr.top - G.ay + r.height * PIVOT_Y;
    var range = cornerRange(w, h, px, py);
    var L = Math.hypot(w, h) * 2;

    G.w = w; G.h = h; G.px = px; G.py = py;
    G.dA = Math.max(0, range.max) + 10;
    G.dB = Math.max(0, -range.min) + 10;
    G.polyA = poly(px, py, 1, L, -1.2);
    G.polyB = poly(px, py, -1, L, 1.2);
    stage.style.setProperty("--px", px.toFixed(1) + "px");
    stage.style.setProperty("--py", py.toFixed(1) + "px");
    G.p = -1; // force a repaint of the halves
    sizeDust();
    sizeTunnel();
    sizeGL();
  }

  /* ---- dust drifting in the light ---- */

  var dust = null;

  function setupDust() {
    var cv = $(".dust");
    if (!cv || rm) return;
    dust = { cv: cv, ctx: cv.getContext("2d"), ps: [], w: 0, h: 0, dpr: 1, last: 0 };
    sizeDust();
  }

  function sizeDust() {
    if (!dust) return;
    var d = dust;
    d.dpr = Math.min(window.devicePixelRatio || 1, fine ? 2 : 1.5);
    d.w = stage.clientWidth;
    d.h = stage.clientHeight;
    d.cv.width = Math.round(d.w * d.dpr);
    d.cv.height = Math.round(d.h * d.dpr);
    var n = fine ? 90 : 34;
    d.ps = [];
    for (var i = 0; i < n; i++) {
      d.ps.push({
        x: Math.random() * d.w,
        y: Math.random() * d.h,
        z: 0.15 + Math.random() * 0.85,
        tw: Math.random() * 6.28,
        vx: (Math.random() - 0.5) * 5
      });
    }
  }

  function drawDust(now, p) {
    var d = dust;
    var op = 1 - clamp(p * 2.2, 0, 1);
    d.cv.style.opacity = op.toFixed(3);
    var dt = Math.min(0.05, (now - d.last) / 1000 || 0.016);
    d.last = now;
    if (op <= 0.01) return;

    var c = d.ctx, t = now / 1000;
    var ox = tilt.ry / 17, oy = -tilt.rx / 10;
    c.setTransform(d.dpr, 0, 0, d.dpr, 0, 0);
    c.clearRect(0, 0, d.w, d.h);
    for (var i = 0; i < d.ps.length; i++) {
      var q = d.ps[i];
      q.y -= (6 + q.z * 22) * dt;
      q.x += q.vx * dt;
      if (q.y < -12) { q.y = d.h + 12; q.x = Math.random() * d.w; }
      if (q.x < -12) q.x = d.w + 12;
      if (q.x > d.w + 12) q.x = -12;
      var x = q.x - ox * q.z * 44;
      var y = q.y - oy * q.z * 28;
      var a = (0.12 + q.z * 0.5) * (0.55 + 0.45 * Math.sin(t * 1.3 + q.tw));
      var r = 0.5 + q.z * 1.7;
      c.fillStyle = "rgba(226,229,242," + a.toFixed(3) + ")";
      c.beginPath();
      c.arc(x, y, r, 0, 6.2832);
      c.fill();
      if (q.z > 0.8) {
        c.fillStyle = "rgba(226,229,242," + (a * 0.14).toFixed(3) + ")";
        c.beginPath();
        c.arc(x, y, r * 4.2, 0, 6.2832);
        c.fill();
      }
    }
  }

  /* ---- the tunnel behind the gate: light rushing toward you ---- */

  var tunnel = null;
  var flashEl = $(".flash");
  var voidTag = $(".void-tag");

  function setupTunnel() {
    var cv = $(".void-tunnel");
    if (!cv || rm) return;
    tunnel = { cv: cv, ctx: cv.getContext("2d"), w: 0, h: 0, rays: [] };
    for (var i = 0; i < 130; i++) {
      tunnel.rays.push({ a: Math.random() * 6.2832, ph: Math.random(), k: 0.55 + Math.random() * 0.9, w: 0.6 + Math.random() * 1.6 });
    }
    sizeTunnel();
  }

  function sizeTunnel() {
    if (!tunnel) return;
    tunnel.w = tunnel.cv.width = stage.clientWidth;
    tunnel.h = tunnel.cv.height = stage.clientHeight;
  }

  function drawTunnel(now, p, t2) {
    var d = tunnel, c = d.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, d.w, d.h);
    var I = smooth(clamp((p - 0.25) / 0.75, 0, 1));
    if (I <= 0.01) return;
    var cx = d.w / 2, cy = d.h / 2;
    var R = Math.hypot(d.w, d.h) * 0.56;
    var speed = 0.12 + 1.9 * Math.pow(t2, 1.4);
    var t = now / 1000;
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    for (var i = 0; i < d.rays.length; i++) {
      var q = d.rays[i];
      var f = (q.ph + t * speed * q.k * 0.55) % 1;
      var r0 = Math.pow(f, 2.5) * R;
      var len = r0 * (0.05 + 0.2 * speed);
      var al = I * (0.12 + 0.6 * f) * (1 - f * 0.25);
      c.strokeStyle = "rgba(222,230,255," + al.toFixed(3) + ")";
      c.lineWidth = q.w * (0.6 + f * 1.8);
      c.beginPath();
      c.moveTo(cx + Math.cos(q.a) * r0, cy + Math.sin(q.a) * r0);
      c.lineTo(cx + Math.cos(q.a) * (r0 + len), cy + Math.sin(q.a) * (r0 + len));
      c.stroke();
    }
    var gr = c.createRadialGradient(cx, cy, 0, cx, cy, R * (0.25 + 0.75 * t2));
    var ga = I * (0.1 + 0.7 * t2 * t2);
    gr.addColorStop(0, "rgba(245,248,255," + ga.toFixed(3) + ")");
    gr.addColorStop(1, "rgba(245,248,255,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, d.w, d.h);
    c.globalCompositeOperation = "source-over";
  }

  /* ---- the WebGL scene: chrome logo over liquid silver ---- */

  var GLS = null;
  var rip = { x: -999, y: -999, t: 0 };
  var noGov = /[?&]nogov/.test(window.location.search);

  function killGL() {
    if (!GLS) return;
    GLS = null;
    root.classList.remove("gl");
    if (window.MGGL) window.MGGL.ok = false;
    G.p = -1;
  }

  function sizeGL() {
    if (!GLS) return;
    var dpr = Math.min(window.devicePixelRatio || 1, fine ? 2 : 1.6);
    var lw = Math.round(G.slot.offsetWidth * 1.36 * dpr * GLS.qLg);
    var lh = Math.round(G.slot.offsetHeight * 1.36 * dpr * GLS.qLg);
    var bw = Math.round(stage.clientWidth * 0.5 * Math.min(dpr, 1.5) * GLS.qBg);
    var bh = Math.round(stage.clientHeight * 0.5 * Math.min(dpr, 1.5) * GLS.qBg);
    window.MGGL.resize(bw, bh, lw, lh);
    GLS.bgB.width = bw; GLS.bgB.height = bh;
    GLS.lgB.width = lw; GLS.lgB.height = lh;
    GLS.lx = G.px / G.w;
    GLS.ly = 1 - G.py / G.h;
  }

  function setupGL() {
    if (rm || !window.MGGL || !G) return;
    var bgA = $(".gl-bg", G.a), lgA = $(".gl-logo", G.a);
    var bgB = $(".gl-bg", G.b), lgB = $(".gl-logo", G.b);
    if (!bgA || !lgA || !bgB || !lgB) return;
    window.MGGL.init(bgA, lgA, function (ok) {
      if (!ok) return;
      GLS = {
        bgA: bgA, lgA: lgA, bgB: bgB, lgB: lgB,
        cBg: bgB.getContext("2d"), cLg: lgB.getContext("2d"),
        qBg: 1, qLg: 1, lx: 0.5, ly: 0.5, slow: 0
      };
      window.MGGL.onLost = killGL;
      sizeGL();
      root.classList.add("gl");
      if (window.MGGL.started < 0 && !root.classList.contains("intro")) window.MGGL.start(true);
      G.p = -1;
      request();
    });
  }

  function gateWork(now) {
    var gr = gate.getBoundingClientRect();
    var p = clamp(-gr.top / G.h, 0, 1);
    var t2 = clamp((-gr.top - G.h) / (G.h * 0.9), 0, 1);
    var after = Math.max(0, -gr.top - G.h * 1.9);

    // light and tilt of the logo
    var t = now / 1000;
    var idle = !ptr.on || now - ptr.t > 3500;
    var tx = idle ? Math.sin(t * 0.55) * 0.55 : ptr.x;
    var ty = idle ? Math.cos(t * 0.4) * 0.45 : ptr.y;
    var flat = 1 - smooth(clamp(p * 4, 0, 1));
    var ry = tx * 17 * flat;
    var rx = -ty * 10 * flat;
    tilt.ry += (ry - tilt.ry) * 0.075;
    tilt.rx += (rx - tilt.rx) * 0.075;

    stage.style.setProperty("--rx", tilt.rx.toFixed(2) + "deg");
    stage.style.setProperty("--ry", tilt.ry.toFixed(2) + "deg");
    stage.style.setProperty("--sx", (50 + tx * 62).toFixed(1) + "%");
    stage.style.setProperty("--sy", (34 + ty * 52).toFixed(1) + "%");

    if (dust) drawDust(now, p);

    // entering the gate
    var vo = clamp((p - 0.55) * 4, 0, 1) * (1 - smooth(clamp((t2 - 0.3) / 0.55, 0, 1)));
    var vs = 0.94 + p * 0.06 + Math.pow(t2, 2) * 6;
    if (voidTag) {
      voidTag.style.setProperty("--vo", vo.toFixed(3));
      voidTag.style.setProperty("--vs", vs.toFixed(3));
    }
    if (flashEl) {
      var fl = smooth(clamp((t2 - 0.55) / 0.45, 0, 1)) * 0.95 * (1 - clamp(after / (G.h * 0.5), 0, 1));
      flashEl.style.setProperty("--flash", fl.toFixed(3));
    }
    if (tunnel && p > 0.02) drawTunnel(now, p, t2);

    if (GLS && p < 1) {
      var gl = window.MGGL;
      gl.render({
        t: t,
        ry: (tilt.ry * 1.5 * Math.PI) / 180,
        rx: (tilt.rx * 1.5 * Math.PI) / 180,
        light: t * 0.11 + tx * 0.7,
        scroll: p * 0.5,
        mx: 0.5 + tx * 0.5,
        my: 0.5 - ty * 0.5,
        lx: GLS.lx,
        ly: GLS.ly
      });
      if (p > 0) {
        GLS.cBg.drawImage(GLS.bgA, 0, 0);
        GLS.cLg.clearRect(0, 0, GLS.lgB.width, GLS.lgB.height);
        GLS.cLg.drawImage(GLS.lgA, 0, 0);
      }
      var low = noGov ? 0 : gl.watch(now);
      if (low) {
        if (GLS.qLg > 0.6) {
          GLS.qLg = Math.max(0.55, GLS.qLg - 0.2);
          GLS.qBg = Math.max(0.5, GLS.qBg - 0.2);
          sizeGL();
          gl.watchReset();
        } else if (low >= 2) {
          killGL();
        }
      }
    }

    if (Math.abs(p - G.p) < 0.0004) return;
    G.p = p;

    var e = ease(p);
    var tA = G.dA * e, tB = G.dB * e;
    stage.style.setProperty("--p", p.toFixed(4));

    if (p <= 0) {
      G.a.style.clipPath = "none";
      G.a.style.transform = "";
      G.b.style.visibility = "hidden";
      G.ax = 0; G.ay = 0;
      stage.style.setProperty("--gap", "0px");
      return;
    }

    G.ax = NX * tA; G.ay = NY * tA;
    G.a.style.clipPath = G.polyA;
    G.a.style.transform = "translate3d(" + G.ax.toFixed(1) + "px," + G.ay.toFixed(1) + "px,0)";
    G.b.style.clipPath = G.polyB;
    G.b.style.transform = "translate3d(" + (-NX * tB).toFixed(1) + "px," + (-NY * tB).toFixed(1) + "px,0)";
    G.b.style.visibility = "visible";

    var c = (tA - tB) / 2;
    stage.style.setProperty("--bx", (G.px + NX * c).toFixed(1) + "px");
    stage.style.setProperty("--by", (G.py + NY * c).toFixed(1) + "px");
    stage.style.setProperty("--gap", (tA + tB).toFixed(1) + "px");
  }

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    ptr.x = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
    ptr.y = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
    ptr.cx = e.clientX;
    ptr.cy = e.clientY;
    ptr.on = true;
    ptr.t = performance.now();
    rippleAt(e.clientX, e.clientY, false);
  }, { passive: true });

  window.addEventListener("pointerdown", function (e) { rippleAt(e.clientX, e.clientY, true); }, { passive: true });

  function rippleAt(cx, cy, force) {
    if (!GLS || !gateVisible || !stage) return;
    var now = performance.now();
    var dx = cx - rip.x, dy = cy - rip.y;
    if (!force && (dx * dx + dy * dy < 150 * 150 || now - rip.t < 260)) return;
    var sr = stage.getBoundingClientRect();
    if (cy < sr.top || cy > sr.bottom) return;
    rip.x = cx; rip.y = cy; rip.t = now;
    window.MGGL.addRipple((cx - sr.left) / sr.width, 1 - (cy - sr.top) / sr.height, now / 1000);
  }

  /* ------------------------------------------------------------------ */
  /* Footer: wordmark with a light that follows you, and the curtain     */
  /* ------------------------------------------------------------------ */

  var mark = $(".footer-mark");
  var markVisible = false;
  var mk = { x: 30, y: 30 };

  function markWork(now) {
    if (!mark) return;
    var r = mark.getBoundingClientRect();
    var tx, ty;
    if (fine && ptr.on && now - ptr.t < 3500) {
      tx = ((ptr.cx - r.left) / Math.max(1, r.width)) * 100;
      ty = ((ptr.cy - r.top) / Math.max(1, r.height)) * 100;
    } else {
      var t = now / 1000;
      tx = 50 + 42 * Math.sin(t * 0.32);
      ty = 40 + 26 * Math.cos(t * 0.23);
    }
    mk.x += (tx - mk.x) * 0.08;
    mk.y += (ty - mk.y) * 0.08;
    mark.style.setProperty("--fx", mk.x.toFixed(1) + "%");
    mark.style.setProperty("--fy", mk.y.toFixed(1) + "%");
  }

  function measureCurtain() {
    if (!footer || rm || !fine) return;
    root.classList.remove("curtain");
    curtain = false;
    var h = footer.offsetHeight;
    if (h > 0 && h <= window.innerHeight * 0.98) {
      footerH = h;
      root.style.setProperty("--fh", h + "px");
      root.classList.add("curtain");
      curtain = true;
    }
    dirty = true;
  }

  /* ------------------------------------------------------------------ */
  /* Smooth wheel scrolling (mouse wheels only, never touch or trackpad) */
  /* ------------------------------------------------------------------ */

  function setupSmoothScroll() {
    if (rm || !fine) return;
    var target = 0, cur = 0, active = false, raf = 0;

    function maxY() { return Math.max(0, doc.documentElement.scrollHeight - window.innerHeight); }

    function step() {
      cur += (target - cur) * 0.1;
      if (Math.abs(target - cur) < 0.4) { cur = target; active = false; }
      window.scrollTo({ top: cur, behavior: "instant" });
      if (active) raf = requestAnimationFrame(step);
    }

    window.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.deltaX !== 0 || root.classList.contains("menu-open")) return;
      var dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= window.innerHeight;
      var wheelLike = e.deltaMode !== 0 || (Math.abs(dy) >= 50 && dy === Math.round(dy));
      if (!wheelLike) {
        active = false;
        cancelAnimationFrame(raf);
        return;
      }
      e.preventDefault();
      if (!active) { cur = window.pageYOffset; target = cur; }
      target = clamp(target + dy, 0, maxY());
      if (!active) { active = true; raf = requestAnimationFrame(step); }
    }, { passive: false });

    window.addEventListener("scroll", function () {
      if (!active) { cur = window.pageYOffset; target = cur; }
    }, { passive: true });

    stopSmooth = function () {
      active = false;
      cancelAnimationFrame(raf);
    };
    window.addEventListener("keydown", function (e) {
      if (/^(Arrow|Page|Home|End| )/.test(e.key)) stopSmooth();
    });
    window.addEventListener("pointerdown", stopSmooth);
  }

  /* ------------------------------------------------------------------ */
  /* Frame loop                                                          */
  /* ------------------------------------------------------------------ */

  var pending = false;

  function request() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(loop);
  }

  function loop(now) {
    pending = false;
    var again = false;
    if (dirty) { dirty = false; scrollWork(); }
    if (G && gateVisible) { gateWork(now); again = true; }
    if (markVisible && mark) { markWork(now); again = true; }
    if (again) request();
  }

  window.addEventListener("scroll", function () { dirty = true; request(); }, { passive: true });
  window.addEventListener("resize", function () {
    layout();
    measureCurtain();
    dirty = true;
    request();
  });

  /* ------------------------------------------------------------------ */
  /* Reveals, tilt, spotlight, magnetic buttons                          */
  /* ------------------------------------------------------------------ */

  // Clipped elements cannot be observed directly, so doors are observed through their slot.
  if (!rm && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var host = en.target;
        var el = host.classList.contains("door-slot") ? host.firstElementChild : host;
        el.classList.add("in");
        io.unobserve(host);
        if (el.classList.contains("wipe")) {
          el.addEventListener("transitionend", function done(ev) {
            if (ev.propertyName !== "clip-path") return;
            el.classList.add("done");
            el.removeEventListener("transitionend", done);
          });
        }
      });
    }, { threshold: 0.14 });
    $$(".door-slot, .pillar, .about-title").forEach(function (el) { io.observe(el); });
  } else {
    $$(".wipe, .pillar, .about-title").forEach(function (el) { el.classList.add("in", "done"); });
  }

  // things that only need a frame while they are on screen
  if ("IntersectionObserver" in window) {
    if (mark && !rm) {
      new IntersectionObserver(function (es) {
        markVisible = es[0].isIntersecting;
        if (markVisible) request();
      }, { rootMargin: "80px 0px" }).observe(mark);
    }
  }

  if (fine && !rm) {
    $$(".door").forEach(function (door) {
      door.addEventListener("pointermove", function (e) {
        var r = door.getBoundingClientRect();
        var x = e.clientX - r.left, y = e.clientY - r.top;
        door.style.setProperty("--mx", x.toFixed(0) + "px");
        door.style.setProperty("--my", y.toFixed(0) + "px");
        door.style.setProperty("--tx", ((0.5 - x / r.width) * 26).toFixed(1) + "px");
        door.style.setProperty("--ty", ((0.5 - y / r.height) * 18).toFixed(1) + "px");
        door.style.setProperty("--drx", ((0.5 - y / r.height) * 6).toFixed(2) + "deg");
        door.style.setProperty("--dry", ((x / r.width - 0.5) * 7).toFixed(2) + "deg");
      });
      door.addEventListener("pointerleave", function () {
        door.style.setProperty("--tx", "0px");
        door.style.setProperty("--ty", "0px");
        door.style.setProperty("--drx", "0deg");
        door.style.setProperty("--dry", "0deg");
      });
    });

    $$(".pill").forEach(function (btn) {
      btn.addEventListener("pointermove", function (e) {
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * 0.22;
        var dy = (e.clientY - (r.top + r.height / 2)) * 0.32;
        btn.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0)";
      });
      btn.addEventListener("pointerleave", function () { btn.style.transform = ""; });
    });
  }


  /* ------------------------------------------------------------------ */
  /* Swipe to contact                                                    */
  /* ------------------------------------------------------------------ */

  (function swipeSetup() {
    var el = $(".swipe");
    var knob = el && $(".swipe-knob", el);
    if (!knob) return;
    var drag = null;
    var KNOB = 58, PAD = 8;

    function max() { return el.clientWidth - KNOB - PAD * 2; }
    function set(x) { el.style.setProperty("--sw", x.toFixed(1) + "px"); }
    function back() {
      el.classList.add("is-back");
      set(0);
      setTimeout(function () { el.classList.remove("is-back"); }, 560);
    }

    el.addEventListener("dragstart", function (e) { e.preventDefault(); });

    knob.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      drag = { x: e.clientX, id: e.pointerId, moved: false };
      el.classList.remove("is-back", "is-nudge");
      el.classList.add("is-drag");
      try { knob.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });

    knob.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var x = clamp(e.clientX - drag.x, 0, max());
      if (x > 4) drag.moved = true;
      set(x);
    });

    function end() {
      if (!drag) return;
      var done = parseFloat(el.style.getPropertyValue("--sw")) >= max() * 0.86;
      var moved = drag.moved;
      drag = null;
      el.classList.remove("is-drag");
      if (done) {
        window.open(el.href, "_blank", "noopener");
        setTimeout(back, 700);
      } else {
        back();
        if (!moved) { el.classList.add("is-nudge"); setTimeout(function () { el.classList.remove("is-nudge"); }, 950); }
      }
    }
    knob.addEventListener("pointerup", end);
    knob.addEventListener("pointercancel", end);

    // A plain mouse or touch click only teaches the gesture; keyboard activation still follows the link.
    el.addEventListener("click", function (e) {
      if (e.detail === 0) return;
      e.preventDefault();
      if (!drag) {
        el.classList.add("is-nudge");
        setTimeout(function () { el.classList.remove("is-nudge"); }, 950);
      }
    });
  })();

  /* ------------------------------------------------------------------ */
  /* Film grain                                                          */
  /* ------------------------------------------------------------------ */

  function drawGrain() {
    var cv = $(".grain");
    if (!cv) return;
    var w = Math.min(window.innerWidth, 1400);
    var h = Math.min(window.innerHeight, 900);
    cv.width = w;
    cv.height = h;
    var c = cv.getContext("2d");
    var img = c.createImageData(w, h);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = (Math.random() * 255) | 0;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = (Math.random() * 90) | 0;
    }
    c.putImageData(img, 0, 0);
  }

  /* ------------------------------------------------------------------ */
  /* Opening sequence                                                    */
  /* ------------------------------------------------------------------ */

  function intro() {
    var veil = $(".veil");
    if (!root.classList.contains("intro") || !veil || !G) {
      root.classList.add("ready");
      root.classList.remove("intro");
      if (veil) veil.remove();
      return;
    }

    var w = window.innerWidth, h = window.innerHeight;
    var r = G.slot.getBoundingClientRect();
    var px = r.left + r.width * PIVOT_X, py = r.top + r.height * PIVOT_Y;
    var range = cornerRange(w, h, px, py);
    var L = Math.hypot(w, h) * 2;
    veil.style.setProperty("--vx", px.toFixed(0) + "px");
    veil.style.setProperty("--vy", py.toFixed(0) + "px");
    veil.style.setProperty("--vlen", (L * 1.1).toFixed(0) + "px");

    function finish() {
      root.classList.remove("intro");
      veil.remove();
      try { sessionStorage.setItem("mg-intro", "1"); } catch (e) { /* private mode */ }
    }

    function open() {
      veil.classList.add("out");
      root.classList.add("ready");
      if (window.MGGL) window.MGGL.start(false);
      if (!veil.animate) { finish(); return; }
      var from = poly(px, py, -1, L, range.max + 6);
      var to = poly(px, py, -1, L, range.min - 6);
      var anim = veil.animate([{ clipPath: from }, { clipPath: to }], {
        duration: 1250,
        easing: "cubic-bezier(0.65, 0, 0.2, 1)",
        fill: "forwards"
      });
      anim.onfinish = finish;
    }

    var ready = Promise.all([
      doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve(),
      new Promise(function (res) {
        var img = $(".logo-slot .face");
        if (!img || img.complete) return res();
        img.addEventListener("load", res);
        img.addEventListener("error", res);
      })
    ]);
    var timeout = new Promise(function (res) { setTimeout(res, 1800); });

    Promise.race([ready, timeout]).then(function () {
      veil.classList.add("go");
      setTimeout(open, 1000);
    });
  }

  /* ------------------------------------------------------------------ */

  setupGate();
  setupSmoothScroll();
  scrollWork();
  if (G) { gateVisible = true; request(); }
  intro();
  request();

  var afterFonts = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
  afterFonts.then(function () {
    measureCurtain();
    request();
  });
  window.addEventListener("load", function () { measureCurtain(); setTimeout(drawGrain, 300); });
})();
