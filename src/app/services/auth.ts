import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { LoginRequest, AuthResponse, TokenVerifyResponse, EmpleadoSesion, UsuarioSesion } from '../interfaces/auth';
import { ApiConfigService } from './api-config.service';
import { ROLES, TIPO_POR_CODIGO, rolLabel, tipoDe, tipoEsGestion, tipoEsJefatura } from '../utils/roles';

const TOKEN_KEY = 'token';
const SESION_KEY = 'sesion';

interface SesionGuardada {
  usuario: UsuarioSesion;
  empleado: EmpleadoSesion | null;
}

/**
 * Sesion del usuario. El token y los datos basicos se guardan en localStorage;
 * los permisos reales siempre los valida el backend.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private apiConfig = inject(ApiConfigService);
  private get apiUrl() {
    return `${this.apiConfig.apiUrl}/auth`;
  }

  private sesion = signal<SesionGuardada | null>(this.leerSesion());

  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly empleado = computed(() => this.sesion()?.empleado ?? null);
  readonly rol = computed(() => (this.sesion()?.usuario.rol || '').toLowerCase());
  /**
   * Tipo de acceso del rol (GERENCIA, JEFATURA, SUPERVISION, PERSONAL o ADMIN). Una sesion guardada
   * antes de esta version no lo trae: se usa el mapeo de siempre hasta que /verify lo actualice.
   */
  readonly tipoAcceso = computed(() => {
    const u = this.sesion()?.usuario;
    if (!u) return null;
    if (u.tipoAcceso) return u.tipoAcceso;
    const r = (u.rol || '').toLowerCase();
    return r === ROLES.ADMIN ? 'ADMIN' : TIPO_POR_CODIGO[r] ?? tipoDe(r);
  });

  constructor() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token && this.isTokenExpired(token)) {
      this.logout();
    } else if (token && this.sesion()) {
      // Fuera del constructor: el interceptor tambien inyecta este servicio
      setTimeout(() => this.refrescarSesion());
    }
  }

  /** Trae del servidor el tipo de acceso y el nombre del rol vigentes (el admin pudo cambiarlos). */
  private refrescarSesion() {
    this.verifyToken().subscribe({
      next: res => {
        const actual = this.sesion();
        if (!res.valid || !actual) return;
        const usuario = {
          ...actual.usuario,
          ...(res.tipoAcceso ? { tipoAcceso: res.tipoAcceso } : {}),
          ...(res.rolNombre ? { rolNombre: res.rolNombre } : {}),
        };
        const sesion = { ...actual, usuario };
        localStorage.setItem(SESION_KEY, JSON.stringify(sesion));
        this.sesion.set(sesion);
      },
      error: () => { /* el interceptor ya trata 401 */ }
    });
  }

  private leerSesion(): SesionGuardada | null {
    try {
      const raw = localStorage.getItem(SESION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private guardarSesion(res: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, res.token);
    const sesion: SesionGuardada = { usuario: res.usuario, empleado: res.empleado };
    localStorage.setItem(SESION_KEY, JSON.stringify(sesion));
    this.sesion.set(sesion);
  }

  private isTokenExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000 < Date.now();
    } catch {
      return true;
    }
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap(res => this.guardarSesion(res))
    );
  }

  /** Cambio de contraseña (incluye el obligatorio del primer ingreso). Renueva el token. */
  cambiarPassword(passwordActual: string, passwordNueva: string, confirmarPassword?: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/cambiar-password`, {
      passwordActual,
      passwordNueva,
      confirmarPassword: confirmarPassword ?? passwordNueva
    }).pipe(tap(res => this.guardarSesion(res)));
  }

  verifyToken(): Observable<TokenVerifyResponse> {
    return this.http.post<TokenVerifyResponse>(`${this.apiUrl}/verify`, {});
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESION_KEY);
    // Claves de la version anterior
    localStorage.removeItem('currentEmpleado');
    localStorage.removeItem('userRole');
    sessionStorage.removeItem('notificacionesMostradas');
    this.sesion.set(null);
  }

  /** Actualiza datos del empleado en la sesion (por ejemplo, la foto). */
  actualizarEmpleadoSesion(cambios: Partial<EmpleadoSesion>) {
    const actual = this.sesion();
    if (!actual?.empleado) return;
    const sesion = { ...actual, empleado: { ...actual.empleado, ...cambios } };
    localStorage.setItem(SESION_KEY, JSON.stringify(sesion));
    this.sesion.set(sesion);
  }

  isLoggedIn(): boolean {
    const token = localStorage.getItem(TOKEN_KEY);
    return !!token && !this.isTokenExpired(token) && !!this.sesion();
  }

  debeCambiarPassword(): boolean {
    return !!this.sesion()?.usuario.debeCambiarPassword;
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  getCurrentEmpleado(): EmpleadoSesion | null {
    return this.empleado();
  }

  getUserRole(): string {
    return this.rol();
  }

  hasRole(role: string): boolean {
    return this.rol() === role.toLowerCase();
  }

  /** Administrador del sistema (panel maestro). */
  isAdmin(): boolean {
    return this.rol() === ROLES.ADMIN;
  }

  /** Tipo Gerencia: ven a toda la empresa. */
  isGerencia(): boolean {
    return this.tipoAcceso() === 'GERENCIA';
  }

  /** Tipo Jefatura o Gerencia: su línea abarca varios departamentos y administran accesos. */
  isJefatura(): boolean {
    return tipoEsJefatura(this.tipoAcceso());
  }

  /** Tipo Supervisión, Jefatura o Gerencia: tienen personal a cargo. */
  isGestion(): boolean {
    return tipoEsGestion(this.tipoAcceso());
  }

  isSupervisor(): boolean {
    return this.tipoAcceso() === 'SUPERVISION';
  }

  /** Cambiar rol, usuario y contraseña de los empleados. */
  puedeGestionarAcceso(): boolean {
    return this.isAdmin() || this.isJefatura();
  }

  /** Registrar empleados nuevos: quien tiene personal a cargo (el servidor limita los puestos a su línea). */
  puedeCrearEmpleados(): boolean {
    return this.isAdmin() || this.isGestion();
  }

  puedeGestionarEmpleados(): boolean {
    return this.isAdmin() || this.isGestion();
  }

  getRolDisplayName(): string {
    return this.usuario()?.rolNombre || rolLabel(this.rol());
  }
}
