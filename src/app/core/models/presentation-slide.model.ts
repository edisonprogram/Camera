import { CameraPartId, CameraViewTarget, DemoAction } from './camera-part.model';
import { Entidad } from './entidad.model';

export interface PresentationSlideJSON {
  id: string;
  order: number;
  tag: string;
  title: string;
  lead: string;
  partId: CameraPartId | null;
  view: CameraViewTarget;
  xray: boolean;
  explode: number;
  detachLens: boolean;
  bullets: string[];
  analogy: string;
  demos: DemoAction[];
}

export class PresentationSlide implements Entidad<PresentationSlideJSON> {
  private _id: string;
  private _order: number;
  private _tag: string;
  private _title: string;
  private _lead: string;
  private _partId: CameraPartId | null;
  private _view: CameraViewTarget;
  private _xray: boolean;
  private _explode: number;
  private _detachLens: boolean;
  private _bullets: string[];
  private _analogy: string;
  private _demos: DemoAction[];

  constructor(data: PresentationSlideJSON) {
    this._id = data.id;
    this._order = data.order;
    this._tag = data.tag;
    this._title = data.title;
    this._lead = data.lead;
    this._partId = data.partId;
    this._view = data.view;
    this._xray = data.xray;
    this._explode = data.explode;
    this._detachLens = data.detachLens;
    this._bullets = data.bullets;
    this._analogy = data.analogy;
    this._demos = data.demos;
  }

  get id(): string { return this._id; }
  get order(): number { return this._order; }
  get tag(): string { return this._tag; }
  get title(): string { return this._title; }
  get lead(): string { return this._lead; }
  get partId(): CameraPartId | null { return this._partId; }
  get view(): CameraViewTarget { return this._view; }
  get xray(): boolean { return this._xray; }
  get explode(): number { return this._explode; }
  get detachLens(): boolean { return this._detachLens; }
  get bullets(): string[] { return this._bullets; }
  get analogy(): string { return this._analogy; }
  get demos(): DemoAction[] { return this._demos; }

  static fromJSON(json: PresentationSlideJSON): PresentationSlide {
    return new PresentationSlide(json);
  }

  toJSON(): PresentationSlideJSON {
    return {
      id: this._id,
      order: this._order,
      tag: this._tag,
      title: this._title,
      lead: this._lead,
      partId: this._partId,
      view: this._view,
      xray: this._xray,
      explode: this._explode,
      detachLens: this._detachLens,
      bullets: this._bullets,
      analogy: this._analogy,
      demos: this._demos
    };
  }
}
