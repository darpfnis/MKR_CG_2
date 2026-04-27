// letter.js -- 3D геометрiя лiтери "З" з нормалями для освiтлення
//
// Лiтера складається з паралелепiпедiв (box-екструзiя).
// Кожен box має нормалi для кожної гранi -- потрiбнi для моделi Фонга.
// Також генеруються UV-координати (s,t) для накладання текстури.

// будує один box: [x0,x1] x [y0,y1] x [z0,z1]
// повертає { positions, normals, uvs, indices, count }
function makeBox(x0, x1, y0, y1, z0, z1) {
  // 8 кутiв
  const p = [
    [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],
    [x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],
  ];

  // 6 граней: [v0,v1,v2,v3, nx,ny,nz]
  const faces = [
    [0,1,2,3,  0, 0, 1],  // front  +Z
    [5,4,7,6,  0, 0,-1],  // back   -Z
    [3,2,6,7,  0, 1, 0],  // top    +Y
    [4,5,1,0,  0,-1, 0],  // bottom -Y
    [4,0,3,7, -1, 0, 0],  // left   -X
    [1,5,6,2,  1, 0, 0],  // right  +X
  ];

  // UV для кожної гранi -- просто 0..1 на весь квадрат
  const faceUV = [
    [0,0],[1,0],[1,1],[0,1],
  ];

  const pos = [], nor = [], uvs = [], idx = [];
  let base = 0;

  for (const [a,b,c,d, nx,ny,nz] of faces) {
    pos.push(...p[a], ...p[b], ...p[c], ...p[d]);
    for (let i = 0; i < 4; i++) nor.push(nx, ny, nz);
    for (const [u,v] of faceUV) uvs.push(u, v);
    idx.push(base, base+1, base+2, base, base+2, base+3);
    base += 4;
  }

  return {
    positions: new Float32Array(pos),
    normals:   new Float32Array(nor),
    uvs:       new Float32Array(uvs),
    indices:   new Uint16Array(idx),
    count:     idx.length,
  };
}

// об'єднує кiлька mesh-iв в один
function merge(meshes) {
  const pos = [], nor = [], uvs = [], idx = [];
  let offset = 0;

  for (const m of meshes) {
    pos.push(...m.positions);
    nor.push(...m.normals);
    uvs.push(...m.uvs);
    for (const i of m.indices) idx.push(i + offset);
    offset += m.positions.length / 3;
  }

  return {
    positions: new Float32Array(pos),
    normals:   new Float32Array(nor),
    uvs:       new Float32Array(uvs),
    indices:   new Uint16Array(idx),
    count:     idx.length,
  };
}

const D  = 0.15;  // глибина по Z
const TH = 0.18;  // товщина смуг

// лiтера З з 7 сегментiв
// координати: x [-0.45..0.45], y [-1..1]
export const letterZ = merge([
  makeBox(-0.44,  0.44,  0.82,  1.00, -D, D),  // верхня горизонтальна смуга
  makeBox( 0.26,  0.44,  0.18,  0.82, -D, D),  // верхня права вертикаль
  makeBox(-0.44, -0.26,  0.54,  0.82, -D, D),  // верхня лiва засiчка
  makeBox(-0.44,  0.44, -TH/2,  TH/2, -D, D),  // середня смуга
  makeBox( 0.26,  0.44, -0.82, -0.18, -D, D),  // нижня права вертикаль
  makeBox(-0.44, -0.26, -0.82, -0.54, -D, D),  // нижня лiва засiчка
  makeBox(-0.44,  0.44, -1.00, -0.82, -D, D),  // нижня горизонтальна смуга
]);