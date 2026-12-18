import { Injectable, NgZone, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiConfigService } from './api-config.service';

/** Estado público de /api/mantenimiento (restauración de un respaldo). */
export interface EstadoMantenimiento {
  mantenimiento: boolean;
  estado: 'EN_CURSO' | 'COMPLETADO' | 'FALLIDO' | null;
  paso: string | null;
  mensaje: string | null;
  iniciadoEn?: string | null;
  finalizadoEn?: string | null;
}

/**
 * Sigue una restauración en curso. La activa el admin al restaurar (propia = true: al final ve el
 * resultado) o cualquier pantalla que reciba un 503 de mantenimiento (al final se recarga sola).
 */
@Injectable({ providedIn: 'root' })
export class MantenimientoService {
  private http = inject(HttpClient);
  private api = inject(ApiConfigService);
  private zona = inject(NgZone);

  readonly visible = signal(false);
  readonly propia = signal(false);
  readonly estado = signal<EstadoMantenimiento | null>(null);
  private sondeo: ReturnType<typeof setTimeout> | null = null;

  /** Muestra la pantalla de mantenimiento y consulta el estado hasta que termine. */
  seguir(propia = false) {
    if (propia) this.propia.set(true);
    if (this.visible()) return;
    this.visible.set(true);
    this.consultar();
  }

  /** Cierra la pantalla (después de ver el resultado) y recarga para traer los datos restaurados. */
  continuar() {
    window.location.reload();
  }

  private consultar() {
    this.http.get<EstadoMantenimiento>(`${this.api.apiUrl}/mantenimiento`).subscribe({
      next: e => {
        this.estado.set(e);
        if (e.mantenimiento) return this.programar();
        // Terminó: quien restauró ve el resultado; los demás simplemente vuelven a cargar
        if (!this.propia()) this.continuar();
      },
      error: () => this.programar()
    });
  }

  private programar() {
    if (this.sondeo) clearTimeout(this.sondeo);
    this.zona.runOutsideAngular(() => {
      this.sondeo = setTimeout(() => this.zona.run(() => this.consultar()), 1500);
    });
  }
}
