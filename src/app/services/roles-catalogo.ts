import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { ApiConfigService } from './api-config.service';
import { RolCatalogo, catalogoDeRespaldo, registrarCatalogo } from '../utils/roles';

/** Catalogo de roles (nombre, nivel y tipo de acceso). Se pide una vez por sesion. */
@Injectable({ providedIn: 'root' })
export class RolesCatalogoService {
  private http = inject(HttpClient);
  private apiConfig = inject(ApiConfigService);
  private pedido$: Observable<RolCatalogo[]> | null = null;

  cargar(): Observable<RolCatalogo[]> {
    if (!this.pedido$) {
      this.pedido$ = this.http.get<RolCatalogo[]>(`${this.apiConfig.apiUrl}/alcance/roles`).pipe(
        tap(roles => registrarCatalogo(roles)),
        catchError(() => {
          // Sin catalogo seguimos con el respaldo; se vuelve a intentar en la siguiente carga
          this.pedido$ = null;
          return of(catalogoDeRespaldo());
        }),
        shareReplay(1)
      );
    }
    return this.pedido$;
  }

  /** Vuelve a pedir el catalogo (despues de crear, editar o eliminar un rol). */
  recargar(): Observable<RolCatalogo[]> {
    this.pedido$ = null;
    return this.cargar();
  }
}
