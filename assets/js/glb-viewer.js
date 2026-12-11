/*
 * glb-viewer.js — visor WebGL mínimo para un GLB.
 *
 * Sin three.js ni model-viewer: parsea el contenedor glTF binario, sube los
 * buffers y pinta con un shader lambert + especular. Se gira arrastrando,
 * zoom con la rueda, y se auto-rota cuando nadie lo toca.
 *
 * Uso:
 *   GlbViewer.attach(canvas, '/assets/3d/foo.glb', { background: '#0c0e12' });
 */
(function (root) {
  'use strict';

  // ── matrices (column-major, como WebGL) ─────────────────────────────────
  function perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  function lookAt(eye, center, up) {
    var z = norm(sub(eye, center)), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
    ]);
  }
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var i = 0; i < 4; i++) {
      for (var j = 0; j < 4; j++) {
        o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
      }
    }
    return o;
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  // ── glTF binario ────────────────────────────────────────────────────────
  function parseGLB(buf) {
    var dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a GLB');
    var json = null, bin = null, off = 12;
    while (off < dv.byteLength) {
      var len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      var body = buf.slice(off + 8, off + 8 + len);
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(body));
      else if (type === 0x004E4942) bin = body;
      off += 8 + len + ((4 - (len % 4)) % 4);
    }
    return { json: json, bin: bin };
  }

  // ── shaders ─────────────────────────────────────────────────────────────
  var VS = [
    'attribute vec3 aPos; attribute vec3 aNor;',
    'uniform mat4 uMVP; uniform mat4 uMV; uniform mat3 uN;',
    'varying vec3 vN; varying vec3 vV;',
    'void main(){',
    '  vec4 mv = uMV * vec4(aPos, 1.0);',
    '  vN = normalize(uN * aNor);',
    '  vV = -mv.xyz;',
    '  gl_Position = uMVP * vec4(aPos, 1.0);',
    '}'
  ].join('\n');

  var FS = [
    'precision mediump float;',
    'uniform vec3 uColor; uniform float uAlpha; uniform vec3 uLight;',
    'varying vec3 vN; varying vec3 vV;',
    'void main(){',
    '  vec3 n = normalize(vN); vec3 v = normalize(vV);',
    '  vec3 l1 = normalize(uLight);',
    '  vec3 l2 = normalize(vec3(-0.5, -0.3, 0.8));',
    '  float d1 = max(dot(n, l1), 0.0);',
    '  float d2 = max(dot(n, l2), 0.0) * 0.35;',
    '  vec3 h = normalize(l1 + v);',
    '  float spec = pow(max(dot(n, h), 0.0), 48.0) * 0.35;',
    '  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.18;',
    '  vec3 col = uColor * (0.22 + 0.78 * d1 + d2) + vec3(spec + rim);',
    '  gl_FragColor = vec4(col, uAlpha);',
    '}'
  ].join('\n');

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  // ── visor ───────────────────────────────────────────────────────────────
  function attach(canvas, url, opts) {
    opts = opts || {};
    var gl = canvas.getContext('webgl', { antialias: true, alpha: true });
    if (!gl) {
      canvas.parentNode.classList.add('is-nogl');
      return null;
    }

    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    var loc = {
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aNor: gl.getAttribLocation(prog, 'aNor'),
      uMVP: gl.getUniformLocation(prog, 'uMVP'),
      uMV: gl.getUniformLocation(prog, 'uMV'),
      uN: gl.getUniformLocation(prog, 'uN'),
      uColor: gl.getUniformLocation(prog, 'uColor'),
      uAlpha: gl.getUniformLocation(prog, 'uAlpha'),
      uLight: gl.getUniformLocation(prog, 'uLight')
    };

    var prims = [], radius = 1;
    var yaw = -0.9, pitch = 0.55, dist = 3, target = [0, 0, 0];
    var dragging = false, lastX = 0, lastY = 0, idle = 0, auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;

    function upload(gltf, bin) {
      var mins = [Infinity, Infinity, Infinity], maxs = [-Infinity, -Infinity, -Infinity];
      var idxBufs = [];

      gltf.meshes.forEach(function (mesh) {
        mesh.primitives.forEach(function (prim) {
          var posAcc = gltf.accessors[prim.attributes.POSITION];
          var norAcc = gltf.accessors[prim.attributes.NORMAL];
          var idxAcc = gltf.accessors[prim.indices];

          var pView = gltf.bufferViews[posAcc.bufferView];
          var pos = new Float32Array(bin, (pView.byteOffset || 0) + (posAcc.byteOffset || 0), posAcc.count * 3);
          var nView = gltf.bufferViews[norAcc.bufferView];
          var nor = new Float32Array(bin, (nView.byteOffset || 0) + (norAcc.byteOffset || 0), norAcc.count * 3);
          var iView = gltf.bufferViews[idxAcc.bufferView];
          var idx = idxAcc.componentType === 5123
            ? new Uint16Array(bin, (iView.byteOffset || 0) + (idxAcc.byteOffset || 0), idxAcc.count)
            : new Uint32Array(bin, (iView.byteOffset || 0) + (idxAcc.byteOffset || 0), idxAcc.count);

          for (var i = 0; i < pos.length; i += 3) {
            for (var k = 0; k < 3; k++) {
              var v = pos[i + k];
              if (v < mins[k]) mins[k] = v;
              if (v > maxs[k]) maxs[k] = v;
            }
          }

          var pb = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, pb);
          gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
          var nb = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, nb);
          gl.bufferData(gl.ARRAY_BUFFER, nor, gl.STATIC_DRAW);
          var ib = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
          idxBufs.push(idx);

          var mat = (gltf.materials && gltf.materials[prim.material]) || {};
          var c = (mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorFactor) || [0.7, 0.7, 0.7, 1];
          prims.push({
            pos: pb, nor: nb, idx: ib, count: idx.length,
            type: idxAcc.componentType === 5123 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
            color: [c[0], c[1], c[2], c.length > 3 ? c[3] : 1]
          });
        });
      });

      radius = 0.5 * Math.hypot(maxs[0] - mins[0], maxs[1] - mins[1], maxs[2] - mins[2]);
      target = [(mins[0] + maxs[0]) / 2, (mins[1] + maxs[1]) / 2, (mins[2] + maxs[2]) / 2];
      dist = radius * 3.7;
      draw();
    }

    function draw() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);

      var cp = Math.cos(pitch), eye = [
        target[0] + dist * cp * Math.cos(yaw),
        target[1] + dist * cp * Math.sin(yaw),
        target[2] + dist * Math.sin(pitch)
      ];
      var view = lookAt(eye, target, [0, 0, 1]);
      var proj = perspective(0.55, w / h, radius * 0.02, radius * 60);
      var mvp = mul(proj, view);

      // normal matrix: la vista no escala, así que sirve su 3x3
      gl.uniformMatrix4fv(loc.uMVP, false, mvp);
      gl.uniformMatrix4fv(loc.uMV, false, view);
      gl.uniformMatrix3fv(loc.uN, false, new Float32Array([
        view[0], view[1], view[2], view[4], view[5], view[6], view[8], view[9], view[10]
      ]));
      gl.uniform3fv(loc.uLight, new Float32Array([0.4, 0.5, 0.75]));

      function drawPrim(p) {
        gl.bindBuffer(gl.ARRAY_BUFFER, p.pos);
        gl.enableVertexAttribArray(loc.aPos);
        gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, p.nor);
        gl.enableVertexAttribArray(loc.aNor);
        gl.vertexAttribPointer(loc.aNor, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.idx);
        gl.uniform3fv(loc.uColor, new Float32Array(p.color.slice(0, 3)));
        gl.uniform1f(loc.uAlpha, p.color[3]);
        gl.drawElements(gl.TRIANGLES, p.count, p.type, 0);
      }

      // primero lo opaco; después lo translúcido, sin escribir profundidad
      prims.forEach(function (p) { if (p.color[3] >= 0.99) drawPrim(p); });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      prims.forEach(function (p) { if (p.color[3] < 0.99) drawPrim(p); });
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    function loop(ts) {
      if (!dragging && auto && ts - idle > 2500) yaw += 0.004;
      draw();
      requestAnimationFrame(loop);
    }

    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.01;
      pitch = Math.max(-1.3, Math.min(1.3, pitch + (e.clientY - lastY) * 0.008));
      lastX = e.clientX; lastY = e.clientY;
    });
    canvas.addEventListener('pointerup', function (e) {
      dragging = false; idle = performance.now();
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { }
    });
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      dist = Math.max(radius * 1.3, Math.min(radius * 9, dist * (1 + Math.sign(e.deltaY) * 0.12)));
    }, { passive: false });

    fetch(url)
      .then(function (r) { if (!r.ok) throw new Error('GLB ' + r.status); return r.arrayBuffer(); })
      .then(function (buf) {
        var g = parseGLB(buf);
        upload(g.json, g.bin);
        requestAnimationFrame(loop);
        if (opts.onReady) opts.onReady();
      })
      .catch(function (e) {
        console.error(e);
        canvas.parentNode.classList.add('is-error');
      });

    var ro = window.ResizeObserver ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(canvas);

    return { redraw: draw };
  }

  root.GlbViewer = { attach: attach };
})(window);
