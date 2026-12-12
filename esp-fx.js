/* ESP32 實驗室：three.js 動畫（徽章、狀態球、接線電流、USB 插頭） */
(function () {
  var T = window.THREE; if (!T) return;
  var FX = window.ESPFX = {};
  function mkRenderer(canvas) {
    try { var r = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true }); r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setClearColor(0x000000, 0); return r; } catch (e) { return null; }
  }
  function loop(canvas, step) {
    var raf = 0, t0 = performance.now(), dead = false;
    function f(now) { if (dead || !canvas.isConnected) { dead = true; try { console.warn('FXLOOP disconnected', canvas.className); } catch (x) {} return; } try { step((now - t0) / 1000); } catch (e) { dead = true; try { console.error('FXLOOP', e && e.stack || e); } catch (x) {} return; } raf = requestAnimationFrame(f); }
    raf = requestAnimationFrame(f);
    return { stop: function () { dead = true; cancelAnimationFrame(raf); } };
  }
  var _tex = null;
  function glowTex() {
    if (_tex) return _tex;
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _tex = new T.CanvasTexture(c); return _tex;
  }
  function std(c, r, m) { return new T.MeshStandardMaterial({ color: c, roughness: r == null ? .4 : r, metalness: m || 0 }); }
  function lights(sc) { sc.add(new T.AmbientLight(0xffffff, 1.2)); var d = new T.DirectionalLight(0xffffff, 2.4); d.position.set(2, 3, 5); sc.add(d); }

  /* 小晶片徽章：標誌用 */
  FX.badge = function (canvas, get) {
    var r = mkRenderer(canvas); if (!r) return null;
    var w = canvas.clientWidth || 32, h = canvas.clientHeight || 32; r.setSize(w, h, false);
    var sc = new T.Scene(), cam = new T.PerspectiveCamera(30, w / h, .1, 50); cam.position.set(0, 0, 7); lights(sc);
    var g = new T.Group(); sc.add(g);
    var body = new T.Mesh(new T.BoxGeometry(2.2, 2.2, .6), std(0x1E8FD6, .3, .1)); g.add(body);
    var die = new T.Mesh(new T.BoxGeometry(1.3, 1.3, .12), std(0x0F1B2A, .5)); die.position.z = .34; g.add(die);
    var dot = new T.Mesh(new T.SphereGeometry(.14, 12, 12), new T.MeshBasicMaterial({ color: 0x3FD2C0 })); dot.position.set(-.45, .45, .44); g.add(dot);
    var pm = std(0xF5C242, .3, .6), pg = new T.BoxGeometry(.28, .12, .12), pg2 = new T.BoxGeometry(.12, .28, .12);
    for (var i = 0; i < 5; i++) { var p = -.85 + i * .425;
      [[-1.2, p, pg], [1.2, p, pg], [p, -1.2, pg2], [p, 1.2, pg2]].forEach(function (a) { var m = new T.Mesh(a[2], pm); m.position.set(a[0], a[1], 0); g.add(m); }); }
    return loop(canvas, function (t) {
      var on = get().on; g.rotation.y = Math.sin(t * (on ? 2.2 : .9)) * .7; g.rotation.x = -.4 + Math.sin(t * .7) * .12;
      dot.material.color.setHex(on ? 0x6EE7A8 : 0x3FD2C0); dot.scale.setScalar(on ? 1 + .35 * Math.sin(t * 8) : 1);
      r.render(sc, cam);
    });
  };

  /* 狀態球：停止＝灰、執行中＝綠色呼吸、錯誤＝紅 */
  FX.orb = function (canvas, get) {
    var r = mkRenderer(canvas); if (!r) return null;
    var w = canvas.clientWidth || 22, h = canvas.clientHeight || 22; r.setSize(w, h, false);
    var sc = new T.Scene(), cam = new T.PerspectiveCamera(30, w / h, .1, 50); cam.position.set(0, 0, 6); lights(sc);
    var core = new T.Mesh(new T.SphereGeometry(.8, 24, 24), new T.MeshStandardMaterial({ color: 0x8696A8, emissive: 0x000000, roughness: .3 })); sc.add(core);
    var ring = new T.Mesh(new T.TorusGeometry(1.35, .07, 10, 40), new T.MeshBasicMaterial({ color: 0x8696A8, transparent: true, opacity: .6 })); sc.add(ring);
    var ring2 = new T.Mesh(new T.TorusGeometry(1.35, .07, 10, 40), new T.MeshBasicMaterial({ color: 0x8696A8, transparent: true, opacity: .6 })); ring2.rotation.x = Math.PI / 2; sc.add(ring2);
    var cols = { off: 0x8696A8, on: 0x22C55E, err: 0xEF4444 };
    return loop(canvas, function (t) {
      var st = get().state || 'off', c = cols[st] || cols.off, on = st !== 'off';
      core.material.color.setHex(c); core.material.emissive.setHex(on ? c : 0x000000); core.material.emissiveIntensity = on ? .55 + .45 * Math.sin(t * 5) : 0;
      core.scale.setScalar(on ? 1 + .12 * Math.sin(t * 5) : 1);
      ring.material.color.setHex(c); ring2.material.color.setHex(c);
      ring.rotation.z = t * (on ? 2.4 : .3); ring.rotation.x = t * (on ? 1.6 : .2); ring2.rotation.y = t * (on ? 1.9 : .25);
      r.render(sc, cam);
    });
  };

  /* 疊在接線畫布上：電流粒子、LED 光暈、USB 插頭 */
  FX.flow = function (canvas, get) {
    var r = mkRenderer(canvas); if (!r) return null;
    var W = 0, H = 0, sc = new T.Scene(), cam = null, tex = glowTex();
    var sig = '', parts = null, pts = null, glows = [], booms = [], fxo = [], plug = null, cable = null, plugK = 0, ptsGeo = null;
    function size(w, h) { if (w === W && h === H) return; W = w; H = h; r.setSize(w, h, false); cam = new T.OrthographicCamera(0, w, 0, h, -500, 500); cam.position.z = 100; }
    function build(d) {
      while (sc.children.length) sc.remove(sc.children[0]);
      parts = []; glows = []; booms = []; fxo = [];
      lights(sc);
      var all = [];
      d.paths.forEach(function (p) {
        var seg = [], L = 0; for (var i = 1; i < p.pts.length; i++) { var a = p.pts[i - 1], b = p.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push([a, b, l]); L += l; }
        if (L < 4) return;
        var n = Math.max(2, Math.round(L / 26)); parts.push({ seg: seg, L: L, n: n, on: p.on, color: p.color, off: all.length });
        for (var k = 0; k < n; k++) all.push(0);
      });
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(all.length * 3), 3));
      var col = new Float32Array(all.length * 3); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      pts = new T.Points(geo, new T.PointsMaterial({ size: 11, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: false }));
      pts.frustumCulled = false; sc.add(pts); ptsGeo = geo;
      (d.glows || []).forEach(function (g) {
        var s = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, color: g.color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
        s.position.set(g.x, g.y, 5); s.userData = { i: glows.length }; sc.add(s); glows.push(s);
        var core = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, color: 0xFFFFFF, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
        core.position.set(g.x, g.y, 6); core.userData = { i: glows.length - 1 }; sc.add(core); s.userData.core = core;
      });
      (d.fx || []).forEach(function (f, i) {
        var g = new T.Group(); g.position.set(f.x, f.y, 7); g.userData = { i: i, type: f.type, rot: 0, t0: -1 };
        function mat(c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o, side: T.DoubleSide, depthWrite: false }); }
        var R = f.r || 20;
        if (f.type === 'fan') {
          for (var k = 0; k < 3; k++) { var bl = new T.Mesh(new T.CircleGeometry(1, 20), mat(0x2B6CB0, .85)); bl.scale.set(R * .5, R * .22, 1); bl.position.set(Math.cos(k * 2.0944) * R * .5, Math.sin(k * 2.0944) * R * .5, 0); bl.rotation.z = k * 2.0944; g.add(bl); }
          g.add(new T.Mesh(new T.CircleGeometry(R * .14, 16), mat(0x12202F)));
          var rr = new T.Mesh(new T.RingGeometry(R * .98, R * 1.04, 36), mat(0x2B6CB0, .35)); g.add(rr); g.userData.still = rr;
        } else if (f.type === 'motor') {
          var bar = new T.Mesh(new T.PlaneGeometry(R * 1.6, R * .24), mat(0xE5484D, .95)); g.add(bar);
          var bar2 = new T.Mesh(new T.PlaneGeometry(R * .24, R * 1.6), mat(0xFDE047, .95)); g.add(bar2);
          g.add(new T.Mesh(new T.CircleGeometry(R * .16, 16), mat(0x12202F)));
        } else if (f.type === 'servo') {
          var arm = new T.Group(); var a1 = new T.Mesh(new T.PlaneGeometry(R * 1.5, R * .26), mat(0xF5F5F5, .98)); a1.position.x = R * .75; arm.add(a1);
          var a2 = new T.Mesh(new T.CircleGeometry(R * .22, 16), mat(0x12202F)); arm.add(a2); g.add(arm); g.userData.arm = arm;
          var dial = new T.Mesh(new T.RingGeometry(R * 1.55, R * 1.62, 40, 1, 0, Math.PI), mat(0xF59E0B, .55)); g.add(dial);
        } else if (f.type === 'stepper') {
          var sarm = new T.Group(); var sa1 = new T.Mesh(new T.PlaneGeometry(R * 1.5, R * .26), mat(0xE5484D, .98)); sa1.position.x = R * .75; sarm.add(sa1);
          var sa2 = new T.Mesh(new T.CircleGeometry(R * .22, 16), mat(0x12202F)); sarm.add(sa2); g.add(sarm); g.userData.arm = sarm;
          g.add(new T.Mesh(new T.RingGeometry(R * 1.55, R * 1.62, 48), mat(0xF59E0B, .55)));
        } else if (f.type === 'wave') {
          g.userData.rings = []; for (var q = 0; q < 3; q++) { var w = new T.Mesh(new T.RingGeometry(.92, 1, 40), mat(new T.Color(f.color || '#F59E0B'), 0)); g.add(w); g.userData.rings.push(w); }
        } else if (f.type === 'badge') {
          var bd = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, color: f.color || '#22C55E', transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); bd.scale.set(R * 2.2, R * 2.2, 1); g.add(bd); g.userData.bd = bd;
        }
        sc.add(g); fxo.push(g);
      });
      (d.booms || []).forEach(function (b) {
        function star(R, r, n) { var sh = new T.Shape(); for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n, rr = i % 2 ? r : R; var x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); } sh.closePath(); return new T.ShapeGeometry(sh); }
        var g = new T.Group();
        var o = new T.Mesh(star(30, 15, 9), new T.MeshBasicMaterial({ color: 0xF97316, side: T.DoubleSide, transparent: true, opacity: .96 }));
        var m = new T.Mesh(star(20, 10, 9), new T.MeshBasicMaterial({ color: 0xFDE047, side: T.DoubleSide })); m.position.z = .1; m.rotation.z = .3;
        var c = new T.Mesh(new T.CircleGeometry(7, 20), new T.MeshBasicMaterial({ color: 0xFFFFFF, side: T.DoubleSide })); c.position.z = .2;
        var ring = new T.Mesh(new T.RingGeometry(.86, 1, 40), new T.MeshBasicMaterial({ color: 0xFB923C, side: T.DoubleSide, transparent: true, opacity: 0, depthWrite: false }));
        ring.position.set(b.x, b.y, 8.5); sc.add(ring);
        g.add(o); g.add(m); g.add(c); g.position.set(b.x, b.y, 9); g.userData = { b: b, ring: ring, t0: -1, sp: [] }; sc.add(g); booms.push(g);
        for (var q = 0; q < 10; q++) { var sp = new T.Mesh(new T.CircleGeometry(2.6, 8), new T.MeshBasicMaterial({ color: q % 2 ? 0xFDE047 : 0xF97316, transparent: true, opacity: 0, depthWrite: false })); sp.position.set(b.x, b.y, 9.5); sc.add(sp); g.userData.sp.push([sp, q / 10 * 6.2832 + Math.random() * .5, 55 + Math.random() * 60]); }
      });
      if (d.plug) {
        plug = new T.Group();
        var body = new T.Mesh(new T.BoxGeometry(44, 30, 16), std(0x2B2F38, .5)); plug.add(body);
        var tip = new T.Mesh(new T.BoxGeometry(32, 16, 8), std(0xC9D2DC, .3, .25)); tip.position.y = -22; plug.add(tip);
        var hole = new T.Mesh(new T.BoxGeometry(24, 8, 9), std(0x12202F, .8)); hole.position.y = -22; plug.add(hole);
        cable = new T.Mesh(new T.BufferGeometry(), std(0x12202F, .6)); cable.frustumCulled = false; sc.add(cable);
        plug.userData = d.plug; sc.add(plug);
      } else plug = null;
    }
    return loop(canvas, function (t) {
      var d = get(); size(d.W, d.H);
      var s = JSON.stringify([(d.booms || []).map(function (b) { return [b.x, b.y]; }), d.paths.map(function (p) { return [p.pts, p.on, p.color]; }), (d.glows || []).map(function (g) { return [g.x, g.y, g.color, g.r]; }), !!d.plug, d.plug && [d.plug.x, d.plug.y], (d.fx || []).map(function (f) { return [f.type, f.x, f.y, f.r, f.color]; })]);
      if (s !== sig) { sig = s; build(d); }
      var pos = ptsGeo.attributes.position, col = ptsGeo.attributes.color, c = new T.Color();
      parts.forEach(function (p) {
        c.set(p.color);
        for (var k = 0; k < p.n; k++) {
          var idx = p.off + k, u = ((k / p.n) + t * .32) % 1 * p.L, acc = 0, x = 0, y = 0;
          for (var i = 0; i < p.seg.length; i++) { var sg = p.seg[i]; if (u <= acc + sg[2] || i === p.seg.length - 1) { var f = sg[2] ? Math.min(1, (u - acc) / sg[2]) : 0; x = sg[0][0] + (sg[1][0] - sg[0][0]) * f; y = sg[0][1] + (sg[1][1] - sg[0][1]) * f; break; } acc += sg[2]; }
          if (!p.on) { pos.setXYZ(idx, -9999, -9999, 8); col.setXYZ(idx, 0, 0, 0); continue; } pos.setXYZ(idx, x, y, 8); col.setXYZ(idx, c.r, c.g, c.b);
        }
      });
      pos.needsUpdate = true; col.needsUpdate = true;
      glows.forEach(function (g) {
        var u = (d.glows || [])[g.userData.i] || {}, on = u.on ? 1 : 0, lv = on ? Math.max(.35, Math.min(1, u.lv == null ? 1 : u.lv)) : 0, core = g.userData.core;
        g.material.opacity = on ? Math.min(1, .55 + .45 * lv) * (.94 + .06 * Math.sin(t * 7)) : 0;
        var sz = (u.r || 30) * 2 * (on ? 1.15 + .9 * lv : .4); g.scale.set(sz, sz, 1);
        if (core) { core.material.opacity = on ? .35 + .6 * lv : 0; var cs = (u.r || 30) * (on ? .9 + .8 * lv : .2); core.scale.set(cs, cs, 1); }
      });
      fxo.forEach(function (g) {
        var u = g.userData, f = (d.fx || [])[u.i] || {}, dt = u.t ? Math.min(.1, t - u.t) : 0; u.t = t;
        if (u.type === 'fan' || u.type === 'motor') { g.rotation.z += (f.w || 0) * dt; }
        else if (u.type === 'servo') { var tgt = -(((f.ang == null ? 90 : f.ang) - 90) * Math.PI / 180); u.cur = u.cur == null ? tgt : u.cur + (tgt - u.cur) * Math.min(1, dt * 9); u.arm.rotation.z = u.cur + Math.PI / 2 * 0; }
        else if (u.type === 'stepper') { var st2 = -((f.ang || 0) * Math.PI / 180); u.cur = u.cur == null ? st2 : u.cur + (st2 - u.cur) * Math.min(1, dt * 14); u.arm.rotation.z = u.cur; }
        else if (u.type === 'wave') { u.rings.forEach(function (w, k) { var ph = ((t * 1.4) + k / 3) % 1, sz = (g.scale.x || 1) * 0 + (f.r || 24) * (.5 + ph * 1.1); w.scale.set(sz, sz, 1); w.material.opacity = f.on ? .8 * (1 - ph) : 0; }); }
        else if (u.type === 'badge') { u.bd.material.opacity = .6 + .3 * Math.sin(t * 6); }
      });
      booms.forEach(function (g, i) {
        var u = g.userData; if (u.t0 < 0) u.t0 = t; var age = t - u.t0, cyc = age % 1.8;
        var pop = age < .25 ? .3 + 3.2 * age : 1.1, k = pop * (1 + .1 * Math.sin(t * 9 + i)); g.scale.set(k, k, 1); g.rotation.z = Math.sin(t * 3 + i) * .12;
        var rr = 14 + cyc * 70; u.ring.scale.set(rr, rr, 1); u.ring.material.opacity = Math.max(0, .85 * (1 - cyc / 1.1));
        u.sp.forEach(function (e) { var dd = e[2] * Math.min(cyc, 1.1); e[0].position.set(u.b.x + Math.cos(e[1]) * dd, u.b.y + Math.sin(e[1]) * dd + 30 * cyc * cyc, 9.5); e[0].material.opacity = Math.max(0, 1 - cyc / 1.1); });
      });
      if (plug) {
        var u = plug.userData; plugK += ((u.on ? 1 : 0) - plugK) * .4; if (Math.abs((u.on ? 1 : 0) - plugK) < .01) plugK = u.on ? 1 : 0;
        var py = u.y + 22 + (1 - plugK) * 46, wob = 0;
        plug.position.set(u.x + wob, py, 6);
        var p0 = new T.Vector3(u.x + wob, py + 17, 4), p3 = new T.Vector3(u.ax, u.ay, 4);
        var mid = Math.max(30, (p3.y - p0.y) * .5);
        var curve = new T.CubicBezierCurve3(p0, new T.Vector3(p0.x, p0.y + mid * .8, 4), new T.Vector3(p3.x, p3.y - mid * .8, 4), p3);
        if (cable.geometry) cable.geometry.dispose();
        cable.geometry = new T.TubeGeometry(curve, 24, 3.6, 8, false);
      }
      r.render(sc, cam);
    });
  };

  /* 樹莓派相機預覽（示意畫面：旋轉的立體物件，不是真的相機影像） */
  FX.piCam = function (canvas, get) {
    var r; try { r = new T.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return null; }
    var w = canvas.clientWidth || 320, h = canvas.clientHeight || 220; r.setSize(w, h, false); r.setClearColor(0x0B1420, 1);
    var sc = new T.Scene(), cam = new T.PerspectiveCamera(40, w / h, .1, 100); cam.position.set(0, 1.2, 7); cam.lookAt(0, 0, 0); lights(sc);
    var knot = new T.Mesh(new T.TorusKnotGeometry(1.2, .38, 120, 16), std(0xF5C242, .35, .2)); sc.add(knot);
    var ball = new T.Mesh(new T.SphereGeometry(.45, 24, 24), std(0xE5484D, .4)); sc.add(ball);
    var floor = new T.Mesh(new T.CircleGeometry(5, 48), std(0x1F7A3A, .8)); floor.rotation.x = -Math.PI / 2; floor.position.y = -2; sc.add(floor);
    return loop(canvas, function (t) {
      var on = get().on; knot.visible = ball.visible = floor.visible = on; r.setClearColor(on ? 0x16324A : 0x05080C, 1);
      knot.rotation.x = t * .6; knot.rotation.y = t * .9; ball.position.set(Math.cos(t * 1.4) * 2.6, Math.sin(t * 1.1) * .9, Math.sin(t * 1.4) * 2.6);
      r.render(sc, cam);
    });
  };
})();
/* PINWAVE：元件圖片（three.js 3D）。ESPFX.thumb(item, catName, cb) 會把元件畫成 3D 小圖，丟回 PNG dataURL。 */
(function () {
  var T = window.THREE; if (!T || !window.ESPFX) return;
  var FX = window.ESPFX;
  var W = 320, H = 240, ren = null, scene = null, cam = null, shadowTex = null;
  function mkRen() {
    if (ren) return ren;
    try {
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      ren = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
      ren.setSize(W, H, false); ren.setPixelRatio(1); ren.setClearColor(0x000000, 0);
      ren.outputEncoding = T.sRGBEncoding !== undefined ? T.sRGBEncoding : undefined;
    } catch (e) { ren = null; }
    return ren;
  }
  function shTex() {
    if (shadowTex) return shadowTex;
    var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d');
    var gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(10,20,40,.5)'); gr.addColorStop(.45, 'rgba(10,20,40,.2)'); gr.addColorStop(1, 'rgba(10,20,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); shadowTex = new T.CanvasTexture(c); return shadowTex;
  }
  function mat(c, r, m) { return new T.MeshStandardMaterial({ color: c, roughness: r == null ? .5 : r, metalness: m || 0 }); }
  var METAL = function () { return mat(0xD3DBE4, .38, .32); }, GOLD = function () { return mat(0xE9BE55, .4, .4); };
  function cyl(rt, rb, h, c, seg, m) { var g = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 28), m || mat(c, .45)); return g; }
  function box(w, h, d, c, m) { return new T.Mesh(new T.BoxGeometry(w, h, d), m || mat(c, .5)); }
  function put(o, x, y, z) { o.position.set(x, y, z); return o; }
  function grp() { return new T.Group(); }
  function leg(x, z, y0, y1, r) { var h = y1 - y0, o = cyl(r || .22, r || .22, h, 0, 8, METAL()); o.position.set(x, y0 + h / 2, z); return o; }
  function txt(s, w, h, bg, fg, size) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = fg || '#fff'; g.font = '800 ' + (size || 22) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var words = String(s).split(/\s+/), lines = [], cur = '';
    words.forEach(function (wd) { var t = cur ? cur + ' ' + wd : wd; if (g.measureText(t).width > w - 10 && cur) { lines.push(cur); cur = wd; } else cur = t; });
    if (cur) lines.push(cur); lines = lines.slice(0, 3);
    lines.forEach(function (ln, i) { g.fillText(ln, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (size || 22) * 1.15); });
    var t = new T.CanvasTexture(c); return t;
  }
  var CODE = [0x111111, 0x8B4A2B, 0xE5484D, 0xF08A24, 0xF2D335, 0x2FA84F, 0x2F73D9, 0x8B5CF6, 0x8A8A8A, 0xF5F5F5];
  function bandsOf(v) {
    if (!(v > 0)) return [1, 0, 2];
    var e = Math.floor(Math.log10(v)); var m = Math.round(v / Math.pow(10, e - 1)); if (m >= 100) { m = 10; e++; }
    var d1 = Math.floor(m / 10), d2 = m % 10, mul = e - 1;
    if (mul < -2) mul = -2; var mc = mul < 0 ? (mul === -1 ? 'gold' : 'silver') : mul;
    return [d1, d2, mc];
  }
  /* ---------- 各種模型 ---------- */
  function mResistor(p) {
    var g = grp(), b = bandsOf(p.ohms || 1000);
    var body = cyl(1.5, 1.5, 6.5, 0, 28, mat(0xE2C48F, .55)); body.rotation.z = Math.PI / 2; body.position.y = 2.2; g.add(body);
    [-2.6, 2.6].forEach(function (x) { var e = new T.Mesh(new T.SphereGeometry(1.5, 20, 12), mat(0xE2C48F, .55)); e.position.set(x * 1.0 + (x < 0 ? -.25 : .25), 2.2, 0); e.scale.set(.7, 1, 1); g.add(e); });
    var xs = [-1.9, -.9, .1, 2.0], cs = [b[0], b[1], b[2], 'gold'];
    cs.forEach(function (c, i) { var col = c === 'gold' ? 0xD9A441 : c === 'silver' ? 0xC0C6CC : CODE[c]; var r = cyl(1.56, 1.56, .55, 0, 28, mat(col, .4)); r.rotation.z = Math.PI / 2; r.position.set(xs[i], 2.2, 0); g.add(r); });
    [-1, 1].forEach(function (s) { var l = cyl(.2, .2, 7, 0, 8, METAL()); l.rotation.z = Math.PI / 2; l.position.set(s * 6.2, 2.2, 0); g.add(l); var l2 = leg(s * 9.7, 0, 0, 2.2); g.add(l2); });
    return g;
  }
  function mPowerRes() { var g = grp(); g.add(put(box(11, 4.5, 4.5, 0xF2EFE6, mat(0xF2EFE6, .7)), 0, 2.4, 0)); g.add(put(cyl(.25, .25, 1, 0, 8, METAL()), 0, 0, 0)); [-1, 1].forEach(function (s) { g.add(leg(s * 4.2, 0, 0, 2.4)); }); return g; }
  function mSIP(n) { var g = grp(); n = n || 9; var w = n * 2.54; g.add(put(box(w, 4.5, 2, 0x1E2A38), 0, 5, 0)); for (var i = 0; i < n; i++) g.add(leg((i - (n - 1) / 2) * 2.54, 0, 0, 3)); return g; }
  function mLED(p) {
    var g = grp(), c = p.color || 0xE5484D;
    var m = new T.MeshPhysicalMaterial({ color: c, roughness: .12, metalness: 0, transparent: true, opacity: .88, transmission: 0 });
    var dome = new T.Mesh(new T.SphereGeometry(2.5, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), m); dome.position.y = 5; g.add(dome);
    var bd = cyl(2.5, 2.5, 5, 0, 32, m); bd.position.y = 2.5 + 0.0; bd.position.y = 2.6; g.add(bd);
    var rim = cyl(3.0, 3.0, .7, 0, 32, new T.MeshPhysicalMaterial({ color: c, roughness: .2, transparent: true, opacity: .92 })); rim.position.y = .4; g.add(rim);
    var core = new T.Mesh(new T.SphereGeometry(1.0, 16, 12), mat(0xFFFFFF, .3)); core.material.emissive = new T.Color(c); core.material.emissiveIntensity = .35; core.position.y = 3.6; g.add(core);
    g.add(leg(-1.27, 0, -7, .1)); var l2 = leg(1.27, 0, -5, .1); g.add(l2); g.position.y = 7;
    return g;
  }
  function mSmdLed(p) { var g = grp(); g.add(put(box(5, 1.6, 2.6, 0xF3F0E6, mat(0xF3F0E6, .6)), 0, 1, 0)); g.add(put(box(2.8, .4, 1.6, p.color || 0xE5484D, mat(p.color || 0xE5484D, .2)), 0, 1.9, 0)); return g; }
  function mWs(p) { var g = grp(); g.add(put(box(5, 1.6, 5, 0xF3F0E6, mat(0xF3F0E6, .6)), 0, 1, 0)); var d = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, .3, 24), mat(0xFFFFFF, .3)); d.position.y = 1.9; g.add(d); return g; }
  function mCapEl(p) {
    var g = grp(), c = p.color || 0x1F3B73, r = p.r || 4, h = p.h || 10;
    g.add(put(cyl(r, r, h, c, 32, mat(c, .4, .1)), 0, h / 2, 0));
    var s = cyl(r + .03, r + .03, h * .86, 0, 32, mat(0xC9D2DC, .5, .3)); s.geometry = new T.CylinderGeometry(r + .04, r + .04, h * .86, 8, 1, false, 0, Math.PI * .5); s.position.y = h / 2; s.rotation.y = Math.PI * .1; g.add(s);
    g.add(put(cyl(r - .3, r - .3, .2, 0, 32, mat(0xC4CCD6, .4, .3)), 0, h + .05, 0));
    g.add(leg(-r * .45, 0, -6, .2)); g.add(leg(r * .45, 0, -4, .2)); g.position.y = 6; return g;
  }
  function mCapDisc(p) { var g = grp(); var d = cyl(4.2, 4.2, 2.2, 0, 32, mat(p.color || 0xE7B04A, .6)); d.rotation.x = Math.PI / 2; d.position.y = 6.5; g.add(d); g.add(leg(-1.27, 0, 0, 3.5)); g.add(leg(1.27, 0, 0, 3.5)); return g; }
  function mCapFilm(p) { var g = grp(); g.add(put(box(9, 8, 3.6, p.color || 0xF2C14B, mat(p.color || 0xF2C14B, .45)), 0, 4.8, 0)); g.add(leg(-3.8, 0, 0, 1)); g.add(leg(3.8, 0, 0, 1)); return g; }
  function mTant() { var g = grp(); var d = new T.Mesh(new T.SphereGeometry(3.4, 20, 14, 0, Math.PI * 2, 0, Math.PI * .85), mat(0xE9A33A, .5)); d.position.y = 5; d.scale.set(1, 1.1, .7); g.add(d); g.add(leg(-1.2, 0, 0, 3)); g.add(leg(1.2, 0, 0, 3)); return g; }
  function mInductor() { var g = grp(); var t = new T.Mesh(new T.TorusGeometry(3.6, 1.8, 14, 28), mat(0x3B4A5C, .5, .2)); t.rotation.x = Math.PI / 2; t.position.y = 2; g.add(t); var cw = new T.Mesh(new T.TorusGeometry(3.6, 1.95, 8, 40), mat(0xD0883F, .4, .3)); cw.rotation.x = Math.PI / 2; cw.scale.set(1, 1, .9); cw.position.y = 2; g.add(cw); return g; }
  function mNtc() { var g = grp(); var s = new T.Mesh(new T.SphereGeometry(2.4, 18, 14), mat(0x2B3F5C, .4)); s.position.y = 5; g.add(s); g.add(leg(-1.1, 0, 0, 4)); g.add(leg(1.1, 0, 0, 4)); return g; }
  function mPot(p) {
    var g = grp(), c = p.color || 0x2F73D9;
    if (p.kind === 'slide') { g.add(put(box(24, 4, 8, 0x243447), 0, 2, 0)); g.add(put(box(14, .6, 1.4, 0x0B121C), 0, 4.2, 0)); g.add(put(box(4, 6, 6, 0xE8EEF3, mat(0xE8EEF3, .4)), -3, 6.5, 0)); return g; }
    if (p.kind === 'trim') { g.add(put(box(9.5, 5, 9.5, c, mat(c, .5)), 0, 2.5, 0)); g.add(put(cyl(2.8, 2.8, .8, 0, 24, mat(0xE9BE55, .4, .4)), 0, 5.4, 0)); var sl = box(4.2, .5, .7, 0x3B2F1E); sl.position.set(0, 5.9, 0); sl.rotation.y = .6; g.add(sl); [-2.54, 0, 2.54].forEach(function (x) { g.add(leg(x, 5, -1, 0.5)); }); g.position.y = 1; return g; }
    g.add(put(cyl(6.2, 6.2, 5.4, 0, 32, mat(c, .5)), 0, 2.7, 0)); g.add(put(cyl(3.1, 3.1, 8, 0, 28, METAL()), 0, 9, 0)); var kb = cyl(5, 5, 4.2, 0, 32, mat(p.knob || 0xE8EEF3, .35)); kb.position.y = 13; g.add(kb); var ind = box(.9, .5, 3.8, 0xE5484D); ind.position.set(0, 15.2, 2); g.add(ind);
    [-2.5, 0, 2.5].forEach(function (x) { g.add(leg(x, 5, -3, 1)); }); g.position.y = 3; return g;
  }
  function mTO92(p) { var g = grp(); var b = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 5, 24, 1, false, -Math.PI / 2, Math.PI), mat(0x1E2A38, .5)); b.position.y = 5; g.add(b); var fl = box(5, 5, .01, 0x1E2A38); fl.position.set(0, 5, 0); fl.scale.set(1, 1, 1); g.add(fl); var bd = box(5.2, 5, 2.6, 0x1E2A38); bd.position.set(0, 5, 1.3); g.add(bd); g.remove(b); var cap = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 5, 24, 1, false, Math.PI / 2, Math.PI), mat(0x1E2A38, .5)); cap.position.set(0, 5, 2.6); g.add(cap); [-1.27, 0, 1.27].forEach(function (x) { g.add(leg(x, 0, 0, 3)); }); return g; }
  function mTO220(p) { var g = grp(); g.add(put(box(10, 15, 4.4, 0x1E2A38), 0, 13, 0)); var tab = box(10, 6, .8, 0xB9C4CF, mat(0xB9C4CF, .35, .6)); tab.position.set(0, 20, -2.4); g.add(tab); var hl = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 1, 20), mat(0x0B121C, .8)); hl.rotation.x = Math.PI / 2; hl.position.set(0, 21.4, -2.5); g.add(hl); [-2.54, 0, 2.54].forEach(function (x) { g.add(leg(x, 0, 0, 6)); }); return g; }
  function mDiode(p) { var g = grp(); var b = cyl(1.6, 1.6, 5, 0, 24, mat(0x1E2A38, .5)); b.rotation.z = Math.PI / 2; b.position.y = 2.2; g.add(b); var s = cyl(1.65, 1.65, .8, 0, 24, mat(0xD6DEE6, .4)); s.rotation.z = Math.PI / 2; s.position.set(1.6, 2.2, 0); g.add(s); [-1, 1].forEach(function (k) { var l = cyl(.2, .2, 5, 0, 8, METAL()); l.rotation.z = Math.PI / 2; l.position.set(k * 5, 2.2, 0); g.add(l); g.add(leg(k * 7.4, 0, 0, 2.2)); }); return g; }
  function mDIP(p) {
    var g = grp(), n = p.n || 8, w = 7.6, len = n * 1.27 + 1.5; var chip = box(len, 3.4, w - 1.2, 0x1B2430, mat(0x1B2430, .55)); chip.position.y = 4.2; g.add(chip);
    var tex = txt(p.label || '', 256, 64, null, '#C7D0DA', 28); var lab = new T.Mesh(new T.PlaneGeometry(len * .8, w * .4), new T.MeshBasicMaterial({ map: tex, transparent: true })); lab.rotation.x = -Math.PI / 2; lab.position.set(0, 5.95, 0); g.add(lab);
    var nt = new T.Mesh(new T.CylinderGeometry(.8, .8, .2, 14), mat(0x0A0F16, .8)); nt.position.set(-len / 2 + 1.6, 5.9, -1.4); g.add(nt);
    for (var i = 0; i < n / 2; i++) { var x = (i - (n / 2 - 1) / 2) * 2.54; [-1, 1].forEach(function (s) { g.add(leg(x, s * (w / 2 - .4), 0, 4.2, .3)); var lg = box(.6, .5, 1.4, 0xC9D2DC, METAL()); lg.position.set(x, 4.6, s * (w / 2 - .1)); g.add(lg); }); }
    return g;
  }
  function mSOP(p) { var g = grp(), n = p.n || 16; g.add(put(box(n * .64 + 1, 1.6, 4.2, 0x1B2430), 0, 1.2, 0)); for (var i = 0; i < n / 2; i++) [-1, 1].forEach(function (s) { g.add(put(box(.4, .3, 1.2, 0xC9D2DC, METAL()), (i - (n / 2 - 1) / 2) * 1.27, .4, s * 2.6)); }); return g; }
  function mTact(p) { var g = grp(), c = p.color || 0x2B2F38, big = p.big; var s = big ? 1.9 : 1;
    g.add(put(box(6 * s, 3.4 * s, 6 * s, 0x2B2F38), 0, 1.7 * s, 0)); g.add(put(cyl(1.9 * s, 1.9 * s, 2.2 * s, 0, 24, mat(c, .4)), 0, 4.2 * s, 0)); g.add(put(box(6.4 * s, .4, 6.4 * s, 0xC9D2DC, METAL()), 0, 3.5 * s, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { g.add(leg(q[0] * 3.2 * s, q[1] * 2.6 * s, -2.5, 1)); }); g.position.y = 2.5; return g; }
  function mArcade(p) { var g = grp(), c = p.color || 0xE5484D; g.add(put(cyl(8, 8, 3, 0, 32, mat(0x20262E)), 0, 1.5, 0)); g.add(put(cyl(6.6, 7.2, 6, 0, 32, mat(c, .25)), 0, 6, 0)); var d = new T.Mesh(new T.SphereGeometry(6.6, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, .2)); d.scale.y = .35; d.position.y = 9; g.add(d); return g; }
  function mSwitchSlide(p) { var g = grp(); g.add(put(box(9, 4, 3.6, 0xC9D2DC, mat(0xC9D2DC, .4, .6)), 0, 2.4, 0)); g.add(put(box(3.2, 3.6, 2.4, 0x20262E), -1.5, 5.6, 0)); [-2.5, 0, 2.5].forEach(function (x) { g.add(leg(x, 0, -2, .5)); }); g.position.y = 2; return g; }
  function mRocker(p) { var g = grp(), c = p.color || 0xE5484D; g.add(put(box(16, 8, 12, 0x20262E), 0, 4, 0)); var r = box(13, 3, 11, c, mat(c, .3)); r.position.set(0, 8.5, 0); r.rotation.z = .22; g.add(r); return g; }
  function mBuzzer(p) { var g = grp(); g.add(put(cyl(6, 6, 9.5, 0, 36, mat(0x14181D, .5)), 0, 4.75, 0)); g.add(put(cyl(1.2, 1.2, .3, 0, 20, mat(0x000000, .9)), 0, 9.7, 0)); g.add(put(cyl(.9, .9, .3, 0, 12, mat(0xE5484D)), -3.6, 9.65, 0)); g.add(leg(-3.8, 0, -6, .2)); g.add(leg(3.8, 0, -4, .2)); g.position.y = 6; return g; }
  function mSpeaker() { var g = grp(); g.add(put(cyl(14, 14, 3, 0, 40, mat(0x20262E)), 0, 1.5, 0)); var cone = new T.Mesh(new T.CylinderGeometry(11, 5, 5, 40, 1, true), mat(0x3A4350, .7)); cone.material.side = T.DoubleSide; cone.position.y = 4; g.add(cone); g.add(put(cyl(4, 4, 1.4, 0, 28, mat(0x14181D)), 0, 6, 0)); return g; }
  function mServo(p) { var g = grp(), c = p.color || 0x3B82F6; g.add(put(box(22.5, 22.8, 12.2, c, mat(c, .4)), 0, 11.4, 0)); g.add(put(box(32, 2, 12, c, mat(c, .4)), 0, 18, 0)); [-14, 14].forEach(function (x) { var h = new T.Mesh(new T.CylinderGeometry(1, 1, 2.4, 12), mat(0x0B121C)); h.position.set(x, 18, 0); g.add(h); });
    g.add(put(cyl(4.6, 4.6, 5, 0, 24, mat(c, .4)), 6, 25, 0)); g.add(put(cyl(2.6, 2.6, 4, 0, 20, mat(0xE8EEF3, .35)), 6, 28, 0)); var horn = box(24, 1.6, 5, 0xF5F7FA, mat(0xF5F7FA, .4)); horn.position.set(-4, 30.5, 0); horn.position.x = 6 - 7; g.add(horn);
    [0xB5651D, 0xE5484D, 0xF2C14B].forEach(function (cc, i) { var w = box(1.2, 1.2, 12, cc); w.position.set(-11.5 - 6, 6 + i * 1.4, 0); w.rotation.y = Math.PI / 2; w.scale.set(1, 1, 1); g.add(w); }); return g; }
  function mDCMotor(p) { var g = grp(); var b = cyl(10, 10, 25, 0, 32, METAL()); b.rotation.z = Math.PI / 2; b.position.y = 10; g.add(b); var cap = cyl(10, 10, 4, 0, 32, mat(0x20262E)); cap.rotation.z = Math.PI / 2; cap.position.set(14, 10, 0); g.add(cap); var sh = cyl(1.2, 1.2, 12, 0, 12, METAL()); sh.rotation.z = Math.PI / 2; sh.position.set(-18, 10, 0); g.add(sh); g.add(put(cyl(2.6, 2.6, 1.5, 0, 16, mat(0xC4793A, .45, .3)), 13, 20.3, 0)); g.add(put(box(2, 1, 3, 0xC9D2DC, METAL()), 12.6, 21, 4)); return g; }
  function mStepper(p) { var g = grp(); g.add(put(cyl(14, 14, 19, 0, 40, METAL()), 0, 9.5, 0)); g.add(put(box(3, 10, 10, 0xC9D2DC, METAL()), 14, 6, 0)); g.add(put(cyl(2.6, 2.6, 6, 0, 20, mat(0xD3DBE4, .38, .32)), 0, 22, 0)); g.add(put(box(18, 12, 6, 0x2F73D9), 0, 6, -15)); return g; }
  function mFan() { var g = grp(); g.add(put(box(30, 7, 30, 0x20262E), 0, 3.5, 0)); var hub = cyl(5, 5, 8, 0, 24, mat(0x14181D)); hub.position.y = 4; g.add(hub); for (var i = 0; i < 7; i++) { var bl = box(11, .8, 6, 0x2B2F38); bl.position.set(Math.cos(i * 6.283 / 7) * 7.5, 5, Math.sin(i * 6.283 / 7) * 7.5); bl.rotation.y = -i * 6.283 / 7; bl.rotation.z = .35; g.add(bl); } return g; }
  function mRelay(p) { var g = grp(); g.add(put(box(45, 1.6, 33, 0x2F73D9), 0, .8, 0)); g.add(put(box(19, 15.5, 15.5, 0x2F73D9, mat(0x3B82F6, .45)), -6, 9.3, -4)); var t = txt('SRD-05VDC-SL-C', 128, 32, null, '#fff', 14); var lb = new T.Mesh(new T.PlaneGeometry(14, 6), new T.MeshBasicMaterial({ map: t, transparent: true })); lb.rotation.x = -Math.PI / 2; lb.position.set(-6, 17.2, -4); g.add(lb); for (var i = 0; i < 3; i++) g.add(put(box(7, 9, 7, 0x2B8A5B), 12 + i * 8, 5.5, 10)); g.add(put(box(4, 3, 8, 0x14181D), -17, 3, 12)); return g; }
  function mBattery(p) {
    var g = grp(), k = p.kind;
    if (k === '18650') { var b = cyl(9, 9, 65, 0, 36, mat(0x2F9E5B, .35, .2)); b.rotation.z = Math.PI / 2; b.position.y = 9; g.add(b); var bt = cyl(3.2, 3.2, 2, 0, 20, METAL()); bt.rotation.z = Math.PI / 2; bt.position.set(33.5, 9, 0); g.add(bt); var w = cyl(9.1, 9.1, 40, 0, 36, mat(0x1E6C3F, .35)); w.rotation.z = Math.PI / 2; w.position.set(-3, 9, 0); w.scale.set(1, 1.02, 1.02); g.add(w); g.scale.setScalar(.45); return g; }
    if (k === 'aa') { var a = cyl(7, 7, 50, 0, 32, mat(0x1F2A36, .35)); a.rotation.z = Math.PI / 2; a.position.y = 7; g.add(a); var o = cyl(7.1, 7.1, 18, 0, 32, mat(0xE5A12B, .35)); o.rotation.z = Math.PI / 2; o.position.set(-16, 7, 0); g.add(o); var t = cyl(2.6, 2.6, 2, 0, 20, METAL()); t.rotation.z = Math.PI / 2; t.position.set(26, 7, 0); g.add(t); g.scale.setScalar(.55); return g; }
    if (k === 'coin') { var c = cyl(10, 10, 3.2, 0, 40, mat(0xD3DBE4, .38, .32)); c.position.y = 1.6; g.add(c); g.add(put(cyl(7, 7, .3, 0, 32, mat(0xE5E9EE, .38, .3)), 0, 3.3, 0)); g.scale.setScalar(.9); return g; }
    if (k === '9v') { g.add(put(box(26, 48, 16, 0x20262E), 0, 24, 0)); g.add(put(box(26, 6, 16, 0xE5A12B), 0, 45, 0)); g.add(put(cyl(2.8, 2.8, 2, 0, 20, METAL()), -5, 51, 0)); g.add(put(cyl(2.4, 2.4, 2, 0, 20, METAL()), 6, 51, 0)); g.scale.setScalar(.5); return g; }
    if (k === 'lipo') { g.add(put(box(32, 5, 42, 0x2F73D9, mat(0x2F73D9, .4)), 0, 2.5, 0)); g.add(put(box(10, 3, 5, 0xE5484D), 0, 3, 24)); g.add(put(box(2, 1, 8, 0xE5484D), -2, 2, 28)); g.add(put(box(2, 1, 8, 0x14181D), 2, 2, 28)); g.scale.setScalar(.5); return g; }
    if (k === 'solar') { g.add(put(box(34, 1.6, 26, 0x1D3E7B, mat(0x1D3E7B, .25, .3)), 0, .8, 0)); for (var i = -3; i <= 3; i++) g.add(put(box(.3, .1, 24, 0x8FB0E8), i * 4.3, 1.7, 0)); for (var j = -2; j <= 2; j++) g.add(put(box(32, .1, .3, 0x8FB0E8), 0, 1.72, j * 4.5)); g.scale.setScalar(.6); return g; }
    g.add(put(box(70, 20, 22, 0x20262E), 0, 10, 0)); g.scale.setScalar(.4); return g;
  }
  /* 通用 PCB 模組 */
  function mPCB(p) {
    var g = grp(), w = p.w || 30, d = p.d || 20, c = p.color || 0x2F73D9, pins = p.pins || 4;
    var pcb = box(w, 1.6, d, c, mat(c, .42)); pcb.position.y = 1.6; g.add(pcb);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var h = cyl(1.1, 1.1, 1.7, 0, 16, mat(0xE0BE66, .4, .35)); h.position.set(q[0] * (w / 2 - 2), 1.6, q[1] * (d / 2 - 2)); g.add(h); var h2 = cyl(.6, .6, 1.8, 0, 12, mat(0x0B121C)); h2.position.copy(h.position); g.add(h2); });
    if (p.header !== false) { var hn = Math.min(pins, Math.floor((w - 4) / 2.54)); for (var i = 0; i < hn; i++) { var x = (i - (hn - 1) / 2) * 2.54; g.add(put(box(2.2, 2.4, 2.2, 0x14181D), x, 3.6, d / 2 - 2)); g.add(put(box(.6, 9, .6, 0xE4B64A, GOLD()), x, 3, d / 2 - 2)); } }
    if (p.chip !== false) { var ch = box(Math.min(10, w * .32), 1.6, Math.min(8, d * .28), 0x14181D, mat(0x14181D, .6)); ch.position.set(-w * .12, 3.4, -d * .1); g.add(ch); }
    for (var k = 0; k < 4; k++) { var cc = box(2.4, 1.1, 1.3, 0xC9B38A, mat(0xC9B38A, .6)); cc.position.set(w * .22 + (k % 2) * 3.2, 3, -d * .18 + Math.floor(k / 2) * 2.6); g.add(cc); }
    var led = box(1.4, .8, 1, 0x38D977, mat(0x38D977, .3)); led.material.emissive = new T.Color(0x38D977); led.material.emissiveIntensity = .5; led.position.set(w * .3, 2.8, d * .15); g.add(led);
    if (p.label) { var tx = txt(p.label, 256, 96, null, '#FFFFFF', 26); var lb = new T.Mesh(new T.PlaneGeometry(w * .8, w * .8 * 96 / 256 > d * .4 ? d * .4 : w * .8 * 96 / 256), new T.MeshBasicMaterial({ map: tx, transparent: true })); lb.rotation.x = -Math.PI / 2; lb.position.set(0, 2.45, d * .2); g.add(lb); }
    return g;
  }
  function mDisplay(p) { var g = mPCB({ w: p.w || 42, d: p.d || 28, color: p.color || 0x1F2A36, pins: 4, chip: false, label: '' }); var k = p.kind; var scrW = (p.w || 42) * .8, scrD = (p.d || 28) * .62;
    var glass = box(scrW, 1.4, scrD, k === 'lcd' ? 0x6BA64A : 0x0A1220, mat(k === 'lcd' ? 0x8CC568 : 0x0A1220, .2)); glass.position.set(0, 3.5, -2); g.add(glass);
    var tx = new T.Mesh(new T.PlaneGeometry(scrW * .9, scrD * .8), new T.MeshBasicMaterial({ map: dispTex(k), transparent: true })); tx.rotation.x = -Math.PI / 2; tx.position.set(0, 4.25, -2); g.add(tx); return g; }
  var _dt = {};
  function dispTex(k) { if (_dt[k]) return _dt[k]; var c = document.createElement('canvas'); c.width = 256; c.height = 128; var g = c.getContext('2d'); g.fillStyle = k === 'lcd' ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0)'; g.fillRect(0, 0, 256, 128); g.fillStyle = k === 'lcd' ? '#1E3B12' : k === 'tft' ? '#5EE0FF' : '#7DD6FF'; g.font = '700 26px monospace'; if (k === 'lcd') { g.fillText('Hello, PINWAVE!', 14, 50); g.fillText('ESP32 Lab 0123', 14, 90); } else if (k === 'tft') { var gr = g.createLinearGradient(0, 0, 256, 128); gr.addColorStop(0, '#FF5D8F'); gr.addColorStop(.5, '#7C5CFF'); gr.addColorStop(1, '#2DA8FF'); g.fillStyle = gr; g.fillRect(8, 8, 240, 112); g.fillStyle = '#fff'; g.fillText('PINWAVE', 60, 74); } else { g.fillText('PINWAVE', 14, 44); g.font = '600 22px monospace'; g.fillText('T=24.3C H=62%', 14, 84); } return _dt[k] = new T.CanvasTexture(c); }
  function mHCSR04() { var g = mPCB({ w: 45, d: 20, color: 0x2F73D9, pins: 4, chip: false }); [-12, 12].forEach(function (x) { var t = cyl(8, 8, 12, 0, 28, METAL()); t.rotation.x = Math.PI / 2; t.position.set(x, 8, -3); g.add(t); var m = cyl(6, 6, .6, 0, 28, mat(0x14181D, .7)); m.rotation.x = Math.PI / 2; m.position.set(x, 8, -9.2); g.add(m); var m2 = cyl(2, 2, .7, 0, 20, mat(0x2B2F38, .5)); m2.rotation.x = Math.PI / 2; m2.position.set(x, 8, -9.3); g.add(m2); }); return g; }
  function mDHT(p) { var g = grp(), c = p.color || 0x2F73D9; g.add(put(box(15, 20, 7.5, c, mat(c, .45)), 0, 12, 0)); for (var i = 0; i < 6; i++) for (var j = 0; j < 5; j++) g.add(put(box(1.4, .6, 1.4, 0x0B1A33), -4.2 + j * 2.1, 14 + (i - 2.5) * 2.4, 3.8)); [-3.8, -1.27, 1.27, 3.8].forEach(function (x) { g.add(leg(x, 0, 0, 2.5)); }); return g; }
  function mPIR() { var g = mPCB({ w: 32, d: 24, color: 0x2B8A5B, pins: 3, chip: false }); var d = new T.Mesh(new T.SphereGeometry(11, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xF3F0E6, .45)); d.position.y = 3.2; g.add(d); return g; }
  function mBoard(p) {
    var g = grp(), w = p.w, d = p.d, c = p.color; var pcb = box(w, 1.6, d, c, mat(c, .45)); pcb.position.y = .8; g.add(pcb);
    var rows = p.rows || 2; for (var r = 0; r < rows; r++) { var z = (r ? 1 : -1) * (d / 2 - 1.6); var n = Math.floor((w - 6) / 2.54); for (var i = 0; i < n; i++) { var x = (i - (n - 1) / 2) * 2.54; g.add(put(box(2.2, 2.4, 2.2, 0x14181D), x, 2.8, z)); g.add(put(box(.6, 5, .6, 0xE4B64A, GOLD()), x, 3.5, z)); } }
    if (p.usb !== false) { var u = box(8, 3.2, 7, 0xC9D2DC, METAL()); u.position.set(-w / 2 + 3, 3.2, 0); g.add(u); }
    var mod = box(Math.min(18, w * .4), 3, Math.min(14, d * .6), 0x20262E, mat(0x20262E, .45)); mod.position.set(w * .12, 3.1, 0); g.add(mod);
    var ant = box(Math.min(18, w * .4), .5, 5, 0xE8EEF3, mat(0xE8EEF3, .5)); ant.position.set(w * .12, 4.9, -d / 2 + 3.6); if (p.ant !== false) g.add(ant);
    var lt = txt(p.label || '', 256, 64, null, '#C7D0DA', 22); var lb = new T.Mesh(new T.PlaneGeometry(Math.min(18, w * .4), 4), new T.MeshBasicMaterial({ map: lt, transparent: true })); lb.rotation.x = -Math.PI / 2; lb.position.set(w * .12, 4.65, 0); g.add(lb);
    return g;
  }
  function mPi(p) { var g = grp(); var pcb = box(85, 1.6, 56, 0x2B8A5B, mat(0x2B8A5B, .45)); pcb.position.y = .8; g.add(pcb); g.add(put(box(14, 2.2, 14, 0xC9D2DC, METAL()), 12, 2.7, -4)); g.add(put(box(51, 5.4, 5, 0x14181D), 0, 3.7, -25)); [-1, 1].forEach(function (s) { g.add(put(box(17, 14, 16, 0xC9D2DC, METAL()), 33, 8.3, s * 18)); }); g.add(put(box(21, 13, 15.5, 0xC9D2DC, METAL()), 33, 8.3, 0)); g.add(put(box(16, 6, 14, 0xC9D2DC, METAL()), -34, 4.5, -10)); g.add(put(box(14, 5, 15, 0x2F73D9, mat(0x2F73D9, .4)), -34, 4.5, 12)); var gp = box(51, 5.4, 5, 0x14181D); gp.position.set(0, 3.7, 24); g.add(gp); return g; }
  function mBreadboard(p) { var g = grp(); g.add(put(box(65, 8.5, 28, 0xF3F0E6, mat(0xF3F0E6, .55)), 0, 4.2, 0)); g.add(put(box(65, .4, 2, 0xE5484D), 0, 8.5, -11)); g.add(put(box(65, .4, 2, 0x2F73D9), 0, 8.5, -8.6)); for (var i = 0; i < 20; i++) for (var j = 0; j < 5; j++) { g.add(put(box(1.2, .3, 1.2, 0x2B2F38), -28 + i * 2.7, 8.6, -2 + j * 2.54)); g.add(put(box(1.2, .3, 1.2, 0x2B2F38), -28 + i * 2.7, 8.6, 5.5 + j * 2.54 - 5)); } return g; }
  function mJumper(p) { var g = grp(); var w = new T.Mesh(new T.TorusGeometry(10, .9, 10, 30, Math.PI), mat(p.color || 0xE5484D, .5)); w.position.y = 2; g.add(w); [-1, 1].forEach(function (s) { g.add(put(box(2.5, 7, 2.5, 0x14181D), s * 10, 3.5, 0)); g.add(put(box(.6, 5, .6, 0xE4B64A, GOLD()), s * 10, -1, 0)); }); return g; }
  function mHeader(n) { var g = grp(); n = Math.min(n || 8, 20); for (var i = 0; i < n; i++) { g.add(put(box(2.4, 2.5, 2.4, 0x14181D), (i - (n - 1) / 2) * 2.54, 1.25, 0)); g.add(put(box(.64, 11, .64, 0xE4B64A, GOLD()), (i - (n - 1) / 2) * 2.54, 3, 0)); } return g; }
  function mTerminal(n) { var g = grp(); n = n || 2; g.add(put(box(n * 5, 10, 8, 0x2B8A5B, mat(0x2B8A5B, .5)), 0, 5, 0)); for (var i = 0; i < n; i++) { g.add(put(cyl(1.8, 1.8, .8, 0, 20, METAL()), (i - (n - 1) / 2) * 5, 10.2, 0)); } return g; }
  function mCam() { var g = mPCB({ w: 25, d: 24, color: 0x2B8A5B, pins: 0, chip: false, header: false }); g.add(put(box(8, 5, 8, 0x14181D), 0, 5, 0)); var l = cyl(3, 3, 2, 0, 24, mat(0x0B1220, .1)); l.position.set(0, 8.4, 0); g.add(l); var l2 = cyl(1.4, 1.4, .5, 0, 20, mat(0x2B4B8C, .15)); l2.position.set(0, 9.5, 0); g.add(l2); return g; }
  function mSensorProbe() { var g = grp(); var s = cyl(3, 3, 30, 0, 24, METAL()); s.rotation.z = Math.PI / 2; s.position.set(10, 3, 0); g.add(s); g.add(put(cyl(4.2, 4.2, 12, 0, 24, mat(0x14181D, .5)), -8, 4.2, 0)); g.children[g.children.length - 1].rotation.z = Math.PI / 2; var cb = cyl(1, 1, 24, 0, 8, mat(0x14181D)); cb.rotation.z = Math.PI / 2; cb.position.set(-26, 4.2, 0); g.add(cb); return g; }
  function mFuse() { var g = grp(); var gl = cyl(2.5, 2.5, 20, 0, 20, mat(0xCFE8F3, .1)); gl.material.transparent = true; gl.material.opacity = .6; gl.rotation.z = Math.PI / 2; gl.position.y = 2.5; g.add(gl); [-1, 1].forEach(function (s) { var c = cyl(2.6, 2.6, 4, 0, 20, METAL()); c.rotation.z = Math.PI / 2; c.position.set(s * 8, 2.5, 0); g.add(c); }); var w = cyl(.2, .2, 16, 0, 6, mat(0xC4793A, .4, .3)); w.rotation.z = Math.PI / 2; w.position.y = 2.5; g.add(w); return g; }
  function mCrystal() { var g = grp(); var c = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 10, 20), METAL()); c.rotation.z = Math.PI / 2; c.position.y = 2.5; c.scale.set(1, 1, .8); g.add(c); g.add(leg(-2.5, 0, 0, 2.5)); g.add(leg(2.5, 0, 0, 2.5)); return g; }
  function mBridge() { var g = grp(); g.add(put(box(11, 4, 11, 0x1E2A38), 0, 2, 0)); [-4, -1.3, 1.3, 4].forEach(function (x) { g.add(leg(x, 5.3, -2, 1)); }); return g; }
  function mOpto() { return mDIP({ n: 4, label: 'PC817' }); }
  function mHall() { return mTO92({}); }
  function mMotorDriver(p) { var g = mPCB({ w: p.w || 36, d: p.d || 22, color: p.color || 0x2F73D9, pins: 8, label: p.label }); g.add(put(box(14, 5, 12, 0x14181D), 4, 5, -2)); g.add(put(box(14, 1, 12, 0xC9D2DC, METAL()), 4, 8, -2)); return g; }
  function mCharger(p) { var g = mPCB({ w: 26, d: 17, color: 0x2F73D9, pins: 0, header: false, label: p.label }); g.add(put(box(7, 3, 5.5, 0xC9D2DC, METAL()), -9, 3.4, 0)); return g; }
  function mCoilMod() { var g = mPCB({ w: 34, d: 30, color: 0x2F73D9, pins: 4 }); var t = new T.Mesh(new T.TorusGeometry(8, 3, 14, 28), mat(0xD0883F, .4, .3)); t.rotation.x = Math.PI / 2; t.position.y = 5; g.add(t); return g; }
  function mAntennaModule(p) { var g = mPCB({ w: 36, d: 24, color: p.color || 0x1F2A36, pins: 8, label: p.label }); var a = cyl(1.4, 1.4, 22, 0, 12, mat(0x14181D)); a.position.set(14, 12, -8); g.add(a); var t = cyl(2, 2, 8, 0, 12, mat(0xD3DBE4, .38, .32)); t.position.set(14, 3, -8); g.add(t); return g; }
  function mRFID() { var g = mPCB({ w: 58, d: 40, color: 0x2F73D9, pins: 8, label: 'RC522' }); g.add(put(box(46, .5, 28, 0x3B5BA8, mat(0x3B5BA8, .6)), 0, 3, 0)); return g; }
  function mLEDBar(n, p) { var g = grp(); n = n || 8; g.add(put(box(n * 4.5, 1.6, 6, 0x14181D), 0, .8, 0)); for (var i = 0; i < n; i++) { var s = new T.Mesh(new T.SphereGeometry(1.7, 14, 10), mat(p.c || 0xFFFFFF, .3)); s.material.emissive = new T.Color(p.c || 0xFFFFFF); s.material.emissiveIntensity = .5; s.position.set((i - (n - 1) / 2) * 4.5, 2.6, 0); g.add(s); } return g; }
  function mRing(n) { var g = grp(); var r = new T.Mesh(new T.TorusGeometry(15, 3, 6, 40), mat(0x14181D, .6)); r.rotation.x = Math.PI / 2; r.position.y = 1.5; g.add(r); for (var i = 0; i < (n || 12); i++) { var a = i * 6.283 / (n || 12); var s = box(3.2, 1.2, 3.2, 0xF3F0E6); s.position.set(Math.cos(a) * 15, 3.4, Math.sin(a) * 15); g.add(s); var d = new T.Mesh(new T.SphereGeometry(1, 10, 8), mat([0xE5484D, 0x22C55E, 0x3B82F6][i % 3], .3)); d.material.emissive = new T.Color([0xE5484D, 0x22C55E, 0x3B82F6][i % 3]); d.material.emissiveIntensity = .6; d.position.set(Math.cos(a) * 15, 4.2, Math.sin(a) * 15); g.add(d); } return g; }
  function mMeter() { var g = grp(); g.add(put(box(40, 70, 18, 0xF0B429, mat(0xF0B429, .4)), 0, 35, 0)); g.add(put(box(32, 18, 1, 0x7FA06A), 0, 55, 9.2)); var kn = cyl(11, 11, 3, 0, 32, mat(0x20262E)); kn.rotation.x = Math.PI / 2; kn.position.set(0, 28, 9.5); g.add(kn); g.add(put(box(2, 8, 1, 0xE5484D), 0, 31, 11.3)); g.scale.setScalar(.38); return g; }

  /* ---------- 名稱 → 模型 ---------- */
  var COLORS = { 紅: 0xE5484D, 綠: 0x22C55E, 黃: 0xF2C14B, 藍: 0x3B82F6, 白: 0xF3F0E6, 橘: 0xF08A24, 紫: 0x8B5CF6, 黑: 0x20262E };
  function colorIn(z) { var m = /(紅|綠|黃|藍|白|橘|紫|黑)/.exec(z); return m ? COLORS[m[1]] : null; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  var PCBC = [0x2F73D9, 0x2B8A5B, 0x1F2A36, 0xC0392B, 0x7C5CFF, 0x14181D, 0x0E7C86, 0xD35400];
  function mBoardReal(it, c, label) {
    var vw = it.vw, vh = it.vh, tall = vh >= vw, S = 58 / Math.max(vw, vh), m = 7, pw = (vw - 2 * m) * S, ph = (vh - 2 * m) * S, g = grp();
    var L = tall ? ph : pw, D = tall ? pw : ph;
    var map = function (x, y) { var u = (x - vw / 2) * S, v = (y - vh / 2) * S; return tall ? [v, u] : [u, v]; };
    var pcb = box(L, 1.6, D, c, mat(c, .45)); pcb.position.y = .8; g.add(pcb);
    it.pp.forEach(function (q) { var a = map(q[0], q[1]); g.add(put(box(2.1, 2.2, 2.1, 0x14181D), a[0], 2.7, a[1])); g.add(put(box(.6, 4.4, .6, 0xE4B64A, GOLD()), a[0], 3.2, a[1])); });
    var hasUsb = !/Raspberry|ESP-01|ESP-12|ESP-07|ATtiny|Digispark/i.test(label);
    if (hasUsb) { var ub = map(vw / 2, vh - m + 1); var u = tall ? box(7, 3.2, 8.5, 0xC9D2DC, METAL()) : box(8.5, 3.2, 7, 0xC9D2DC, METAL()); u.position.set(tall ? L / 2 - 3 : ub[0], 3.2, tall ? ub[1] : D / 2 - 3); g.add(u); }
    var ml = Math.min(tall ? L * .38 : L * .42, 20), md = Math.min(D * .66, 15);
    var mod = box(tall ? ml : md, 3, tall ? md : ml, 0x20262E, mat(0x20262E, .45)); mod.position.set(tall ? -L / 2 + ml / 2 + 3 : 0, 3.1, tall ? 0 : -D / 2 + ml / 2 + 3); g.add(mod);
    var lt = txt(label, 256, 64, null, '#C7D0DA', 22), lb = new T.Mesh(new T.PlaneGeometry(tall ? ml : md, 4), new T.MeshBasicMaterial({ map: lt, transparent: true })); lb.rotation.x = -Math.PI / 2; if (tall) lb.rotation.z = Math.PI / 2; lb.position.set(mod.position.x, 4.65, mod.position.z); g.add(lb);
    return g;
  }
  /* ===== 細節強化：印字、標線、焊點、SMD 小零件 ===== */
  function flat(s, w, h, pw, ph, fg, size, bg) { var m = new T.Mesh(new T.PlaneGeometry(pw, ph), new T.MeshBasicMaterial({ map: txt(s, w, h, bg || null, fg || '#fff', size || 26), transparent: true })); m.rotation.x = -Math.PI / 2; return m; }
  function solder(x, y, z, r) { var s = new T.Mesh(new T.SphereGeometry(r || .45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xC9D2DC, .3, .7)); s.position.set(x, y, z); return s; }
  function smdR(w, h, d, x, y, z, ry) { var gg = grp(); gg.add(box(w, h, d, 0x14181D, mat(0x14181D, .6))); [-1, 1].forEach(function (s) { var e = box(w * .2, h * 1.05, d * 1.02, 0xC9D2DC, METAL()); e.position.x = s * w * .4; gg.add(e); }); gg.position.set(x, y, z); gg.rotation.y = ry || 0; return gg; }
  function smdC(w, h, d, x, y, z, ry) { var gg = grp(); gg.add(box(w, h, d, 0xB38B56, mat(0xB38B56, .55))); [-1, 1].forEach(function (s) { var e = box(w * .2, h * 1.05, d * 1.02, 0xC9D2DC, METAL()); e.position.x = s * w * .4; gg.add(e); }); gg.position.set(x, y, z); gg.rotation.y = ry || 0; return gg; }
  function smdLed(x, y, z, col) { var l = box(2, .7, 1.2, col, mat(col, .3)); l.material.emissive = new T.Color(col); l.material.emissiveIntensity = .55; l.position.set(x, y, z); return l; }
  function tactSmall(x, y, z, cap) { var gg = grp(); gg.add(put(box(4, 1.5, 4, 0xC9D2DC, METAL()), 0, .75, 0)); gg.add(put(cyl(1.15, 1.15, .8, 0, 18, mat(cap || 0x20262E, .45)), 0, 1.7, 0)); [-1, 1].forEach(function (s) { gg.add(put(box(.8, .4, 1.4, 0xC9D2DC, METAL()), s * 2.1, .2, 1)); gg.add(put(box(.8, .4, 1.4, 0xC9D2DC, METAL()), s * 2.1, .2, -1)); }); gg.position.set(x, y, z); return gg; }
  function silkFrame(g, L, D, y) { var c = 0xE8EEF3, t = .3, mk = function (w, d, x, z) { var b = box(w, .08, d, c, mat(c, .8)); b.position.set(x, y, z); g.add(b); }; mk(L - 1.2, t, 0, D / 2 - .6); mk(L - 1.2, t, 0, -D / 2 + .6); mk(t, D - 1.2, L / 2 - .6, 0); mk(t, D - 1.2, -L / 2 + .6, 0); }
  function antennaTex() { var c = document.createElement('canvas'); c.width = 256; c.height = 96; var x = c.getContext('2d'); x.strokeStyle = '#E4B64A'; x.lineWidth = 7; x.lineJoin = 'round'; x.beginPath(); x.moveTo(8, 80); x.lineTo(8, 16); for (var i = 0; i < 7; i++) { var px = 8 + (i + 1) * 34; x.lineTo(px - 17, i % 2 ? 16 : 16); x.lineTo(px - 17, 78); x.lineTo(px, 78); x.lineTo(px, 16); } x.stroke(); return new T.CanvasTexture(c); }
  /* 把貼片小零件、按鈕、LED、穩壓、晶片、絲印外框加到板子上；L 沿長軸、D 為寬；tall=true 時 USB 在 +x，否則在 +z */
  function decorBoard(g, L, D, tall, o) {
    o = o || {};
    var y = 1.65, put2 = function (obj, a, b, yy) { if (tall) obj.position.set(a, yy == null ? y : yy, b); else obj.position.set(b, yy == null ? y : yy, a); g.add(obj); return obj; };
    var E = L / 2;
    if (o.silk !== false) silkFrame(g, L, D, y);
    var hasUsb = o.usb !== false;
    var span = Math.min(D / 2 - 5, 9);
    if (hasUsb) {
      var rot = function (ob) { if (!tall) ob.rotation.y = Math.PI / 2; return ob; };
      var bt = tactSmall(0, 0, 0, 0x20262E); bt.position.y = 0; var b1 = put2(bt, E - 7, -span, y);
      var bt2 = tactSmall(0, 0, 0, 0x20262E); put2(bt2, E - 7, span, y);
      var l1 = smdLed(0, 0, 0, 0xE5484D); put2(l1, E - 12, -span + 1.5, y + .35); put2(smdLed(0, 0, 0, 0x3B82F6), E - 12, span - 1.5, y + .35);
      var reg = box(3.2, 1.1, 3.4, 0x14181D, mat(0x14181D, .6)); put2(reg, E - 17, -span + 1, y + .55); var tab = box(2.2, .5, 1.6, 0xC9D2DC, METAL()); put2(tab, E - 17, -span + 1 + 2.1, y + .5);
      var uart = box(4.4, 1, 4.4, 0x14181D, mat(0x14181D, .55)); put2(uart, E - 17, span - 1, y + .5);
      var cnt = 0; for (var i = 0; i < 6; i++) { var cc = i % 2 ? smdC(2, .9, 1.2, 0, 0, 0, tall ? 0 : Math.PI / 2) : smdR(2, .5, 1.2, 0, 0, 0, tall ? 0 : Math.PI / 2); put2(cc, E - 21 + (i % 3) * 2.8, (i < 3 ? -1 : 1) * (span - 3.4), y + .45); }
      var fl = flat('USB', 64, 32, 4.4, 2.2, '#E8EEF3', 20); put2(fl, E - 2.2, 0, y + .02); if (!tall) fl.rotation.z = Math.PI / 2; else fl.rotation.z = 0;
      var fb = flat('BOOT', 96, 32, 4.4, 1.5, '#E8EEF3', 20), fe = flat('EN', 64, 32, 3, 1.5, '#E8EEF3', 20); put2(fb, E - 10.2, -span, y + .02); put2(fe, E - 10.2, span, y + .02); if (!tall) { fb.rotation.z = fe.rotation.z = Math.PI / 2; }
    }
    return g;
  }
  function shieldCan(g, x, z, w, d, label, tall, withAnt, L, D) {
    var sh = box(w, 2.6, d, 0xD8DEE5, mat(0xD8DEE5, .28, .75)); sh.position.set(x, 2.95, z); g.add(sh);
    var ln = [.3, -.3]; ln.forEach(function (k) { var rd = box(w * .96, .1, .18, 0xAEB7C1, METAL()); rd.position.set(x, 4.28, z + k * d * .45); g.add(rd); });
    var t = flat(label, 256, 64, Math.min(w, d) * (tall ? 1.1 : .9) * 1.1, 4, '#3A4655', 24); t.position.set(x, 4.3, z); if (tall) t.rotation.z = Math.PI / 2; g.add(t);
    if (withAnt) { var ps = tall ? [-L / 2 + 1.5, 0] : [0, -D / 2 + 1.5]; }
    return sh;
  }
  function addAntenna(g, L, D, tall, size) { var aw = Math.min(D - 3, 14), ah = 5.2; var p = new T.Mesh(new T.PlaneGeometry(tall ? ah * 1.6 : aw, tall ? aw : ah * 1.6), new T.MeshBasicMaterial({ map: antennaTex(), transparent: true })); p.rotation.x = -Math.PI / 2; if (tall) p.rotation.z = Math.PI / 2; p.position.set(tall ? -L / 2 + 4 : 0, 1.66, tall ? 0 : -D / 2 + 4); g.add(p); }
  function mBoardReal(it, c, label) {
    var vw = it.vw, vh = it.vh, tall = vh >= vw, S = 58 / Math.max(vw, vh), m = 7, pw = (vw - 2 * m) * S, ph = (vh - 2 * m) * S, g = grp();
    var L = tall ? ph : pw, D = tall ? pw : ph;
    var map = function (x, y) { var u = (x - vw / 2) * S, v = (y - vh / 2) * S; return tall ? [v, u] : [u, v]; };
    var pcb = box(L, 1.6, D, c, mat(c, .45)); pcb.position.y = .8; g.add(pcb);
    var edge = box(L + .05, .25, D + .05, 0xE9BE55, mat(0xE9BE55, .5, .3)); edge.position.y = .12; g.add(edge);
    var strips = {}; it.pp.forEach(function (q) { var a = map(q[0], q[1]); var k = tall ? Math.round(a[1] * 2) : Math.round(a[0] * 2); });
    it.pp.forEach(function (q) { var a = map(q[0], q[1]); g.add(put(box(2.3, 2.2, 2.3, 0x14181D), a[0], 2.7, a[1])); var pin = box(.62, 4.6, .62, 0xE4B64A, GOLD()); pin.position.set(a[0], 3.35, a[1]); g.add(pin); g.add(solder(a[0], 1.65, a[1], .55)); });
    var hasUsb = !/Raspberry|ESP-01|ESP-12|ESP-07|ATtiny|Digispark/i.test(label);
    if (hasUsb) { var ub = map(vw / 2, vh - m + 1); var u = tall ? box(7, 3.2, 8.5, 0xC9D2DC, METAL()) : box(8.5, 3.2, 7, 0xC9D2DC, METAL()); u.position.set(tall ? L / 2 - 3 : ub[0], 3.2, tall ? ub[1] : D / 2 - 3); g.add(u); var ui = tall ? box(.3, 1.2, 5.6, 0x0B121C) : box(5.6, 1.2, .3, 0x0B121C); ui.position.set(tall ? L / 2 + 1.2 : ub[0], 3.2, tall ? ub[1] : D / 2 + 0.5); g.add(ui); }
    var ml = Math.min(tall ? L * .38 : L * .42, 20), md = Math.min(D * .66, 15);
    var wifi = /ESP|XIAO|Wemos|NodeMCU|WROOM|CAM|Pico W|S3|C3|C6/i.test(label);
    if (wifi && hasUsb) {
      var cx = tall ? -L / 2 + ml / 2 + 9 : 0, cz = tall ? 0 : -D / 2 + ml / 2 + 9; var sw = tall ? ml : md, sd = tall ? md : ml;
      shieldCan(g, cx, cz, sw, sd, label.replace(/^ESP32-?/i, 'ESP32\n').slice(0, 20), tall, true, L, D); addAntenna(g, L, D, tall);
      decorBoard(g, L, D, tall, {});
    } else {
      var mod = box(tall ? ml : md, 3, tall ? md : ml, 0x20262E, mat(0x20262E, .45)); mod.position.set(tall ? -L / 2 + ml / 2 + 3 : 0, 3.1, tall ? 0 : -D / 2 + ml / 2 + 3); g.add(mod);
      var lt = txt(label, 256, 64, null, '#C7D0DA', 22), lb = new T.Mesh(new T.PlaneGeometry(tall ? ml : md, 4), new T.MeshBasicMaterial({ map: lt, transparent: true })); lb.rotation.x = -Math.PI / 2; if (tall) lb.rotation.z = Math.PI / 2; lb.position.set(mod.position.x, 4.65, mod.position.z); g.add(lb);
      if (hasUsb) decorBoard(g, L, D, tall, {}); else silkFrame(g, L, D, 1.65);
    }
    var nm = flat(label.slice(0, 18), 256, 40, tall ? 22 : Math.min(26, L * .8), 3.2, '#E8EEF3', 20); nm.position.set(tall ? 0 : 0, 1.67, tall ? 0 : D * .12); if (tall) { nm.rotation.z = Math.PI / 2; nm.position.set(L * .08, 1.67, D * .2); } g.add(nm);
    return g;
  }
  function mBoard(p) {
    var g = grp(), w = p.w, d = p.d, c = p.color; var pcb = box(w, 1.6, d, c, mat(c, .45)); pcb.position.y = .8; g.add(pcb);
    var edge = box(w + .05, .25, d + .05, 0xE9BE55, mat(0xE9BE55, .5, .3)); edge.position.y = .12; g.add(edge);
    var rows = p.rows || 2; for (var r = 0; r < rows; r++) { var z = (r ? 1 : -1) * (d / 2 - 1.6); var n = Math.floor((w - 6) / 2.54); for (var i = 0; i < n; i++) { var x = (i - (n - 1) / 2) * 2.54; g.add(put(box(2.3, 2.4, 2.3, 0x14181D), x, 2.8, z)); g.add(put(box(.62, 5, .62, 0xE4B64A, GOLD()), x, 3.5, z)); g.add(solder(x, 1.65, z, .5)); } }
    var uu = null; if (p.usb !== false) { var u = box(8, 3.2, 7, 0xC9D2DC, METAL()); u.position.set(-w / 2 + 3, 3.2, 0); g.add(u); }
    var ml = Math.min(18, w * .4), md = Math.min(14, d * .6);
    if (p.ant !== false) { shieldCan(g, w * .12, 0, ml, md, (p.label || '').slice(0, 14), false, false, w, d); var ant = box(ml, .3, 5, 0x0B121C); ant.position.set(w * .12, 1.7, -d / 2 + 3.4); g.add(ant); }
    else { var mod = box(ml, 2.6, md, 0x20262E, mat(0x20262E, .45)); mod.position.set(w * .12, 2.9, 0); g.add(mod); var lt = txt(p.label || '', 256, 64, null, '#C7D0DA', 22), lb = new T.Mesh(new T.PlaneGeometry(ml, 4), new T.MeshBasicMaterial({ map: lt, transparent: true })); lb.rotation.x = -Math.PI / 2; lb.position.set(w * .12, 4.25, 0); g.add(lb); }
    silkFrame(g, w, d, 1.65);
    [-1, 1].forEach(function (s) { g.add(put(smdLed(0, 0, 0, s < 0 ? 0xE5484D : 0x3B82F6), -w / 2 + 12, 1.95, s * 4)); g.add(put(tactSmall(0, 0, 0), -w / 2 + 8, 1.65, s * 7.5)); });
    g.add(put(smdR(2, .5, 1.2, 0, 0, 0), -w / 2 + 14, 1.9, 0)); g.add(put(smdC(2, .9, 1.2, 0, 0, 0), -w / 2 + 16.5, 1.95, 0)); g.add(put(smdC(2, .9, 1.2, 0, 0, 0), -w / 2 + 19, 1.95, 3));
    return g;
  }
  function mPCB(p) {
    var g = grp(), w = p.w || 30, d = p.d || 20, c = p.color || 0x2F73D9, pins = p.pins || 4;
    var pcb = box(w, 1.6, d, c, mat(c, .42)); pcb.position.y = 1.6; g.add(pcb);
    var m2 = new T.Color(c).multiplyScalar(1.15); var trc = box(w - 1.2, .06, .2, 0xE9D9A6, mat(0xE9D9A6, .7)); trc.position.set(0, 2.43, d / 2 - 1); g.add(trc);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var h = cyl(1.1, 1.1, 1.7, 0, 16, mat(0xE0BE66, .4, .35)); h.position.set(q[0] * (w / 2 - 2), 1.6, q[1] * (d / 2 - 2)); g.add(h); var h2 = cyl(.6, .6, 1.8, 0, 12, mat(0x0B121C)); h2.position.copy(h.position); g.add(h2); });
    if (p.header !== false) { var hn = Math.min(pins, Math.floor((w - 4) / 2.54)); g.add(put(box(hn * 2.54, 2.4, 2.4, 0x14181D), 0, 3.6, d / 2 - 2)); for (var i = 0; i < hn; i++) { var x = (i - (hn - 1) / 2) * 2.54; g.add(put(box(.62, 9, .62, 0xE4B64A, GOLD()), x, 3.2, d / 2 - 2)); g.add(solder(x, 2.45, d / 2 - 2, .5)); } }
    if (p.chip !== false) { var ch = box(Math.min(10, w * .32), 1.6, Math.min(8, d * .28), 0x14181D, mat(0x14181D, .6)); ch.position.set(-w * .12, 3.4, -d * .1); g.add(ch); var cw = Math.min(10, w * .32), cd = Math.min(8, d * .28); for (var k = 0; k < 6; k++) { [-1, 1].forEach(function (s) { var lg = box(.5, .3, 1, 0xC9D2DC, METAL()); lg.position.set(-w * .12 + (k - 2.5) * (cw / 7), 2.7, -d * .1 + s * (cd / 2 + .3)); g.add(lg); }); } var dot = cyl(.4, .4, .1, 0, 10, mat(0x3A4350)); dot.position.set(-w * .12 - cw / 2 + 1, 4.25, -d * .1 - cd / 2 + 1); g.add(dot); }
    for (var k2 = 0; k2 < 4; k2++) { var cc = k2 % 2 ? smdC(2.4, 1.1, 1.3, w * .22 + (k2 % 2) * 3.2, 2.9, -d * .18 + Math.floor(k2 / 2) * 2.6) : smdR(2.4, .7, 1.3, w * .22 + (k2 % 2) * 3.2, 2.7, -d * .18 + Math.floor(k2 / 2) * 2.6); g.add(cc); }
    var led = box(1.4, .8, 1, 0x38D977, mat(0x38D977, .3)); led.material.emissive = new T.Color(0x38D977); led.material.emissiveIntensity = .5; led.position.set(w * .3, 2.8, d * .15); g.add(led);
    if (p.label) { var tx = txt(p.label, 256, 96, null, '#FFFFFF', 26); var lb = new T.Mesh(new T.PlaneGeometry(w * .8, w * .8 * 96 / 256 > d * .4 ? d * .4 : w * .8 * 96 / 256), new T.MeshBasicMaterial({ map: tx, transparent: true })); lb.rotation.x = -Math.PI / 2; lb.position.set(0, 2.45, d * .2); g.add(lb); }
    return g;
  }
  function mResistor(p) {
    var g = grp(), b = bandsOf(p.ohms || 1000), tan = 0xE2C48F;
    var prof = [new T.Vector2(0, -3.4), new T.Vector2(1.0, -3.3), new T.Vector2(1.45, -2.9), new T.Vector2(1.18, -1.9), new T.Vector2(1.18, 1.9), new T.Vector2(1.45, 2.9), new T.Vector2(1.0, 3.3), new T.Vector2(0, 3.4)];
    var body = new T.Mesh(new T.LatheGeometry(prof, 36), mat(tan, .6)); body.rotation.z = Math.PI / 2; body.position.y = 2.2; g.add(body);
    var xs = [-1.9, -.85, .2, 2.15], cs = [b[0], b[1], b[2], 'gold'];
    cs.forEach(function (c, i) { var col = c === 'gold' ? 0xD9A441 : c === 'silver' ? 0xC0C6CC : CODE[c]; var rr = Math.abs(xs[i]) > 2 ? 1.28 : 1.2; var r = cyl(rr + .04, rr + .04, .6, 0, 32, mat(col, .38)); r.rotation.z = Math.PI / 2; r.position.set(xs[i], 2.2, 0); g.add(r); });
    [-1, 1].forEach(function (s) { var cap = cyl(.3, .3, 3.6, 0, 8, METAL()); cap.rotation.z = Math.PI / 2; cap.position.set(s * 5.2, 2.2, 0); g.add(cap); var el = new T.Mesh(new T.TorusGeometry(.9, .22, 8, 14, Math.PI / 2), METAL()); el.position.set(s * 7, 1.3, 0); el.rotation.z = s > 0 ? 0 : Math.PI / 2; g.add(el); g.add(leg(s * 7.9, 0, 0, 1.4, .22)); });
    return g;
  }
  function mPowerRes() { var g = grp(); var body = box(11, 4.5, 4.5, 0xF2EFE6, mat(0xF2EFE6, .7)); body.position.set(0, 2.4, 0); g.add(body); [-1, 1].forEach(function (s) { var cp = box(1.2, 4.7, 4.7, 0xC9D2DC, METAL()); cp.position.set(s * 5.3, 2.4, 0); g.add(cp); var l = cyl(.3, .3, 5, 0, 8, METAL()); l.rotation.z = Math.PI / 2; l.position.set(s * 8.2, 2.4, 0); g.add(l); g.add(leg(s * 10.4, 0, 0, 2.4, .3)); }); var t = flat('5W 10Ω', 128, 48, 8, 2.6, '#222', 28); t.position.set(0, 4.66, 0); g.add(t); var t2 = flat('5W 10Ω', 128, 48, 8, 2.6, '#222', 28); t2.rotation.x = 0; t2.position.set(0, 2.4, 2.27); g.add(t2); return g; }
  function mSIP(n) { var g = grp(); n = n || 9; var w = n * 2.54; g.add(put(box(w, 4.5, 2, 0x1E2A38, mat(0x1E2A38, .55)), 0, 5, 0)); var t = flat('4K7  472', 192, 48, w * .8, 2.4, '#C7D0DA', 24); t.rotation.x = 0; t.position.set(0, 5, 1.02); g.add(t); var dot = cyl(.35, .35, .1, 0, 10, mat(0xE8EEF3)); dot.rotation.x = Math.PI / 2; dot.position.set(-w / 2 + 1.2, 6.7, 1.03); g.add(dot); for (var i = 0; i < n; i++) g.add(leg((i - (n - 1) / 2) * 2.54, 0, 0, 3, .3)); return g; }
  function mCapEl(p) {
    var g = grp(), c = p.color || 0x1F3B73, r = p.r || 4, h = p.h || 10;
    g.add(put(cyl(r, r, h, c, 40, mat(c, .4, .1)), 0, h / 2, 0));
    var s = cyl(r + .04, r + .04, h * .86, 0, 8, mat(0xC9D2DC, .5, .3)); s.geometry = new T.CylinderGeometry(r + .05, r + .05, h * .86, 12, 1, false, 0, Math.PI * .5); s.position.y = h / 2; s.rotation.y = Math.PI * .1; g.add(s);
    for (var k = 0; k < 4; k++) { var mn = flat('−', 32, 32, 1.4, 1.4, '#1F3B73', 28); mn.rotation.x = 0; mn.rotation.y = Math.PI * .1 + Math.PI * .25; mn.position.set(Math.cos(Math.PI * .1 + Math.PI * .25) * (r + .08), h * (.2 + k * .2), -Math.sin(Math.PI * .1 + Math.PI * .25) * (r + .08)); mn.lookAt(mn.position.x * 2, mn.position.y, mn.position.z * 2); g.add(mn); }
    var tp = cyl(r - .25, r - .25, .25, 0, 40, mat(0xC4CCD6, .35, .5)); tp.position.y = h + .1; g.add(tp);
    [0, Math.PI / 2].forEach(function (a) { var vt = box(r * 1.5, .1, .22, 0x8892A0, mat(0x8892A0, .5, .4)); vt.position.y = h + .27; vt.rotation.y = a; g.add(vt); });
    var rb = new T.Mesh(new T.TorusGeometry(r - .1, .22, 8, 36), mat(c, .4)); rb.rotation.x = Math.PI / 2; rb.position.y = h - .35; g.add(rb);
    var bs = cyl(r + .1, r + .1, .5, 0, 40, mat(0x20262E, .6)); bs.position.y = .25; g.add(bs);
    g.add(leg(-r * .45, 0, -6, .2, .28)); g.add(leg(r * .45, 0, -4, .2, .28)); g.position.y = 6; return g;
  }
  function mCapDisc(p) { var g = grp(); var col = p.color || 0xE7B04A; var d = new T.Mesh(new T.SphereGeometry(4.2, 28, 16), mat(col, .55)); d.scale.set(1, 1, .38); d.position.y = 6.8; g.add(d); var tx = flat('104', 96, 48, 4.4, 2.2, '#4A3410', 36); tx.rotation.x = 0; tx.position.set(0, 7, 1.63); g.add(tx); var dr = new T.Mesh(new T.SphereGeometry(1.6, 14, 10), mat(col, .55)); dr.position.set(0, 2.9, 0); dr.scale.set(1, 1.2, .5); g.add(dr); g.add(leg(-1.27, 0, 0, 3.2, .25)); g.add(leg(1.27, 0, 0, 3.2, .25)); return g; }
  function mCapFilm(p) { var g = grp(); var col = p.color || 0xF2C14B; g.add(put(box(9, 8, 3.6, col, mat(col, .45)), 0, 4.8, 0)); var tp = box(9.3, .5, 3.9, col, mat(col, .5)); tp.position.set(0, 8.8, 0); g.add(tp); var tx = flat('104J 63V', 128, 64, 7.4, 3.6, '#4A3410', 28); tx.rotation.x = 0; tx.position.set(0, 4.9, 1.82); g.add(tx); var tx2 = flat('X2', 64, 32, 2, 1, '#4A3410', 20); g.add(put(box(.5, 1.3, 3.6, 0x4A3410, mat(0x4A3410)), -4.4, 2.1, 0)); g.add(leg(-3.8, 0, -1, 1.2, .25)); g.add(leg(3.8, 0, -1, 1.2, .25)); return g; }
  function mTO92(p) { var g = grp(); var half = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 5, 28, 1, false, Math.PI / 2, Math.PI), mat(0x1E2A38, .5)); half.position.set(0, 5, 0); g.add(half); var bd = box(5.2, 5, 2.6, 0x1E2A38); bd.position.set(0, 5, -1.3); g.add(bd); var tx = flat('2N2222', 128, 48, 4.4, 1.8, '#D0D8E0', 26); tx.rotation.x = 0; tx.rotation.y = Math.PI; tx.position.set(0, 5.2, -2.62); g.add(tx); [-1.27, 0, 1.27].forEach(function (x) { g.add(leg(x, 0, 0, 3.2, .26)); var st = box(.5, 1.2, .3, 0xC9D2DC, METAL()); st.position.set(x, 3.4, 0); g.add(st); }); return g; }
  function mTO220(p) { var g = grp(); g.add(put(box(10, 15, 4.4, 0x1E2A38, mat(0x1E2A38, .55)), 0, 13, 0)); var tab = box(10, 6, .8, 0xB9C4CF, mat(0xB9C4CF, .35, .6)); tab.position.set(0, 20, -2.4); g.add(tab); var hl = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 1, 20), mat(0x0B121C, .8)); hl.rotation.x = Math.PI / 2; hl.position.set(0, 21.4, -2.5); g.add(hl); var tx = flat('7805', 96, 48, 6.4, 3.6, '#D0D8E0', 40); tx.rotation.x = 0; tx.position.set(0, 12.6, 2.22); g.add(tx); var tx2 = flat('LM', 64, 32, 3, 1.5, '#D0D8E0', 22); [-2.54, 0, 2.54].forEach(function (x) { g.add(leg(x, 0, 0, 6, .4)); var wd = box(1.2, 1.4, .5, 0xC9D2DC, METAL()); wd.position.set(x, 6.4, 0); g.add(wd); }); return g; }
  function mDiode(p) { var g = grp(); var b = cyl(1.6, 1.6, 5, 0, 24, mat(0x1E2A38, .5)); b.rotation.z = Math.PI / 2; b.position.y = 2.2; g.add(b); [-1, 1].forEach(function (s) { var cp = new T.Mesh(new T.SphereGeometry(1.6, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x1E2A38, .5)); cp.rotation.z = -s * Math.PI / 2; cp.position.set(s * 2.5, 2.2, 0); g.add(cp); }); var s2 = cyl(1.68, 1.68, .8, 0, 24, mat(0xD6DEE6, .4)); s2.rotation.z = Math.PI / 2; s2.position.set(1.6, 2.2, 0); g.add(s2); var tx = flat('1N4148', 128, 40, 3.2, 1.2, '#C7D0DA', 26); tx.rotation.x = 0; tx.position.set(-.6, 2.2, 1.66); g.add(tx); [-1, 1].forEach(function (k) { var l = cyl(.2, .2, 4.6, 0, 8, METAL()); l.rotation.z = Math.PI / 2; l.position.set(k * 5.3, 2.2, 0); g.add(l); g.add(leg(k * 7.6, 0, 0, 2.2)); }); return g; }
  function mBuzzer(p) { var g = grp(); g.add(put(cyl(6, 6, 9.5, 0, 48, mat(0x14181D, .5)), 0, 4.75, 0)); var top = cyl(5.4, 5.4, .2, 0, 48, mat(0x1E242B, .6)); top.position.y = 9.55; g.add(top); g.add(put(cyl(1.2, 1.2, .3, 0, 20, mat(0x000000, .9)), 0, 9.75, 0)); var st = box(1.6, .15, .4, 0xE5484D); st.position.set(-3.8, 9.7, 0); g.add(st); var sv = box(.4, .15, 1.6, 0xE5484D); sv.position.set(-3.8, 9.7, 0); g.add(sv); var ring = new T.Mesh(new T.TorusGeometry(5.6, .12, 6, 40), mat(0x3A4350)); ring.rotation.x = Math.PI / 2; ring.position.y = 9.55; g.add(ring); var tx = flat('5V', 64, 32, 2.6, 1.2, '#C7D0DA', 22); tx.position.set(3.4, 9.7, 0); g.add(tx); g.add(leg(-3.8, 0, -6, .2, .28)); g.add(leg(3.8, 0, -4, .2, .28)); g.position.y = 6; return g; }
  function mDHT(p) { var g = grp(), c = p.color || 0x2F73D9; g.add(put(box(15, 20, 7.5, c, mat(c, .45)), 0, 12, 0)); for (var i = 0; i < 6; i++) for (var j = 0; j < 5; j++) g.add(put(cyl(.55, .55, .5, 0, 10, mat(0x0B1A33)), -4.2 + j * 2.1, 14 + (i - 2.5) * 2.4, 3.8)); g.children[g.children.length - 1].rotation.x = Math.PI / 2; var tx = flat('DHT11', 128, 40, 8, 2, '#E8EEF3', 28); tx.rotation.x = 0; tx.position.set(0, 4.5, 3.82); g.add(tx); [-3.8, -1.27, 1.27, 3.8].forEach(function (x) { g.add(leg(x, 0, 0, 2.5, .3)); }); return g; }
  function build(it, cat, isBoard) {
    var z = (it._z0 !== undefined ? it._z0 : it.z) || '', e = (it._e0 !== undefined ? it._e0 : it.e) || '';
    if (isBoard) {
      if (/樹莓派|Raspberry Pi \d|Pi \d|Pi 4|Pi 5|Pi Zero/i.test(z + e) && !/Pico/i.test(z + e)) return mPi();
      var c = /STM32|Nucleo|Blue ?Pill/i.test(z) ? 0xE8EEF3 : /UNO|Mega|Nano|Leonardo/i.test(z) ? 0x0E7C86 : /Pico|RP2040/i.test(z) ? 0x2B8A5B : /ESP32|ESP8266|NodeMCU|WROOM|S3|C3|C6/i.test(z) ? 0x14181D : /STM32|Blue ?Pill/i.test(z) ? 0x2F73D9 : PCBC[hash(z) % PCBC.length];
      var w = /Mega/i.test(z) ? 70 : /UNO/i.test(z) ? 52 : /Nano|Mini|Micro|Super|XIAO|C3|Pico/i.test(z) ? 36 : /DevKit|ESP32|NodeMCU/i.test(z) ? 54 : 44;
      var d = /Mega/i.test(z) ? 30 : /UNO/i.test(z) ? 36 : /Nano|Mini|Micro|Super|XIAO/i.test(z) ? 18 : 28;
      if (it.pp && it.pp.length && it.vw && it.vh) return mBoardReal(it, c, z.replace(/\s*[（(].*$/, '').slice(0, 22));
      return mBoard({ w: w, d: d, color: c, label: z.replace(/\s*[（(].*$/, '').slice(0, 22), ant: /ESP|XIAO|W/i.test(z) });
    }
    if (it.spec) return mResistor({ ohms: it.ohms });
    var col = colorIn(z);
    if (/^LED (紅|綠|黃|藍|白|橘|紫外線)/.test(z) || /^LED (紅|綠|黃|藍|白|橘)/.test(z)) return mLED({ color: /紫外線/.test(z) ? 0x8B5CF6 : col });
    if (/貼片 LED/.test(z)) return mSmdLed({ color: 0xE5484D });
    if (/RGB LED|雙色 LED/.test(z)) return mLED({ color: 0xFFFFFF });
    if (/WS2812 單顆|SK6812 單顆/.test(z)) return mWs();
    if (/燈環/.test(z)) return mRing(12);
    if (/燈條|LED 條|LED 長條/.test(z)) return mLEDBar(10, { c: 0x22C55E });
    if (/排阻/.test(z)) return mSIP(9);
    if (/大功率電阻/.test(z)) return mPowerRes();
    if (/電阻 1\/4W|金屬膜電阻|碳膜電阻|^電阻 /.test(z)) return mResistor({ ohms: it.ohms || 1000 });
    if (/旋轉電位器|電位器 單圈|電位器 多圈|旋鈕電位器/.test(z) && !/模組/.test(z)) return mPot({ kind: 'rot' });
    if (/可變電阻|微調/.test(z)) return mPot({ kind: 'trim' });
    if (/滑動電位器/.test(z)) return mPot({ kind: 'slide' });
    if (/陶瓷電容/.test(z)) return mCapDisc({});
    if (/大型電解電容/.test(z)) return mCapEl({ r: 6.5, h: 16, color: 0x20262E });
    if (/電解電容/.test(z)) return mCapEl({});
    if (/薄膜電容/.test(z)) return mCapFilm({});
    if (/鉭質電容/.test(z)) return mTant();
    if (/^電感/.test(z)) return mInductor();
    if (/熱敏電阻 NTC|NTC 10k 探頭/.test(z)) return mNtc();
    if (/光敏電阻/.test(z) && !/模組/.test(z)) return mNtc();
    if (/橋式整流/.test(z)) return mBridge();
    if (/二極體|1N4|1N58|1N41|SS14|TVS|稽納/.test(z) && !/發光/.test(z)) return mDiode();
    if (/MOSFET|TIP1|TIP3|IRF|IRL|7805|7812|7809|7905|LM317|LM337|LM1117|穩壓 78|穩壓 79|TIP|達靈頓|L298|L293/.test(z) && !/模組/.test(z) && cat.indexOf('二極體') === 0) return mTO220();
    if (cat.indexOf('二極體') === 0 && /電晶體|BC5|BC8|S8050|S8550|2N|2SC|2SA|A1015|C1815|PN2222|NPN|PNP/.test(z)) return mTO92();
    if (/晶體|振盪器|Crystal|晶振/.test(z)) return mCrystal();
    if (/保險絲/.test(z)) return mFuse();
    if (/光耦|PC817|4N35|6N137|TLP/.test(z)) return mOpto();
    if (cat.indexOf('常用 IC') === 0) { var n = /595|165|164|4051|4067|4017|ULN|L293|MCP3008|74HC1[0-9][0-9]/.test(z) ? 16 : /74HC|74LS|CD40|LM324|LM3914|TL074/.test(z) ? 14 : 8; var lab = z.replace(/\s.*$/, '').slice(0, 10); return mDIP({ n: n, label: lab }); }
    if (/輕觸開關/.test(z)) return mTact({ color: col || 0x2B2F38, big: /12mm/.test(z) });
    if (/街機按鈕|金屬按鈕|蘑菇頭|帶燈按鈕/.test(z)) return mArcade({ color: col || 0xE5484D });
    if (/船型|搖頭|搖臂/.test(z)) return mRocker({ color: col || 0xE5484D });
    if (/撥動|滑動開關|迷你撥動|自鎖/.test(z)) return mSwitchSlide();
    if (/伺服馬達/.test(z)) return mServo({ color: /MG996|MG90|DS/.test(z) ? 0x20262E : 0x3B82F6 });
    if (/步進馬達/.test(z)) return mStepper();
    if (/直流馬達|震動馬達|減速馬達|TT 馬達/.test(z)) return mDCMotor();
    if (/風扇/.test(z)) return mFan();
    if (/繼電器/.test(z) && !/固態/.test(z)) return mRelay({});
    if (/蜂鳴器/.test(z) && !/模組/.test(z)) return mBuzzer({});
    if (/喇叭/.test(z) && !/功放/.test(z)) return mSpeaker();
    if (/18650 鋰電池/.test(z)) return mBattery({ kind: '18650' });
    if (/AA 電池|AA ×4|電池盒/.test(z)) return mBattery({ kind: 'aa' });
    if (/CR2032|鈕扣/.test(z)) return mBattery({ kind: 'coin' });
    if (/9V 電池/.test(z)) return mBattery({ kind: '9v' });
    if (/鋰聚合物|LiPo/.test(z)) return mBattery({ kind: 'lipo' });
    if (/太陽能板/.test(z)) return mBattery({ kind: 'solar' });
    if (/18650 電池座/.test(z)) return mBattery({ kind: '18650' });
    if (/LCD ?\d{4}|LCD 1602|LCD 2004/.test(z)) return mDisplay({ kind: 'lcd', color: 0x2F73D9, w: 58, d: 30 });
    if (/OLED/.test(z)) return mDisplay({ kind: 'oled', color: 0x1F2A36, w: 30, d: 28 });
    if (/TFT|ILI9|ST77|GC9A01|ST7789/.test(z)) return mDisplay({ kind: 'tft', color: 0x14181D, w: 50, d: 40 });
    if (/麵包板|洞洞板/.test(z)) return mBreadboard();
    if (/杜邦線/.test(z)) return mJumper({ color: col || 0xE5484D });
    if (/排針|排母/.test(z)) return mHeader(+((/(\d+) 腳/.exec(z) || [])[1]) || 8);
    if (/螺絲端子/.test(z)) return mTerminal(+((/(\d) 位/.exec(z) || [])[1]) || 2);
    if (/HC-SR04|JSN-SR04|US-100|超音波/.test(z)) return mHCSR04();
    if (/DHT11|DHT22|AM2302/.test(z)) return mDHT({ color: /DHT22|AM2302/.test(z) ? 0xF3F0E6 : 0x2F73D9 });
    if (/PIR|人體感應/.test(z)) return mPIR();
    if (/相機|OV2640|OV7670|攝影機|Camera/i.test(z)) return mCam();
    if (/DS18B20 防水|探頭|熱電偶 探頭|PT100 探頭/.test(z)) return mSensorProbe();
    if (/TP4056|充電/.test(z) && cat === '電源') return mCharger({ label: 'TP4056' });
    if (/升壓|降壓|MT3608|XL6009|LM2596|AMS1117|穩壓模組/.test(z) && cat === '電源') return mCharger({ label: z.slice(0, 10) });
    if (/步進驅動|A4988|DRV8825|TB6600|L298N|驅動/.test(z)) return mMotorDriver({ label: z.slice(0, 14) });
    if (/LoRa|nRF24|藍牙|HC-05|HC-06|HM-10|ESP-01|433MHz|GPS|GSM|4G/.test(z)) return mAntennaModule({ label: z.slice(0, 16) });
    if (/RFID|NFC|PN532|MFRC/.test(z)) return mRFID();
    if (/感應線圈|無線充電線圈|電磁感應/.test(z)) return mCoilMod();
    if (/三用電表|鉤表|電壓表|電流表/.test(z)) return mMeter();
    var cc = PCBC[hash(cat + (z.slice(0, 2))) % PCBC.length];
    var cols = { 紅: 0xC0392B, 藍: 0x2F73D9, 綠: 0x2B8A5B, 黑: 0x14181D, 紫: 0x7C5CFF };
    return mPCB({ w: 36 + (hash(z) % 3) * 4, d: 22 + (hash(z + 'd') % 3) * 3, color: col && cols[(/(紅|綠|藍|黑|紫)/.exec(z) || [])[1]] || cc, pins: 4 + (hash(z + 'p') % 5), label: ((it._z0 !== undefined ? it._z0 : it.z) || '').replace(/\s*[（(].*$/, '').slice(0, 24) });
  }
  /* ---------- 渲染 ---------- */
  function fit(model) {
    var bb = new T.Box3().setFromObject(model), size = new T.Vector3(), ctr = new T.Vector3(); bb.getSize(size); bb.getCenter(ctr);
    model.position.sub(new T.Vector3(ctr.x, bb.min.y, ctr.z));
    var R = Math.max(size.x, size.z * 1.1, size.y * 1.25, 4) * .62;
    return { R: R, h: size.y, size: size };
  }
  function render(model) {
    var r = mkRen(); if (!r) return null;
    scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xFFFFFF, 0xD3DDE8, 1.8));
    var d = new T.DirectionalLight(0xFFFFFF, 2.5); d.position.set(-30, 60, 40); scene.add(d);
    var d2 = new T.DirectionalLight(0xBFD4FF, 1.1); d2.position.set(40, 20, -30); scene.add(d2);
    var f = fit(model); var wrap = new T.Group(); wrap.add(model); wrap.rotation.y = -.55; scene.add(wrap);
    var bs = new T.Box3().setFromObject(wrap), sp = new T.Sphere(); bs.getBoundingSphere(sp);
    var sh = new T.Mesh(new T.PlaneGeometry(Math.max(f.size.x, f.size.z) * 1.35 + 6, Math.max(f.size.x, f.size.z) * 1.35 + 6), new T.MeshBasicMaterial({ map: shTex(), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -.05; wrap.add(sh);

    cam = new T.PerspectiveCamera(28, W / H, .1, 4000);
    var dir = new T.Vector3(1.0, .95, 1.3).normalize(), dist = sp.radius / Math.sin(14 * Math.PI / 180) * (f.h > .7 * Math.max(f.size.x, f.size.z) ? 1.02 : .8);
    cam.position.copy(sp.center).addScaledVector(dir, dist); cam.lookAt(sp.center.x, sp.center.y - sp.radius * .08, sp.center.z);
    r.render(scene, cam);
    var url = r.domElement.toDataURL('image/png');
    scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    return url;
  }
  var Q = [], busy = false;
  function pump() {
    if (busy) return; busy = true;
    (function step() {
      var n = 0;
      while (Q.length && n < 4) { var j = Q.shift(); try { var m = build(j.it, j.cat, j.board); var u = render(m); if (u) j.cb(u); } catch (e) { /* 這個元件用 2D 圖 */ } n++; }
      if (Q.length) requestAnimationFrame(step); else busy = false;
    })();
  }
  FX.thumb = function (it, cat, cb, isBoard) { Q.push({ it: it, cat: cat || '', cb: cb, board: !!isBoard }); pump(); };
  FX.thumbOK = function () { return !!mkRen(); };
})();
/* PINWAVE：中／英介面即時翻譯。語言存在 localStorage 'esp32lab.lang'（"zh" | "en"），與其他頁共用。 */
(function () {
  var FX = window.ESPFX = window.ESPFX || {};
  var G = {"班級與作業": "Classroom", "專案": "Projects", "開發板": "Boards", "元件庫": "Parts", "許願": "Wishes", "主工作區": "Workspace", "回主工作區": "Back to workspace", "執行模擬": "Run", "停止": "Stop", "新增專案": "New project", "存檔": "Save", "分享": "Share", "編譯並執行": "Compile & run", "上傳": "Upload", "範例": "Examples", "序列埠監控": "Serial monitor", "網路": "Network", "訊號": "Signals", "虛擬瀏覽器": "Virtual browser", "腳位訊號": "Pin signals", "清除": "Clear", "元件": "Parts", " 項 · 拖到右邊工作區": " items · drag onto the workspace", "找不到，換個關鍵字試試": "Nothing found — try another keyword", "找不到？許願新元件": "Can’t find it? Wish for a new part", "背面": "Back", "USB 5V 電源": "USB 5V power", "板上按鍵": "On-board buttons", "EN　重新啟動": "EN  Restart", "BOOT　按住": "BOOT  Hold", "顏色": "Color", "長腳 A": "Long leg A", "短腳 K": "Short leg K", "狀態": "State", "阻值": "Resistance", "輸出電壓 (V)": "Output voltage (V)", "下限 (V)": "Lower limit (V)", "上限 (V)": "Upper limit (V)", "電量 (%)": "Charge (%)", "開啟樹莓派桌面（檔案／終端機／Python）": "Open the Raspberry Pi desktop (Files / Terminal / Python)", "這個元件目前只能接線，電路行為還沒支援": "This part can only be wired for now — its behavior is not simulated yet", "旋轉 90°": "Rotate 90°", "刪除": "Delete", "導線": "Wire", "一端": "End A", "另一端": "End B", "電流": "Current", "刪除導線": "Delete wire", "檢查提示": "Checks", "目前沒有問題。接錯線時，這裡會告訴你哪裡不對。": "No problems. If a wire is wrong, this panel tells you what to fix.", "接線": "Wires", " 條": "", "刪最後一條": "Delete last", "全部清除": "Clear all", "右鍵拖曳平移 · 滾輪縮放": "Right-drag to pan · wheel to zoom", "參數 v=1&x=2": "Params v=1&x=2", "/路徑": "/path", "輸入文字後按 Enter 傳送（Serial.read / readString 讀得到）": "Type text and press Enter to send (read by Serial.read / readString)", "搜尋：蜂鳴器、按鈕、oled…": "Search: buzzer, button, oled…", "選取／移動 (V)": "Select / move (V)", "接線 (W)": "Wire (W)", "橡皮擦 (E)：點到就刪除": "Eraser (E): click to delete", "旋轉 (R)": "Rotate (R)", "水平翻轉": "Flip horizontally", "把選取的開發板翻到背面，只看背面接腳": "Flip the selected board over to show its back pins", "複製 (Ctrl+D)": "Duplicate (Ctrl+D)", "刪除 (Delete)": "Delete (Delete)", "顯示格點": "Show grid", "對齊格點": "Snap to grid", "縮放 100%": "Zoom 100%", "例如 4.7k": "e.g. 4.7k", "例如 3.7": "e.g. 3.7", "類別": "Category", "個結果": "results", "介面": "Interface", "供電腳": "Supply", "有腳位資料": "Has pin data", "清除全部條件": "Clear all filters", "常搜": "Popular", "找不到符合的元件": "No matching parts", "換個關鍵字，或清除條件再試試": "Try another keyword, or clear the filters", "介面與供電（依腳位名稱判斷）": "Interfaces & supply (from pin names)", "腳位（": "Pins (", "封裝：": "Package: ", "搜尋：蜂鳴器、按鈕模組、dht、oled、3 腳…": "Search: buzzer, button module, dht, oled, 3-pin…", "類比輸出": "Analog output", "數位輸出": "Digital output", "全部元件": "All parts", "全部": "All", "內建圖": "Built-in", "Fritzing 圖": "Fritzing", "相關度": "Relevance", "預設": "Default", "名稱": "Name", "排序": "Sort", "已加入畫布": "Added to canvas", "加入畫布": "Add to canvas", "Fritzing 開源零件庫的外觀圖（CC BY-SA 3.0）。腳位名稱取自該零件定義。": "Photo from the open-source Fritzing parts library (CC BY-SA 3.0). Pin names come from the part definition.", "腳位名稱是常見標示，尚未對照資料表。": "Pin names are the common labels and have not been checked against the datasheet.", "感測器": "Sensors", "顯示器": "Displays", "已加入專案 ": "Added to project: ", "官方核對": "Verified", "Wokwi 資料": "Wokwi data", "待核對": "Unverified", "系列": "Series", "無線": "Wireless", "資料來源": "Source", "找不到符合的開發板": "No matching boards", "搜尋：UNO、XIAO、SuperMini、CAM、擴充…": "Search: UNO, XIAO, SuperMini, CAM, expansion…", "全部開發板": "All boards", "藍牙 BLE": "Bluetooth BLE", "官方文件核對": "Checked against official docs", "Wokwi 開源資料": "Wokwi open data", "擴充": "Expansion", "擴充板": "Expansion boards", "已加入專案（再按一次取消）": "Added to project (click again to remove)", "加入目前專案": "Add to current project", "Compute Module 本身沒有 40 針排針，要插在 IO 板上才會引出腳位；這裡只做外觀，不能接線。": "The Compute Module has no 40-pin header; pins only appear when it is plugged into an IO board. Appearance only here — no wiring.", " 腳位名稱對照官方文件（Raspberry Pi Documentation）；外形與接口位置為示意。": " Pin names follow the official Raspberry Pi documentation; shape and port positions are illustrative.", "電源軌": "Power rails", "電阻 · 各種阻值（可選）": "Resistors · any value", "電阻 · 各種阻值": "Resistors · any value", "電阻 1/4W": "Resistor 1/4W", "金屬膜電阻": "Metal film resistor", "大功率電阻": "Power resistor", "的 IO": " IO ", "輸出電流": "output current", "腳位最多約": ", pin limit about ", "，建議加電阻或用電晶體": " — add a resistor or use a transistor", "損壞了：有腳位的電壓超過規格。GPIO 腳最多 3.3V、不耐 5V；5V 腳只能接約 5V": "Damaged: a pin voltage exceeded its rating. GPIO pins take at most 3.3 V (not 5 V tolerant); the 5 V pins only accept about 5 V", "沒有電：USB-C 電源沒接，請在樹莓派面板打開「USB-C 電源」，或從 5V 腳與 GND 供電": "No power: USB-C is not connected. Turn on “USB-C power” in the Pi panel, or feed the 5V pin and GND", "沒有開機媒體：插入記憶卡（或 USB／SSD）才會開機": "No boot media: insert a memory card (or USB / SSD) to boot", "的 GP": " GP", "，超過官方建議的單腳 16 mA，請加電阻或用電晶體驅動": " — above the recommended 16 mA per pin; add a resistor or drive it with a transistor", "的相機座是 22 針，相機模組多半是 15 針排線：需要「相機排線 15 針轉 22 針」（以官方文件為準，請核對你手上的線）": " camera port is 22-pin while most camera modules use a 15-pin cable: you need a “15-pin to 22-pin camera cable” (check the official docs against your cable)", "還沒有標出腳位，目前只有外觀（接線與程式都還不能用）": "Pins are not mapped yet — appearance only (no wiring or code)", "目前只能接線檢查：它的「板上標示 → 程式編號」對照還沒建立，所以還不能跑程式": "Wiring check only: its “printed label → code number” map is not built yet, so code cannot run", "：電源腳（": ": power pin (", "）直接接到 GND，這是短路！": ") is connected straight to GND — a short circuit!", "：5V 和 3V3 被接在一起，3.3V 的電路會被 5V 弄壞": ": 5V and 3V3 are tied together — 3.3 V circuits will be damaged by 5 V", "已經有接線，但沒有任何 GND 腳接出去：外部元件要和板子「共地」才會動": "Wires exist but no GND pin is connected: external parts need a common ground with the board", "按「執行模擬」，電源就會接上板子。": "Press “Run simulation” to power the board.", "按「執行模擬」，板子就會通電開機。": "Press “Run simulation” and the board powers on.", "空白專案：從左邊拖元件進來，開始吧。": "Blank project — drag parts in from the left to get started.", "ESP32 沒有電：請接 5V（或 3V3）與 GND": "The ESP32 has no power: connect 5V (or 3V3) and GND", "已停止，電源已拔掉": "Stopped — power unplugged", "USB 5V 已接上，板子通電後會自動編譯並開始執行程式": "USB 5V connected — the board powers up, compiles and runs the code", "電源接上，檢查供電中…（有電的板子會自動編譯並執行程式）": "Power connected, checking supply… (powered boards compile and run automatically)", "按住腳位就能直接拉線（已自動切到接線模式，Esc 或 V 回到選取）": "Hold a pin to drag a wire (switched to wire mode — Esc or V returns to select)", "已刪除導線（可按復原）": "Wire deleted (you can undo)", "先點選一個你加入的元件": "Select a part you added first", "先點選要刪除的元件或導線": "Select the part or wire to delete first", "快捷鍵：W 接線 · V 選取 · E 橡皮擦 · R 旋轉 · Ctrl+D 複製 · Ctrl+Z／Y 復原／重做 · Delete 刪除 · Esc 取消　按住任何腳位直接拉線": "Shortcuts: W wire · V select · E eraser · R rotate · Ctrl+D duplicate · Ctrl+Z/Y undo/redo · Delete remove · Esc cancel — hold any pin to drag a wire", "已放上「": "Added “", "」· 可拖曳、點腳位接線": "” · drag it, click pins to wire", "LED1、R1、SW1 是範例電路，無法刪除；可以刪掉導線再接一次。": "LED1, R1 and SW1 belong to the example circuit and cannot be deleted; delete the wires and reconnect them instead.", "紅色": "Red", "綠色": "Green", "黃色": "Yellow", "藍色": "Blue", "按「執行模擬」後，這裡會顯示電壓與電流": "Voltage and current appear here once the simulation runs", "燒掉了（電流太大）": "Burnt out (too much current)", "亮著 ·": "On ·", "熄滅 ·": "Off ·", "V · 電流": "V · current", "導通（按下）": "Closed (pressed)", "斷開": "Open", "發聲中 ·": "Sounding ·", "沒聲音 ·": "Silent ·", "色 LED": " LED", "燒掉了": "Burnt out", "熄滅": "Off", "可以寫程式：到右邊「程式」分頁選這塊板子（": "You can code it: pick this board in the Code tab on the right (", "支可程式控制的腳）。接上電源後會自動開機。": " programmable pins). It boots automatically when powered.", "這塊板子目前只能接線檢查，還沒有官方腳位對照所以不能跑程式。": "This board can only be wire-checked for now; without an official pin map it cannot run code.", "翻回正面": "Flip to front", "翻到背面接腳": "Flip to back pins", "按「執行模擬」，樹莓派才會通電開機": "Press “Run simulation” to power and boot the Raspberry Pi", "沒電": "No power", "開機中": "Booting", "點一下元件切換開／關": "Click the part to toggle on/off", "按住元件 = 按下": "Hold the part = pressed", "看不懂這個阻值，例如：220、4.7k、1M": "Can’t read that value — try 220, 4.7k or 1M", "請輸入數字，例如 3.7": "Enter a number, e.g. 3.7", "電壓被限制在": "Voltage is limited to", " V 之間（可以改下面的上下限）": " V (you can change the limits below)", "下限要是 0 以上的數字": "The lower limit must be a number ≥ 0", "上限要大於 0": "The upper limit must be greater than 0", "有電流": "Current flows", "無電流": "No current", "LED1 燒掉了": "LED1 burnt out", "ESP32 燒掉了": "ESP32 burnt out", "樹莓派損壞了": "Raspberry Pi damaged", "收合分類 ▴": "Less ▴", "全部分類 ▾": "All ▾", "按下了": "pressed", "放開了": "released", "BOOT 按住（進入燒錄模式）": "BOOT held (download mode)", "EN 重新啟動": "EN restart", "模擬中": "Running", "已停止": "Stopped", "接線：按住接點拖到另一個接點，或點一下接點→（點空白處加彎折）→點另一個接點　· Esc 取消": "Wire: drag from one pin to another, or click a pin → (click empty space to bend) → click the next pin · Esc cancels", "橡皮擦：點元件或導線就刪除": "Eraser: click a part or wire to delete it", "選取：點選、拖曳元件；點導線可拖彎折點　· Delete 刪除": "Select: click or drag parts; click a wire to drag its bend points · Delete removes", "已自動存檔": "Autosaved", "自動存檔中": "Autosaving", "請點第二個接點完成導線": "Click the second pin to finish the wire", "有 ": "", "個錯誤": " errors", "個提醒": " warnings", "檢查通過": "All checks passed", "USB 線拔掉了": "USB cable unplugged", "USB 線接上了": "USB cable plugged in", "USB 線　已接上": "USB cable  plugged in", "USB 線　已拔掉": "USB cable  unplugged", "已清除全部接線（可按復原）": "All wires cleared (you can undo)", "已存檔": "Saved", "示範專案不會存檔，請到專案頁新增專案": "The demo project is not saved — create a project on the Projects page", "已複製分享連結（示意）": "Share link copied (demo)", "已格式化": "Formatted", "函式庫管理：之後會有搜尋與安裝": "Library manager: search and install are coming later", "上傳到實體板：請先連接 USB（示意）": "Upload to a real board: connect USB first (demo)", "先點一塊開發板，再按「背面」": "Select a board first, then press “Back”", "只有開發板有背面接腳": "Only boards have back pins", "已翻回正面": "Flipped to front", "背面：只顯示背面焊墊，腳位位置與正面一一對應，一樣可以點腳位接線": "Back: only the solder pads are shown; pins match the front one-to-one and can be wired the same way", "BACK · 背面": "BACK", "示範專案": "Demo project", "連不到": "Unreachable", "（沒有板子在這個 IP，或它還沒連上 Wi-Fi）": "(no board at this IP, or it is not on Wi-Fi yet)", "這塊板子沒有開 WebServer（要先 server.begin()）": "This board has no WebServer running (call server.begin() first)", "WebServer 開始聽 :": "WebServer listening on :", "WiFiServer 開始聽 :": "WiFiServer listening on :", "（ESP.restart() 重新啟動）": "(ESP.restart() — rebooting)", "（進入深度睡眠；模擬器直接停止程式）": "(entering deep sleep; the simulator stops the program)", "未啟用": "Off", "找不到網路": "Network not found", "已連線": "Connected", "密碼錯誤": "Wrong password", "連線中…": "Connecting…", "（密碼": " (password", "（無密碼）": " (no password)", "／ AP 熱點開啟": " / AP hotspot on", "程式還沒用到 Wi-Fi": "The program is not using Wi-Fi yet", "教室裡可連的網路：": "Networks in the classroom: ", "同一個畫面裡的其他板子：": "Other boards on this canvas: ", "板子還沒有 IP：先讓程式 WiFi.begin() 連上網路，或用 WiFi.softAP() 開熱點。": "The board has no IP yet: call WiFi.begin() to join a network, or WiFi.softAP() to open a hotspot.", "失敗": "Failed", "（沒有內容）": "(empty)", "電阻、電容、電感": "Resistors, capacitors, inductors", "二極體、電晶體、穩壓": "Diodes, transistors, regulators", "常用 IC 與邏輯閘": "ICs & logic gates", "LED 與發光": "LEDs & lighting", "按鈕與開關": "Buttons & switches", "遙控與無線輸入": "Remotes & wireless input", "螢幕與顯示": "Screens & displays", "馬達、驅動與繼電器": "Motors, drivers & relays", "量測儀器": "Instruments", "電壓、電流、電力監測": "Voltage / current / power monitors", "電磁感應與磁場": "Magnetic & induction", "蜂鳴器、喇叭、麥克風": "Buzzers, speakers, mics", "編碼器與角度位置": "Encoders & angle", "紅外線": "Infrared", "溫度、濕度、氣壓、水質、光照": "Temperature, humidity, pressure, water, light", "環境與氣體感測器": "Environment & gas sensors", "距離、動作、位置": "Distance, motion, position", "通訊、儲存、介面": "Communication, storage, interfaces", "電源": "Power", "接線與機構": "Wiring & mechanics", "樹莓派與周邊": "Raspberry Pi & accessories", "基礎感測與驅動模組": "Basic sensor & driver modules", "開發板與擴充板": "Boards & shields", "其他": "Other", "ESP32-C2 / C3": "ESP32-C2 / C3", "ESP32-C5 / C6 / C61": "ESP32-C5 / C6 / C61", "ESP32-H / P / S31 新世代": "ESP32-H / P / S31 (new)", "Arduino：UNO 與經典款": "Arduino: UNO & classics", "Arduino：Nano 家族": "Arduino: Nano family", "Arduino：MKR、Pro 與其他": "Arduino: MKR, Pro & others", "ST Nucleo、M5Stack 與特殊板": "ST Nucleo, M5Stack & special", "Raspberry Pi 電腦（單板、鍵盤、Compute Module）": "Raspberry Pi computers (SBC, keyboard, Compute Module)", "Raspberry Pi Pico 與 STM32": "Raspberry Pi Pico & STM32", "Arduino 相容與迷你板（Pro Micro、Digispark）": "Arduino-compatible & mini (Pro Micro, Digispark)", "Seeed XIAO 全系列": "Seeed XIAO series", "擴充板與底座": "Shields & bases", "燒掉了：每個顏色的腳都要串一顆限流電阻": "burned out: every color pin needs a current-limiting resistor", "燒掉了：輸入電壓太高或輸出電流太大（上限 ": "burned out: input voltage too high or output current too large (limit ", "燒掉了：電壓太高（額定約 ": "burned out: voltage too high (rated about ", "燒掉了：電流太大": "burned out: current too large", "燒掉了：電流或閘極電壓超過規格（閘極電壓不能超過 ±20V）": "burned out: current or gate voltage over spec (gate voltage must not exceed ±20 V)", "燒掉了：電流或電壓超過規格。基極一定要串電阻（例如 1k），集極負載電流不要超過 ": "burned out: current or voltage over spec. Always put a resistor (e.g. 1k) on the base, and keep the collector load current below ", "燒掉了：電流超過它能承受的上限（": "burned out: current above its maximum (", "燒斷了：電流超過 1 A（這就是保險絲的工作）": "blown: current exceeded 1 A (that is what a fuse is for)", "爆開了：": "burst: ", "正負極接反，或電壓超過耐壓。電解電容的 + 要接電壓高的一邊": "reversed polarity or over-voltage. The + of an electrolytic capacitor goes to the higher-voltage side", "可能接反了：+ 腳要接電壓比較高的那一邊，反接會爆": "may be reversed: the + pin must go to the higher-voltage side; reversing it can make it burst", "電壓超過耐壓": "voltage above its rating", "電壓太高（超過 5.5 V）": "voltage too high (above 5.5 V)", "電壓太高（": "voltage too high (", "電壓太低，轉不動（至少約 1 V）": "voltage too low to turn (at least about 1 V)", "電流太大": "current too large", "沒有電：V+ 要接 5V、GND 接地（訊號線 SIG 接 ESP32 的 GPIO）": "no power: V+ to 5V, GND to ground (signal pin SIG to an ESP32 GPIO)", "沒電：+5V／VCC 腳接電源（目前 ": "no power: connect the +5V／VCC pin to power (now ", "沒電：5V 和 GND 要接電（目前 ": "no power: 5V and GND must be powered (now ", "沒電：V+ 接 5V、GND 接地": "no power: V+ to 5V, GND to ground", "沒電：VCC 要 3～5.5 V（目前 ": "no power: VCC must be 3–5.5 V (now ", "沒電：VCC 要接 ": "no power: VCC must connect to ", "沒電：VCC 要 ": "no power: VCC must be ", "沒電：VDD 要接 5 V、VSS 接 GND（目前 ": "no power: VDD to 5 V, VSS to GND (now ", "沒電（VCC 要 2.5–5.5 V）": "no power (VCC must be 2.5–5.5 V)", "供電要 4.5～5.5 V（目前 ": "supply must be 4.5–5.5 V (now ", "供電要 ": "supply must be ", "VMOT 要 8～35 V、VDD 要 3～5.5 V，RST 要接 SLP 或 VDD，EN 要接地或不接": "VMOT must be 8–35 V, VDD 3–5.5 V, RST tied to SLP or VDD, EN grounded or left open", "VM、VIO 要有電，EN 要接地或不接": "VM and VIO need power, EN grounded or left open", "、GND 接地（目前 ": ", GND to ground (now ", "要接馬達電源（目前 ": "needs motor power (now ", "要接 ": "must connect to ", "接地（目前 ": "to ground (now ", "+ 陽極": "+ anode", "A 陽極": "A anode", "K 陰極": "K cathode", "− 陰極": "− cathode", "− 共陰極": "− common cathode", "B 基極": "B base", "C 集極": "C collector", "E 射極": "E emitter", "D 汲極": "D drain", "G 閘極": "G gate", "S 源極": "S source", "W 滑臂": "W wiper", "OUT 輸出": "OUT output", "IN 輸入": "IN input", "5 共同腳": "5 common", "DIN 資料線 → 程式用 Adafruit_NeoPixel 控制": "DIN data line → control it with Adafruit_NeoPixel", "3.3 V 或 5 V": "3.3 V or 5 V", "5 V（模組多半 3.3～5 V 都能動）": "5 V (most modules run on 3.3–5 V)", "5 V（資料手冊 4.0～5.5 V）": "5 V (datasheet 4.0–5.5 V)", "（接按鍵 2）": " (to key 2)", "（接按鍵 1）": " (to key 1)", "（接按鍵 4）": " (to key 4)", "（接按鍵 3）": " (to key 3)", "I2C 位址 0x": "I2C address 0x", "MMA7361（±1.5 g 檔）": "MMA7361 (±1.5 g range)", "ULN2003 步進驅動板": "ULN2003 stepper driver board", "LED 模組 ": "LED module ", " · 輸出 = 供電 × 位置 %（兩顆 10 kΩ 電位器）": " · output = supply × position % (two 10 kΩ pots)", " · 輸出阻抗約 32 kΩ，ADC 輸入太小的取樣電容會讓讀數偏低": " · output impedance about 32 kΩ; a small ADC sampling capacitor can make readings low", " · 靜止點 = 供電 ÷ 2 = ": " · rest point = supply ÷ 2 = ", " · 輸出有壓降（約 ": " · output has a voltage drop (about ", " · 壓降與電流上限是近似值": " · the drop and current limit are approximations", " · 壓降 ": " · drop ", " · 目前跨壓 ": " · voltage across now ", " · 目前游標位置 ": " · cursor position ", " · 電阻約 ": " · resistance about ", " · 電流約 ": " · current about ", " · 量測 ": " · measuring ", " · 按鍵 ": " · key ", " · 程式還沒初始化它（LiquidCrystal.begin）": " · the program has not initialized it (LiquidCrystal.begin)", " · 程式還沒初始化它": " · the program has not initialized it", " · STEP 每一個上升緣走一個微步，DIR 決定方向": " · each rising edge on STEP makes one microstep, DIR sets the direction", " · ECHO 輸出 5 V 等級（接 3.3V 的 ESP32 要分壓）": " · ECHO outputs 5 V level (use a divider for a 3.3 V ESP32)", " · ⚠ 供電低於資料手冊的 4.5 V，這裡仍當作可動作（BYU 實測 3.3 V 時輸出略低）": " · ⚠ supply is below the datasheet 4.5 V; treated as working here (BYU measured slightly lower output at 3.3 V)", " · ⚠ 供電超過 ": " · ⚠ supply above ", "V · 靈敏度 ": "V · sensitivity ", "V（平常是高電位）": "V (normally high)", "V（越近越高）· 距離小於 ": "V (higher when closer) · distance below ", "V（資料手冊上限），裸晶片會壞；模組版有穩壓才能接 5 V": "V (datasheet maximum); a bare chip would break; only a module with a regulator can take 5 V", "V）· HD44780 在 3.3 V 通常看不清楚": "V) · an HD44780 is usually hard to read at 3.3 V", "V）· 上限電流約 ": "V) · current limit about ", "V），會燒掉": "V), it will burn out", "V），要接 GND 或電位器中間腳 · ": "V), connect it to GND or the pot wiper · ", "V（最高 ": "V (max ", "V（目前 ": "V (now ", "V（目標 ": "V (target ", "A、輸入不超過 ": "A, input not above ", "A）。二極體前面也要串電阻": "A). Put a resistor in front of the diode too", "cm 時真實輸出會反而下降，這裡固定在最近點的電壓": "cm the real output actually drops; here it stays at the closest-point voltage", "mA 偏大：基極請串一顆 1k 左右的電阻": "mA is large: put a resistor of about 1k on the base", "mV/g（與供電成比例）· X ": "mV/g (proportional to supply) · X ", "%RH（DATA 腳要接 GPIO，程式用 DHT 函式庫讀）": "%RH (DATA pin goes to a GPIO; read it with the DHT library)", "Ω 等效）": "Ω equivalent)", "° （一圈 4096 個半步，減速比 1/64）": "° (4096 half-steps per turn, gear ratio 1/64)", "°（一圈 4096 個半步，減速比 1/64）": "° (4096 half-steps per turn, gear ratio 1/64)", "°（每步 1.8°，一圈 200 步）": "° (1.8° per step, 200 steps per turn)", "行 · 建議用 Keypad 函式庫；自己掃描時換列後要等 50 ms 以上（電路每 40 ms 更新一次）": "col · use the Keypad library; if you scan yourself, wait 50 ms or more after switching rows (the circuit updates every 40 ms)", "的基極電流 ": "base current ", "像素": "pixels", "列 × ": "rows × ", "吸合中 · ": "pulled in · ", "吸合": "pulled in", "導通 · ": "conducting · ", "導通": "conducting", "截止": "cut off", "按下（SW 接地）": "pressed (SW to ground)", "放開（SW 浮接，要用 INPUT_PULLUP）": "released (SW floating, use INPUT_PULLUP)", "按下：": "pressed: ", "放開": "released", "有電，等待遙控器訊號 · 輸出 ": "powered, waiting for a remote signal · output ", "有電": "powered", "沒有動作：": "no action: ", "沒有轉（電壓不夠）· ": "not turning (voltage too low) · ", "轉動中 · ": "turning · ", "沒有按鍵被按下（拉滑桿選按鍵；要再按同一鍵，先拉回 0）": "no key pressed (drag the slider to choose a key; to press the same key again, set it back to 0 first)", "沒有按鍵被按下 · ": "no key pressed · ", "按下的按鍵（0 = 沒按；由左到右、由上到下數）": "key pressed (0 = none; counted left to right, top to bottom)", "同時按下的第二個鍵（0 = 沒有）": "second key pressed at the same time (0 = none)", "按鍵（0 = 沒按）": "key (0 = none)", "按鍵 ": "key ", "全部熄滅（共陰極：COM 接 GND，段腳接高電位並串電阻才會亮）": "all off (common cathode: COM to GND; drive a segment pin high through a resistor to light it)", "（共陰極：COM 要接 GND）": "(common cathode: COM must go to GND)", "背光沒亮（A 接 5 V、K 接 GND）": "backlight off (A to 5 V, K to GND)", "背光亮": "backlight on", "看不到字：V0（對比）電壓太高（": "no text visible: V0 (contrast) voltage too high (", "還在省電模式：要呼叫 lc.shutdown(0, false) 才會亮": "still in power-saving mode: call lc.shutdown(0, false) to light it", "程式還沒初始化它（LedControl）": "the program has not initialized it (LedControl)", "程式還沒送資料給它（TM1637Display 的 setSegments／showNumberDec）": "the program has not sent it data (TM1637Display setSegments／showNumberDec)", "還沒有接到會驅動它的線路（用 ULN2003 步進驅動板，藍粉黃橙紅 5 條線都要接）": "not connected to a circuit that drives it (use a ULN2003 stepper driver board; all 5 wires blue/pink/yellow/orange/red must be connected)", "還沒有接到驅動器：A+ A− 接同一組輸出，B+ B− 接另一組": "not connected to a driver: A+ A− go to one output pair, B+ B− to the other", "輸入 IN1～IN4 高電位會讓對應的線圈通電 · 馬達的 5 條線接到板子上的 藍粉黃橙紅": "a high level on IN1–IN4 energizes the matching coil · connect the motor's 5 wires to the board's blue/pink/yellow/orange/red", "光耦輸入：STEP 腳送脈衝，一個脈衝走一步": "opto-coupled input: send pulses to STEP, one pulse = one step", "步數細分 1/": "microstepping 1/", "（太近，量不到：最近 ": "(too close to measure: minimum ", "（太遠，量不到：最遠 ": "(too far to measure: maximum ", "前方物體距離": "distance to object ahead", "物體距離": "object distance", "（喇叭要用 tone() 或 PWM 才會有聲音）": "(a speaker needs tone() or PWM to make sound)", "（無源蜂鳴器要用 tone() 才會響）": "(a passive buzzer needs tone() to sound)", "（PCF8574 背板常見 0x27，另一種是 0x3F）": "(PCF8574 backpacks are usually 0x27; the other common one is 0x3F)", "RW 腳要接 GND（只寫入不讀取）": "the RW pin must go to GND (write only, no read)", "（NEC 位址 0x00，指令 0x": "(NEC address 0x00, command 0x", "（模擬器自訂編碼，不是實體 44 鍵遙控器的真實碼）": "(simulator-defined code, not the real code of a physical 44-key remote)", "直流下當成導線（約 0.5 Ω）· ": "acts as a wire at DC (about 0.5 Ω) · ", "（超過 1 A 會燒斷）": "(blows above 1 A)", "（目前 ": "(now ", "（關閉）": "(off)", "X 軸位置（50 = 置中）": "X-axis position (50 = center)", "Y 軸位置（50 = 置中）": "Y-axis position (50 = center)", "X 軸加速度": "X-axis acceleration", "Y 軸加速度": "Y-axis acceleration", "Z 軸加速度（平放 = +1 g）": "Z-axis acceleration (flat = +1 g)", "Z 軸加速度": "Z-axis acceleration", "旋鈕位置": "knob position", "感測值": "sensor value", "氣體濃度": "gas concentration", "火焰強度": "flame intensity", "磁場強度": "magnetic field strength", "濕度／水量": "humidity／water level", "紫外線": "UV", "電流（中點＝0）": "current (midpoint = 0)", "電容 ": "capacitance ", "矩陣鍵盤 2×2": "matrix keypad 2×2", "矩陣鍵盤 3×4": "matrix keypad 3×4", "矩陣鍵盤 4×4": "matrix keypad 4×4", "薄膜鍵盤 1×4": "membrane keypad 1×4", "薄膜鍵盤 3×4": "membrane keypad 3×4", "薄膜鍵盤 4×4": "membrane keypad 4×4", "白（1W）": "white (1 W)", "亮度": "brightness", "音量": "volume", "角度 ": "angle ", "距離 ": "distance ", "轉角 ": "rotation ", " %RH · 命令 E3／F3 量溫度、E5／F5 量濕度（模擬裡轉換瞬間完成，不會回 NACK）· 晶片上限 3.6 V（模組有穩壓才能接 5 V）": " %RH · commands E3／F3 read temperature, E5／F5 read humidity (conversion is instant in the simulation, no NACK) · chip limit 3.6 V (only modules with a regulator can take 5 V)", " G（heading = atan2(Y, X) = 航向滑桿）· 目前輸出計數 X ": " G (heading = atan2(Y, X) = heading slider) · current output counts X ", " V · 分流電壓 ": " V · shunt voltage ", "V（VCC × 碼 / 256，輸出電阻 100 Ω 為假設值）": "V (VCC × code / 256; the 100 Ω output resistance is an assumed value)", "V（VCC × 碼 / 4096，輸出阻抗約 1 kΩ 之內）": "V (VCC × code / 4096; output impedance within about 1 kΩ)", "V（相對 GND）· ALERT/RDY 腳沒有模擬，比較器不動作": "V (relative to GND) · the ALERT/RDY pin is not simulated and the comparator does nothing", "V，每階 ": "V, per step ", " g · 要先把 POWER_CTL(0x2D) 設 0x08 才開始量測 · 供電 2.0～3.6 V（模組有穩壓才能接 5 V）· 中斷腳／FIFO／敲擊偵測沒有模擬": " g · set POWER_CTL(0x2D) to 0x08 before it starts measuring · supply 2.0–3.6 V (only modules with a regulator can take 5 V) · interrupt pins／FIFO／tap detection are not simulated", " lx · 預設增益 1、積分 100 ms；增益 1／2 在強光下會飽和（65535 格）· 中斷腳沒有模擬": " lx · default gain 1, integration 100 ms; gain 1／2 saturates in bright light (65535 counts) · the interrupt pin is not simulated", "mA（0.1 Ω 分流電阻串在 VIN+ 與 VIN− 之間，電流由 VIN+ 流向 VIN−）": "mA (a 0.1 Ω shunt resistor sits between VIN+ and VIN−; current flows from VIN+ to VIN−)", " mV → 電流約 ": " mV → current about ", " mV）· 輸入模式 ": " mV) · input mode ", " mm（預設模式約 50 mm～1.2 m）": " mm (default mode about 50 mm–1.2 m)", " °C · 環境 ": " °C · ambient ", " °C（0.02 K／LSB，附 PEC 檢查碼；EEPROM 寫入／改位址沒有模擬）": " °C (0.02 K／LSB, with PEC check code; EEPROM writes／address changes are not simulated)", " · 4 腳模組位址依廠牌不同，這裡 0x76 和 0x77 都會回應": " · 4-pin module addresses differ by brand; here both 0x76 and 0x77 respond", " · DRDY 腳沒有模擬": " · the DRDY pin is not simulated", " · EEPROM 只存在這次執行中（出廠值 0x800）": " · the EEPROM exists only during this run (factory value 0x800)", " · I2C 位址 0x10 · ": " · I2C address 0x10 · ", " · I2C 位址 0x40 · ": " · I2C address 0x40 · ", " · I2C 位址 ": " · I2C address ", " · 上電預設全部是輸入；輸出高電位的驅動電阻在模擬中用 60 Ω 近似": " · all pins are inputs at power-up; the drive resistance for a high output is approximated as 60 Ω", " · 探頭 ": " · probe ", " · 時鐘停止中（CH = 1），要寫入時間才會開始走": " · clock halted (CH = 1); write the time to start it", " · 晶片 ID ": " · chip ID ", " · 晶片 ": " · chip ", " · 模擬器每次重新執行等於重新通電，沒有電池備份所以時間會回到 2000-01-01（程式要重新 adjust）· 只支援 24 小時制": " · every simulator run is a fresh power-up with no battery backup, so the time resets to 2000-01-01 (the program must adjust() again) · only 24-hour mode is supported", " · 沒做 requestTemperatures() 之前讀到的是 85 °C（上電預設值）": " · before requestTemperatures() you read 85 °C (the power-up default)", " · 準雙向：寫 1 = 弱上拉（可當輸入），寫 0 = 拉低；上電預設全 1；弱上拉電流在模擬中用 40 kΩ 近似": " · quasi-bidirectional: write 1 = weak pull-up (usable as input), write 0 = pull low; all 1 at power-up; the weak pull-up is approximated as 40 kΩ", " · 溫度 ": " · temperature ", " · 睡眠中：上電預設是睡眠，要把 PWR_MGMT_1(0x6B) 寫 0 或呼叫 initialize() 才會有資料": " · asleep: it powers up asleep; write 0 to PWR_MGMT_1(0x6B) or call initialize() to get data", " · 磁場 X ": " · magnetic field X ", " · 裸晶片只能 2.4～3.6 V，市售 GY-30/GY-302 模組內有穩壓器才能接 5 V": " · the bare chip takes only 2.4–3.6 V; commercial GY-30/GY-302 modules have a regulator and can take 5 V", " · 解析度 0.25 °C，SPI 唯讀（SCK / CS / SO），程式用 ": " · resolution 0.25 °C, SPI read-only (SCK / CS / SO), read it with ", " · 走時中": " · clock running", " · 距離 ": " · distance ", " · 輸出電壓 = VCC × 工作比（平均值）；V+ 腳只是伺服電源端，沒有負載模擬": " · output voltage = VCC × duty (average); the V+ pin is only the servo supply side, with no load simulation", "位元 · A0 ": " bits · A0 ", "函式庫讀；SO 腳在 CS 為低電位時才輸出（這個模擬直接由函式庫讀值，沒有逐位元的時序）": " library; the SO pin only outputs while CS is low (this simulation reads values straight from the library, with no bit-level timing)", "接高低決定，高=1）· ": " wired high or low, high = 1) · ", "的 SPI 接法模擬器還不支援，請用 I2C：": " over SPI is not supported by the simulator yet; use I2C: ", "(弱上拉/輸入)": "(weak pull-up/input)", "(輸入+上拉)": "(input + pull-up)", "(輸入)": "(input)", "(輸出低)": "(output low)", "(輸出高)": "(output high)", "12 位元，0.0625 °C 一格": "12-bit, 0.0625 °C per step", "13 位元，0.0625 °C 一格": "13-bit, 0.0625 °C per step", "16 位元，0.0078125 °C 一格": "16-bit, 0.0078125 °C per step", "9 位元，0.5 °C 一格": "9-bit, 0.5 °C per step", "2 路差動": "2 differential channels", "3 路差動": "3 differential channels", "4 路單端": "4 single-ended channels", "單端＋差動混合": "mixed single-ended + differential", "CSB 接到低電位 = SPI 模式，I2C 不會回應（CSB 要接高電位或不接）": "CSB tied low = SPI mode, I2C will not respond (tie CSB high or leave it open)", "DQ 沒有上拉到高電位（要在 DQ 與 VDD 之間接 4.7 kΩ）": "DQ is not pulled high (add 4.7 kΩ between DQ and VDD)", "I2C 位址 0x38（固定，不能改）· ": "I2C address 0x38 (fixed) · ", "I2C 位址 0x40 · 匯流排電壓 ": "I2C address 0x40 · bus voltage ", "I2C 位址 0x40（模組上的位址跳線沒有模擬）· PWM 頻率 ": "I2C address 0x40 (the address jumpers on the module are not simulated) · PWM frequency ", "I2C 位址 0x40（模組上的位址跳線沒有模擬）· 尚未設定": "I2C address 0x40 (the address jumpers on the module are not simulated) · not configured yet", "I2C 位址 0x48（位址腳 A0–A2 沒有模擬，固定 0x48）· 參考電壓 = VCC（": "I2C address 0x48 (address pins A0–A2 are not simulated, fixed at 0x48) · reference voltage = VCC (", "I2C 位址 0x5A · 物體 ": "I2C address 0x5A · object ", "I2C 位址 0x68 · 時間 ": "I2C address 0x68 · time ", "OE 接高電位，輸出全關": "OE is high, all outputs off", "RESET 腳沒有接高電位：晶片一直被重置（資料手冊要求 RESET 從外部接 VDD）": "RESET is not tied high: the chip is held in reset (the datasheet requires RESET externally tied to VDD)", "RST 接到低電位：晶片被重置，不會回應": "RST is low: the chip is in reset and will not respond", "XSHUT 接到低電位：感測器關機中（位址也會被重置回 0x29）": "XSHUT is low: the sensor is shut down (the address also resets to 0x29)", "Z 軸轉速": "Z-axis rotation rate", "° · Z 轉速 ": "° · Z rate ", "傾角 pitch（繞 Y 軸）": "tilt pitch (around Y)", "傾角 roll（繞 X 軸）": "tilt roll (around X)", "光照": "light level", "垂直（Z）磁場": "vertical (Z) magnetic field", "水平磁場": "horizontal magnetic field", "所有通道目前輸出 0": "all channels currently output 0", "振盪器停止旗標（OSF）= 1，程式要 adjust() 設時間": "oscillator-stop flag (OSF) = 1; the program must adjust() to set the time", "時間已設定": "time is set", "晶片溫度": "chip temperature", "晶片（冷端）溫度": "chip (cold-junction) temperature", "氣壓": "air pressure", "熱電偶（探頭）溫度": "thermocouple (probe) temperature", "物體溫度": "object temperature", "環境（晶片）溫度": "ambient (chip) temperature", "睡眠中（MODE1 SLEEP = 1，輸出關閉）": "asleep (MODE1 SLEEP = 1, outputs off)", "航向（X 軸朝向，0° = 磁北）": "heading (X-axis direction, 0° = magnetic north)", "輸出：": "output: ", "關閉（高阻抗）": "off (high impedance)", "（0x62／0x63 = Adafruit 板，0x60／0x61 = A0 版晶片，A0 接高電位為後者）· DAC 碼 ": "(0x62／0x63 = Adafruit board, 0x60／0x61 = A0 chip version; A0 tied high selects the latter) · DAC code ", "（AD0 低 = 0x68，高 = 0x69）· roll ": "(AD0 low = 0x68, high = 0x69) · roll ", "（ADDR 低 = 0x23，高 = 0x5C）· ": "(ADDR low = 0x23, high = 0x5C) · ", "（ADDR 接 GND = 0x48、VDD = 0x49、SDA = 0x4A、SCL = 0x4B）· ": "(ADDR to GND = 0x48, VDD = 0x49, SDA = 0x4A, SCL = 0x4B) · ", "（ADR 低 = 0x44，高 = 0x45）· ": "(ADR low = 0x44, high = 0x45) · ", "（BMP280 沒有濕度）": "(the BMP280 has no humidity)", "（DQ 有上拉，程式用 OneWire + DallasTemperature 讀）": "(DQ is pulled up; read it with OneWire + DallasTemperature)", "（HMC5883L 要先把 Mode 暫存器寫 0 才會連續量測）": "(for the HMC5883L, write 0 to the Mode register to start continuous measurement)", "（QMC5883L 要先把控制暫存器 09h 設成連續模式才有資料）": "(for the QMC5883L, set control register 09h to continuous mode to get data)", "（SDO 低 = 0x53，高 = 0x1D）· X ": "(SDO low = 0x53, high = 0x1D) · X ", "（斷電模式：輸出經 1 kΩ 接地）": "(power-down: output grounded through 1 kΩ)", "（斷電模式：輸出經 100 kΩ 接地）": "(power-down: output grounded through 100 kΩ)", "（斷電模式：輸出經 500 kΩ 接地）": "(power-down: output grounded through 500 kΩ)", "（由 ": "(from ", "（自動遞增）": "(auto-increment)", "）· 警報／OS 腳沒有模擬，比較器暫存器只能讀寫": ") · the alert／OS pin is not simulated; the comparator registers can only be read and written", "看不懂這個電容值，例如：100n、10u、1000u": "cannot read this capacitance value, e.g. 100n, 10u, 1000u", "點一下元件切換「觸發／沒觸發」（目前": "click the part to toggle \"triggered／not triggered\" (now", "沒觸發": "not triggered", "觸發": "triggered", "損壞了": "damaged", "已開機": "powered on", "沒有開機媒體": "no boot media", "切割墊": "cutting mat", "夜空": "night sky", "方格紙": "grid paper", "木桌": "wooden desk", "淺灰點": "light gray dots", "藍圖": "blueprint", "電路板": "circuit board", "Ticker：第二個參數要放函式的名字，例如 t.attach(0.5, myFunc)": "Ticker: the second argument must be a function name, e.g. t.attach(0.5, myFunc)", "溫度": "Temperature", "濕度": "Humidity", "距離": "Distance", "B 藍": "B blue", "G 綠": "G green", "R 紅": "R red", "橙": "orange", "粉": "pink", " · 類比輸出 ": " · analog output ", " · 數位輸出 ": " · digital output ", "AccelStepper：模擬器只支援 DRIVER、FULL2WIRE、FULL3WIRE、FULL4WIRE、HALF3WIRE、HALF4WIRE，不支援自訂 forward／backward 函式": "AccelStepper: the simulator supports only DRIVER, FULL2WIRE, FULL3WIRE, FULL4WIRE, HALF3WIRE and HALF4WIRE, not custom forward／backward functions", "AccelStepper：這個模式需要 ": "AccelStepper: this mode needs ", "EEPROM.get：位置 ": "EEPROM.get: position ", "EEPROM.put：位置 ": "EEPROM.put: position ", " 個位元組超出範圍（0～": " bytes is out of range (0–", "EEPROM.put／get 目前只支援數字、bool（要存陣列或 struct 請用 EEPROM.write 一個一個寫）": "EEPROM.put／get currently supports only numbers and bool (to store an array or struct, write the bytes one by one with EEPROM.write)", "FastLED.addLeds：第三個引數要是 CRGB 陣列": "FastLED.addLeds: the third argument must be a CRGB array", "Keypad(makeKeymap(按鍵表), 列腳位陣列, 行腳位陣列, 列數, 行數)：列數／行數要和陣列大小一致": "Keypad(makeKeymap(keymap), rowPins, colPins, rows, cols): rows／cols must match the array sizes", "LiquidCrystal 的參數數量不對：要寫 LiquidCrystal(rs, en, d4, d5, d6, d7)（或加上 rw、或 8 條資料線）": "Wrong number of LiquidCrystal arguments: write LiquidCrystal(rs, en, d4, d5, d6, d7) (optionally with rw, or 8 data lines)", "Stepper 要給 2 個或 4 個腳位（Stepper(每圈步數, 腳1, 腳2[, 腳3, 腳4])）": "Stepper needs 2 or 4 pins (Stepper(stepsPerRev, pin1, pin2[, pin3, pin4]))", "decode(&results)：括號裡要放 &results（decode_results 變數的位址）": "decode(&results): put &results inside the parentheses (the address of a decode_results variable)", "模擬器內部錯誤：": "Simulator internal error: ", "模擬器的 OLED 只有內建的 5×7 字型，還不支援 setFont() 載入其它字型": "The simulator OLED has only the built-in 5×7 font; setFont() with other fonts is not supported yet", "模擬器限制": "Simulator limit", "這塊板子沒有已查證的預設 I2C 腳位，請自己指定：Wire.begin(SDA腳, SCL腳)": "This board has no verified default I2C pins; set them yourself: Wire.begin(SDA pin, SCL pin)", "）：這塊板子沒有這支腳": "): this board has no such pin", "：這個": ": this ", " ms 後喚醒": " ms", "（進入深度睡眠": "(entering deep sleep", "，設定 ": ", set ", "；模擬器直接停止程式）": "; the simulator simply stops the program)", " 個腳位": " pins", " 內建電阻": " built-in resistor", " 起的 ": " starting at ", "中文": "中文", "拖到右邊": "Drag to the right", "旋鈕位置（每 1 格 = 轉一個刻度）": "knob position (1 step = one detent)", "旋鈕位置 ": "knob position ", "沒電：+ 腳要接 3.3～5 V、GND 接地（目前 ": "no power: + must connect to 3.3–5 V and GND to ground (now ", "（順時針 = 數字變大）· ": " (clockwise = number goes up) · ", " · 轉一格約 160 ms（每 40 ms 走一個相位，程式要在這段時間內讀到）": " · one detent takes about 160 ms (one phase every 40 ms; your program must read within that time)", "（Arduino 腳位編號模式）": "(Arduino pin-number mode)", "一般板": "Standard board", "ESP32-DevKitC V4（主板）": "ESP32-DevKitC V4 (main board)", "沒有程式編號": "has no code number", "的腳（或這支腳在這塊板子的接線圖上沒有標出來）": " pin (or this pin is not labeled on the board diagram)", "通道": "channel", "還沒有用 ledcAttach / ledcAttachPin 接到腳位": "is not attached to a pin with ledcAttach / ledcAttachPin", "ledcWriteTone：還沒有接到腳位": "ledcWriteTone: not attached to a pin yet", "EEPROM 位置": "EEPROM address", "超出範圍（0～": "out of range (0–", "超出範圍": "out of range", "（第": "(line ", "行）：": "): ", "[提醒]": "[note]", "RP2040 boot ROM → 載入程式": "RP2040 boot ROM → loading program", "STM32 bootloader → 跳到應用程式": "STM32 bootloader → jumping to application", "（模擬的開機訊息）": "(simulated boot messages)", "（電源中斷，程式停止）": "(power lost, program stopped)", "（程式結束）": "(program finished)", "板上穩壓 5V": "on-board 5 V regulator", "板上穩壓 3V3": "on-board 3V3 regulator", "machine.reset()：板子重新啟動": "machine.reset(): board restarting", "deepsleep：進入深度睡眠（程式結束）": "deepsleep: entering deep sleep (program ends)", "OSError: -202（連不到網路：請先 wlan.connect 並等 isconnected() 變 True）": "OSError: -202 (no network: call wlan.connect first and wait until isconnected() is True)", "OSError: [Errno 110] ETIMEDOUT（沒有網路）": "OSError: [Errno 110] ETIMEDOUT (no network)", "尚未執行": "Not running", "沒有電，腳位沒有訊號": "No power — the pins have no signal", "程式有錯誤（看下面的訊息），板子沒有在執行": "The program has errors (see the messages below); the board is not running", "程式還沒有設定任何腳位（pinMode / Pin(…)）": "The program has not set up any pin yet (pinMode / Pin(…))", "等待程式啟動…": "Waiting for the program to start…", "LED 閃爍": "Blink LED", "按鈕控制 LED": "Button controls LED", "呼吸燈": "Breathing LED", "print 計數": "print counter", "序列埠回聲": "Serial echo", "類比讀取": "Analog read", "網頁開關燈": "Web light switch", "上網抓資料": "Fetch data online", "主板 ESP32": "Main board ESP32", "按上方「編譯並執行」，板子通電後程式才會跑": "Press “Compile & run” above — the program runs once the board is powered", "這塊板子沒有電：接上右邊的「USB 線」或自己接電源": "This board has no power: plug in the USB cable on the right or wire a supply", "程式有錯誤，請修正後重新按「編譯並執行」": "The program has errors — fix them and press “Compile & run” again", "執行中（": "Running (", "程式已結束": "Program finished", "支可程式控制的腳": " programmable pins", "這塊板子的接線圖還沒有標出腳位，程式沒辦法接到外面。": "This board’s diagram has no pin labels yet, so the program cannot reach the outside.", "水泥電阻 ±5%": "Cement resistor ±5%", "保險絲電阻": "Fusible resistor", "+ 長腳": "+ long leg", "− 短腳": "− short leg", "18650 鋰電池": "18650 Li-ion battery", "鋰聚合物電池": "LiPo battery", "AA 電池": "AA battery", "AA ×4 電池盒": "AA ×4 battery holder", "鈕扣電池 CR2032": "CR2032 coin cell", "9V 電池": "9 V battery", "ESP32 沒有電：把右邊的「USB 線」接上，或自己接 5V（或 3V3）與 GND": "ESP32 has no power: plug in the USB cable on the right, or wire 5V (or 3V3) and GND yourself", "ESP32 燒掉了：電壓太高（5V 腳": "ESP32 burnt out: voltage too high (5V pin ", "V、3V3 腳": " V, 3V3 pin ", "V）。5V 腳只能接約 5V，3V3 腳最多 3.6V": " V). The 5V pin only takes about 5 V; 3V3 at most 3.6 V", "供電電壓偏高：5V 腳": "Supply voltage high: 5V pin ", "V，建議 5V／3.3V": " V — use 5 V / 3.3 V", "USB 線和外接電源同時接在 5V 腳，建議只留一個": "The USB cable and an external supply are both on the 5V pin — keep only one", "，例如 5V 用 220Ω、12V 用 680Ω、3.3V 用 100Ω（公式：(電壓 −": ", e.g. 220 Ω at 5 V, 680 Ω at 12 V, 100 Ω at 3.3 V (formula: (voltage −", "燒掉了：電流太大（超過 35 mA）。LED 前面要串一顆限流電阻": "Burnt out: current too high (over 35 mA). Put a current-limiting resistor in series with the LED", "可能接反了：長腳（+）要接電壓比較高的那一邊": "Probably reversed: the long leg (+) must go to the higher-voltage side", "短路了：+ 和 − 之間幾乎沒有電阻（電流": "Short circuit: almost no resistance between + and − (current ", "IO23 輸出電流": "IO23 output current", "mA，ESP32 腳位最多約 40 mA，建議加電阻或用電晶體": " mA — an ESP32 pin gives about 40 mA at most; add a resistor or use a transistor", "這條線兩端都接在 ESP32 板子上（": "Both ends of this wire are on the ESP32 board (", "），是不是接錯了？": ") — is it wired wrongly?", "的「": " “", "」腳還沒接線": "” pin is not wired yet", "目前只能接線，還不會運作（只有 ESP32 DevKitC 有電路模擬）": "Wiring only for now; it does not operate yet (only the ESP32 DevKitC has circuit simulation)", "目前只能接線，還沒有電路行為": "Wiring only for now; no circuit behavior yet", "的 − 沒有接到 ESP32 的 GND（要共地才有電流迴路）": "’s − is not connected to the ESP32 GND (a common ground is needed for a current loop)", "縮排和上面不一致": "Indentation does not match the lines above", "字串沒有結尾": "Unterminated string", "模擬器的 Python 子集還不支援「": "The simulator’s Python subset does not support “", "冒號後面要縮排": "The line after a colon must be indented", "for 後面要有 in": "“for” needs “in”", "參數名稱不對": "Wrong parameter name", "裝飾器 @": "Decorator @", "這一行後面多了東西": "Unexpected extra text after this", "這裡不能被指定值": "Cannot assign to this", "三元運算要有 else": "A conditional expression needs else", "* 展開參數": "* argument unpacking", "這裡不能用「": "Cannot use “here: ", "集合 {}": "set {}", "看不懂這裡": "Cannot understand this", "還沒有被設定）": "has not been assigned)", "內部錯誤：": "Internal error: ", "這個東西不能拿來跑迴圈": "This cannot be looped over", "字串不能直接和數字相加，請用 str() 轉換": "A string cannot be added to a number; convert with str()", "division by zero（不能除以 0）": "division by zero", "index out of range（超出範圍）": "index out of range", "這個東西不能用 [] 取值": "This cannot be indexed with []", "模組沒有": "module has no", "，模擬器只內建部分功能）": ", the simulator only has some built in)", "這個東西沒有「": "This object has no “", "() 少了參數「": "() is missing argument “", "函式呼叫太深（遞迴）": "Function calls nested too deep (recursion)", "這個東西不能被呼叫（後面不用加括號）": "This cannot be called (no parentheses needed)", "拆開的數量不對（需要": "Wrong number of values to unpack (need ", "個，拿到": ", got ", "不能對這個東西用 [] 指定": "Cannot assign with [] to this", "不能設定這個屬性": "Cannot set this attribute", "裡沒有": " has no ", "內部錯誤": "Internal error", "range() 的間隔不能是 0": "range() step cannot be 0", "（模擬器只內建：": "(the simulator only has: ", "檔案結尾": "end of file", "這一行結尾少了分號 ;（Arduino 錯誤訊息：expected": "Missing “;” at the end of this line (Arduino error: expected", "少了右括號 )（括號要成對）": "Missing closing parenthesis ) (parentheses must pair up)", "少了右大括號 }（大括號要成對）": "Missing closing brace } (braces must pair up)", "這裡應該要有「": "Expected “", "」，但看到「": "” here, but found “", "這裡應該是名字，但看到「": "Expected a name here, but found “", "還沒有定義": "is not defined", "模擬器還不支援 new／delete（動態記憶體）。請改用固定大小的陣列": "The simulator does not support new/delete (dynamic memory). Use fixed-size arrays", "模擬器還不支援 std::（C++ 標準函式庫，例如 vector、string）。請改用陣列與 String": "The simulator does not support std:: (C++ standard library such as vector, string). Use arrays and String", "模擬器還不支援 template（樣板）": "The simulator does not support templates", "這裡看不懂：「": "Cannot understand: “", "」（運算式寫錯了，或少了分號／括號）": "” (a mistyped expression, or a missing semicolon / bracket)", "模擬器還不支援不定數量參數（...）": "The simulator does not support variadic arguments (...)", "函式參數要有型別（例如 int a），但看到「": "Function parameters need a type (e.g. int a), but found “", "大括號 { 沒有對應的 }（第": "Brace { has no matching } (the block starting at line ", "行開始的區塊沒有結束）": " is not closed)", "do 後面要有 while(…)": "“do” must be followed by while(…)", "switch 的大括號沒有結束": "The switch brace is not closed", "switch 裡面要用 case 或 default 開頭": "Inside switch, start with case or default", "模擬器還不支援 goto": "The simulator does not support goto", "Arduino 不支援例外處理（try／catch／throw）": "Arduino does not support exceptions (try / catch / throw)", "不是已知的型別。模擬器沒有內建這個函式庫（或忘了 #include）。支援的函式庫請看「函式庫」按鈕": "is not a known type. The simulator does not include this library (or #include is missing). See the “Libraries” button for supported ones", "class／struct 的大括號沒有結束": "The class/struct brace is not closed", "class／struct 裡面看不懂「": "Cannot understand inside class/struct: “", "模擬器還不支援 namespace": "The simulator does not support namespace", "」（最上層只能放變數、函式、struct 等宣告）": "” (only variables, functions, structs, etc. can be declared at top level)", "列舉（enum）的值要是常數": "Enum values must be constants", "編譯錯誤": "Compile error ", "字串少了結尾的雙引號 \"": "String is missing its closing double quote \"", "字元常數要用單引號包起來，而且只能放一個字元（例如": "A char constant needs single quotes and exactly one character (e.g.", "看不懂的符號「": "Unknown symbol “", "」（程式裡不能有這個字元；若是中文標點請改成英文半形）": "” (this character is not allowed in code; replace Chinese punctuation with ASCII)", "巨集": "Macro", "的括號沒有成對": "has unbalanced parentheses", "#elif 前面沒有 #if": "#elif without #if", "#else 前面沒有 #if": "#else without #if", "#endif 前面沒有 #if": "#endif without #if", "#define 的寫法不對": "Malformed #define", "有 #if／#ifdef 沒有對應的 #endif": "#if / #ifdef without a matching #endif", "碳膜電阻": "Carbon film resistor", "繞線電阻": "Wirewound resistor", "水泥電阻": "Cement resistor", "貼片電阻": "SMD resistor", "執行錯誤": "Runtime error ", "陣列超出範圍：位置": "Array out of range: index ", "，但陣列長度只有": ", but the array length is only ", "（C 語言不會檢查，真實板子會讀到亂數或當機）": " (C does not check; a real board reads garbage or crashes)", "這個指標還沒有指向任何東西（NULL），不能用 [] 讀取": "This pointer points to nothing (NULL); it cannot be read with []", "字串常數不能修改（請改用 char 陣列）": "String constants cannot be modified (use a char array)", "這個指標還沒有指向任何東西（NULL），不能寫入": "This pointer points to nothing (NULL); it cannot be written to", "這個指標是 NULL（沒有指向任何東西），不能用 * 讀取": "This pointer is NULL (points to nothing); it cannot be read with *", "這個指標是 NULL，不能寫入": "This pointer is NULL; it cannot be written to", "指標是 NULL（沒有指向任何物件），不能用 -> 存取": "The pointer is NULL (points to no object); -> cannot be used", "不能把 String 直接放進數字變數；要用 .toInt() 或 .toFloat()": "A String cannot be put directly into a number variable; use .toInt() or .toFloat()", "這個東西不是陣列，不能用 [ ] 取值": "This is not an array; [ ] cannot be used", "String 不能直接轉型成數字，要用 .toInt()": "A String cannot be cast to a number; use .toInt()", "這裡不能用 { } 清單（只能用在宣告時給初始值）": "A { } list cannot be used here (only as an initializer in a declaration)", "模擬器還不支援這種寫法（": "The simulator does not support this syntax (", "還沒有宣告": "is not declared", "）。可能是名字拼錯、大小寫不對，或忘了先宣告": "). The name may be misspelled, in the wrong case, or not declared yet", "* 只能用在指標上": "* can only be used on pointers", "這個運算只能用在數字上": "This operation only works on numbers", "不支援的運算": "Unsupported operation", "沒有宣告": "is not declared", "找不到成員": "Member not found", "& 只能用在變數、陣列元素或結構成員上": "& can only be used on variables, array elements or struct members", "不能直接對整個陣列「": "Cannot assign to the whole array “", "」賦值（要一個一個元素放）": "” (set the elements one by one)", "這個東西不是陣列，不能用 [ ] 賦值": "This is not an array; [ ] assignment is not allowed", "這個東西": "This object", "沒有叫": "has no member named ", "這裡不能放在 = 的左邊（要放變數、陣列元素或結構成員）": "This cannot be on the left of = (use a variable, array element or struct member)", "物件是空的": "The object is empty", "不能把 String 直接給 char*；要用 .c_str()": "A String cannot be given directly to char*; use .c_str()", "++／-- 只能用在數字或指標上": "++ / -- only work on numbers or pointers", "字串常數 + 數字，在 C++ 不是「接起來」（會變成指標加法，印出亂碼）。要接起來請寫 String(\"文字\") + 數字，或分成多個 Serial.print()": "String constant + number is not concatenation in C++ (it becomes pointer arithmetic and prints garbage). Write String(\"text\") + number, or use several Serial.print() calls", "兩個字串常數不能用 + 相加；要接起來請寫 String(\"甲\") + \"乙\"，或直接寫成 \"甲乙\"": "Two string constants cannot be added with +; write String(\"a\") + \"b\", or just \"ab\"", "」兩邊要是數字（目前是": "” needs numbers on both sides (currently ", "浮點數不能用": "Floats cannot use ", "移位": "shift", "整數不能除以 0（真實板子會得到錯誤的結果或當機）": "Integers cannot be divided by 0 (a real board gives a wrong result or crashes)", "浮點數不能用 % 取餘數（可改用 fmod）": "Floats cannot use % (use fmod)", "整數不能用 0 取餘數": "Integer modulo by 0", "浮點數不能用 & 運算": "Floats cannot use &", "浮點數不能用 | 運算": "Floats cannot use |", "浮點數不能用 ^ 運算": "Floats cannot use ^", "字串(char*)": "string (char*)", "陣列": "array", "指標": "pointer", "這塊板子不支援": "This board does not support ", "這裡要放字元陣列（例如 char buf[20]）": "A char array is needed here (e.g. char buf[20])", "字元陣列太小：要放": "Char array too small: needs ", "個字元（含結尾），但只有": " characters (including the terminator), but only ", "格。真實板子會寫壞其他變數！": " slots. A real board would corrupt other variables!", "程式呼叫 exit()，已結束": "The program called exit() and ended", "這不是函式，不能呼叫（括號前面要是函式名稱）": "This is not a function and cannot be called (a function name must come before the parenthesis)", "() 的參數不對：它需要": "() has the wrong arguments: it needs ", "個參數，你給了": " arguments, you gave ", "個（或型別不合）": " (or the types do not match)", "函式呼叫層數太多（遞迴沒有結束條件？）。真實板子的記憶體會被用光而當機": "Function calls nested too deep (recursion without a stop condition?). A real board would run out of memory and crash", "() 這個函式（模擬器支援：": "() function (the simulator supports: ", "() 這個函式（它的型別是": "() function (its type is ", "() 這個成員函式": "() member function", "() 這個函式（模擬器還沒支援，或名字拼錯了）": "() function (not supported by the simulator yet, or misspelled)", "模擬器不認得": "The simulator does not recognize ", "Serial 後面要接 .print()／.println() 等函式": "Serial must be followed by a function such as .print() / .println()", "沒有宣告（Arduino 錯誤：": "is not declared (Arduino error: ", "）。函式名字拼錯、大小寫不對，或需要 #include 對應的函式庫": "). The function name may be misspelled, in the wrong case, or its library needs #include", "陣列大小一定要是「常數」（可以用數字、#define 或 const int）；變數的值在執行時才會知道，C 不能拿它當陣列大小": "Array size must be a constant (a number, #define or const int); a variable’s value is only known at run time, so C cannot use it as an array size", "初始值太多：陣列只有": "Too many initializers: the array has only ", "格，但你放了": " slots, but you gave ", "二維陣列的每一列要用 { } 包起來": "Each row of a 2-D array needs { }", "這裡不能再用 { }": "{ } cannot be used here again", "個欄位": " fields", "二維陣列只有第一個大小可以省略": "Only the first size of a 2-D array can be omitted", "沒有指定大小（要寫 [數字]，或在宣告時用 { } 給初始值）": "No size given (write [number], or give an initializer with { })", "字串太長，放不進 char": "String too long to fit in char", "陣列的初始值要用 { } 包起來": "An array initializer needs { }", "auto 一定要給初始值，才知道它是什麼型別": "auto needs an initial value to know its type", "參考（&）宣告時一定要指定它參考的變數": "A reference (&) must be bound to a variable when declared", "這裡不能用 { } 清單": "A { } list cannot be used here", "型別不合：不能把": "Type mismatch: cannot put ", "放進": " into a ", "變數": " variable", "不能把字串／陣列放進數字變數": "A string / array cannot be put into a number variable", "這個東西不是陣列，不能用 for (x : …) 走訪": "This is not an array; for (x : …) cannot iterate over it", "模擬器還不支援這種陳述句（": "The simulator does not support this statement (", "找不到類別": "Class not found", "找不到 void setup()：Arduino 程式一定要有 void setup() { } 和 void loop() { }": "void setup() not found: an Arduino program must have void setup() { } and void loop() { }", "找不到 void loop()：Arduino 程式一定要有 void setup() { } 和 void loop() { }": "void loop() not found: an Arduino program must have void setup() { } and void loop() { }", "IO22 對 GND": "IO22 to GND", "蜂鳴器": "Buzzer", "按鈕": "Button", "編碼器": "Encoder", "溫濕度": "Temp & humidity", "繼電器": "Relay", "馬達": "Motor", "三用電表": "Multimeter", "電位器": "Potentiometer", "光敏": "Photosensor", "ESP32-2432S028R（CYD 黃色小電視）": "ESP32-2432S028R (CYD “Cheap Yellow Display”)", "ESP32-H4 開發板": "ESP32-H4 dev board", "Raspberry Pi Pico 2（附排針）": "Raspberry Pi Pico 2 (with headers)", "Raspberry Pi Pico 2 W（附排針）": "Raspberry Pi Pico 2 W (with headers)", "Adafruit Feather（標準排列：M0／32u4）": "Adafruit Feather (standard layout: M0 / 32u4)", "ESP32-S3 SuperMini（正面＋背面）": "ESP32-S3 SuperMini (front + back)", "ESP32 38P 螺絲端子擴充板": "ESP32 38P screw-terminal expansion board", "ESP32-CAM-MB 下載底座": "ESP32-CAM-MB programming base", "XIAO 擴充底座": "XIAO expansion base", "外形與腳位名稱已對照官方文件。": "Shape and pin names checked against the official docs.", "腳位順序對照 Espressif 官方使用者指南的 34 腳表（1–17、18–34）；官方表未說明實際朝向，左右兩排依編號分開。": "Pin order follows the 34-pin table in the Espressif user guide (1–17, 18–34); the table gives no real orientation, so the two rows are split by number.", "腳位順序對照 Espressif 官方使用者指南（J2、J3 各 20 腳）。": "Pin order follows the Espressif user guide (J2 and J3, 20 pins each).", "外形與腳位來自 Wokwi 開源開發板資料；可作接線參考，細節仍以板子實物為準。": "Shape and pins come from Wokwi’s open board data; fine for wiring reference, but check the real board for details.", "腳位順序對照 Espressif 官方使用者指南（J1、J3 各 22 腳）。": "Pin order follows the Espressif user guide (J1 and J3, 22 pins each).", "腳位順序對照 Espressif 官方使用者指南（J1、J3 各 15 腳；與 C3-DevKitC-02 相同，只有 J3 第 13 腳是 NC）。": "Pin order follows the Espressif user guide (J1 and J3, 15 pins each; same as C3-DevKitC-02, only J3 pin 13 is NC).", "腳位順序對照 Espressif 官方使用者指南（J1、J3 各 15 腳；G＝GND）。": "Pin order follows the Espressif user guide (J1 and J3, 15 pins each; G = GND).", "腳位順序對照 Espressif 官方使用者指南（J1、J3 各 15 腳；官方表未說明實際朝向）。": "Pin order follows the Espressif user guide (J1 and J3, 15 pins each; the table gives no real orientation).", "腳名採 NodeMCU 板面印刷（D0–D8、SD0–SD3、CMD、CLK、A0）；順序依常見排列。": "Pin names follow the NodeMCU silkscreen (D0–D8, SD0–SD3, CMD, CLK, A0); order is the usual layout.", "舊版 NodeMCU，腳位與 V1.0 類似；僅示意。": "Older NodeMCU with pins similar to V1.0; illustrative only.", "D1 mini 常見腳位（RST、A0、D0、D5–D8、3V3 ／ TX、RX、D1–D4、GND、5V）；D 編號是板面印刷，對應的 GPIO 要查 Wemos 文件。": "Common D1 mini pins (RST, A0, D0, D5–D8, 3V3 / TX, RX, D1–D4, GND, 5V); D numbers are silkscreen labels — look up the matching GPIO in the Wemos docs.", "模組本體 16 腳（RST、ADC、EN、GPIO16/14/12/13、VCC ／ GND、GPIO15/2/0/4/5、RXD、TXD）；通常要焊在轉接板上用。": "Bare module with 16 pins (RST, ADC, EN, GPIO16/14/12/13, VCC / GND, GPIO15/2/0/4/5, RXD, TXD); normally soldered onto an adapter board.", "腳位名稱對照 Arduino 官方 pinout（IOREF、NC、3V3、5V、GND×2、VIN、A0–A5、D0–D13）。": "Pin names follow the official Arduino pinout (IOREF, NC, 3V3, 5V, GND×2, VIN, A0–A5, D0–D13).", "排針與 UNO R3 相同（形狀相容）；R4 另有 SWD、VRTC、OFF 等額外接點，這裡沒畫。": "Headers match the UNO R3 (shape-compatible); the R4 also has SWD, VRTC and OFF pads that are not drawn here.", "排針與 UNO R3 相同；另有 ESP32-S3 Wi-Fi/BLE 與 12×8 LED 矩陣，這裡沒畫。": "Headers match the UNO R3; it also has an ESP32-S3 Wi-Fi/BLE module and a 12×8 LED matrix, which are not drawn.", "外形與排針與 UNO 相同，主控是 ATmega32U4（內建 USB）。": "Same shape and headers as the UNO, but with an ATmega32U4 (built-in USB).", "Arduino Micro（ATmega32U4，Pro Micro 的官方版本）；排列與 Pro Micro 不同，這裡採官方腳名但順序為示意。": "Arduino Micro (ATmega32U4, the official Pro Micro counterpart); the layout differs from Pro Micro — official pin names, illustrative order.", "上排接 UNO 形排針與 D14–D21（序列埠 1–3、I²C），下排 A0–A15，右側雙排 D22–D53。": "Top row has UNO-style headers and D14–D21 (serial 1–3, I²C), the bottom row A0–A15, and the right double row D22–D53.", "腳位順序對照 Arduino Nano 官方手冊 v2.3（左 D1/TX…D12，右 VIN…D13，USB 在上）。": "Pin order follows the Arduino Nano manual v2.3 (left D1/TX…D12, right VIN…D13, USB on top).", "排針與 Nano 同形狀；主控 ATMega4809。": "Same header shape as the Nano; the MCU is an ATMega4809.", "採 Nano 33 系列共用排列（左 D13…VIN，右 D12…D1/TX）；各型號少數腳位功能不同，未逐一核對。": "Uses the shared Nano 33 layout (left D13…VIN, right D12…D1/TX); a few pin functions differ per model and were not checked one by one.", "腳位順序對照 Arduino 官方 pinout（ABX00071）。": "Pin order follows the official Arduino pinout (ABX00071).", "常見 6 腳 FTDI 序列接頭＋兩側排針的排列；腳位順序依市售板，不同廠牌略有差異。": "Common layout with a 6-pin FTDI serial header plus side headers; pin order follows retail boards and varies slightly by maker.", "8 腳 DIP 腳位對照 Microchip 資料表（RESET/PB5、PB3、PB4、GND、PB0、PB1、PB2、VCC）。": "8-pin DIP pinout from the Microchip datasheet (RESET/PB5, PB3, PB4, GND, PB0, PB1, PB2, VCC).", "40 針排針；RP1 晶片管理 GPIO（驅動強度 2／4／8／12 mA）。": "40-pin header; the RP1 chip manages the GPIO (drive strength 2 / 4 / 8 / 12 mA).", "40 針排針；雙 micro-HDMI、USB-C 供電。": "40-pin header; dual micro-HDMI, USB-C power.", "40 針排針；4 個 USB 2.0、全尺寸 HDMI。": "40-pin header; four USB 2.0 ports, full-size HDMI.", "40 針排針。": "40-pin header.", "40 針排針；沒有乙太網路孔、只有 1 個 USB。": "40-pin header; no Ethernet port, only one USB.", "40 針排針（沒有內建 Wi-Fi）。": "40-pin header (no built-in Wi-Fi).", "40 針排針（第一代 B+ 起）。": "40-pin header (from the first B+).", "40 針排針位置（出廠不一定焊上排針）；mini-HDMI。": "40-pin header position (headers are not always soldered); mini-HDMI.", "Zero 加上 Wi-Fi 與藍牙；排針位置同 Zero。": "Zero plus Wi-Fi and Bluetooth; same header position as the Zero.", "四核心；40 針排針位置（可能未焊）。": "Quad-core; 40-pin header position (may be unsoldered).", "IO 板把 Compute Module 的腳位引出（含 40 針排針）。外形與腳位對應尚未逐一核對。": "The IO board breaks out the Compute Module pins (including a 40-pin header). Shape and pin mapping not checked one by one.", "鍵盤電腦（Pi 4 晶片）。40 針排針在背面，方向與一般板子轉 180°。": "Keyboard computer (Pi 4 chip). The 40-pin header is on the back, rotated 180° from a normal board.", "鍵盤電腦（Pi 5 晶片，8 GB）。40 針排針在背面，方向與一般板子轉 180°。": "Keyboard computer (Pi 5 chip, 8 GB). The 40-pin header is on the back, rotated 180° from a normal board.", "鍵盤電腦（16 GB、內建 256 GB SSD、機械軸）。40 針排針在背面。": "Keyboard computer (16 GB, built-in 256 GB SSD, mechanical switches). The 40-pin header is on the back.", "Feather 標準 16＋12 腳排列；ESP32、nRF52、RP2040 版的腳名略有不同，請看各型號文件。": "Standard Feather 16 + 12 pin layout; pin names differ slightly between the ESP32, nRF52 and RP2040 versions — see each model’s docs.", "SparkFun Pro Micro 與大量相容板的腳位；這種板子的 D 編號與 Arduino Micro 不同，請以板面印刷為準。": "Pins of the SparkFun Pro Micro and many compatibles; its D numbers differ from the Arduino Micro — go by the silkscreen.", "迷你 USB 開發板：P0–P5、5V、GND、VIN；P3/P4 同時是 USB 資料線，P5 預設是 RESET。": "Mini USB dev board: P0–P5, 5V, GND, VIN; P3/P4 double as USB data lines and P5 is RESET by default.", "14 腳排列同 XIAO 家族（左 D0–D6，右 5V、GND、3V3、D10–D7），已與 Wokwi XIAO ESP32 板的腳位順序比對；功能分配依晶片不同。": "14-pin layout shared by the XIAO family (left D0–D6, right 5V, GND, 3V3, D10–D7), compared against the Wokwi XIAO ESP32 pin order; functions vary by chip.", "正面與背面接腳；外形與腳位尚未對照資料表。": "Front and back pins; shape and pins not yet checked against a datasheet.", "38 腳 ESP32 開發板插在中間排座，每支腳位同時引出排針座與螺絲端子（1 腳變 2 組），免焊接接線。僅適用 38 腳版，30 腳版不適用。": "A 38-pin ESP32 board plugs into the middle sockets and every pin comes out on both a header and a screw terminal (1 pin → 2), no soldering needed. 38-pin version only, not for the 30-pin one.", "ESP32-CAM 疊在底座上，內建 CH340C USB 轉序列晶片，附 RESET 與 IO0 按鍵，可直接用 USB 上傳程式。": "The ESP32-CAM stacks on this base, which has a CH340C USB-to-serial chip and RESET / IO0 buttons, so you can upload over USB directly.", "XIAO 的 14 支腳全部引出，8 個 Grove 接頭（含 2 個 I2C、1 個 UART），內建電池充電、電源開關與充電指示燈。接頭與腳位的對應尚未核對，僅供外觀參考。": "All 14 XIAO pins are broken out with 8 Grove connectors (2 × I2C, 1 × UART), battery charging, a power switch and a charge LED. Connector-to-pin mapping not checked — appearance only.", "含 0.96\" OLED、RTC（PCF8563，CR1220 備援電池）、microSD（CS 接 D2）、蜂鳴器（預設 A3）、使用者按鍵、RESET、Grove（I2C×2、UART、A0/D0）、JST 鋰電池接頭、5V 伺服接頭與 SWD 排針。其餘腳位對應尚未核對。": "Includes a 0.96\" OLED, RTC (PCF8563, CR1220 backup battery), microSD (CS on D2), buzzer (default A3), user button, RESET, Grove (I2C ×2, UART, A0/D0), JST LiPo connector, 5 V servo header and SWD pins. Other pin mappings not checked.", "MicroPython：按鈕接 IO22（另一腳接 GND），LED 接 IO23": "MicroPython: button on IO22 (other leg to GND), LED on IO23", "按下按鈕（接到 GND）就亮": "lights up while the button (to GND) is pressed", "：按下按鈕（接 GND）LED 就亮": ": press the button (to GND) and the LED lights up", "開機完成": "Boot complete", "呼吸燈：用 PWM 讓 LED 慢慢變亮再變暗": "Breathing LED: fade the LED up and down with PWM", "序列埠回聲：在下面輸入文字按 Enter": "Serial echo: type text below and press Enter", "請輸入文字：": "Type some text:", "你說：": "You said: ", "網頁開關燈：連上 Wi-Fi 後，到右邊「網路」面板的虛擬瀏覽器，輸入板子的 IP 就能開關 LED": "Web light switch: after joining Wi-Fi, open the virtual browser in the Network panel on the right and enter the board’s IP to toggle the LED", "LED 控制": "LED control", "開</a>": "On</a>", "關</a>": "Off</a>", "連線中": "Connecting", "上網抓資料：虛擬網際網路會回傳固定格式的天氣／時間 JSON": "Fetch data online: the virtual internet returns fixed-format weather / time JSON", "呼吸燈（PWM）": "Breathing LED (PWM)", "目前序列埠輸入只支援 C/C++ 範例；這裡示範 print 輸出": "Serial input is only supported in the C/C++ examples; this one demonstrates print output", "計數": "count", "連 Wi-Fi 並抓時間": "Join Wi-Fi and fetch the time", "塊結果": "boards", "C / C++（Arduino）": "C / C++ (Arduino)", "背景": "Background", "輸出 ": "out ", "輸入 ": "in ", "輸入板子的 IP": "enter the board’s IP", "王小明": "Xiaoming Wang", "林小美": "Xiaomei Lin", "陳阿傑": "Ajie Chen", "黃小華": "Xiaohua Huang", "張雅婷": "Yating Zhang", "李大雄": "Daxiong Li", "吳靜香": "Jingxiang Wu", "周胖虎": "Panhu Zhou", "劉阿豪": "Ahao Liu", "蔡小琪": "Xiaoqi Cai", "許子軒": "Zixuan Xu", "鄭怡君": "Yijun Zheng", "謝志明": "Zhiming Xie", "張小雯": "Xiaowen Zhang", "趙大衛": "David Zhao", "王老師": "Mr. Wang", "李老師": "Ms. Li", "新老師": "New teacher", "管理員": "Admin", "系統": "System", "ESP32 入門": "ESP32 Basics", "Arduino 社團": "Arduino Club", "物聯網專題": "IoT Project", "資訊科技 · 三年三班": "Computing · Class 3-3", "社團 · 週三下午": "Club · Wed afternoon", "資訊科技 · 二年一班": "Computing · Class 2-1", "三年三班": "Class 3-3", "二年一班": "Class 2-1", "電腦教室": "Computer lab", "創客教室": "Maker room", "第一個 LED：讓燈閃起來": "First LED: make it blink", "讀取溫濕度（DHT22）": "Read temperature & humidity (DHT22)", "伺服馬達掃描": "Servo sweep", "把 LED 與 220Ω 電阻接到 ESP32 的 IO23，寫程式讓它每秒閃一次。完成後按「標示為已繳交」。": "Wire an LED and a 220Ω resistor to ESP32 IO23 and make it blink once per second. When done, press “Mark as turned in”.", "按下按鈕 LED 才亮。注意按鈕要用內部上拉，並想想為什麼。": "The LED lights only while the button is pressed. Use the internal pull-up for the button — and think about why.", "用序列埠印出溫度與濕度，並把結果截圖。": "Print the temperature and humidity on the serial port and take a screenshot of the result.", "讓伺服馬達從 0 度轉到 180 度再轉回來。": "Turn the servo from 0° to 180° and back.", "單元 1：數位輸出": "Unit 1: Digital output", "單元 2：數位輸入": "Unit 2: Digital input", "單元 3：感測器": "Unit 3: Sensors", "歡迎來到 ESP32 入門！第一週請先到「專案」建立一個空白專案，熟悉工作區。": "Welcome to ESP32 Basics! In week 1, create a blank project under “Projects” and get familiar with the workspace.", "社課帶筆電就好，零件都在模擬器裡。": "Just bring a laptop to club — all the parts are in the simulator.", "建立示範資料（含學號、座號名冊）": "Created demo data (with student IDs and seat roster)", "閃爍 LED": "Blink LED", "讀溫濕度": "Read temp & humidity", "伺服馬達": "Servo motor", "基礎元件": "Basic parts", "待批改": "To grade", "進行中": "In progress", "已批改": "Graded", "已繳交": "Turned in", "未繳交": "Not turned in", "截止 ": "Due ", "在學": "Enrolled", "訪客": "Guest", "向班上宣布事情…": "Announce something to your class…", "修改學生資料 ": "Edited student ", "修改自己的密碼": "Changed own password", "刪除作業 ": "Deleted assignment ", "刪除專案 ": "Deleted project ", "刪除班級 ": "Deleted class ", "匯入名冊：新增 ": "imported roster: new ", "新增學生 ": "added student ", "發布公告": "posted an announcement", "指派作業 ": "assigned ", "、加入 ": ", existing ", "、略過 ": ", skipped ", "、錯誤 ": ", errors ", "學生註冊 ": "Student sign-up ", "封存班級 ": "Archived class ", "還原班級 ": "Restored class ", "建立專案 ": "Created project ", "建立班級 ": "Created class ", "忘記密碼重設 ": "Forgot-password reset ", "拒絕老師申請 ": "Rejected teacher request ", "收回作業「": "Withdrew assignment “", "更新公告": "Updated announcement", "核准老師 ": "Approved teacher ", "注銷帳號 ": "Deleted account ", "管理員刪除帳號 ": "Admin deleted account ", "管理員重設學生 ": "Admin reset student ", " 的密碼": "’s password", "繳交作業「": "Turned in assignment “", "老師申請 ": "Teacher request ", "解鎖 ": "Unlocked ", "設定管理員 ": "Made admin ", "許願 ": "Wish ", "許願「": "Wish “", "重設 ": "Reset ", " 的班級代碼": "’s class code", "首次登入修改密碼（": "First sign-in password change (", "停用學生帳號 ": "Disabled student account ", "啟用學生帳號 ": "Enabled student account ", "停用 ": "Disabled ", "啟用 ": "Enabled ", "儲存作業草稿 ": "Saved assignment draft ", "排程作業 ": "Scheduled assignment ", "帳號和密碼都要填": "Enter both ID and password", "帳號或密碼不對": "Wrong ID or password", "查無帳號": "No such account", "已鎖定": "Locked", "已停用": "Disabled", "待核准": "Pending approval", "已登入": "Signed in", "例如：": "e.g. ", "例如:": "e.g. ", "讓 LED 閃起來": "make an LED blink", "要做什麼、怎麼算完成": "What to do and how it counts as done", "單元 1": "Unit 1", "回覆這位學生（只有他看得到）": "Reply to this student (only they can see it)", "搜尋學號或姓名": "Search ID or name"}, R = [["LED 閃爍：LED（串電阻）接\\s*(\\w+)\\s*腳", "Blink: LED (with resistor) on pin $1"], ["旋鈕（電位器）中間腳接\\s*(\\w*)", "potentiometer (knob) middle pin to $1"], ["(\\d+)\\s*腳", "$1 pins"], ["(\\d+) 條", "$1 wires"], ["再顯示更多（還有 (\\d+) 項）", "Show $1 more"], ["第 (\\d+) / (\\d+) 頁", "Page $1 / $2"], ["(\\d+) 塊結果", "$1 boards"], ["共 (\\d+) 塊 ·", "$1 boards ·"], ["已加入專案 (\\d+) 塊", "$1 in project"], ["共 ([\\d,]+) 個元件 · 真實外觀圖來自 Fritzing 開源零件庫（CC BY-SA 3.0）", "$1 parts · real photos from the open-source Fritzing parts library (CC BY-SA 3.0)"], ["單元\\s*(\\d+)\\s*[：:]\\s*", "Unit $1: "], ["(\\d+)\\s*位學生", "$1 students"], ["(\\d+)\\s*份作業", "$1 assignments"], ["^在 (.+?) (?=發布公告|匯入名冊|新增學生|指派作業)", "$1: "], ["^把 (.+?) 移出 (.+)$", "Removed $1 from $2"], ["^例如\\s*[：:]?\\s*", "e.g. "], ["([RGB]) 亮", "$1 on"], ["([RGB]) 滅", "$1 off"], ["CLK 高", "CLK high"], ["CLK 低", "CLK low"], ["、DT 高", ", DT high"], ["、DT 低", ", DT low"], ["(\\d+) 格(?![一-鿿])", "$1 steps"], ["第 (\\d+) 路 ", "channel $1 "], ["第 (\\d+) 鍵", "key $1"]], X = {"王": "W", "林": "L", "陳": "C", "張": "Z", "李": "L", "吳": "W", "周": "Z", "劉": "L", "蔡": "C", "許": "X", "鄭": "Z", "謝": "X", "趙": "Z", "管": "A", "紅": "Red", "綠": "Green", "黃": "Yellow", "藍": "Blue", "白": "White", "橘": "Orange", "腳": "pins", "板子": "Board", "個": ""};
  var CJK = /[一-鿿（）：，。、；？！「」　～]/, keys = Object.keys(G).sort(function (a, b) { return b.length - a.length; });
  var ALT = new RegExp(keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g');
  var RR = R.map(function (r) { return [new RegExp(r[0], 'g'), r[1]]; });
  var PUN = { '（': ' (', '）': ')', '：': ': ', '，': ', ', '。': '. ', '、': ', ', '；': '; ', '？': '?', '！': '!', '「': '“', '」': '”', '　': ' ', '～': '–', '·': '·' };
  function lang() { try { return JSON.parse(localStorage.getItem('esp32lab.lang')) === 'en' ? 'en' : 'zh'; } catch (e) { return 'zh'; } }
  var cache = {};
  function tr(s) {
    if (!CJK.test(s)) return s;
    if (cache[s] !== undefined) return cache[s];
    var t = s.trim(), pre = s.slice(0, s.length - s.replace(/^\s+/, '').length), suf = s.slice(s.replace(/\s+$/, '').length), o;
    if (X.hasOwnProperty(t)) o = pre + X[t] + suf;
    else if (G.hasOwnProperty(t)) o = pre + G[t] + suf;
    else {
      o = s; RR.forEach(function (r) { o = o.replace(r[0], r[1]); });
      o = o.replace(ALT, function (m) { return G[m]; });
      if (o !== s || !/[一-鿿]/.test(s)) o = o.replace(/[（）：，。、；？！「」　～]/g, function (c) { return PUN[c]; }).replace(/ {2,}/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').replace(/ ([,.;:?!])/g, '$1');
    }
    if (Object.keys(cache).length > 4000) cache = {};
    cache[s] = o; return o;
  }
  function trc(c) {
    if (!CJK.test(c)) return c;
    var o = c; RR.forEach(function (r) { o = o.replace(r[0], r[1]); });
    o = o.replace(ALT, function (m) { return G[m]; });
    return o.replace(/[（）：，。、；？！「」　～]/g, function (ch) { return PUN[ch]; });
  }
  var ATTR = ['placeholder', 'title', 'aria-label', 'alt'];
  var tn = new WeakMap(), an = new WeakMap(), on = false, obs = null, busy = false;
  function doText(n) {
    var v = n.nodeValue, r = tn.get(n);
    if (r && v === r.t) return;
    if (!CJK.test(v)) { if (r) tn.delete(n); return; }
    var t = tr(v); tn.set(n, { o: v, t: t });
    if (t !== v) n.nodeValue = t;
  }
  function doAttr(el) {
    if (!el.getAttribute) return;
    var m = an.get(el) || {};
    ATTR.forEach(function (a) {
      var v = el.getAttribute(a); if (v === null) return;
      var r = m[a]; if (r && v === r.t) return;
      if (!CJK.test(v)) { delete m[a]; return; }
      var t = tr(v); m[a] = { o: v, t: t }; if (t !== v) el.setAttribute(a, t);
    });
    an.set(el, m);
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { var tg = root.tagName; if (tg === 'SCRIPT' || tg === 'STYLE' || tg === 'TEXTAREA') return; doAttr(root); }
    var w = document.createTreeWalker(root, 5, null), n = w.nextNode();
    while (n) {
      if (n.nodeType === 3) { var pt = n.parentNode && n.parentNode.tagName; if (pt !== 'SCRIPT' && pt !== 'STYLE' && pt !== 'TEXTAREA') doText(n); }
      else if (n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') doAttr(n);
      n = w.nextNode();
    }
  }
  function restore(root) {
    var w = document.createTreeWalker(root, 5, null), n = w.nextNode();
    while (n) {
      if (n.nodeType === 3) { var r = tn.get(n); if (r && n.nodeValue === r.t) { n.nodeValue = r.o; } tn.delete(n); }
      else { var m = an.get(n); if (m) { Object.keys(m).forEach(function (a) { if (n.getAttribute(a) === m[a].t) n.setAttribute(a, m[a].o); }); an.delete(n); } }
      n = w.nextNode();
    }
  }
  function onMut(list) {
    if (busy) return; busy = true;
    try {
      list.forEach(function (m) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttr(m.target);
        else m.addedNodes.forEach(function (a) { walk(a); });
      });
    } finally { busy = false; obs.takeRecords(); }
  }
  function start() {
    if (on) return; on = true;
    obs = new MutationObserver(onMut);
    walk(document.documentElement);
    obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  function stop() {
    if (!on) return; on = false;
    if (obs) { obs.disconnect(); obs = null; }
    restore(document.documentElement);
  }
  function apply() { if (lang() === 'en') start(); else stop(); }
  function set(l) { try { localStorage.setItem('esp32lab.lang', JSON.stringify(l === 'en' ? 'en' : 'zh')); } catch (e) { } apply(); }
  FX.I = { code: function (c) { return lang() === 'en' ? trc(c) : c; }, lang: lang, set: set, tr: tr, apply: apply, toggle: function () { var l = lang() === 'en' ? 'zh' : 'en'; set(l); return l; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
  window.addEventListener('storage', function (e) { if (e.key === 'esp32lab.lang') apply(); });
})();
