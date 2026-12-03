import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  inject
} from '@angular/core';
import { CameraStateService } from './core/services/camera-state.service';
import { CameraStageComponent } from './features/camera-stage/camera-stage.component';
import { ExposureSimulatorComponent } from './features/exposure-simulator/exposure-simulator.component';
import { PartsInspectorComponent } from './features/parts-inspector/parts-inspector.component';
import { PresentationGuideComponent } from './features/presentation-guide/presentation-guide.component';
import { TopbarComponent } from './shared/components/topbar/topbar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    TopbarComponent,
    CameraStageComponent,
    PresentationGuideComponent,
    PartsInspectorComponent,
    ExposureSimulatorComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent implements OnInit {
  readonly state = inject(CameraStateService);

  readonly shortcuts = [
    { key: '← / →', desc: 'Avanzar o retroceder diapositivas de exposición' },
    { key: 'Espacio', desc: 'Disparar el obturador (animación + sonido)' },
    { key: 'W', desc: 'Alternar vista Solo Líneas (plano técnico puro)' },
    { key: 'X', desc: 'Activar o desactivar Rayos X (ver interior y luz)' },
    { key: 'E', desc: 'Alternar Despiece 3D (vista explodida)' },
    { key: 'L', desc: 'Desmontar o montar el lente' },
    { key: 'H', desc: 'Mostrar u ocultar los pines numerados' },
    { key: 'F', desc: 'Pantalla completa para exponer' },
    { key: '?', desc: 'Abrir o cerrar esta guía de atajos' }
  ];

  ngOnInit(): void {
    this.state.loadInitialData();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === 'INPUT') return;

    const key = e.key.toLowerCase();
    if (e.code === 'ArrowRight' && this.state.activeTab() === 'presentacion') {
      this.state.goToSlide(this.state.currentSlideIdx() + 1);
    } else if (e.code === 'ArrowLeft' && this.state.activeTab() === 'presentacion') {
      this.state.goToSlide(this.state.currentSlideIdx() - 1);
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.state.shootPhoto();
    } else if (key === 'w') {
      this.state.linesOnly.update((v) => !v);
    } else if (key === 'x') {
      this.state.xray.update((v) => !v);
    } else if (key === 'l') {
      this.state.detachLens.update((v) => !v);
    } else if (key === 'e') {
      this.state.explodePercent.update((v) => (v > 30 ? 0 : 80));
    } else if (key === 'h') {
      this.state.showHotspots.update((v) => !v);
    } else if (key === 'f') {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } else if (e.key === '?' || key === 'k') {
      this.state.showShortcutsModal.update((v) => !v);
    } else if (e.key === 'Escape' && this.state.showShortcutsModal()) {
      this.state.showShortcutsModal.set(false);
    }
  }
}
