import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CameraStateService, WorkspaceTab } from '../../../core/services/camera-state.service';

@Component({
  selector: 'app-topbar',
  standalone: true,
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TopbarComponent {
  readonly state = inject(CameraStateService);

  readonly tabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'presentacion', label: 'Guía de Exposición' },
    { id: 'partes', label: 'Partes 3D' },
    { id: 'simulador', label: 'Simulador en Vivo' }
  ];

  toggleSound(): void {
    this.state.soundEnabled.update((v) => !v);
  }

  toggleShortcuts(): void {
    this.state.showShortcutsModal.update((v) => !v);
  }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }
}
