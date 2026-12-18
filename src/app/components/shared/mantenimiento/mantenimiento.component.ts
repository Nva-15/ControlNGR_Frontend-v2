import { Component, inject } from '@angular/core';
import { MantenimientoService } from '../../../services/mantenimiento.service';

/** Pantalla completa mientras se restaura un respaldo (y su resultado para el admin que lo inició). */
@Component({
  selector: 'app-mantenimiento',
  standalone: true,
  template: `
    @if (m.visible()) {
      <div class="fixed inset-0 z-[90] flex items-center justify-center bg-stone-50 p-4" role="alertdialog" aria-modal="true" data-mantenimiento>
        <div class="w-full max-w-md rounded-2xl bg-superficie p-8 text-center shadow-2xl ring-1 ring-stone-200">
          @switch (resultado()) {
            @case ('COMPLETADO') {
              <div class="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <i class="bi bi-check-lg text-2xl"></i>
              </div>
              <h2 class="mt-4 text-lg font-semibold text-stone-900">Respaldo restaurado</h2>
              <p class="mt-2 text-sm text-stone-600" data-mensaje-final>{{ m.estado()?.mensaje }}</p>
              <button type="button" class="btn-primary mt-6 w-full" data-continuar (click)="m.continuar()">
                <i class="bi bi-arrow-clockwise"></i> Continuar</button>
            }
            @case ('FALLIDO') {
              <div class="mx-auto flex size-14 items-center justify-center rounded-full bg-red-50 text-red-700">
                <i class="bi bi-exclamation-octagon text-2xl"></i>
              </div>
              <h2 class="mt-4 text-lg font-semibold text-stone-900">No se pudo restaurar</h2>
              <p class="mt-2 text-sm text-red-700" data-mensaje-final>{{ m.estado()?.mensaje }}</p>
              <button type="button" class="btn-secondary mt-6 w-full" data-continuar (click)="m.continuar()">Cerrar</button>
            }
            @default {
              <div class="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                <i class="bi bi-database-gear text-2xl"></i>
              </div>
              <h2 class="mt-4 text-lg font-semibold text-stone-900">Sistema en mantenimiento</h2>
              <p class="mt-2 text-sm text-stone-600">
                Se está restaurando un respaldo de la información. Esta pantalla se actualizará sola cuando termine.
              </p>
              <div class="mt-6 flex items-center justify-center gap-3 rounded-lg bg-stone-50 px-4 py-3 text-sm text-stone-700">
                <span class="spinner size-4!"></span>
                <span data-paso>{{ m.estado()?.paso || 'Preparando…' }}</span>
              </div>
              @if (m.propia()) {
                <p class="mt-4 text-xs text-stone-500">No cierre esta ventana. Si algo falla, el sistema vuelve solo al estado anterior.</p>
              }
            }
          }
        </div>
      </div>
    }
  `
})
export class MantenimientoComponent {
  readonly m = inject(MantenimientoService);

  /** Resultado final solo para quien inició la restauración (los demás recargan solos). */
  resultado(): string | null {
    const e = this.m.estado();
    return this.m.propia() && e && !e.mantenimiento ? e.estado : null;
  }
}
