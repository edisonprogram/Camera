import { CameraPartId, CameraViewTarget } from './camera-part.model';
import { Vec3 } from './math3d.model';

export interface Mesh3D {
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  uvBuf: WebGLBuffer;
  edgeBuf: WebGLBuffer | null;
  count: number;
  edgeCount: number;
}

export interface DrawItem3D {
  partId: CameraPartId | null;
  partNum: number;
  mesh: Mesh3D;
  model: Float32Array;
  color: Vec3;
  spec: number;
  shininess: number;
  alpha: number;
  emissive: Vec3;
  texture: WebGLTexture | null;
  fillInLinesOnly?: boolean;
}

export type AnglePresetKey = 'threeQuarter' | 'front' | 'top' | 'back' | 'side';

export const VIEW_PRESETS: Record<AnglePresetKey, CameraViewTarget> = {
  threeQuarter: { yaw: 0.58, pitch: 0.24, distance: 6.2, target: [0, 0.05, 0.25] },
  front:        { yaw: 0.0,  pitch: 0.06, distance: 5.8, target: [0, 0.05, 0.4] },
  top:          { yaw: 0.0,  pitch: 1.25, distance: 5.5, target: [0, 0.1, 0.0] },
  back:         { yaw: Math.PI, pitch: 0.12, distance: 5.4, target: [0, 0.05, -0.1] },
  side:         { yaw: 1.45, pitch: 0.14, distance: 6.2, target: [0, 0.05, 0.35] }
};

export interface ProjectedHotspot {
  id: CameraPartId;
  num: number;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  occluded: boolean;
}
