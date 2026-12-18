import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { AvisoEmpleado, NotificacionResumen } from '../interfaces/notificacion';
import { ApiConfigService } from './api-config.service';

@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private http = inject(HttpClient);
  private apiConfig = inject(ApiConfigService);

  private resumenSubject = new BehaviorSubject<NotificacionResumen | null>(null);
  resumen$ = this.resumenSubject.asObservable();

  private get apiUrl() {
    return `${this.apiConfig.apiUrl}/notificaciones`;
  }

  cargarResumen(): Observable<NotificacionResumen> {
    return this.http.get<NotificacionResumen>(`${this.apiUrl}/resumen`).pipe(
      tap(resumen => this.resumenSubject.next(resumen)),
      catchError(() => {
        this.resumenSubject.next(null);
        return of(null as any);
      })
    );
  }

  /** Avisos del colaborador (los más recientes primero). */
  avisos(): Observable<AvisoEmpleado[]> {
    return this.http.get<AvisoEmpleado[]>(`${this.apiUrl}/avisos`);
  }

  marcarAvisoLeido(id: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/avisos/${id}/leido`, {});
  }

  /** Marca todos los avisos como leídos y deja de contarlos en el menú. */
  marcarAvisosLeidos(): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/avisos/leidos`, {}).pipe(tap(() => {
      const actual = this.resumenSubject.getValue();
      if (actual) this.resumenSubject.next({ ...actual, avisosNuevos: 0 });
    }));
  }

  getResumenActual(): NotificacionResumen | null {
    return this.resumenSubject.getValue();
  }

  limpiarSolicitudes() {
    const actual = this.resumenSubject.getValue();
    if (actual) {
      this.resumenSubject.next({
        ...actual,
        solicitudesPendientes: 0,
        solicitudesAprobadas: 0,
        solicitudesRechazadas: 0
      });
    }
  }

  /** Al ver las alertas de asistencia dejan de contar como nuevas en el menú. */
  limpiarAlertasAsistencia() {
    const actual = this.resumenSubject.getValue();
    if (actual) this.resumenSubject.next({ ...actual, alertasAsistencia: 0 });
  }

  limpiar() {
    this.resumenSubject.next(null);
  }
}
