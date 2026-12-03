import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CameraStateService } from '../../core/services/camera-state.service';

@Component({
  selector: 'app-parts-inspector',
  standalone: true,
  templateUrl: './parts-inspector.component.html',
  styleUrl: './parts-inspector.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PartsInspectorComponent {
  readonly state = inject(CameraStateService);

  readonly activePart = computed(() => {
    return this.state.selectedPart() ?? this.state.parts()[0] ?? null;
  });
}
