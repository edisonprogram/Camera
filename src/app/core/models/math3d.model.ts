export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];

export class Mat4 {
  static create(): Float32Array {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }

  static multiply(out: Float32Array, a: Float32Array, b: Float32Array): Float32Array {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    for (let i = 0; i < 4; i++) {
      const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      out[i * 4]     = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return out;
  }

  static perspective(
    out: Float32Array,
    fovyRad: number,
    aspect: number,
    near: number,
    far: number
  ): Float32Array {
    const f = 1.0 / Math.tan(fovyRad / 2);
    const nf = 1 / (near - far);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  static lookAt(out: Float32Array, eye: Vec3, center: Vec3, up: Vec3): Float32Array {
    let zx = eye[0] - center[0];
    let zy = eye[1] - center[1];
    let zz = eye[2] - center[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  }

  static translate(out: Float32Array, a: Float32Array, v: Vec3): Float32Array {
    const m = Mat4.create();
    m[12] = v[0]; m[13] = v[1]; m[14] = v[2];
    return Mat4.multiply(out, a, m);
  }

  static rotateX(out: Float32Array, a: Float32Array, rad: number): Float32Array {
    const c = Math.cos(rad), s = Math.sin(rad);
    const m = Mat4.create();
    m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
    return Mat4.multiply(out, a, m);
  }

  static rotateY(out: Float32Array, a: Float32Array, rad: number): Float32Array {
    const c = Math.cos(rad), s = Math.sin(rad);
    const m = Mat4.create();
    m[0] = c; m[2] = -s; m[8] = s; m[10] = c;
    return Mat4.multiply(out, a, m);
  }

  static rotateZ(out: Float32Array, a: Float32Array, rad: number): Float32Array {
    const c = Math.cos(rad), s = Math.sin(rad);
    const m = Mat4.create();
    m[0] = c; m[1] = s; m[4] = -s; m[5] = c;
    return Mat4.multiply(out, a, m);
  }

  static scale(out: Float32Array, a: Float32Array, v: Vec3): Float32Array {
    const m = Mat4.create();
    m[0] = v[0]; m[5] = v[1]; m[10] = v[2];
    return Mat4.multiply(out, a, m);
  }

  static normalFromMat4(out3: Float32Array, a: Float32Array): Float32Array {
    const a00 = a[0], a01 = a[1], a02 = a[2];
    const a10 = a[4], a11 = a[5], a12 = a[6];
    const a20 = a[8], a21 = a[9], a22 = a[10];
    const b01 = a22 * a11 - a12 * a21;
    const b11 = -a22 * a10 + a12 * a20;
    const b21 = a21 * a10 - a11 * a20;
    let det = a00 * b01 + a01 * b11 + a02 * b21;
    if (!det) {
      out3.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      return out3;
    }
    det = 1.0 / det;
    out3[0] = b01 * det;
    out3[1] = (-a22 * a01 + a02 * a21) * det;
    out3[2] = (a12 * a01 - a02 * a11) * det;
    out3[3] = b11 * det;
    out3[4] = (a22 * a00 - a02 * a20) * det;
    out3[5] = (-a12 * a00 + a02 * a10) * det;
    out3[6] = b21 * det;
    out3[7] = (-a21 * a00 + a01 * a20) * det;
    out3[8] = (a11 * a00 - a01 * a10) * det;
    return out3;
  }

  static transformPoint(m: Float32Array, p: Vec3): Vec4 {
    const x = p[0], y = p[1], z = p[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
    return [
      (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
      (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
      w
    ];
  }

  static compose(
    translate: Vec3,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
    scale: Vec3 | null = null
  ): Float32Array {
    const m = Mat4.create();
    Mat4.translate(m, m, translate);
    if (rotY) Mat4.rotateY(m, m, rotY);
    if (rotX) Mat4.rotateX(m, m, rotX);
    if (rotZ) Mat4.rotateZ(m, m, rotZ);
    if (scale) Mat4.scale(m, m, scale);
    return m;
  }
}
