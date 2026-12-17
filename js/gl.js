/* WebGL scene: a chrome MG raymarched from a distance field, over a field of liquid silver.
   Everything here is optional: if anything fails, main.js keeps the CSS version of the hero. */
(function () {
  "use strict";

  var VS = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

  /* ---------------------------------------------------------------- */
  /* Chrome logo: sphere-traced extrusion of the logo's distance field */
  /* ---------------------------------------------------------------- */

  var LOGO_FS = [
    "precision highp float;",
    "uniform vec2 uRes;",
    "uniform float uTime, uLight, uForm, uReveal, uHalfW;",
    "uniform mat3 uRot;",
    "uniform sampler2D uTex;",
    "const float S = 300.0 / 1024.0;",
    "float H; float R;",

    "float sdf2(vec2 p){",
    "  vec2 uv = vec2(0.5 + p.x * S, 0.5 - p.y * S);",
    "  float v = texture2D(uTex, uv).r;",
    "  return (v * 64.0 - 16.0) / 300.0;",
    "}",

    "float map(vec3 p){",
    "  float d2 = sdf2(p.xy);",
    "  vec2 q = vec2(d2 + R, abs(p.z) - (H - R));",
    "  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - R;",
    "}",

    "vec3 nrm(vec3 p){",
    "  const float e = 0.0013;",
    "  vec2 k = vec2(1.0, -1.0);",
    "  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) +",
    "                   k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));",
    "}",

    // a dark studio: soft box above, three long strip lights, a thin horizon glow
    "vec3 env(vec3 r){",
    "  float c = cos(uLight), s = sin(uLight);",
    "  r = vec3(c * r.x + s * r.z, r.y, -s * r.x + c * r.z);",
    "  float y = r.y;",
    "  vec3 col = mix(vec3(0.010, 0.011, 0.016), vec3(0.17, 0.185, 0.23), smoothstep(-0.9, 1.0, y));",
    "  col += vec3(1.45, 1.42, 1.38) * smoothstep(0.58, 0.86, y);",
    "  float az = atan(r.x, r.z);",
    "  float band = smoothstep(-0.45, 0.1, y) * smoothstep(0.96, 0.5, y);",
    "  float d1 = abs(atan(sin(az - 0.9), cos(az - 0.9)));",
    "  float d2 = abs(atan(sin(az + 1.5), cos(az + 1.5)));",
    "  float d3 = abs(atan(sin(az - 3.0), cos(az - 3.0)));",
    "  col += vec3(1.9, 1.95, 2.1) * smoothstep(0.17, 0.05, d1) * band;",
    "  col += vec3(1.0, 1.05, 1.25) * smoothstep(0.12, 0.03, d2) * band;",
    "  col += vec3(1.3, 1.2, 1.1) * smoothstep(0.22, 0.08, d3) * band * 0.8;",
    "  col += vec3(0.55, 0.6, 0.78) * exp(-pow((y - 0.04) * 7.5, 2.0)) * 0.55;",
    "  col += vec3(0.20, 0.19, 0.20) * smoothstep(-0.25, -0.95, y);",
    "  col += vec3(0.95, 0.97, 1.05) * smoothstep(0.75, -0.1, length(r.xy - vec2(-0.32, 0.3))) * smoothstep(0.2, 0.9, r.z) * 0.9;",
    "  col += vec3(0.35, 0.38, 0.5) * smoothstep(0.9, 0.0, length(r.xy - vec2(0.55, -0.35))) * smoothstep(0.2, 0.9, r.z);",
    "  return col;",
    "}",

    "void main(){",
    "  vec2 ndc = (gl_FragCoord.xy / uRes) * 2.0 - 1.0;",
    "  vec2 xy = ndc * vec2(uHalfW, uHalfW * uRes.y / uRes.x);",
    "  float D = 7.0;",
    "  vec3 ro = vec3(0.0, 0.0, D);",
    "  vec3 rd = normalize(vec3(xy, 0.0) - ro);",
    "  H = mix(0.004, 0.105, uForm);",
    "  R = min(0.026, H * 0.9);",
    "  vec3 roo = ro * uRot;",
    "  vec3 rdo = rd * uRot;",
    "  vec3 inv = 1.0 / (rdo + vec3(1e-6));",
    "  vec3 bmin = vec3(-1.3, -1.25, -H - 0.02);",
    "  vec3 bmax = vec3( 1.3,  1.25,  H + 0.02);",
    "  vec3 t0 = (bmin - roo) * inv;",
    "  vec3 t1 = (bmax - roo) * inv;",
    "  vec3 tmn = min(t0, t1);",
    "  vec3 tmx = max(t0, t1);",
    "  float tn = max(max(tmn.x, tmn.y), tmn.z);",
    "  float tf = min(min(tmx.x, tmx.y), tmx.z);",
    "  if (tf < max(tn, 0.0)) { gl_FragColor = vec4(0.0); return; }",
    "  float t = max(tn, 0.0);",
    "  float minD = 1e9; float tMin = t; bool hit = false;",
    "  for (int i = 0; i < 70; i++) {",
    "    vec3 p = roo + rdo * t;",
    "    float d = map(p);",
    "    if (d < minD) { minD = d; tMin = t; }",
    "    if (d < 0.0007) { hit = true; break; }",
    "    t += d * 0.92;",
    "    if (t > tf) break;",
    "  }",
    "  float pw = 2.0 * uHalfW / uRes.x;",
    "  float cov = hit ? 1.0 : 1.0 - smoothstep(0.0, pw * 1.1, minD);",
    "  if (cov < 0.01) { gl_FragColor = vec4(0.0); return; }",
    "  vec3 p = roo + rdo * (hit ? t : tMin);",
    "  vec3 n = nrm(p);",
    "  vec3 nw = uRot * n;",
    "  nw = normalize(nw + vec3(p.x * 0.42 + sin(p.y * 5.0 + uTime * 0.3) * 0.05, p.y * 0.34, 0.0) * smoothstep(0.6, 1.0, abs(n.z)));",
    "  vec3 r = reflect(rd, nw);",
    "  float fr = pow(1.0 - clamp(dot(nw, -rd), 0.0, 1.0), 5.0);",
    "  vec3 col = env(r) * (0.80 + 0.45 * fr) * vec3(0.93, 0.95, 1.0);",
    "  float streak = sin(dot(p.xy, vec2(-0.608, 0.794)) * 300.0 + sin(dot(p.xy, vec2(0.794, 0.608)) * 11.0) * 2.0);",
    "  col *= 1.0 + 0.04 * streak * smoothstep(0.5, 1.0, abs(n.z));",
    "  float ao = clamp(map(p + n * 0.035) / 0.035, 0.0, 1.0);",
    "  col *= mix(0.5, 1.0, ao);",
    "  float sn = dot(p.xy, vec2(-0.608, 0.794));",
    "  float vis = step(uReveal, sn);",
    "  float edge = exp(-abs(sn - uReveal) * 26.0);",
    "  col += vec3(1.1, 1.15, 1.3) * edge * step(-1.9, uReveal) * step(uReveal, 1.6);",
    "  col = 1.0 - exp(-col * 1.2);",
    "  col = pow(col, vec3(0.4545));",
    "  float a = cov * max(vis, edge * 0.9);",
    "  gl_FragColor = vec4(col * a, a);",
    "}"
  ].join("\n");

  /* ---------------------------------------------------------------- */
  /* Liquid silver: a slow, warped metal surface that ripples to touch  */
  /* ---------------------------------------------------------------- */

  var BG_FS = [
    "precision highp float;",
    "uniform vec2 uRes;",
    "uniform float uTime, uScroll;",
    "uniform vec2 uMouse, uLogo;",
    "uniform vec3 uRip[6];",

    "float field(vec2 q, float t){",
    "  float h = sin(q.x * 2.3 + q.y * 1.7 + t) * 0.5;",
    "  h += sin(q.x * 4.3 - q.y * 3.1 - t * 1.4) * 0.28;",
    "  h += sin(length(q) * 3.6 - t * 0.9) * 0.22;",
    "  return h;",
    "}",

    "void main(){",
    "  vec2 uv = gl_FragCoord.xy / uRes;",
    "  float asp = uRes.x / uRes.y;",
    "  vec2 p = (uv - 0.5) * vec2(asp, 1.0);",
    "  float t = uTime * 0.16;",
    "  vec2 q = p * 1.35 + vec2(0.0, uScroll * 0.6);",
    "  for (int i = 0; i < 4; i++) {",
    "    float fi = float(i);",
    "    q += 0.42 * vec2(sin(q.y * 1.7 + t * 1.3 + fi * 1.7), cos(q.x * 1.5 - t + fi * 2.3));",
    "  }",
    "  vec2 push = vec2(0.0);",
    "  for (int i = 0; i < 6; i++) {",
    "    vec3 rp = uRip[i];",
    "    float age = uTime - rp.z;",
    "    if (age > 0.0 && age < 6.0) {",
    "      vec2 c = (rp.xy - 0.5) * vec2(asp, 1.0);",
    "      vec2 dv = p - c;",
    "      float d = length(dv);",
    "      float w = sin(d * 30.0 - age * 8.0) * exp(-age * 0.85) * exp(-d * 2.6);",
    "      push += normalize(dv + 1e-4) * w * 0.12;",
    "    }",
    "  }",
    "  q += push;",
    "  float e = 0.02;",
    "  float h = field(q, t);",
    "  float hx = field(q + vec2(e, 0.0), t) - h;",
    "  float hy = field(q + vec2(0.0, e), t) - h;",
    "  vec3 n = normalize(vec3(-hx / e * 0.5, -hy / e * 0.5, 1.0));",
    "  vec2 lp = (uMouse - 0.5) * vec2(asp, 1.0);",
    "  vec3 L = normalize(vec3(lp - p * 0.4, 0.55));",
    "  float diff = max(dot(n, L), 0.0);",
    "  vec3 Hh = normalize(L + vec3(0.0, 0.0, 1.0));",
    "  float spec = pow(max(dot(n, Hh), 0.0), 46.0);",
    "  float rim = pow(1.0 - n.z, 2.0);",
    "  vec3 col = vec3(0.028, 0.03, 0.037) + vec3(0.07, 0.075, 0.09) * diff * (0.5 + h);",
    "  col += vec3(0.30, 0.32, 0.40) * spec * 0.75 + vec3(0.05, 0.055, 0.07) * rim;",
    "  vec2 lg = (uLogo - 0.5) * vec2(asp, 1.0);",
    "  float g = exp(-pow(length(p - lg) * 1.5, 2.0));",
    "  col += vec3(0.13, 0.14, 0.17) * g;",
    "  col *= smoothstep(1.45, 0.2, length(p * vec2(0.85, 1.2)));",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  /* ---------------------------------------------------------------- */

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error("shader: " + log);
    }
    return s;
  }

  function program(gl, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link: " + gl.getProgramInfoLog(p));
    var u = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      var name = info.name.replace(/\[0\]$/, "");
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { p: p, u: u };
  }

  function context(canvas, alpha) {
    var gl = canvas.getContext("webgl", {
      alpha: alpha,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance"
    });
    if (!gl) throw new Error("no webgl");
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return gl;
  }

  var MG = (window.MGGL = {
    ok: false,
    started: -1,
    instant: false,
    ripples: [],
    onLost: null
  });

  var bg = null, lg = null, tex = null, rippleData = new Float32Array(18);
  var frames = 0, acc = 0, lastNow = 0, lowStreak = 0;

  MG.init = function (bgCanvas, logoCanvas, done) {
    try {
      var gb = context(bgCanvas, false);
      var gl = context(logoCanvas, true);
      bg = { gl: gb, pr: program(gb, BG_FS), cv: bgCanvas };
      lg = { gl: gl, pr: program(gl, LOGO_FS), cv: logoCanvas };
      for (var i = 0; i < 6; i++) rippleData[i * 3 + 2] = -100;

      [bgCanvas, logoCanvas].forEach(function (cv) {
        cv.addEventListener("webglcontextlost", function (e) {
          e.preventDefault();
          MG.ok = false;
          if (MG.onLost) MG.onLost();
        });
      });

      var img = new Image();
      img.onload = function () {
        try {
          var g = lg.gl;
          tex = g.createTexture();
          g.bindTexture(g.TEXTURE_2D, tex);
          g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, g.LUMINANCE, g.UNSIGNED_BYTE, img);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
          MG.ok = true;
          done(true);
        } catch (err) { done(false, err); }
      };
      img.onerror = function () { done(false, new Error("sdf")); };
      img.src = "images/logo-sdf.png";
    } catch (err) {
      done(false, err);
    }
  };

  MG.resize = function (bw, bh, lw, lh) {
    if (!MG.ok && !bg) return;
    if (bg.cv.width !== bw || bg.cv.height !== bh) { bg.cv.width = bw; bg.cv.height = bh; }
    if (lg.cv.width !== lw || lg.cv.height !== lh) { lg.cv.width = lw; lg.cv.height = lh; }
  };

  MG.addRipple = function (u, v, now) {
    var i = (MG.ripples.length ? MG.ripples[MG.ripples.length - 1] + 1 : 0) % 6;
    MG.ripples.push(i);
    if (MG.ripples.length > 6) MG.ripples.shift();
    rippleData[i * 3] = u;
    rippleData[i * 3 + 1] = v;
    rippleData[i * 3 + 2] = now;
  };

  // The logo is forged on entry: it is drawn across by a light edge while its depth grows.
  MG.start = function (instant) {
    MG.started = performance.now();
    MG.instant = !!instant;
  };

  function forge(now) {
    if (MG.started < 0) return { form: 0, reveal: 2.5 };
    if (MG.instant) return { form: 1, reveal: -2.5 };
    var t = (now - MG.started) / 1000;
    var r = Math.min(1, t / 1.9);
    r = 1 - Math.pow(1 - r, 3);
    var f = Math.min(1, Math.max(0, (t - 0.5) / 2.2));
    f = f * f * (3 - 2 * f);
    return { form: f, reveal: 1.5 - r * 3.1 };
  }

  MG.render = function (s) {
    if (!MG.ok) return;
    var now = performance.now();
    if (MG.started < 0 && !document.documentElement.classList.contains("intro")) MG.start(true);
    var fg = forge(now);

    var g = bg.gl;
    g.viewport(0, 0, bg.cv.width, bg.cv.height);
    g.useProgram(bg.pr.p);
    g.uniform2f(bg.pr.u.uRes, bg.cv.width, bg.cv.height);
    g.uniform1f(bg.pr.u.uTime, s.t);
    g.uniform1f(bg.pr.u.uScroll, s.scroll);
    g.uniform2f(bg.pr.u.uMouse, s.mx, s.my);
    g.uniform2f(bg.pr.u.uLogo, s.lx, s.ly);
    g.uniform3fv(bg.pr.u.uRip, rippleData);
    g.drawArrays(g.TRIANGLES, 0, 3);

    var ry = s.ry, rx = s.rx;
    var cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    // R = Ry * Rx, written column-major
    var m = [
      cy, 0, -sy,
      sy * sx, cx, cy * sx,
      sy * cx, -sx, cy * cx
    ];
    var l = lg.gl;
    l.viewport(0, 0, lg.cv.width, lg.cv.height);
    l.clearColor(0, 0, 0, 0);
    l.clear(l.COLOR_BUFFER_BIT);
    l.useProgram(lg.pr.p);
    l.activeTexture(l.TEXTURE0);
    l.bindTexture(l.TEXTURE_2D, tex);
    l.uniform1i(lg.pr.u.uTex, 0);
    l.uniform2f(lg.pr.u.uRes, lg.cv.width, lg.cv.height);
    l.uniform1f(lg.pr.u.uTime, s.t);
    l.uniform1f(lg.pr.u.uLight, s.light);
    l.uniform1f(lg.pr.u.uForm, fg.form);
    l.uniform1f(lg.pr.u.uReveal, fg.reveal);
    l.uniform1f(lg.pr.u.uHalfW, 1.36);
    l.uniformMatrix3fv(lg.pr.u.uRot, false, new Float32Array(m));
    l.drawArrays(l.TRIANGLES, 0, 3);
  };

  // Frame-time governor: reports "slow" so the caller can lower resolution or give up.
  MG.watch = function (now) {
    if (lastNow) {
      var dt = now - lastNow;
      if (dt < 250) { acc += dt; frames++; }
    }
    lastNow = now;
    if (frames >= 40) {
      var avg = acc / frames;
      frames = 0; acc = 0;
      if (avg > 27) { lowStreak++; return lowStreak; }
      lowStreak = 0;
    }
    return 0;
  };
  MG.watchReset = function () { frames = 0; acc = 0; lastNow = 0; };
})();
