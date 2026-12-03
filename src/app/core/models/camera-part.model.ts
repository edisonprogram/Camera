import { Entidad } from './entidad.model';

export type CameraPartId =
  | 'lente'
  | 'diafragma'
  | 'obturador'
  | 'sensor'
  | 'visor'
  | 'dial'
  | 'flash'
  | 'pantalla'
  | 'cuerpo';

export type DemoActionType =
  | 'setXray'
  | 'setExplode'
  | 'toggleDetach'
  | 'toggleLinesOnly'
  | 'setFocal'
  | 'setApertureIdx'
  | 'setIsoIdx'
  | 'shootAtShutter'
  | 'shoot'
  | 'setMode'
  | 'openSim'
  | 'setAngle'
  | 'toggleTiltLcd'
  | 'toggleFlashAndShoot'
  | 'cycleWB'
  | 'resetVisuals';

export interface DemoAction {
  label: string;
  action: DemoActionType;
  value?: string | number | boolean;
}

export interface CameraSpec {
  label: string;
  value: string;
}

export interface CameraViewTarget {
  yaw: number;
  pitch: number;
  distance: number;
  target: [number, number, number];
}

export interface CameraPartJSON {
  num: number;
  id: CameraPartId;
  name: string;
  title: string;
  subtitle: string;
  summary: string;
  specs: CameraSpec[];
  bullets: string[];
  tip: string;
  view: CameraViewTarget;
  demos: DemoAction[];
}

export class CameraPart implements Entidad<CameraPartJSON> {
  private _num: number;
  private _id: CameraPartId;
  private _name: string;
  private _title: string;
  private _subtitle: string;
  private _summary: string;
  private _specs: CameraSpec[];
  private _bullets: string[];
  private _tip: string;
  private _view: CameraViewTarget;
  private _demos: DemoAction[];

  constructor(data: CameraPartJSON) {
    this._num = data.num;
    this._id = data.id;
    this._name = data.name;
    this._title = data.title;
    this._subtitle = data.subtitle;
    this._summary = data.summary;
    this._specs = data.specs;
    this._bullets = data.bullets;
    this._tip = data.tip;
    this._view = data.view;
    this._demos = data.demos;
  }

  get id(): CameraPartId { return this._id; }
  get num(): number { return this._num; }
  get name(): string { return this._name; }
  get title(): string { return this._title; }
  get subtitle(): string { return this._subtitle; }
  get summary(): string { return this._summary; }
  get specs(): CameraSpec[] { return this._specs; }
  get bullets(): string[] { return this._bullets; }
  get tip(): string { return this._tip; }
  get view(): CameraViewTarget { return this._view; }
  get demos(): DemoAction[] { return this._demos; }

  static fromJSON(json: CameraPartJSON): CameraPart {
    return new CameraPart(json);
  }

  toJSON(): CameraPartJSON {
    return {
      num: this._num,
      id: this._id,
      name: this._name,
      title: this._title,
      subtitle: this._subtitle,
      summary: this._summary,
      specs: this._specs,
      bullets: this._bullets,
      tip: this._tip,
      view: this._view,
      demos: this._demos
    };
  }
}
