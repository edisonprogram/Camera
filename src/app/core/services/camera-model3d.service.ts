import { Injectable, inject } from '@angular/core';
import { CameraPartId } from '../models/camera-part.model';
import { ExposureMode, ExposureSnapshot } from '../models/exposure-state.model';
import { Mat4, Vec3 } from '../models/math3d.model';
import { DrawItem3D, Mesh3D } from '../models/mesh3d.model';
import { GeometryFactory, WebglEngineService } from './webgl-engine.service';

export interface CameraVisualParams {
  explode: number;
  xray: boolean;
  lensDetached: boolean;
  tiltLcd: boolean;
  flashActive: boolean;
  apertureF: number;
  focalMm: number;
  focusNorm: number;
  mode: ExposureMode;
}

const PART_NUM_MAP: Record<CameraPartId, number> = {
  lente: 1,
  diafragma: 2,
  obturador: 3,
  sensor: 4,
  visor: 5,
  dial: 6,
  flash: 7,
  pantalla: 8,
  cuerpo: 9
};

@Injectable({
  providedIn: 'root'
})
export class CameraModel3dService {
  private readonly engine = inject(WebglEngineService);

  private lcdCanvas!: HTMLCanvasElement;
  private lcdTex!: WebGLTexture;
  private oledCanvas!: HTMLCanvasElement;
  private oledTex!: WebGLTexture;
  private meshes!: Record<string, Mesh3D>;
  private initialized = false;

  // Smooth animated states
  private explodeAnim = 0;
  private lensDetachAnim = 0;
  private tiltAnim = 0;
  private flashPopAnim = 0;
  private shutterTimer = 0;
  private shutterDuration = 0.22;
  private shutterBtnDepress = 0;

  get currentExplode(): number {
    return this.explodeAnim;
  }

  init(): void {
    const gl = this.engine.context;

    this.lcdCanvas = document.createElement('canvas');
    this.lcdCanvas.width = 256;
    this.lcdCanvas.height = 160;
    this.lcdTex = this.engine.createDynamicTexture(this.lcdCanvas);

    this.oledCanvas = document.createElement('canvas');
    this.oledCanvas.width = 256;
    this.oledCanvas.height = 128;
    this.oledTex = this.engine.createDynamicTexture(this.oledCanvas);

    this.meshes = {
      draftFloor: GeometryFactory.createDraftingFloorGrid(gl, 3.4, 8),

      bodyMain: GeometryFactory.createBox(gl, 2.38, 1.44, 0.86),
      bodyTopBar: GeometryFactory.createBox(gl, 2.34, 0.18, 0.78),
      gripMain: GeometryFactory.createCylinder(gl, 0.32, 0.34, 1.42, 24, true),
      gripJoin: GeometryFactory.createBox(gl, 0.42, 1.38, 0.56),
      gripRubber: GeometryFactory.createCylinder(gl, 0.33, 0.35, 1.15, 24, true),
      sidePortDoor: GeometryFactory.createBox(gl, 0.06, 0.82, 0.46),
      tripodMount: GeometryFactory.createCylinder(gl, 0.18, 0.18, 0.05, 20, true),
      strapLug: GeometryFactory.createCylinder(gl, 0.05, 0.05, 0.08, 14, true),
      rearButton: GeometryFactory.createCylinder(gl, 0.055, 0.055, 0.04, 16, true),
      rearWheel: GeometryFactory.createCylinder(gl, 0.17, 0.17, 0.035, 24, true),

      prismBase: GeometryFactory.createBox(gl, 0.96, 0.42, 0.86),
      prismTop: GeometryFactory.createCylinder(gl, 0.32, 0.54, 0.24, 4, true),
      eyecupFrame: GeometryFactory.createBox(gl, 0.54, 0.38, 0.18),
      eyepieceGlass: GeometryFactory.createPlane(gl, 0.34, 0.22),

      hotShoeBase: GeometryFactory.createBox(gl, 0.42, 0.05, 0.44),
      hotShoeRail: GeometryFactory.createBox(gl, 0.06, 0.07, 0.44),
      flashPopHead: GeometryFactory.createBox(gl, 0.72, 0.22, 0.36),
      flashBulb: GeometryFactory.createPlane(gl, 0.56, 0.14),

      modeDial: GeometryFactory.createCylinder(gl, 0.24, 0.25, 0.18, 28, true),
      modeDialKnob: GeometryFactory.createCylinder(gl, 0.26, 0.26, 0.06, 18, true),
      modeMarker: GeometryFactory.createBox(gl, 0.04, 0.05, 0.16),

      shutterMount: GeometryFactory.createCylinder(gl, 0.16, 0.19, 0.09, 24, true),
      shutterBtn: GeometryFactory.createCylinder(gl, 0.11, 0.12, 0.09, 24, true),
      frontDial: GeometryFactory.createCylinder(gl, 0.14, 0.14, 0.12, 20, true),
      shutterCurtain: GeometryFactory.createPlane(gl, 0.68, 0.24),

      oledScreen: GeometryFactory.createPlane(gl, 0.52, 0.28),
      lcdFrame: GeometryFactory.createBox(gl, 1.44, 0.96, 0.08),
      lcdScreen: GeometryFactory.createPlane(gl, 1.32, 0.84),

      mountRing: GeometryFactory.createTubeZ(gl, 0.56, 0.74, 0.11, 40),
      mountInner: GeometryFactory.createTubeZ(gl, 0.5, 0.58, 0.16, 36),
      mountDot: GeometryFactory.createCylinder(gl, 0.03, 0.03, 0.03, 12, true),
      sensorFrame: GeometryFactory.createBox(gl, 0.82, 0.58, 0.07),
      sensorWafer: GeometryFactory.createPlane(gl, 0.66, 0.44),

      lensBaseBarrel: GeometryFactory.createTubeZ(gl, 0.57, 0.75, 0.42, 40),
      lensZoomRing: GeometryFactory.createTubeZ(gl, 0.6, 0.78, 0.44, 44, 0.016, 42),
      lensRedRing: GeometryFactory.createTubeZ(gl, 0.61, 0.765, 0.055, 40),
      lensFocusRing: GeometryFactory.createTubeZ(gl, 0.58, 0.75, 0.28, 44, 0.012, 56),
      lensInnerBarrel: GeometryFactory.createTubeZ(gl, 0.52, 0.65, 0.56, 40),
      lensFrontRim: GeometryFactory.createTubeZ(gl, 0.54, 0.67, 0.12, 40),
      lensGlass: GeometryFactory.createLensDomeZ(gl, 0.55, 0.13, 10, 36),
      lensInnerGlass: GeometryFactory.createLensDomeZ(gl, 0.46, 0.08, 8, 30),

      irisHousing: GeometryFactory.createTubeZ(gl, 0.42, 0.54, 0.08, 32),
      irisBlade: GeometryFactory.createBox(gl, 0.32, 0.17, 0.015),

      rayBeam: GeometryFactory.createCylinder(gl, 0.018, 0.018, 1.0, 10, true)
    };

    this.initialized = true;
  }

  triggerShutter(shutterSeconds: number): void {
    this.shutterDuration = Math.min(1.1, Math.max(0.14, shutterSeconds * 1.4));
    this.shutterTimer = this.shutterDuration;
    this.shutterBtnDepress = 1.0;
  }

  update(
    dt: number,
    params: CameraVisualParams,
    simCanvas: HTMLCanvasElement | null,
    exposureInfo: ExposureSnapshot
  ): void {
    if (!this.initialized) return;

    const ease = 1 - Math.exp(-dt * 8.5);
    this.explodeAnim += (params.explode - this.explodeAnim) * ease;
    this.lensDetachAnim += ((params.lensDetached ? 1 : 0) - this.lensDetachAnim) * ease;
    this.tiltAnim += ((params.tiltLcd ? 1 : 0) - this.tiltAnim) * ease;
    this.flashPopAnim += ((params.flashActive ? 1 : 0) - this.flashPopAnim) * ease;

    if (this.shutterTimer > 0) {
      this.shutterTimer = Math.max(0, this.shutterTimer - dt);
    }
    this.shutterBtnDepress = Math.max(0, this.shutterBtnDepress - dt * 5.0);

    // Update live LCD texture on the back of the 3D camera
    if (simCanvas) {
      const lctx = this.lcdCanvas.getContext('2d');
      if (lctx) {
        lctx.drawImage(simCanvas, 0, 0, 256, 160);
        lctx.strokeStyle = 'rgba(255,255,255,0.55)';
        lctx.lineWidth = 1;
        lctx.strokeRect(86, 52, 84, 54);
        lctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
        lctx.fillRect(0, 136, 256, 24);
        lctx.fillStyle = '#f8fafc';
        lctx.font = 'bold 11px monospace';
        lctx.fillText(
          `${exposureInfo.mode}  ${exposureInfo.shutterText}  f/${exposureInfo.aperture}  ISO${exposureInfo.iso}`,
          10,
          152
        );
        this.engine.updateDynamicTexture(this.lcdTex, this.lcdCanvas);
      }
    }

    // Update Top OLED texture (pastel blueprint card)
    const octx = this.oledCanvas.getContext('2d');
    if (octx) {
      octx.fillStyle = '#eef6ff';
      octx.fillRect(0, 0, 256, 128);
      octx.strokeStyle = '#334155';
      octx.lineWidth = 4;
      octx.strokeRect(4, 4, 248, 120);
      octx.fillStyle = '#1d4ed8';
      octx.font = 'bold 30px monospace';
      octx.fillText(`${exposureInfo.shutterText}`, 18, 48);
      octx.fillStyle = '#1e293b';
      octx.fillText(`f/${exposureInfo.aperture}`, 142, 48);
      octx.fillStyle = '#c2410c';
      octx.font = 'bold 24px monospace';
      octx.fillText(`ISO ${exposureInfo.iso}`, 18, 96);
      octx.fillStyle = '#475569';
      octx.fillText(`${exposureInfo.focalMm}mm`, 156, 96);
      this.engine.updateDynamicTexture(this.oledTex, this.oledCanvas);
    }
  }

  getPartAnchors(focalMm: number): Record<CameraPartId, Vec3> {
    const e = this.explodeAnim;
    const lensZ = e * 1.45 + this.lensDetachAnim * 1.35;
    const zoomExt = ((focalMm - 18) / (200 - 18)) * 0.42;

    return {
      lente: [0, 0.05, 1.65 + lensZ + zoomExt * 0.7],
      diafragma: [0, 0.34, 1.12 + e * 1.05 + this.lensDetachAnim * 1.2],
      obturador: [-0.88, 0.92 + e * 0.42, 0.25],
      sensor: [0, -0.05, 0.08 - e * 0.25],
      visor: [0, 1.15 + e * 0.65, -0.22],
      dial: [0.92, 0.98 + e * 0.45, -0.05],
      flash: [0, 1.26 + e * 0.9 + this.flashPopAnim * 0.2, 0.22],
      pantalla: [0.18, -0.08, -0.58 - e * 0.95 - this.tiltAnim * 0.25],
      cuerpo: [-1.18, -0.15, 0.14]
    };
  }

  private getModeAngle(mode: ExposureMode): number {
    const map: Record<ExposureMode, number> = { AUTO: -1.1, P: -0.55, Av: 0.0, Tv: 0.55, M: 1.1 };
    return map[mode] ?? 0;
  }

  buildDrawList(timeSec: number, params: CameraVisualParams): DrawItem3D[] {
    if (!this.initialized) return [];

    const e = this.explodeAnim;
    const bodyAlpha = params.xray ? 0.22 : 1.0;
    const shellAlpha = params.xray ? 0.26 : 1.0;

    const lensShiftZ = e * 1.45 + this.lensDetachAnim * 1.35;
    const zoomExt = ((params.focalMm - 18) / (200 - 18)) * 0.44;
    const focusRot = (params.focusNorm - 0.5) * 1.2;

    const items: DrawItem3D[] = [];
    const add = (
      partId: CameraPartId | null,
      mesh: Mesh3D,
      model: Float32Array,
      color: Vec3,
      opts: Partial<Pick<DrawItem3D, 'spec' | 'shininess' | 'alpha' | 'emissive' | 'texture' | 'fillInLinesOnly'>> = {}
    ): void => {
      items.push({
        partId,
        partNum: partId ? PART_NUM_MAP[partId] : 0,
        mesh,
        model,
        color,
        spec: opts.spec ?? 0.22,
        shininess: opts.shininess ?? 24,
        alpha: opts.alpha ?? 1.0,
        emissive: opts.emissive ?? [0, 0, 0],
        texture: opts.texture ?? null,
        fillInLinesOnly: opts.fillInLinesOnly
      });
    };

    // Subtle 3D drafting grid floor underneath camera
    add(null, this.meshes['draftFloor'], Mat4.compose([0, -1.02, 0.35]), [0.6, 0.72, 0.88], {
      fillInLinesOnly: false
    });

    // --- 9. CUERPO Y EMPUÑADURA (Pastel Cream & Sage Mint) ---
    const C_BODY: Vec3 = [0.95, 0.92, 0.87];
    const C_TOP: Vec3 = [0.91, 0.94, 0.98];
    const C_GRIP: Vec3 = [0.71, 0.87, 0.80];
    const C_METAL: Vec3 = [0.82, 0.88, 0.95];

    add('cuerpo', this.meshes['bodyMain'], Mat4.compose([0, -0.06, -0.06]), C_BODY, { spec: 0.15, shininess: 18, alpha: bodyAlpha });
    add('cuerpo', this.meshes['bodyTopBar'], Mat4.compose([0, 0.72, -0.06]), C_TOP, { spec: 0.2, shininess: 22, alpha: bodyAlpha });
    add('cuerpo', this.meshes['gripMain'], Mat4.compose([-1.06, -0.08, 0.18]), C_GRIP, { spec: 0.12, shininess: 12, alpha: bodyAlpha });
    add('cuerpo', this.meshes['gripJoin'], Mat4.compose([-0.96, -0.08, 0.05]), C_BODY, { spec: 0.15, shininess: 16, alpha: bodyAlpha });
    add('cuerpo', this.meshes['gripRubber'], Mat4.compose([-1.1, -0.1, 0.22]), [0.64, 0.82, 0.74], { spec: 0.1, shininess: 10, alpha: bodyAlpha });
    add('cuerpo', this.meshes['sidePortDoor'], Mat4.compose([1.19, -0.12, -0.05]), C_GRIP, { spec: 0.15, shininess: 14, alpha: bodyAlpha });
    add('cuerpo', this.meshes['tripodMount'], Mat4.compose([0, -0.8, 0.0]), C_METAL, { spec: 0.35, shininess: 30, alpha: bodyAlpha });
    // Strap lugs
    add('cuerpo', this.meshes['strapLug'], Mat4.compose([1.22, 0.48, -0.02], 0, 0, Math.PI / 2), C_METAL, { alpha: bodyAlpha });
    add('cuerpo', this.meshes['strapLug'], Mat4.compose([-1.22, 0.48, -0.02], 0, 0, Math.PI / 2), C_METAL, { alpha: bodyAlpha });
    // Rear D-pad & quick buttons next to LCD
    add('cuerpo', this.meshes['rearWheel'], Mat4.compose([-0.84, -0.22, -0.51], Math.PI / 2, 0, 0), [0.85, 0.89, 0.95], { alpha: bodyAlpha });
    add('cuerpo', this.meshes['rearButton'], Mat4.compose([-0.84, 0.16, -0.51], Math.PI / 2, 0, 0), [0.96, 0.76, 0.72], { alpha: bodyAlpha });
    add('cuerpo', this.meshes['rearButton'], Mat4.compose([-0.68, 0.36, -0.51], Math.PI / 2, 0, 0), [0.80, 0.88, 0.96], { alpha: bodyAlpha });

    // Top OLED status screen
    add('cuerpo', this.meshes['oledScreen'], Mat4.compose([-0.68, 0.815, -0.1], -Math.PI / 2, Math.PI, 0), [1, 1, 1], {
      texture: this.oledTex,
      emissive: [0.08, 0.10, 0.12],
      spec: 0.2,
      shininess: 30
    });

    // Bayonet Mount Ring & Red Alignment Dot
    add('lente', this.meshes['mountRing'], Mat4.compose([0, 0.02, 0.42 + e * 0.35]), C_METAL, { spec: 0.4, shininess: 40 });
    add('lente', this.meshes['mountInner'], Mat4.compose([0, 0.02, 0.36 + e * 0.25]), [0.76, 0.82, 0.90], { spec: 0.2, shininess: 20 });
    add('lente', this.meshes['mountDot'], Mat4.compose([0, 0.67, 0.48 + e * 0.35], Math.PI / 2, 0, 0), [0.98, 0.56, 0.52]);

    // --- 4. SENSOR CMOS (Pastel Aqua Mint) ---
    const sensorZ = 0.05 - e * 0.25;
    add('sensor', this.meshes['sensorFrame'], Mat4.compose([0, 0.02, sensorZ - 0.03]), [0.85, 0.88, 0.94], { spec: 0.25, shininess: 24 });
    add('sensor', this.meshes['sensorWafer'], Mat4.compose([0, 0.02, sensorZ + 0.01]), [0.56, 0.90, 0.86], {
      spec: 0.45,
      shininess: 50,
      emissive: [0.06, 0.18, 0.16]
    });

    // --- 3. OBTURADOR (Pastel Peach / Coral) ---
    let curtainOpen = 0;
    if (this.shutterTimer > 0) {
      const p = 1 - this.shutterTimer / this.shutterDuration;
      curtainOpen = Math.sin(p * Math.PI);
    } else if (params.xray) {
      curtainOpen = 0.45;
    }
    const shutterZ = 0.16 + e * 0.15;
    const curtainShift = 0.12 + curtainOpen * 0.24;
    add('obturador', this.meshes['shutterCurtain'], Mat4.compose([0, 0.02 + curtainShift, shutterZ]), [0.96, 0.78, 0.74]);
    add('obturador', this.meshes['shutterCurtain'], Mat4.compose([0, 0.02 - curtainShift, shutterZ]), [0.96, 0.78, 0.74]);

    const btnY = 0.85 + e * 0.42 - this.shutterBtnDepress * 0.05;
    add('obturador', this.meshes['shutterMount'], Mat4.compose([-0.92, 0.81 + e * 0.42, 0.25]), C_METAL);
    add('obturador', this.meshes['shutterBtn'], Mat4.compose([-0.92, btnY, 0.25]), [0.98, 0.64, 0.62]);
    add('obturador', this.meshes['frontDial'], Mat4.compose([-1.05, 0.66 + e * 0.35, 0.41], Math.PI / 2, 0, 0), [0.80, 0.86, 0.95]);

    // --- 5. VISOR Y PENTAPRISMA (Pastel Lavender / Lilac) ---
    const prismY = e * 0.65;
    add('visor', this.meshes['prismBase'], Mat4.compose([0, 0.94 + prismY, -0.06]), [0.84, 0.80, 0.96], { alpha: bodyAlpha });
    add('visor', this.meshes['prismTop'], Mat4.compose([0, 1.24 + prismY, -0.06], 0, Math.PI / 4, 0), [0.88, 0.84, 0.98], { alpha: bodyAlpha });
    add('visor', this.meshes['eyecupFrame'], Mat4.compose([0, 0.92 + prismY, -0.54]), [0.74, 0.78, 0.88]);
    add('visor', this.meshes['eyepieceGlass'], Mat4.compose([0, 0.92 + prismY, -0.635]), [0.66, 0.84, 0.98], {
      spec: 0.45,
      shininess: 50,
      emissive: [0.05, 0.1, 0.16]
    });

    // --- 7. ZAPATA Y FLASH (Pastel Butter & Blush) ---
    const flashY = 1.37 + e * 0.9 + prismY * 0.25;
    add('flash', this.meshes['hotShoeBase'], Mat4.compose([0, flashY, -0.04]), C_METAL);
    add('flash', this.meshes['hotShoeRail'], Mat4.compose([-0.18, flashY + 0.03, -0.04]), C_METAL);
    add('flash', this.meshes['hotShoeRail'], Mat4.compose([0.18, flashY + 0.03, -0.04]), C_METAL);
    const popLift = this.flashPopAnim * 0.24;
    add('flash', this.meshes['flashPopHead'], Mat4.compose([0, 1.18 + prismY + popLift, 0.26]), [0.97, 0.88, 0.92]);
    add('flash', this.meshes['flashBulb'], Mat4.compose([0, 1.18 + prismY + popLift, 0.445]), [0.99, 0.96, 0.80], {
      emissive: params.flashActive ? [0.55, 0.50, 0.25] : [0.1, 0.1, 0.06]
    });

    // --- 6. DIAL DE MODOS (Pastel Butter Yellow) ---
    const dialY = 0.89 + e * 0.45;
    const modeRot = this.getModeAngle(params.mode);
    add('dial', this.meshes['modeDial'], Mat4.compose([0.84, dialY, -0.08], 0, modeRot, 0), [0.98, 0.88, 0.64]);
    add('dial', this.meshes['modeDialKnob'], Mat4.compose([0.84, dialY + 0.09, -0.08], 0, modeRot, 0), [0.99, 0.93, 0.76]);
    add('dial', this.meshes['modeMarker'], Mat4.compose([0.84, dialY + 0.13, -0.08], 0, modeRot, 0), [0.96, 0.58, 0.48], {
      emissive: [0.12, 0.04, 0.02]
    });

    // --- 8. PANTALLA LCD ARTICULADA ---
    const lcdZ = -0.52 - e * 0.95 - this.tiltAnim * 0.22;
    const lcdTilt = this.tiltAnim * 0.58;
    const lcdY = -0.14 + this.tiltAnim * 0.1;
    add('pantalla', this.meshes['lcdFrame'], Mat4.compose([0.1, lcdY, lcdZ], lcdTilt, 0, 0), [0.80, 0.85, 0.93]);
    const scrY = lcdY + Math.sin(lcdTilt) * 0.044;
    const scrZ = lcdZ - Math.cos(lcdTilt) * 0.044;
    add('pantalla', this.meshes['lcdScreen'], Mat4.compose([0.1, scrY, scrZ], -lcdTilt, Math.PI, 0), [1, 1, 1], {
      texture: this.lcdTex,
      emissive: [0.1, 0.1, 0.1],
      spec: 0.3,
      shininess: 40
    });

    // --- 1. LENTE / OBJETIVO (Pastel Powder Blue & Coral Ring) ---
    const baseLensZ = 0.68 + lensShiftZ;
    add('lente', this.meshes['lensBaseBarrel'], Mat4.compose([0, 0.02, baseLensZ]), [0.76, 0.87, 0.97], { alpha: shellAlpha });
    add('lente', this.meshes['lensZoomRing'], Mat4.compose([0, 0.02, baseLensZ + 0.36 + e * 0.18], 0, 0, zoomExt * 1.4), [0.68, 0.81, 0.94], { alpha: shellAlpha });
    add('lente', this.meshes['lensRedRing'], Mat4.compose([0, 0.02, baseLensZ + 0.62 + e * 0.3]), [0.98, 0.66, 0.64], {
      emissive: [0.08, 0.02, 0.02]
    });
    add('lente', this.meshes['lensFocusRing'], Mat4.compose([0, 0.02, baseLensZ + 0.78 + e * 0.38], 0, 0, focusRot), [0.72, 0.84, 0.95], { alpha: shellAlpha });

    const innerZ = baseLensZ + 0.85 + zoomExt + e * 0.58;
    add('lente', this.meshes['lensInnerBarrel'], Mat4.compose([0, 0.02, innerZ]), [0.85, 0.91, 0.98], { alpha: shellAlpha });
    add('lente', this.meshes['lensFrontRim'], Mat4.compose([0, 0.02, innerZ + 0.3 + e * 0.12]), [0.74, 0.84, 0.94]);
    add('lente', this.meshes['lensGlass'], Mat4.compose([0, 0.02, innerZ + 0.2 + e * 0.22]), [0.62, 0.86, 0.99], {
      spec: 0.6,
      shininess: 80,
      alpha: 0.4,
      emissive: [0.06, 0.12, 0.18]
    });
    add('lente', this.meshes['lensInnerGlass'], Mat4.compose([0, 0.02, baseLensZ + 0.45 + e * 0.25]), [0.82, 0.74, 0.98], {
      spec: 0.5,
      shininess: 60,
      alpha: 0.32
    });

    // --- 2. DIAFRAGMA (8 ANIMATED IRIS BLADES - Pastel Periwinkle) ---
    const irisZ = baseLensZ + 0.28 + e * 0.48;
    add('diafragma', this.meshes['irisHousing'], Mat4.compose([0, 0.02, irisZ]), [0.82, 0.84, 0.95]);

    const fLog = Math.log2(params.apertureF / 1.4) / Math.log2(22 / 1.4);
    const irisGap = 0.43 - fLog * 0.31;
    const bladeCount = 8;
    for (let i = 0; i < bladeCount; i++) {
      const angle = (i / bladeCount) * Math.PI * 2;
      const bx = Math.cos(angle) * (irisGap + 0.11);
      const by = Math.sin(angle) * (irisGap + 0.11);
      const tilt = angle + Math.PI / 2 + fLog * 0.42;
      add(
        'diafragma',
        this.meshes['irisBlade'],
        Mat4.compose([bx, 0.02 + by, irisZ + (i % 2 === 0 ? 0.008 : -0.008)], 0, 0, tilt),
        [0.72, 0.76, 0.94]
      );
    }

    // --- ANIMATED OPTICAL LIGHT RAYS (X-Ray mode) ---
    if (params.xray) {
      const pulse = 0.6 + 0.4 * Math.sin(timeSec * 4.0);
      const rayCol: Vec3 = [0.99, 0.82, 0.48];
      const rayEm: Vec3 = [0.45 * pulse, 0.32 * pulse, 0.1 * pulse];
      const frontZ = innerZ + 0.45;
      const rayMidZ = (frontZ + sensorZ) * 0.5;
      const rayLen = Math.max(0.5, frontZ - sensorZ);

      const spread = 0.24;
      const offsets: Array<[number, number, number]> = [
        [0, spread, -0.11],
        [0, -spread, 0.11],
        [spread, 0, 0.11],
        [-spread, 0, -0.11]
      ];
      offsets.forEach(([ox, oy, tilt], idx) => {
        const rx = idx < 2 ? tilt : 0;
        const rz = idx >= 2 ? tilt : 0;
        add(
          null,
          this.meshes['rayBeam'],
          Mat4.compose([ox * 0.45, 0.02 + oy * 0.45, rayMidZ], Math.PI / 2 + rx, 0, rz, [1, rayLen, 1]),
          rayCol,
          { emissive: rayEm, alpha: 0.78, spec: 0.1 }
        );
      });
    }

    return items;
  }
}
