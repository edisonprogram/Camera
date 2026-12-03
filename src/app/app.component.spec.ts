import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { ExposureState } from './core/models/exposure-state.model';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient()]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Cámara 3D Interactiva');
  });

  it('should compute balanced exposure in ExposureState', () => {
    const state = new ExposureState();
    const snap = state.getSnapshot();
    expect(snap.mode).toBe('M');
    expect(snap.aperture).toBe(2.8);
    expect(snap.iso).toBe(400);
    expect(Math.abs(snap.evDiff)).toBeLessThan(0.1);
  });
});
