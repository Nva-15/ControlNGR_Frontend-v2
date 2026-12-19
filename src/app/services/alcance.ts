import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiConfigService } from './api-config.service';

/** Alcance del usuario autenticado según la configuración del Panel maestro (roles que gestiona). */
@Injectable({ providedIn: 'root' })
export class AlcanceService {
  private http = inject(HttpClient);
  private apiConfig = inject(ApiConfigService);

  mio(): Observable<{ gestiona: string[] }> {
    return this.http.get<{ gestiona: string[] }>(`${this.apiConfig.apiUrl}/alcance/mio`);
  }
}
