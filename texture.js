// texture.js -- процедурна текстура через Canvas 2D
// Не потребує зовнiшнiх файлiв -- малюється програмно

const SIZE = 256;

// генерує canvas з текстурою -- пастельний градiєнтний узор
export function makeTexture() {
  const c = document.createElement('canvas');
  c.width  = SIZE;
  c.height = SIZE;
  const ctx = c.getContext('2d');

  // фон -- радiальний градiєнт рожевих вiдтiнкiв
  const grad = ctx.createRadialGradient(
    SIZE/2, SIZE/2, SIZE * 0.05,
    SIZE/2, SIZE/2, SIZE * 0.75,
  );
  grad.addColorStop(0.0, '#fdfcfc');
  grad.addColorStop(0.4, '#fae8e8');
  grad.addColorStop(0.8, '#f4c2c2');
  grad.addColorStop(1.0, '#e8a0a0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // тонка сiтка для ефекту текстури матерiалу
  ctx.strokeStyle = 'rgba(232,160,160,0.4)';
  ctx.lineWidth   = 0.8;
  const step = SIZE / 8;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, SIZE);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(SIZE, i * step);
    ctx.stroke();
  }

  // невеликi кола для декоративного ефекту
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = (col + 0.5) * (SIZE / 4);
      const cy = (row + 0.5) * (SIZE / 4);
      ctx.beginPath();
      ctx.arc(cx, cy, SIZE / 16, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(244,194,194,0.5)';
      ctx.lineWidth   = 1.5;
      ctx.stroke();
    }
  }

  return c;
}

// завантажує canvas як WebGL текстуру
export function uploadTexture(gl, canvas) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);

  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}