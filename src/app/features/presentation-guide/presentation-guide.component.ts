import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CameraStateService } from '../../core/services/camera-state.service';

@Component({
  selector: 'app-presentation-guide',
  standalone: true,
  templateUrl: './presentation-guide.component.html',
  styleUrl: './presentation-guide.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PresentationGuideComponent {
  readonly state = inject(CameraStateService);

  readonly progressPct = computed(() => {
    const total = this.state.slides().length;
    if (!total) return 0;
    return ((this.state.currentSlideIdx() + 1) / total) * 100;
  });

  prevSlide(): void {
    this.state.goToSlide(this.state.currentSlideIdx() - 1);
  }

  nextSlide(): void {
    this.state.goToSlide(this.state.currentSlideIdx() + 1);
  }
}
