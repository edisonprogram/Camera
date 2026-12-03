import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  inject
} from '@angular/core';
import {
  APERTURE_STOPS,
  ExposureMode,
  ISO_STOPS,
  MODE_DESCRIPTIONS,
  SHUTTER_STOPS
} from '../../core/models/exposure-state.model';
import { CameraStateService } from '../../core/services/camera-state.service';
import { OpticalSimulatorService } from '../../core/services/optical-simulator.service';

@Component({
  selector: 'app-exposure-simulator',
  standalone: true,
  templateUrl: './exposure-simulator.component.html',
  styleUrl: './exposure-simulator.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExposureSimulatorComponent implements AfterViewInit {
  readonly state = inject(CameraStateService);
  private readonly simulator = inject(OpticalSimulatorService);

  @ViewChild('simCanvas', { static: true }) simCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('histCanvas', { static: true }) histCanvasRef!: ElementRef<HTMLCanvasElement>;

  readonly modes: Array<{ id: ExposureMode; label: string }> = [
    { id: 'AUTO', label: 'AUTO' },
    { id: 'P', label: 'P' },
    { id: 'Av', label: 'Av / A' },
    { id: 'Tv', label: 'Tv / S' },
    { id: 'M', label: 'M' }
  ];

  readonly maxApertureIdx = APERTURE_STOPS.length - 1;
  readonly maxShutterIdx = SHUTTER_STOPS.length - 1;
  readonly maxIsoIdx = ISO_STOPS.length - 1;

  readonly apertureIdx = computed(() =>
    APERTURE_STOPS.indexOf(this.state.exposureSnapshot().aperture)
  );
  readonly shutterIdx = computed(() =>
    SHUTTER_STOPS.findIndex((s) => s.label === this.state.exposureSnapshot().shutterText)
  );
  readonly isoIdx = computed(() =>
    ISO_STOPS.indexOf(this.state.exposureSnapshot().iso)
  );

  readonly modeDescription = computed(
    () => MODE_DESCRIPTIONS[this.state.exposureSnapshot().mode]
  );

  readonly evFormatted = computed(() => {
    const ev = this.state.exposureSnapshot().evDiff;
    return `${ev >= 0 ? '+' : ''}${ev.toFixed(1)} EV`;
  });

  readonly evAdvice = computed(() => {
    const ev = this.state.exposureSnapshot().evDiff;
    if (ev < -0.6) return 'Subexpuesta (oscura)';
    if (ev > 0.6) return 'Sobreexpuesta (muy clara)';
    return 'Exposición equilibrada';
  });

  readonly focusLabel = computed(() => {
    const fn = this.state.exposureSnapshot().focusNorm;
    if (fn < 0.28) return 'Primer plano';
    if (fn > 0.72) return 'Fondo lejano';
    return 'Sujeto (1.8 m)';
  });

  ngAfterViewInit(): void {
    this.simulator.attachCanvases(
      this.simCanvasRef.nativeElement,
      null,
      this.histCanvasRef.nativeElement
    );
  }

  onApertureInput(ev: Event): void {
    this.state.setApertureIdx(Number((ev.target as HTMLInputElement).value));
  }

  onShutterInput(ev: Event): void {
    this.state.setShutterIdx(Number((ev.target as HTMLInputElement).value));
  }

  onIsoInput(ev: Event): void {
    this.state.setIsoIdx(Number((ev.target as HTMLInputElement).value));
  }

  onFocalInput(ev: Event): void {
    this.state.setFocalMm(Number((ev.target as HTMLInputElement).value));
  }

  onFocusInput(ev: Event): void {
    this.state.setFocusNorm(Number((ev.target as HTMLInputElement).value) / 100);
  }

  onKelvinInput(ev: Event): void {
    this.state.setKelvin(Number((ev.target as HTMLInputElement).value));
  }

  onFlashChange(ev: Event): void {
    this.state.setFlash((ev.target as HTMLInputElement).checked);
  }

  onTiltChange(ev: Event): void {
    this.state.tiltLcd.set((ev.target as HTMLInputElement).checked);
  }
}
