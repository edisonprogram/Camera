import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { CameraPartId } from '../../core/models/camera-part.model';
import { AnglePresetKey, ProjectedHotspot } from '../../core/models/mesh3d.model';
import { CameraModel3dService } from '../../core/services/camera-model3d.service';
import { CameraStateService } from '../../core/services/camera-state.service';
import { OpticalSimulatorService } from '../../core/services/optical-simulator.service';
import { WebglEngineService } from '../../core/services/webgl-engine.service';

@Component({
  selector: 'app-camera-stage',
  standalone: true,
  templateUrl: './camera-stage.component.html',
  styleUrl: './camera-stage.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CameraStageComponent implements AfterViewInit, OnDestroy {
  readonly state = inject(CameraStateService);
  private readonly engine = inject(WebglEngineService);
  private readonly model3d = inject(CameraModel3dService);
  private readonly simulator = inject(OpticalSimulatorService);
  private readonly ngZone = inject(NgZone);

  @ViewChild('glCanvas', { static: true }) glCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('miniSimCanvas', { static: true }) miniCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('hotspotsLayer', { static: true }) hotspotsLayerRef!: ElementRef<HTMLDivElement>;

  readonly webglError = signal<string | null>(null);
  readonly tooltipText = signal<string | null>(null);
  readonly tooltipPos = signal<{ x: number; y: number }>({ x: 0, y: 0 });
  readonly hotspots = signal<ProjectedHotspot[]>([]);

  readonly anglePresets: Array<{ key: AnglePresetKey; label: string; title: string }> = [
    { key: 'front', label: 'Frontal', title: 'Vista frontal' },
    { key: 'threeQuarter', label: '3/4', title: 'Vista 3/4' },
    { key: 'top', label: 'Superior', title: 'Vista superior' },
    { key: 'back', label: 'Trasera', title: 'Vista trasera' },
    { key: 'side', label: 'Lateral', title: 'Vista lateral' }
  ];

  readonly evBadge = computed(() => `EV ${this.state.exposureSnapshot().evDiff.toFixed(1)}`);

  readonly needleLeftPct = computed(() => {
    const ev = this.state.exposureSnapshot().evDiff;
    return `${Math.max(4, Math.min(96, 50 + (ev / 2.5) * 45))}%`;
  });

  readonly needleColor = computed(() => {
    const ev = this.state.exposureSnapshot().evDiff;
    if (ev < -0.6) return '#60a5fa';
    if (ev > 0.6) return '#f59e0b';
    return '#3b82f6';
  });

  private rafId: number | null = null;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private dragDist = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private pinElements = new Map<CameraPartId, HTMLButtonElement>();

  ngAfterViewInit(): void {
    const canvas = this.glCanvasRef.nativeElement;
    this.simulator.setMiniCanvas(this.miniCanvasRef.nativeElement);

    try {
      this.engine.init(canvas);
      this.model3d.init();
    } catch (err) {
      this.webglError.set(err instanceof Error ? err.message : 'No se pudo iniciar WebGL.');
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      let lastTime = performance.now();
      const tick = (now: number): void => {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        const timeSec = now / 1000;

        const snap = this.state.exposureSnapshot();
        this.simulator.render(timeSec, dt, snap);

        const visualParams = {
          explode: this.state.explodePercent() / 100,
          xray: this.state.xray(),
          lensDetached: this.state.detachLens(),
          tiltLcd: this.state.tiltLcd(),
          flashActive: snap.flash,
          apertureF: snap.aperture,
          focalMm: snap.focalMm,
          focusNorm: snap.focusNorm,
          mode: snap.mode
        };

        this.model3d.update(dt, visualParams, this.simulator.canvas, snap);
        this.engine.updateCamera(dt, this.state.autoRotate());

        const drawList = this.model3d.buildDrawList(timeSec, visualParams);
        this.engine.render(
          drawList,
          this.state.linesOnly(),
          this.state.hoveredPartId(),
          this.state.selectedPartId()
        );

        this.updateHotspotPositions(snap.focalMm);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
  }

  private updateHotspotPositions(focalMm: number): void {
    if (!this.state.showHotspots()) return;
    const parts = this.state.parts();
    if (!parts.length) return;

    const layer = this.hotspotsLayerRef.nativeElement;
    const anchors = this.model3d.getPartAnchors(focalMm);
    const camDirZ = this.engine.eyePos[2] - this.engine.target[2];
    const rearVisible = camDirZ < 0;
    const selectedId = this.state.selectedPartId();
    const isExposedInterior =
      this.state.xray() || this.state.detachLens() || this.model3d.currentExplode >= 0.35;

    for (const part of parts) {
      let pin = this.pinElements.get(part.id);
      if (!pin) {
        pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'hotspot-pin';
        pin.innerHTML = `<span class="pin-num">${part.num}</span><span>${part.name}</span>`;
        pin.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.ngZone.run(() => this.state.selectPart(part.id, true));
        });
        layer.appendChild(pin);
        this.pinElements.set(part.id, pin);
      }

      const pos3d = anchors[part.id];
      const proj = this.engine.projectToScreen(pos3d);
      if (!proj.visible) {
        pin.style.display = 'none';
        continue;
      }

      pin.style.display = 'inline-flex';
      pin.style.left = `${proj.x.toFixed(1)}px`;
      pin.style.top = `${proj.y.toFixed(1)}px`;
      pin.classList.toggle('selected', part.id === selectedId);

      const isRear = part.id === 'pantalla' || part.id === 'visor';
      const occluded =
        (isRear && !rearVisible && this.model3d.currentExplode < 0.25 && !this.state.xray()) ||
        (part.id === 'sensor' && !isExposedInterior);
      pin.classList.toggle('occluded', occluded);
    }
  }

  onPointerDown(e: PointerEvent): void {
    const canvas = this.glCanvasRef.nativeElement;
    canvas.setPointerCapture(e.pointerId);
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragDist = 0;
    } else {
      this.lastPinchDist = null;
    }
  }

  onPointerMove(e: PointerEvent): void {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist !== null) {
        this.engine.targetDistance = Math.max(
          2.6,
          Math.min(11.0, this.engine.targetDistance - (dist - this.lastPinchDist) * 0.015)
        );
      }
      this.lastPinchDist = dist;
      return;
    }

    if (this.dragging) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.dragDist += Math.hypot(dx, dy);
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      if (e.shiftKey || e.buttons === 2) {
        this.engine.targetPan[0] -= dx * 0.004;
        this.engine.targetPan[1] += dy * 0.004;
      } else {
        this.engine.targetYaw -= dx * 0.0085;
        this.engine.targetPitch = Math.max(-1.38, Math.min(1.38, this.engine.targetPitch + dy * 0.0085));
      }
      this.tooltipText.set(null);
      return;
    }

    const num = this.engine.pickAt(e.clientX, e.clientY);
    const part = num ? this.state.parts().find((p) => p.num === num) ?? null : null;
    this.state.hoveredPartId.set(part ? part.id : null);

    if (part) {
      this.glCanvasRef.nativeElement.style.cursor = 'pointer';
      const rect = this.glCanvasRef.nativeElement.getBoundingClientRect();
      this.tooltipPos.set({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      this.tooltipText.set(`${part.num}. ${part.name} (Clic para ver)`);
    } else {
      this.glCanvasRef.nativeElement.style.cursor = 'grab';
      this.tooltipText.set(null);
    }
  }

  onPointerUp(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) this.lastPinchDist = null;
    if (this.dragging) {
      this.dragging = false;
      if (this.dragDist < 6) {
        const num = this.engine.pickAt(e.clientX, e.clientY);
        const part = num ? this.state.parts().find((p) => p.num === num) ?? null : null;
        if (part) {
          if (part.id === 'obturador' && this.state.selectedPartId() === 'obturador') {
            this.state.shootPhoto();
          } else {
            this.state.selectPart(part.id, this.state.activeTab() !== 'presentacion');
          }
        }
      }
    }
  }

  onPointerLeave(): void {
    this.tooltipText.set(null);
    this.state.hoveredPartId.set(null);
  }

  onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.engine.targetDistance = Math.max(
      2.6,
      Math.min(11.0, this.engine.targetDistance + e.deltaY * 0.0035)
    );
  }

  onExplodeChange(ev: Event): void {
    const val = Number((ev.target as HTMLInputElement).value);
    this.state.explodePercent.set(val);
  }
}
