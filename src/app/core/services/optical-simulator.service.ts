import { Injectable } from '@angular/core';
import { ExposureSnapshot } from '../models/exposure-state.model';

@Injectable({
  providedIn: 'root'
})
export class OpticalSimulatorService {
  private mainCanvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private miniCanvas: HTMLCanvasElement | null = null;
  private miniCtx: CanvasRenderingContext2D | null = null;
  private histCanvas: HTMLCanvasElement | null = null;
  private histCtx: CanvasRenderingContext2D | null = null;

  private bgLayer!: HTMLCanvasElement;
  private bgCtx!: CanvasRenderingContext2D;
  private fgLayer!: HTMLCanvasElement;
  private fgCtx!: CanvasRenderingContext2D;
  private noiseCanvas!: HTMLCanvasElement;

  private flashBurst = 0;
  private histFrameCounter = 0;

  constructor() {
    this.noiseCanvas = document.createElement('canvas');
    this.noiseCanvas.width = 160;
    this.noiseCanvas.height = 160;
    this.generateNoiseTile();
  }

  attachCanvases(
    mainCanvas: HTMLCanvasElement,
    miniCanvas: HTMLCanvasElement | null,
    histCanvas: HTMLCanvasElement | null
  ): void {
    this.mainCanvas = mainCanvas;
    this.ctx = mainCanvas.getContext('2d', { willReadFrequently: true });
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
    this.histCanvas = histCanvas;
    this.histCtx = histCanvas ? histCanvas.getContext('2d') : null;

    this.bgLayer = document.createElement('canvas');
    this.bgLayer.width = mainCanvas.width;
    this.bgLayer.height = mainCanvas.height;
    this.bgCtx = this.bgLayer.getContext('2d')!;

    this.fgLayer = document.createElement('canvas');
    this.fgLayer.width = mainCanvas.width;
    this.fgLayer.height = mainCanvas.height;
    this.fgCtx = this.fgLayer.getContext('2d')!;
  }

  setMiniCanvas(miniCanvas: HTMLCanvasElement | null): void {
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
  }

  setHistCanvas(histCanvas: HTMLCanvasElement | null): void {
    this.histCanvas = histCanvas;
    this.histCtx = histCanvas ? histCanvas.getContext('2d') : null;
  }

  get canvas(): HTMLCanvasElement | null {
    return this.mainCanvas;
  }

  triggerFlashBurst(isFlashActive: boolean): void {
    if (isFlashActive) {
      this.flashBurst = 1.0;
    }
  }

  private generateNoiseTile(): void {
    const nctx = this.noiseCanvas.getContext('2d');
    if (!nctx) return;
    const img = nctx.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
  }

  private computeBlurPx(layerDepth: number, vals: ExposureSnapshot): number {
    const dofStrength = 12.0 / vals.aperture;
    const dist = Math.abs(vals.focusNorm - layerDepth);
    const zoomFactor = 0.7 + (vals.focalMm / 200) * 0.8;
    return Math.min(18, Math.max(0, dist * dofStrength * 3.8 * zoomFactor));
  }

  render(timeSec: number, dt: number, vals: ExposureSnapshot): void {
    if (!this.mainCanvas || !this.ctx || !this.bgCtx || !this.fgCtx) return;

    const W = this.mainCanvas.width;
    const H = this.mainCanvas.height;

    if (this.flashBurst > 0) {
      this.flashBurst = Math.max(0, this.flashBurst - dt * 4.0);
    }

    const zoomScale = 0.56 + (vals.focalMm / 50) * 0.44;
    const evExposureMult = Math.pow(2, vals.evDiff * 0.65) + this.flashBurst * 0.65;

    // 1) Background layer (depth = 1.0)
    const bg = this.bgCtx;
    bg.clearRect(0, 0, W, H);
    bg.save();
    bg.translate(W / 2, H / 2);
    bg.scale(zoomScale, zoomScale);
    bg.translate(-W / 2, -H / 2);

    const sky = bg.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1529');
    sky.addColorStop(0.62, '#1e3a5f');
    sky.addColorStop(1, '#3b2d4a');
    bg.fillStyle = sky;
    bg.fillRect(-W, -H, W * 3, H * 3);

    bg.fillStyle = '#0e1524';
    const buildings: Array<[number, number, number, number]> = [
      [20, 120, 48, 160], [72, 95, 52, 185], [130, 138, 44, 142],
      [305, 110, 56, 170], [368, 86, 54, 194], [426, 130, 50, 150]
    ];
    for (const [x, y, bw, bh] of buildings) bg.fillRect(x, y, bw, bh);

    const lights: Array<[number, number, number, string]> = [
      [45, 165, 9, '#fbbf24'], [96, 142, 11, '#38bdf8'], [150, 175, 8, '#f472b6'],
      [330, 150, 12, '#fbbf24'], [392, 128, 10, '#60a5fa'], [448, 168, 9, '#fb923c'],
      [185, 188, 7, '#fde047'], [292, 184, 8, '#34d399']
    ];
    for (const [lx, ly, r, col] of lights) {
      bg.fillStyle = col;
      bg.beginPath();
      bg.arc(lx, ly, r, 0, Math.PI * 2);
      bg.fill();
    }

    bg.fillStyle = '#161b26';
    bg.fillRect(-W, H * 0.76, W * 3, H);

    // Moving vehicle light streak (demonstrates shutter speed motion blur)
    const speedPxPerSec = 165;
    const samples = Math.min(18, Math.max(1, Math.round(vals.shutterSec * 36)));
    for (let s = 0; s < samples; s++) {
      const sampleTime = timeSec - (s / samples) * Math.min(0.45, vals.shutterSec * 0.9);
      const mx = ((sampleTime * speedPxPerSec) % (W + 120)) - 60;
      const my = H * 0.72;
      const alpha = (1 / samples) * 1.4;

      bg.fillStyle = `rgba(56, 189, 248, ${Math.min(0.95, alpha)})`;
      bg.beginPath();
      if (bg.roundRect) {
        bg.roundRect(mx - 22, my - 10, 44, 16, 6);
        bg.fill();
      } else {
        bg.fillRect(mx - 22, my - 10, 44, 16);
      }

      bg.fillStyle = `rgba(251, 191, 36, ${Math.min(0.95, alpha)})`;
      bg.beginPath();
      bg.arc(mx + 18, my - 2, 4.5, 0, Math.PI * 2);
      bg.fill();
      bg.fillStyle = `rgba(239, 68, 68, ${Math.min(0.95, alpha)})`;
      bg.beginPath();
      bg.arc(mx - 18, my - 2, 4, 0, Math.PI * 2);
      bg.fill();
    }
    bg.restore();

    // 2) Main subject (depth = 0.5)
    const fg = this.fgCtx;
    fg.clearRect(0, 0, W, H);
    fg.save();
    fg.translate(W / 2, H / 2);
    fg.scale(zoomScale, zoomScale);
    fg.translate(-W / 2, -H / 2);

    const cx = W * 0.5;
    const cy = H * 0.62;
    fg.fillStyle = '#262f42';
    fg.fillRect(cx - 56, cy + 44, 112, 80);

    const bodyGrad = fg.createLinearGradient(cx - 45, cy, cx + 45, cy + 60);
    bodyGrad.addColorStop(0, '#0284c7');
    bodyGrad.addColorStop(1, '#1d4ed8');
    fg.fillStyle = bodyGrad;
    fg.beginPath();
    fg.ellipse(cx, cy + 32, 46, 26, 0, Math.PI, Math.PI * 2);
    fg.lineTo(cx + 46, cy + 50);
    fg.lineTo(cx - 46, cy + 50);
    fg.closePath();
    fg.fill();

    const headGrad = fg.createRadialGradient(cx - 8, cy - 28, 6, cx, cy - 20, 34);
    headGrad.addColorStop(0, '#fed7aa');
    headGrad.addColorStop(1, '#d97706');
    fg.fillStyle = headGrad;
    fg.beginPath();
    fg.arc(cx, cy - 20, 28, 0, Math.PI * 2);
    fg.fill();

    fg.fillStyle = '#0f172a';
    fg.fillRect(cx - 18, cy - 26, 14, 8);
    fg.fillRect(cx + 4, cy - 26, 14, 8);
    fg.fillRect(cx - 4, cy - 24, 8, 3);
    fg.fillStyle = '#fff';
    fg.fillRect(cx - 15, cy - 24, 4, 2);
    fg.fillRect(cx + 7, cy - 24, 4, 2);

    fg.strokeStyle = '#7c2d12';
    fg.lineWidth = 2.5;
    fg.beginPath();
    fg.arc(cx, cy - 12, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    fg.stroke();
    fg.restore();

    // 3) Composite with Depth of Field, Brightness, White Balance & ISO noise
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const bgBlur = this.computeBlurPx(1.0, vals);
    const fgBlur = this.computeBlurPx(0.5, vals);

    ctx.filter = `blur(${bgBlur.toFixed(1)}px) brightness(${Math.min(2.6, Math.max(0.12, evExposureMult)).toFixed(2)})`;
    ctx.drawImage(this.bgLayer, 0, 0);

    const fgBright = Math.min(2.8, Math.max(0.12, evExposureMult * (vals.flash ? 1.28 : 1.0)));
    ctx.filter = `blur(${fgBlur.toFixed(1)}px) brightness(${fgBright.toFixed(2)})`;
    ctx.drawImage(this.fgLayer, 0, 0);

    const nearBlur = this.computeBlurPx(0.1, vals);
    ctx.filter = `blur(${nearBlur.toFixed(1)}px) brightness(${fgBright.toFixed(2)})`;
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(36, H - 18, 48, 22, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(66, H - 6, 36, 15, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.filter = 'none';

    const wbShift = (vals.kelvin - 5500) / 3500;
    if (Math.abs(wbShift) > 0.03) {
      ctx.fillStyle =
        wbShift < 0
          ? `rgba(60, 145, 255, ${Math.min(0.36, -wbShift * 0.34)})`
          : `rgba(255, 165, 55, ${Math.min(0.36, wbShift * 0.34)})`;
      ctx.fillRect(0, 0, W, H);
    }

    const isoNorm = Math.log2(vals.iso / 100) / Math.log2(12800 / 100);
    if (isoNorm > 0.14) {
      ctx.globalAlpha = isoNorm * 0.34;
      const pat = ctx.createPattern(this.noiseCanvas, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        const ox = Math.floor(Math.random() * 60);
        const oy = Math.floor(Math.random() * 60);
        ctx.translate(-ox, -oy);
        ctx.fillRect(ox, oy, W + 60, H + 60);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      ctx.globalAlpha = 1.0;
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 3, 0); ctx.lineTo(W / 3, H);
    ctx.moveTo((W * 2) / 3, 0); ctx.lineTo((W * 2) / 3, H);
    ctx.moveTo(0, H / 3); ctx.lineTo(W, H / 3);
    ctx.moveTo(0, (H * 2) / 3); ctx.lineTo(W, (H * 2) / 3);
    ctx.stroke();
    ctx.restore();

    if (this.miniCtx && this.miniCanvas) {
      this.miniCtx.drawImage(this.mainCanvas, 0, 0, this.miniCanvas.width, this.miniCanvas.height);
    }

    this.histFrameCounter++;
    if (this.histCtx && this.histCanvas && this.histFrameCounter % 3 === 0) {
      this.drawHistogram();
    }
  }

  private drawHistogram(): void {
    if (!this.histCtx || !this.histCanvas || !this.ctx || !this.mainCanvas) return;
    const hctx = this.histCtx;
    const hw = this.histCanvas.width;
    const hh = this.histCanvas.height;
    const img = this.ctx.getImageData(0, 0, this.mainCanvas.width, this.mainCanvas.height).data;
    const bins = new Uint32Array(32);

    for (let i = 0; i < img.length; i += 24) {
      const lum = (0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2]) | 0;
      bins[Math.min(31, lum >> 3)]++;
    }

    let maxBin = 1;
    for (let i = 0; i < 32; i++) {
      if (bins[i] > maxBin) maxBin = bins[i];
    }

    hctx.fillStyle = '#f8fafc';
    hctx.fillRect(0, 0, hw, hh);

    const barW = hw / 32;
    for (let i = 0; i < 32; i++) {
      const bh = (bins[i] / maxBin) * (hh - 4);
      hctx.fillStyle = i < 4 ? '#93c5fd' : i > 27 ? '#fca5a5' : '#63a4ff';
      hctx.fillRect(i * barW, hh - bh, barW - 1, bh);
    }
  }
}
