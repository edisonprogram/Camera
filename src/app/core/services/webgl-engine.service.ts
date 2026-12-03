import { Injectable } from '@angular/core';
import { CameraPartId } from '../models/camera-part.model';
import { Mat4, Vec3 } from '../models/math3d.model';
import { DrawItem3D, Mesh3D } from '../models/mesh3d.model';

function pushTri(
  pos: number[], norm: number[], uv: number[],
  a: Vec3, b: Vec3, c: Vec3,
  na: Vec3, nb: Vec3, nc: Vec3,
  ua: [number, number], ub: [number, number], uc: [number, number]
): void {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  norm.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
  uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
}

function pushQuad(
  pos: number[], norm: number[], uv: number[],
  p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3,
  n: Vec3,
  u0: [number, number], u1: [number, number], u2: [number, number], u3: [number, number]
): void {
  pushTri(pos, norm, uv, p0, p1, p2, n, n, n, u0, u1, u2);
  pushTri(pos, norm, uv, p0, p2, p3, n, n, n, u0, u2, u3);
}

function pushEdge(edges: number[], a: Vec3, b: Vec3): void {
  edges.push(a[0], a[1], a[2], b[0], b[1], b[2]);
}

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function buildMesh(
  gl: WebGLRenderingContext,
  pos: number[], norm: number[], uv: number[], edges: number[]
): Mesh3D {
  const posBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);

  const normBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);

  const uvBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);

  let edgeBuf: WebGLBuffer | null = null;
  if (edges.length > 0) {
    edgeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, edgeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edges), gl.STATIC_DRAW);
  }

  return { posBuf, normBuf, uvBuf, edgeBuf, count: pos.length / 3, edgeCount: edges.length / 3 };
}

export class GeometryFactory {
  static createBox(gl: WebGLRenderingContext, w: number, h: number, d: number): Mesh3D {
    const x = w / 2, y = h / 2, z = d / 2;
    const pos: number[] = [], norm: number[] = [], uv: number[] = [], edges: number[] = [];
    const faces: Array<{ p: [Vec3, Vec3, Vec3, Vec3]; n: Vec3 }> = [
      { p: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], n: [0, 0, 1] },
      { p: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]], n: [0, 0, -1] },
      { p: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], n: [0, 1, 0] },
      { p: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]], n: [0, -1, 0] },
      { p: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]], n: [1, 0, 0] },
      { p: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]], n: [-1, 0, 0] }
    ];
    for (const f of faces) {
      pushQuad(pos, norm, uv, f.p[0], f.p[1], f.p[2], f.p[3], f.n, [0, 1], [1, 1], [1, 0], [0, 0]);
    }
    const c: Vec3[] = [
      [-x, -y,  z], [ x, -y,  z], [ x,  y,  z], [-x,  y,  z],
      [-x, -y, -z], [ x, -y, -z], [ x,  y, -z], [-x,  y, -z]
    ];
    const pairs: Array<[number, number]> = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];
    for (const [i, j] of pairs) pushEdge(edges, c[i], c[j]);
    return buildMesh(gl, pos, norm, uv, edges);
  }

  static createPlane(gl: WebGLRenderingContext, w: number, h: number): Mesh3D {
    const x = w / 2, y = h / 2;
    const pos: number[] = [], norm: number[] = [], uv: number[] = [], edges: number[] = [];
    pushQuad(pos, norm, uv, [-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [0, 0, 1], [0, 1], [1, 1], [1, 0], [0, 0]);
    pushQuad(pos, norm, uv, [x, -y, 0], [-x, -y, 0], [-x, y, 0], [x, y, 0], [0, 0, -1], [0, 1], [1, 1], [1, 0], [0, 0]);
    pushEdge(edges, [-x, -y, 0], [x, -y, 0]);
    pushEdge(edges, [x, -y, 0], [x, y, 0]);
    pushEdge(edges, [x, y, 0], [-x, y, 0]);
    pushEdge(edges, [-x, y, 0], [-x, -y, 0]);
    return buildMesh(gl, pos, norm, uv, edges);
  }

  static createCylinder(
    gl: WebGLRenderingContext, rTop: number, rBot: number, h: number, segs = 36, capped = true
  ): Mesh3D {
    const pos: number[] = [], norm: number[] = [], uv: number[] = [], edges: number[] = [];
    const half = h / 2;
    const slope = (rBot - rTop) / h;
    const ribStep = Math.max(1, Math.floor(segs / 8));

    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);

      const p0: Vec3 = [c0 * rBot, -half, s0 * rBot];
      const p1: Vec3 = [c1 * rBot, -half, s1 * rBot];
      const p2: Vec3 = [c1 * rTop, half, s1 * rTop];
      const p3: Vec3 = [c0 * rTop, half, s0 * rTop];

      const nLen = Math.hypot(1, slope);
      const n0: Vec3 = [c0 / nLen, slope / nLen, s0 / nLen];
      const n1: Vec3 = [c1 / nLen, slope / nLen, s1 / nLen];

      pushTri(pos, norm, uv, p0, p1, p2, n0, n1, n1, [0, 0], [1, 0], [1, 1]);
      pushTri(pos, norm, uv, p0, p2, p3, n0, n1, n0, [0, 0], [1, 1], [0, 1]);

      if (capped) {
        if (rTop > 0.0001) {
          pushTri(pos, norm, uv, [0, half, 0], p2, p3, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0.5, 0.5], [1, 0], [0, 0]);
        }
        if (rBot > 0.0001) {
          pushTri(pos, norm, uv, [0, -half, 0], p0, p1, [0, -1, 0], [0, -1, 0], [0, -1, 0], [0.5, 0.5], [0, 1], [1, 1]);
        }
      }

      pushEdge(edges, p3, p2);
      pushEdge(edges, p0, p1);
      if (i % ribStep === 0) pushEdge(edges, p0, p3);
    }
    return buildMesh(gl, pos, norm, uv, edges);
  }

  static createTubeZ(
    gl: WebGLRenderingContext,
    innerR: number, outerR: number, length: number,
    segs = 40, knurlAmp = 0, knurlFreq = 48
  ): Mesh3D {
    const pos: number[] = [], norm: number[] = [], uv: number[] = [], edges: number[] = [];
    const half = length / 2;
    const ribStep = knurlAmp ? 2 : Math.max(1, Math.floor(segs / 8));

    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);

      const k0 = knurlAmp ? Math.sin(a0 * knurlFreq) * knurlAmp : 0;
      const k1 = knurlAmp ? Math.sin(a1 * knurlFreq) * knurlAmp : 0;
      const rO0 = outerR + k0;
      const rO1 = outerR + k1;

      const o00: Vec3 = [c0 * rO0, s0 * rO0, -half];
      const o10: Vec3 = [c1 * rO1, s1 * rO1, -half];
      const o11: Vec3 = [c1 * rO1, s1 * rO1, half];
      const o01: Vec3 = [c0 * rO0, s0 * rO0, half];
      pushTri(pos, norm, uv, o00, o10, o11, [c0, s0, 0], [c1, s1, 0], [c1, s1, 0], [0, 0], [1, 0], [1, 1]);
      pushTri(pos, norm, uv, o00, o11, o01, [c0, s0, 0], [c1, s1, 0], [c0, s0, 0], [0, 0], [1, 1], [0, 1]);

      const i00: Vec3 = [c0 * innerR, s0 * innerR, -half];
      const i10: Vec3 = [c1 * innerR, s1 * innerR, -half];
      const i11: Vec3 = [c1 * innerR, s1 * innerR, half];
      const i01: Vec3 = [c0 * innerR, s0 * innerR, half];
      pushTri(pos, norm, uv, i00, i11, i10, [-c0, -s0, 0], [-c1, -s1, 0], [-c1, -s1, 0], [0, 0], [1, 1], [1, 0]);
      pushTri(pos, norm, uv, i00, i01, i11, [-c0, -s0, 0], [-c0, -s0, 0], [-c1, -s1, 0], [0, 0], [0, 1], [1, 1]);

      pushQuad(pos, norm, uv, i01, o01, o11, i11, [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1]);
      pushQuad(pos, norm, uv, i00, i10, o10, o00, [0, 0, -1], [0, 0], [1, 0], [1, 1], [0, 1]);

      pushEdge(edges, o01, o11);
      pushEdge(edges, o00, o10);
      pushEdge(edges, i01, i11);
      pushEdge(edges, i00, i10);
      if (i % ribStep === 0) pushEdge(edges, o00, o01);
    }
    return buildMesh(gl, pos, norm, uv, edges);
  }

  static createLensDomeZ(
    gl: WebGLRenderingContext, radius: number, depth: number, rings = 12, segs = 36
  ): Mesh3D {
    const pos: number[] = [], norm: number[] = [], uv: number[] = [], edges: number[] = [];
    const meridStep = Math.max(1, Math.floor(segs / 6));

    for (let r = 0; r < rings; r++) {
      const t0 = r / rings;
      const t1 = (r + 1) / rings;
      const rad0 = t0 * radius;
      const rad1 = t1 * radius;
      const z0 = depth * (1 - t0 * t0);
      const z1 = depth * (1 - t1 * t1);

      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);

        const p00: Vec3 = [c0 * rad0, s0 * rad0, z0];
        const p10: Vec3 = [c1 * rad0, s1 * rad0, z0];
        const p11: Vec3 = [c1 * rad1, s1 * rad1, z1];
        const p01: Vec3 = [c0 * rad1, s0 * rad1, z1];

        const n00 = normalize([c0 * t0 * 0.7, s0 * t0 * 0.7, 1]);
        const n10 = normalize([c1 * t0 * 0.7, s1 * t0 * 0.7, 1]);
        const n11 = normalize([c1 * t1 * 0.7, s1 * t1 * 0.7, 1]);
        const n01 = normalize([c0 * t1 * 0.7, s0 * t1 * 0.7, 1]);

        pushTri(pos, norm, uv, p00, p10, p11, n00, n10, n11, [0, 0], [1, 0], [1, 1]);
        pushTri(pos, norm, uv, p00, p11, p01, n00, n11, n01, [0, 0], [1, 1], [0, 1]);

        if (r === rings - 1 || r === Math.floor(rings * 0.5)) pushEdge(edges, p01, p11);
        if (s % meridStep === 0) pushEdge(edges, p00, p01);
      }
    }
    return buildMesh(gl, pos, norm, uv, edges);
  }

  static createDraftingFloorGrid(gl: WebGLRenderingContext, halfSize = 3.2, divisions = 8): Mesh3D {
    const pos: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const norm: number[] = [0, 1, 0, 0, 1, 0, 0, 1, 0];
    const uv: number[] = [0, 0, 1, 0, 0, 1];
    const edges: number[] = [];
    const step = (halfSize * 2) / divisions;
    for (let i = 0; i <= divisions; i++) {
      const k = -halfSize + i * step;
      pushEdge(edges, [-halfSize, 0, k], [halfSize, 0, k]);
      pushEdge(edges, [k, 0, -halfSize], [k, 0, halfSize]);
    }
    return buildMesh(gl, pos, norm, uv, edges);
  }
}

const VS_MAIN = `
  attribute vec3 aPos;
  attribute vec3 aNormal;
  attribute vec2 aUv;
  uniform mat4 uMvp;
  uniform mat4 uModel;
  uniform mat3 uNormalMat;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(uNormalMat * aNormal);
    vUv = aUv;
    gl_Position = uMvp * vec4(aPos, 1.0);
  }
`;

const FS_MAIN = `
  precision mediump float;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;

  uniform vec3 uCamPos;
  uniform vec3 uColor;
  uniform float uSpec;
  uniform float uShininess;
  uniform float uAlpha;
  uniform vec3 uEmissive;
  uniform float uHighlight;
  uniform float uUseTex;
  uniform sampler2D uTex;

  void main() {
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(uCamPos - vWorldPos);

    vec3 baseColor = uColor;
    if (uUseTex > 0.5) {
      baseColor = texture2D(uTex, vUv).rgb;
    }

    vec3 L1 = normalize(vec3(4.0, 6.0, 5.5));
    vec3 L2 = normalize(vec3(-4.5, 2.5, 3.0));

    float w1 = max(dot(N, L1) * 0.5 + 0.5, 0.0);
    float w2 = max(dot(N, L2) * 0.5 + 0.5, 0.0);

    vec3 H1 = normalize(L1 + V);
    float s1 = pow(max(dot(N, H1), 0.0001), uShininess) * (uSpec * 0.22);

    vec3 col = baseColor * (0.64 + 0.30 * w1 + 0.12 * w2) + vec3(1.0) * s1 + uEmissive * 0.65;
    if (uHighlight > 0.01) {
      col = mix(col, vec3(1.0, 0.78, 0.56), uHighlight * 0.36);
    }

    gl_FragColor = vec4(col, uAlpha);
  }
`;

const VS_LINE = `
  attribute vec3 aPos;
  uniform mat4 uMvp;
  void main() {
    gl_Position = uMvp * vec4(aPos, 1.0);
  }
`;

const FS_LINE = `
  precision mediump float;
  uniform vec4 uLineColor;
  void main() {
    gl_FragColor = uLineColor;
  }
`;

const VS_PICK = `
  attribute vec3 aPos;
  uniform mat4 uMvp;
  void main() {
    gl_Position = uMvp * vec4(aPos, 1.0);
  }
`;

const FS_PICK = `
  precision mediump float;
  uniform vec3 uPickColor;
  void main() {
    gl_FragColor = vec4(uPickColor, 1.0);
  }
`;

@Injectable({
  providedIn: 'root'
})
export class WebglEngineService {
  private gl!: WebGLRenderingContext;
  private canvas!: HTMLCanvasElement;

  private mainProg!: WebGLProgram;
  private lineProg!: WebGLProgram;
  private pickProg!: WebGLProgram;

  private locMain!: Record<string, WebGLUniformLocation | number>;
  private locLine!: { aPos: number; uMvp: WebGLUniformLocation; uLineColor: WebGLUniformLocation };
  private locPick!: { aPos: number; uMvp: WebGLUniformLocation; uPickColor: WebGLUniformLocation };

  private pickingFbo: WebGLFramebuffer | null = null;
  private pickingTex: WebGLTexture | null = null;
  private pickingDepth: WebGLRenderbuffer | null = null;

  private viewMatrix = Mat4.create();
  private projMatrix = Mat4.create();
  private vpMatrix = Mat4.create();
  private lastDrawList: DrawItem3D[] = [];

  yaw = 0.58;
  pitch = 0.24;
  distance = 6.2;
  target: Vec3 = [0, 0.05, 0.25];

  targetYaw = 0.58;
  targetPitch = 0.24;
  targetDistance = 6.2;
  targetPan: Vec3 = [0, 0.05, 0.25];
  eyePos: Vec3 = [0, 0, 6];

  get context(): WebGLRenderingContext {
    return this.gl;
  }

  init(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: false });
    if (!gl) {
      throw new Error('WebGL no está disponible en este navegador.');
    }
    this.gl = gl;

    this.mainProg = this.createProgram(VS_MAIN, FS_MAIN);
    this.lineProg = this.createProgram(VS_LINE, FS_LINE);
    this.pickProg = this.createProgram(VS_PICK, FS_PICK);
    this.cacheLocations();
    this.initPickingBuffer();
    this.resizeIfNeeded();
  }

  private compileShader(type: number, src: string): WebGLShader {
    const sh = this.gl.createShader(type)!;
    this.gl.shaderSource(sh, src);
    this.gl.compileShader(sh);
    if (!this.gl.getShaderParameter(sh, this.gl.COMPILE_STATUS)) {
      const log = this.gl.getShaderInfoLog(sh) || 'Unknown shader error';
      throw new Error(`Error compilando shader WebGL: ${log}`);
    }
    return sh;
  }

  private createProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const p = this.gl.createProgram()!;
    this.gl.attachShader(p, this.compileShader(this.gl.VERTEX_SHADER, vsSrc));
    this.gl.attachShader(p, this.compileShader(this.gl.FRAGMENT_SHADER, fsSrc));
    this.gl.linkProgram(p);
    if (!this.gl.getProgramParameter(p, this.gl.LINK_STATUS)) {
      const log = this.gl.getProgramInfoLog(p) || 'Unknown link error';
      throw new Error(`Error enlazando programa WebGL: ${log}`);
    }
    return p;
  }

  private cacheLocations(): void {
    const gl = this.gl;
    const m = this.mainProg;
    this.locMain = {
      aPos: gl.getAttribLocation(m, 'aPos'),
      aNormal: gl.getAttribLocation(m, 'aNormal'),
      aUv: gl.getAttribLocation(m, 'aUv'),
      uMvp: gl.getUniformLocation(m, 'uMvp')!,
      uModel: gl.getUniformLocation(m, 'uModel')!,
      uNormalMat: gl.getUniformLocation(m, 'uNormalMat')!,
      uCamPos: gl.getUniformLocation(m, 'uCamPos')!,
      uColor: gl.getUniformLocation(m, 'uColor')!,
      uSpec: gl.getUniformLocation(m, 'uSpec')!,
      uShininess: gl.getUniformLocation(m, 'uShininess')!,
      uAlpha: gl.getUniformLocation(m, 'uAlpha')!,
      uEmissive: gl.getUniformLocation(m, 'uEmissive')!,
      uHighlight: gl.getUniformLocation(m, 'uHighlight')!,
      uUseTex: gl.getUniformLocation(m, 'uUseTex')!,
      uTex: gl.getUniformLocation(m, 'uTex')!
    };

    const l = this.lineProg;
    this.locLine = {
      aPos: gl.getAttribLocation(l, 'aPos'),
      uMvp: gl.getUniformLocation(l, 'uMvp')!,
      uLineColor: gl.getUniformLocation(l, 'uLineColor')!
    };

    const p = this.pickProg;
    this.locPick = {
      aPos: gl.getAttribLocation(p, 'aPos'),
      uMvp: gl.getUniformLocation(p, 'uMvp')!,
      uPickColor: gl.getUniformLocation(p, 'uPickColor')!
    };
  }

  private initPickingBuffer(): void {
    const gl = this.gl;
    this.pickingFbo = gl.createFramebuffer();
    this.pickingTex = gl.createTexture();
    this.pickingDepth = gl.createRenderbuffer();
    this.resizePickingBuffer(this.canvas.width || 600, this.canvas.height || 400);
  }

  resizeIfNeeded(): void {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.resizePickingBuffer(w, h);
    }
  }

  private resizePickingBuffer(w: number, h: number): void {
    const gl = this.gl;
    if (!this.pickingFbo) return;
    gl.bindTexture(gl.TEXTURE_2D, this.pickingTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindRenderbuffer(gl.RENDERBUFFER, this.pickingDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickingFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.pickingTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.pickingDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  createDynamicTexture(sourceCanvas: HTMLCanvasElement): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    return tex;
  }

  updateDynamicTexture(tex: WebGLTexture, sourceCanvas: HTMLCanvasElement): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  }

  setView(yaw: number, pitch: number, distance: number, target: Vec3 = [0, 0.05, 0.2]): void {
    this.targetYaw = yaw;
    this.targetPitch = pitch;
    this.targetDistance = distance;
    this.targetPan = [...target];
  }

  updateCamera(dt: number, autoRotate: boolean): void {
    if (autoRotate) {
      this.targetYaw += dt * 0.42;
    }
    const ease = 1 - Math.exp(-dt * 9.5);
    this.yaw += (this.targetYaw - this.yaw) * ease;
    this.pitch += (this.targetPitch - this.pitch) * ease;
    this.distance += (this.targetDistance - this.distance) * ease;
    for (let i = 0; i < 3; i++) {
      this.target[i] += (this.targetPan[i] - this.target[i]) * ease;
    }

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    this.eyePos = [
      this.target[0] + this.distance * cp * sy,
      this.target[1] + this.distance * sp,
      this.target[2] + this.distance * cp * cy
    ];

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    Mat4.perspective(this.projMatrix, (42 * Math.PI) / 180, aspect, 0.1, 60.0);
    Mat4.lookAt(this.viewMatrix, this.eyePos, this.target, [0, 1, 0]);
    Mat4.multiply(this.vpMatrix, this.projMatrix, this.viewMatrix);
  }

  projectToScreen(worldPos: Vec3): { x: number; y: number; z: number; visible: boolean } {
    const p = Mat4.transformPoint(this.vpMatrix, worldPos);
    const sx = (p[0] * 0.5 + 0.5) * this.canvas.clientWidth;
    const sy = (-p[1] * 0.5 + 0.5) * this.canvas.clientHeight;
    return { x: sx, y: sy, z: p[2], visible: p[3] > 0 };
  }

  render(
    drawList: DrawItem3D[],
    linesOnly: boolean,
    hoveredPartId: CameraPartId | null,
    selectedPartId: CameraPartId | null
  ): void {
    const gl = this.gl;
    this.resizeIfNeeded();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    // 1. Pastel surface fill pass
    gl.useProgram(this.mainProg);
    gl.uniform3fv(this.locMain['uCamPos'] as WebGLUniformLocation, this.eyePos);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.0, 1.0);

    const opaque: Array<{ item: DrawItem3D; alpha: number }> = [];
    const transparent: Array<{ item: DrawItem3D; alpha: number }> = [];

    for (const d of drawList) {
      if (d.fillInLinesOnly === false) continue;
      const effectiveAlpha = linesOnly ? (d.texture ? 0.85 : 0.10) : d.alpha;
      if (effectiveAlpha < 0.99) {
        transparent.push({ item: d, alpha: effectiveAlpha });
      } else {
        opaque.push({ item: d, alpha: effectiveAlpha });
      }
    }

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    for (const entry of opaque) {
      this.drawSingle(entry.item, entry.alpha, hoveredPartId, selectedPartId);
    }

    if (transparent.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const entry of transparent) {
        this.drawSingle(entry.item, entry.alpha, hoveredPartId, selectedPartId);
      }
      gl.depthMask(true);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // 2. Architectural CAD blueprint edge-lines pass
    gl.useProgram(this.lineProg);
    const aNorm = this.locMain['aNormal'] as number;
    const aUv = this.locMain['aUv'] as number;
    if (aNorm >= 0) gl.disableVertexAttribArray(aNorm);
    if (aUv >= 0) gl.disableVertexAttribArray(aUv);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const mvp = Mat4.create();
    for (const item of drawList) {
      if (!item.mesh.edgeBuf) continue;
      Mat4.multiply(mvp, this.vpMatrix, item.model);
      gl.uniformMatrix4fv(this.locLine.uMvp, false, mvp);

      const isSel = item.partId !== null && item.partId === selectedPartId;
      const isHov = item.partId !== null && item.partId === hoveredPartId;

      let lineCol: [number, number, number, number];
      if (item.fillInLinesOnly === false) {
        lineCol = [0.42, 0.56, 0.76, 0.25];
      } else if (isSel) {
        lineCol = [0.92, 0.36, 0.16, 1.0];
      } else if (isHov) {
        lineCol = [0.16, 0.45, 0.88, 1.0];
      } else if (linesOnly) {
        const c = item.color;
        lineCol = [c[0] * 0.46, c[1] * 0.46, c[2] * 0.52, 0.92];
      } else {
        const a = item.alpha < 0.99 ? Math.max(0.45, item.alpha) : 0.88;
        lineCol = [0.16, 0.23, 0.34, a];
      }

      gl.uniform4fv(this.locLine.uLineColor, lineCol);
      gl.bindBuffer(gl.ARRAY_BUFFER, item.mesh.edgeBuf);
      gl.enableVertexAttribArray(this.locLine.aPos);
      gl.vertexAttribPointer(this.locLine.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, item.mesh.edgeCount);
    }

    gl.disable(gl.BLEND);
    this.lastDrawList = drawList;
  }

  private drawSingle(
    item: DrawItem3D,
    alphaVal: number,
    hoveredPartId: CameraPartId | null,
    selectedPartId: CameraPartId | null
  ): void {
    const gl = this.gl;
    const loc = this.locMain;
    const mesh = item.mesh;

    const mvp = Mat4.create();
    Mat4.multiply(mvp, this.vpMatrix, item.model);
    const normMat = new Float32Array(9);
    Mat4.normalFromMat4(normMat, item.model);

    gl.uniformMatrix4fv(loc['uMvp'] as WebGLUniformLocation, false, mvp);
    gl.uniformMatrix4fv(loc['uModel'] as WebGLUniformLocation, false, item.model);
    gl.uniformMatrix3fv(loc['uNormalMat'] as WebGLUniformLocation, false, normMat);
    gl.uniform3fv(loc['uColor'] as WebGLUniformLocation, item.color);
    gl.uniform1f(loc['uSpec'] as WebGLUniformLocation, item.spec);
    gl.uniform1f(loc['uShininess'] as WebGLUniformLocation, item.shininess);
    gl.uniform1f(loc['uAlpha'] as WebGLUniformLocation, alphaVal);
    gl.uniform3fv(loc['uEmissive'] as WebGLUniformLocation, item.emissive);

    let hl = 0.0;
    if (item.partId && item.partId === selectedPartId) hl = 0.9;
    else if (item.partId && item.partId === hoveredPartId) hl = 0.55;
    gl.uniform1f(loc['uHighlight'] as WebGLUniformLocation, hl);

    if (item.texture) {
      gl.uniform1f(loc['uUseTex'] as WebGLUniformLocation, 1.0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, item.texture);
      gl.uniform1i(loc['uTex'] as WebGLUniformLocation, 0);
    } else {
      gl.uniform1f(loc['uUseTex'] as WebGLUniformLocation, 0.0);
    }

    const aPos = loc['aPos'] as number;
    const aNorm = loc['aNormal'] as number;
    const aUv = loc['aUv'] as number;

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
    gl.enableVertexAttribArray(aNorm);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uvBuf);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  pickAt(clientX: number, clientY: number): number | null {
    if (!this.lastDrawList.length) return null;
    const gl = this.gl;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / Math.max(1, rect.width);
    const px = Math.floor((clientX - rect.left) * dpr);
    const py = Math.floor(this.canvas.height - (clientY - rect.top) * dpr);
    if (px < 0 || py < 0 || px >= this.canvas.width || py >= this.canvas.height) return null;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickingFbo);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    gl.useProgram(this.pickProg);
    const aNorm = this.locMain['aNormal'] as number;
    const aUv = this.locMain['aUv'] as number;
    if (aNorm >= 0) gl.disableVertexAttribArray(aNorm);
    if (aUv >= 0) gl.disableVertexAttribArray(aUv);

    const mvp = Mat4.create();
    for (const item of this.lastDrawList) {
      if (!item.partNum) continue;
      Mat4.multiply(mvp, this.vpMatrix, item.model);
      gl.uniformMatrix4fv(this.locPick.uMvp, false, mvp);
      gl.uniform3f(this.locPick.uPickColor, item.partNum / 255.0, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, item.mesh.posBuf);
      gl.enableVertexAttribArray(this.locPick.aPos);
      gl.vertexAttribPointer(this.locPick.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, item.mesh.count);
    }

    const pixel = new Uint8Array(4);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return pixel[0] > 0 ? pixel[0] : null;
  }
}
