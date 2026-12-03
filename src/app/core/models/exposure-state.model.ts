export type ExposureMode = 'AUTO' | 'P' | 'Av' | 'Tv' | 'M';

export interface ShutterOption {
  label: string;
  sec: number;
}

export const APERTURE_STOPS: readonly number[] = [1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 11, 16, 22];

export const SHUTTER_STOPS: readonly ShutterOption[] = [
  { label: '1/2', sec: 0.5 },
  { label: '1/4', sec: 0.25 },
  { label: '1/8', sec: 0.125 },
  { label: '1/15', sec: 1 / 15 },
  { label: '1/30', sec: 1 / 30 },
  { label: '1/60', sec: 1 / 60 },
  { label: '1/125', sec: 1 / 125 },
  { label: '1/250', sec: 1 / 250 },
  { label: '1/500', sec: 1 / 500 },
  { label: '1/1000', sec: 1 / 1000 },
  { label: '1/4000', sec: 1 / 4000 }
];

export const ISO_STOPS: readonly number[] = [100, 200, 400, 800, 1600, 3200, 6400, 12800];

export const MODE_DESCRIPTIONS: Record<ExposureMode, string> = {
  AUTO: 'Automático Total',
  P: 'Programado (P)',
  Av: 'Prioridad Apertura (Av)',
  Tv: 'Prioridad Velocidad (Tv)',
  M: 'Manual (Control total)'
};

export interface ExposureSnapshot {
  mode: ExposureMode;
  aperture: number;
  shutterText: string;
  shutterSec: number;
  iso: number;
  focalMm: number;
  focusNorm: number;
  kelvin: number;
  flash: boolean;
  evDiff: number;
}

export const SCENE_TARGET_EV = 8.0; // Equilibrado en f/2.8, 1/125 s, ISO 400

export class ExposureState {
  private _mode: ExposureMode = 'M';
  private _apertureIdx = 2; // f/2.8
  private _shutterIdx = 6;  // 1/125
  private _isoIdx = 2;      // ISO 400
  private _focalMm = 50;
  private _focusNorm = 0.5;
  private _kelvin = 5500;
  private _flash = false;

  get mode(): ExposureMode { return this._mode; }
  set mode(val: ExposureMode) { this._mode = val; }

  get apertureIdx(): number { return this._apertureIdx; }
  set apertureIdx(val: number) {
    this._apertureIdx = Math.max(0, Math.min(APERTURE_STOPS.length - 1, val));
  }

  get shutterIdx(): number { return this._shutterIdx; }
  set shutterIdx(val: number) {
    this._shutterIdx = Math.max(0, Math.min(SHUTTER_STOPS.length - 1, val));
  }

  get isoIdx(): number { return this._isoIdx; }
  set isoIdx(val: number) {
    this._isoIdx = Math.max(0, Math.min(ISO_STOPS.length - 1, val));
  }

  get focalMm(): number { return this._focalMm; }
  set focalMm(val: number) { this._focalMm = Math.max(18, Math.min(200, val)); }

  get focusNorm(): number { return this._focusNorm; }
  set focusNorm(val: number) { this._focusNorm = Math.max(0, Math.min(1, val)); }

  get kelvin(): number { return this._kelvin; }
  set kelvin(val: number) { this._kelvin = Math.max(2500, Math.min(9000, val)); }

  get flash(): boolean { return this._flash; }
  set flash(val: boolean) { this._flash = val; }

  reset(): void {
    this._mode = 'M';
    this._apertureIdx = 2;
    this._shutterIdx = 6;
    this._isoIdx = 2;
    this._focalMm = 50;
    this._focusNorm = 0.5;
    this._kelvin = 5500;
    this._flash = false;
  }

  autoBalance(changedField: 'mode' | 'aperture' | 'shutter' | 'iso' | 'flash'): void {
    if (this._mode === 'M') return;

    const findNearest = <T>(arr: readonly T[], target: number, getter: (x: T) => number): number => {
      let best = 0;
      let bestErr = Infinity;
      for (let i = 0; i < arr.length; i++) {
        const err = Math.abs(getter(arr[i]) - target);
        if (err < bestErr) {
          bestErr = err;
          best = i;
        }
      }
      return best;
    };

    const iso = ISO_STOPS[this._isoIdx];
    const evIso = Math.log2(iso / 100);
    const flashBoost = this._flash ? 1.5 : 0;
    const neededTotal = SCENE_TARGET_EV + flashBoost + evIso;

    if (this._mode === 'Av') {
      const ap = APERTURE_STOPS[this._apertureIdx];
      const neededSh = neededTotal - Math.log2(ap * ap);
      this._shutterIdx = findNearest(SHUTTER_STOPS, neededSh, (s) => Math.log2(1 / s.sec));
    } else if (this._mode === 'Tv') {
      const sh = SHUTTER_STOPS[this._shutterIdx];
      const neededAp = neededTotal - Math.log2(1 / sh.sec);
      this._apertureIdx = findNearest(APERTURE_STOPS, neededAp, (a) => Math.log2(a * a));
    } else if (this._mode === 'P' || this._mode === 'AUTO') {
      if (this._mode === 'AUTO') {
        this._isoIdx = 2;
        this._apertureIdx = 2;
      }
      const ap = APERTURE_STOPS[this._apertureIdx];
      const isoNow = ISO_STOPS[this._isoIdx];
      const neededSh = SCENE_TARGET_EV + flashBoost + Math.log2(isoNow / 100) - Math.log2(ap * ap);
      if (changedField !== 'shutter') {
        this._shutterIdx = findNearest(SHUTTER_STOPS, neededSh, (s) => Math.log2(1 / s.sec));
      }
    }
  }

  getSnapshot(): ExposureSnapshot {
    const aperture = APERTURE_STOPS[this._apertureIdx];
    const shutter = SHUTTER_STOPS[this._shutterIdx];
    const iso = ISO_STOPS[this._isoIdx];
    const evCurrent =
      Math.log2(aperture * aperture) + Math.log2(1 / shutter.sec) - Math.log2(iso / 100);
    const flashBoost = this._flash ? 1.5 : 0;
    const evDiff = SCENE_TARGET_EV - evCurrent + flashBoost;

    return {
      mode: this._mode,
      aperture,
      shutterText: shutter.label,
      shutterSec: shutter.sec,
      iso,
      focalMm: this._focalMm,
      focusNorm: this._focusNorm,
      kelvin: this._kelvin,
      flash: this._flash,
      evDiff
    };
  }
}
