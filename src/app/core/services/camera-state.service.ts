import { Injectable, computed, inject, signal } from '@angular/core';
import { CameraPart, CameraPartId, DemoActionType } from '../models/camera-part.model';
import { ExposureMode, ExposureSnapshot, ExposureState } from '../models/exposure-state.model';
import { AnglePresetKey, VIEW_PRESETS } from '../models/mesh3d.model';
import { PresentationSlide } from '../models/presentation-slide.model';
import { AudioShutterService } from './audio-shutter.service';
import { CameraDataService } from './camera-data.service';
import { CameraModel3dService } from './camera-model3d.service';
import { OpticalSimulatorService } from './optical-simulator.service';
import { WebglEngineService } from './webgl-engine.service';

export type WorkspaceTab = 'presentacion' | 'partes' | 'simulador';

@Injectable({
  providedIn: 'root'
})
export class CameraStateService {
  private readonly dataService = inject(CameraDataService);
  private readonly audioService = inject(AudioShutterService);
  private readonly engine = inject(WebglEngineService);
  private readonly model3d = inject(CameraModel3dService);
  private readonly simulator = inject(OpticalSimulatorService);

  private readonly _exposure = new ExposureState();

  readonly activeTab = signal<WorkspaceTab>('presentacion');
  readonly parts = signal<CameraPart[]>([]);
  readonly slides = signal<PresentationSlide[]>([]);
  readonly currentSlideIdx = signal<number>(0);

  readonly selectedPartId = signal<CameraPartId | null>(null);
  readonly hoveredPartId = signal<CameraPartId | null>(null);

  // 3D Blueprint visual toggles
  readonly showHotspots = signal<boolean>(true);
  readonly linesOnly = signal<boolean>(false);
  readonly xray = signal<boolean>(false);
  readonly explodePercent = signal<number>(0);
  readonly detachLens = signal<boolean>(false);
  readonly autoRotate = signal<boolean>(false);
  readonly tiltLcd = signal<boolean>(false);

  readonly soundEnabled = signal<boolean>(true);
  readonly shutterFlashing = signal<boolean>(false);
  readonly showShortcutsModal = signal<boolean>(false);

  // Reactive exposure snapshot
  readonly exposureSnapshot = signal<ExposureSnapshot>(this._exposure.getSnapshot());

  readonly currentSlide = computed<PresentationSlide | null>(() => {
    const list = this.slides();
    const idx = this.currentSlideIdx();
    return list[idx] ?? null;
  });

  readonly selectedPart = computed<CameraPart | null>(() => {
    const id = this.selectedPartId();
    if (!id) return null;
    return this.parts().find((p) => p.id === id) ?? null;
  });

  readonly hudLabel = computed<string>(() => {
    const part = this.selectedPart();
    if (part) return `Pieza #${part.num}: ${part.name}`;
    const tab = this.activeTab();
    if (tab === 'presentacion') {
      const s = this.currentSlide();
      if (s) return `Exponiendo: ${s.tag}`;
    }
    return 'Vista General · Arrastra para rotar';
  });

  loadInitialData(): void {
    this.dataService.getCameraParts().subscribe((parts) => {
      this.parts.set(parts);
    });
    this.dataService.getPresentationSlides().subscribe((slides) => {
      this.slides.set(slides);
      if (slides.length > 0) {
        this.goToSlide(0);
      }
    });
  }

  setTab(tab: WorkspaceTab): void {
    this.activeTab.set(tab);
    if (tab === 'partes' && !this.selectedPartId() && this.parts().length > 0) {
      this.selectPart(this.parts()[0].id, false);
    }
  }

  selectPart(partId: CameraPartId | null, switchToPartsTab = false): void {
    this.selectedPartId.set(partId);
    if (!partId) return;

    const part = this.parts().find((p) => p.id === partId);
    if (part) {
      this.engine.setView(part.view.yaw, part.view.pitch, part.view.distance, part.view.target);
      if (partId === 'sensor' && !this.xray() && !this.detachLens() && this.explodePercent() < 20) {
        this.xray.set(true);
      }
    }
    if (switchToPartsTab) {
      this.activeTab.set('partes');
    }
  }

  goToSlide(idx: number): void {
    const list = this.slides();
    if (!list.length) return;
    const clamped = Math.max(0, Math.min(list.length - 1, idx));
    this.currentSlideIdx.set(clamped);

    const slide = list[clamped];
    this.selectedPartId.set(slide.partId);
    this.engine.setView(slide.view.yaw, slide.view.pitch, slide.view.distance, slide.view.target);
    this.xray.set(slide.xray);
    this.explodePercent.set(slide.explode);
    this.detachLens.set(slide.detachLens);
  }

  setAnglePreset(preset: AnglePresetKey): void {
    const v = VIEW_PRESETS[preset];
    this.engine.setView(v.yaw, v.pitch, v.distance, v.target);
  }

  // Exposure mutators
  setMode(mode: ExposureMode): void {
    this._exposure.mode = mode;
    this._exposure.autoBalance('mode');
    this.audioService.playDialTick(this.soundEnabled());
    this.refreshSnapshot();
  }

  setApertureIdx(idx: number): void {
    this._exposure.apertureIdx = idx;
    this._exposure.autoBalance('aperture');
    this.refreshSnapshot();
  }

  setShutterIdx(idx: number): void {
    this._exposure.shutterIdx = idx;
    this._exposure.autoBalance('shutter');
    this.refreshSnapshot();
  }

  setIsoIdx(idx: number): void {
    this._exposure.isoIdx = idx;
    this._exposure.autoBalance('iso');
    this.refreshSnapshot();
  }

  setFocalMm(mm: number): void {
    this._exposure.focalMm = mm;
    this.refreshSnapshot();
  }

  setFocusNorm(norm: number): void {
    this._exposure.focusNorm = norm;
    this.refreshSnapshot();
  }

  setKelvin(k: number): void {
    this._exposure.kelvin = k;
    this.refreshSnapshot();
  }

  setFlash(active: boolean): void {
    this._exposure.flash = active;
    this._exposure.autoBalance('flash');
    this.refreshSnapshot();
  }

  resetExposure(): void {
    this._exposure.reset();
    this.tiltLcd.set(false);
    this.refreshSnapshot();
  }

  private refreshSnapshot(): void {
    this.exposureSnapshot.set(this._exposure.getSnapshot());
  }

  shootPhoto(): void {
    const snap = this.exposureSnapshot();
    this.model3d.triggerShutter(snap.shutterSec);
    this.simulator.triggerFlashBurst(snap.flash);
    this.audioService.playShutter(snap.shutterSec, this.soundEnabled());

    this.shutterFlashing.set(true);
    setTimeout(() => this.shutterFlashing.set(false), 75);
  }

  runDemoAction(action: DemoActionType, value?: string | number | boolean): void {
    switch (action) {
      case 'setXray':
        this.xray.set(Boolean(value));
        break;
      case 'setExplode':
        this.explodePercent.set(Math.max(0, Math.min(100, Number(value ?? 0))));
        break;
      case 'toggleDetach':
        this.detachLens.update((v) => !v);
        break;
      case 'toggleLinesOnly':
        this.linesOnly.update((v) => !v);
        break;
      case 'setFocal':
        this.setFocalMm(Number(value ?? 50));
        break;
      case 'setApertureIdx':
        this.setApertureIdx(Number(value ?? 2));
        break;
      case 'setIsoIdx':
        this.setIsoIdx(Number(value ?? 2));
        break;
      case 'shootAtShutter':
        this.setShutterIdx(Number(value ?? 6));
        this.shootPhoto();
        break;
      case 'shoot':
        this.shootPhoto();
        break;
      case 'setMode':
        this.setMode((value as ExposureMode) || 'M');
        break;
      case 'openSim':
        this.setTab('simulador');
        break;
      case 'setAngle':
        this.setAnglePreset((value as AnglePresetKey) || 'threeQuarter');
        break;
      case 'toggleTiltLcd':
        this.tiltLcd.update((v) => !v);
        break;
      case 'toggleFlashAndShoot':
        this.setFlash(true);
        this.shootPhoto();
        break;
      case 'cycleWB': {
        const k = this.exposureSnapshot().kelvin;
        this.setKelvin(k < 4500 ? 5500 : k < 7000 ? 8500 : 3000);
        break;
      }
      case 'resetVisuals':
        this.xray.set(false);
        this.linesOnly.set(false);
        this.explodePercent.set(0);
        this.detachLens.set(false);
        this.setAnglePreset('threeQuarter');
        break;
    }
  }
}
