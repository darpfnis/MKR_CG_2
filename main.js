// main.js -- КР №2
// Завдання:
//   1. Лiтера "З" у 3D
//   2. Текстура + довiльнi кольори (через u_ColorMix мiшаємо текстуру i колiр)
//   3. Модель освiтлення Фонга: ambient + diffuse + specular
//   4. Коментарi до блокiв

import { letterZ }                   from './letter.js';
import { makeTexture, uploadTexture } from './texture.js';

// -- Вершинний шейдер --
// Передає нормаль i позицiю у world space для Фонга,
// а також UV-координати для текстури
const VS = `
  attribute vec3 a_Position;
  attribute vec3 a_Normal;
  attribute vec2 a_UV;

  uniform mat4 u_Model;
  uniform mat4 u_View;
  uniform mat4 u_Proj;
  uniform mat4 u_NormalMat;

  varying vec3 v_Normal;
  varying vec3 v_FragPos;
  varying vec2 v_UV;

  void main() {
    vec4 world  = u_Model * vec4(a_Position, 1.0);
    gl_Position = u_Proj  * u_View * world;
    v_FragPos   = world.xyz;
    v_Normal    = normalize((u_NormalMat * vec4(a_Normal, 0.0)).xyz);
    v_UV        = a_UV;
  }
`;

// -- Фрагментний шейдер --
// Модель Фонга: I = ka*Ia + kd*Il*max(0,n·l) + ks*Il*max(0,e·r)^n
// Колiр поверхнi = змiшування текстури i базового кольору (u_Mix)
const FS = `
  precision mediump float;

  varying vec3 v_Normal;
  varying vec3 v_FragPos;
  varying vec2 v_UV;

  uniform sampler2D u_Sampler;
  uniform vec3      u_BaseColor;
  uniform float     u_Mix;        // 0 = тiльки колiр, 1 = тiльки текстура

  uniform vec3  u_LightPos;
  uniform vec3  u_ViewPos;
  uniform float u_Ka;
  uniform float u_Kd;
  uniform float u_Ks;
  uniform float u_Shine;

  void main() {
    vec3 N = normalize(v_Normal);
    vec3 L = normalize(u_LightPos - v_FragPos);
    vec3 V = normalize(u_ViewPos  - v_FragPos);
    vec3 R = reflect(-L, N);

    // базовий колiр = mix текстури i кольору
    vec4 texColor  = texture2D(u_Sampler, v_UV);
    vec3 surfColor = mix(u_BaseColor, texColor.rgb, u_Mix);

    // ambient
    vec3 ambient  = u_Ka * surfColor;

    // diffuse -- закон Ламберта
    float diff    = max(dot(N, L), 0.0);
    vec3 diffuse  = u_Kd * diff * surfColor;

    // specular -- блiк
    float spec    = pow(max(dot(R, V), 0.0), u_Shine);
    vec3 specular = u_Ks * spec * vec3(1.0);

    gl_FragColor  = vec4(ambient + diffuse + specular, 1.0);
  }
`;

// -- WebGL helpers --

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

function makeProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER,   vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(p));
  return p;
}

// mat4 column-major
const m4 = {
  identity: () => new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),

  mul(a, b) {
    const o = new Float32Array(16);
    for (let r=0;r<4;r++)
      for (let c=0;c<4;c++) {
        let s=0;
        for (let k=0;k<4;k++) s+=a[r+k*4]*b[k+c*4];
        o[r+c*4]=s;
      }
    return o;
  },

  rotY(a) { const c=Math.cos(a),s=Math.sin(a); return new Float32Array([c,0,s,0,0,1,0,0,-s,0,c,0,0,0,0,1]); },
  rotX(a) { const c=Math.cos(a),s=Math.sin(a); return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]); },
  scale: (x,y,z) => new Float32Array([x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]),

  perspective(fov, asp, n, f) {
    const t=Math.tan(fov*Math.PI/360);
    return new Float32Array([1/(asp*t),0,0,0, 0,1/t,0,0, 0,0,-(f+n)/(f-n),-1, 0,0,-2*f*n/(f-n),0]);
  },

  lookAt(eye, at, up) {
    const nm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
    const sub=(a,b)=>a.map((v,i)=>v-b[i]);
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
    const f=nm(sub(at,eye)),r=nm(cross(f,up)),u=cross(r,f);
    return new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1]);
  },

  // матриця нормалей = транспонована 3x3 ротацiйного блоку
  normalMat(m) {
    return new Float32Array([m[0],m[1],m[2],0,m[4],m[5],m[6],0,m[8],m[9],m[10],0,0,0,0,1]);
  },
};

// -- Головна функцiя --

window.onload = function () {
  const canvas = document.getElementById('main-canvas');
  const gl = canvas.getContext('webgl');
  if (!gl) { alert('WebGL не пiдтримується'); return; }
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.DEPTH_TEST);

  const prog = makeProgram(gl, VS, FS);
  gl.useProgram(prog);

  // -- Завантажуємо геометрiю лiтери З --
  const geo = letterZ;

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geo.positions, gl.STATIC_DRAW);

  const norBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, norBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geo.normals, gl.STATIC_DRAW);

  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geo.uvs, gl.STATIC_DRAW);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

  // прив'язуємо атрибути
  const aPos = gl.getAttribLocation(prog, 'a_Position');
  const aNor = gl.getAttribLocation(prog, 'a_Normal');
  const aUV  = gl.getAttribLocation(prog, 'a_UV');

  // -- Завантажуємо текстуру (завдання 2) --
  const tex = uploadTexture(gl, makeTexture());

  // uniform-локацiї
  const u = {
    model:     gl.getUniformLocation(prog, 'u_Model'),
    view:      gl.getUniformLocation(prog, 'u_View'),
    proj:      gl.getUniformLocation(prog, 'u_Proj'),
    normalMat: gl.getUniformLocation(prog, 'u_NormalMat'),
    sampler:   gl.getUniformLocation(prog, 'u_Sampler'),
    baseColor: gl.getUniformLocation(prog, 'u_BaseColor'),
    mix:       gl.getUniformLocation(prog, 'u_Mix'),
    lightPos:  gl.getUniformLocation(prog, 'u_LightPos'),
    viewPos:   gl.getUniformLocation(prog, 'u_ViewPos'),
    ka:        gl.getUniformLocation(prog, 'u_Ka'),
    kd:        gl.getUniformLocation(prog, 'u_Kd'),
    ks:        gl.getUniformLocation(prog, 'u_Ks'),
    shine:     gl.getUniformLocation(prog, 'u_Shine'),
  };

  // постiйнi матрицi
  const EYE    = [0, 0, 4.5];
  const aspect = canvas.width / canvas.height;
  const P = m4.perspective(45, aspect, 0.1, 20);
  const V = m4.lookAt(EYE, [0,0,0], [0,1,0]);

  gl.uniformMatrix4fv(u.proj, false, P);
  gl.uniformMatrix4fv(u.view, false, V);
  gl.uniform3fv(u.viewPos, new Float32Array(EYE));

  // текстура на TEXTURE0
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(u.sampler, 0);

  // базовий рожевий колiр лiтери (завдання 2)
  gl.uniform3f(u.baseColor, 0.957, 0.761, 0.761);

  // параметри Фонга (завдання 3)
  gl.uniform1f(u.ka,    0.18);
  gl.uniform1f(u.kd,    0.75);
  gl.uniform1f(u.ks,    0.50);
  gl.uniform1f(u.shine, 48.0);

  // -- render loop --
  let rotY = 0, lightAngle = 0, last = null;

  function render(ts) {
    const dt = last !== null ? (ts - last) * 0.001 : 0;
    last = ts;

    // повiльне обертання лiтери
    rotY += dt * 0.4;

    // рухоме джерело свiтла
    lightAngle += dt * 0.7;
    const lx = 3.5 * Math.cos(lightAngle);
    const lz = 3.5 * Math.sin(lightAngle);
    const ly = 3.0;

    // mix текстури -- повiльно пульсує
    const mixVal = 0.5 + 0.5 * Math.sin(ts * 0.0008);

    // -- матриця моделi --
    let M = m4.rotX(0.2);
    M = m4.mul(m4.rotY(rotY), M);

    gl.clearColor(0.165, 0.153, 0.145, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // передаємо матрицi
    gl.uniformMatrix4fv(u.model,     false, M);
    gl.uniformMatrix4fv(u.normalMat, false, m4.normalMat(M));

    // освiтлення
    gl.uniform3f(u.lightPos, lx, ly, lz);
    gl.uniform1f(u.mix, mixVal);

    // прив'язуємо буфери перед кожним draw
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, norBuf);
    gl.enableVertexAttribArray(aNor);
    gl.vertexAttribPointer(aNor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.enableVertexAttribArray(aUV);
    gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.drawElements(gl.TRIANGLES, geo.count, gl.UNSIGNED_SHORT, 0);

    // статус
    const el = document.getElementById('status-info');
    if (el) {
      el.textContent =
        `rotY: ${Math.round(((rotY*180/Math.PI)%360+360)%360)}°` +
        `  light(${lx.toFixed(1)},${ly.toFixed(1)},${lz.toFixed(1)})` +
        `  texMix: ${mixVal.toFixed(2)}`;
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);

  // слайдери
  [
    ['ctrl-ka',    'val-ka',    v => v, loc => gl.uniform1f(u.ka,    parseFloat(loc))],
    ['ctrl-kd',    'val-kd',    v => v, loc => gl.uniform1f(u.kd,    parseFloat(loc))],
    ['ctrl-shine', 'val-shine', v => Math.round(v), loc => gl.uniform1f(u.shine, parseFloat(loc))],
  ].forEach(([sid, did, fmt, setter]) => {
    const s = document.getElementById(sid);
    const d = document.getElementById(did);
    if (!s || !d) return;
    d.textContent = fmt(parseFloat(s.value));
    s.addEventListener('input', () => {
      d.textContent = fmt(parseFloat(s.value));
      setter(s.value);
    });
  });
};