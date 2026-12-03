import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { CameraPart, CameraPartJSON } from '../models/camera-part.model';
import { PresentationSlide, PresentationSlideJSON } from '../models/presentation-slide.model';

@Injectable({
  providedIn: 'root'
})
export class CameraDataService {
  private readonly http = inject(HttpClient);

  getCameraParts(): Observable<CameraPart[]> {
    return this.http.get<CameraPartJSON[]>('/data/camera-parts.json').pipe(
      map((items) => items.map((json) => CameraPart.fromJSON(json))),
      catchError(() => of([]))
    );
  }

  getPresentationSlides(): Observable<PresentationSlide[]> {
    return this.http.get<PresentationSlideJSON[]>('/data/presentation-slides.json').pipe(
      map((items) =>
        items
          .map((json) => PresentationSlide.fromJSON(json))
          .sort((a, b) => a.order - b.order)
      ),
      catchError(() => of([]))
    );
  }
}
