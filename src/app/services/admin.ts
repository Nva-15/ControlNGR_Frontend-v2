import { FuncionTurno, TurnoCatalogo } from '../interfaces/horario';
import { ConfigAlerta } from '../interfaces/reportes-asistencia';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiConfigService } from './api-config.service';
import {
  AprobacionAutomatica, Pagina, CopiaFeriados, Departamento, EstadoRespaldos, ProgramacionRespaldo, Respaldo, Feriado, Parametro, RolAsistencia, ReglaAprobacion, ReglaAlcance, PropioRol, AlcanceEmpleado, SaldoEmpleado, SegmentoRed, TipoUsuario, NuevoRol, UsuarioAdmin, Puesto } from '../interfaces/admin';
import { MotivoLicencia, TipoSolicitud } from '../interfaces/solicitud';
import { ModoEquipo, ModoMarcacion } from '../interfaces/facial';
import { parametros } from '../utils/filtros';
import { FeriadoLaborado, MovimientoSaldo, TipoSaldo } from '../interfaces/saldo';

/** Endpoints del panel maestro (/api/admin/**, solo rol admin). */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private apiConfig = inject(ApiConfigService);
  private get url() {
    return `${this.apiConfig.apiUrl}/admin`;
  }

  // Respaldos de la base de datos
  respaldos(): Observable<EstadoRespaldos> { return this.http.get<EstadoRespaldos>(`${this.url}/respaldos`); }
  programarRespaldos(p: ProgramacionRespaldo): Observable<ProgramacionRespaldo> {
    return this.http.put<ProgramacionRespaldo>(`${this.url}/respaldos/programacion`, p);
  }
  crearRespaldo(incluirArchivos: boolean): Observable<Respaldo> {
    return this.http.post<Respaldo>(`${this.url}/respaldos`, { incluirArchivos });
  }
  descargarRespaldo(id: number): Observable<Blob> {
    return this.http.get(`${this.url}/respaldos/${id}/descargar`, { responseType: 'blob' });
  }
  eliminarRespaldo(id: number): Observable<unknown> { return this.http.delete(`${this.url}/respaldos/${id}`); }
  /** Sube un ZIP de respaldo tal cual (sin formulario), con avance de la subida. */
  subirRespaldo(archivo: File): Observable<HttpEvent<Respaldo>> {
    return this.http.post<Respaldo>(`${this.url}/respaldos/subir`, archivo, {
      params: { nombre: archivo.name }, headers: { 'Content-Type': 'application/zip' },
      reportProgress: true, observe: 'events'
    });
  }
  restaurarRespaldo(id: number, confirmacion: string, password: string): Observable<{ mensaje: string }> {
    return this.http.post<{ mensaje: string }>(`${this.url}/respaldos/${id}/restaurar`, { confirmacion, password });
  }

  // Parametros
  parametros(): Observable<Parametro[]> { return this.http.get<Parametro[]>(`${this.url}/parametros`); }
  actualizarParametro(clave: string, valor: string): Observable<Parametro> {
    return this.http.put<Parametro>(`${this.url}/parametros/${clave}`, { valor });
  }

  // Asistencia y horarios por rol
  rolesAsistencia(): Observable<RolAsistencia[]> {
    return this.http.get<RolAsistencia[]>(`${this.url}/asistencia/roles`);
  }
  configurarRolAsistencia(id: number, cambios: { marcaAsistencia?: boolean; conHorario?: boolean }): Observable<RolAsistencia[]> {
    return this.http.put<RolAsistencia[]>(`${this.url}/asistencia/roles/${id}`, cambios);
  }

  /** IP con la que el servidor ve a este equipo. */
  miIp(): Observable<{ ip: string; dentroDeRed: boolean }> {
    return this.http.get<{ ip: string; dentroDeRed: boolean }>(`${this.url}/mi-ip`);
  }

  // Segmentos de red
  segmentos(): Observable<SegmentoRed[]> { return this.http.get<SegmentoRed[]>(`${this.url}/segmentos-red`); }
  guardarSegmento(s: SegmentoRed): Observable<SegmentoRed> {
    return s.id ? this.http.put<SegmentoRed>(`${this.url}/segmentos-red/${s.id}`, s)
                : this.http.post<SegmentoRed>(`${this.url}/segmentos-red`, s);
  }
  eliminarSegmento(id: number): Observable<any> { return this.http.delete(`${this.url}/segmentos-red/${id}`); }

  // Feriados
  feriados(anio?: number): Observable<Feriado[]> {
    const params = anio ? new HttpParams().set('anio', anio) : undefined;
    return this.http.get<Feriado[]>(`${this.url}/feriados`, { params });
  }
  guardarFeriado(f: Feriado): Observable<Feriado> {
    return f.id ? this.http.put<Feriado>(`${this.url}/feriados/${f.id}`, f)
                : this.http.post<Feriado>(`${this.url}/feriados`, f);
  }
  eliminarFeriado(id: number): Observable<any> { return this.http.delete(`${this.url}/feriados/${id}`); }
  /** Copia los feriados de un año a otro (simular = solo vista previa). */
  copiarFeriados(origen: number, destino: number, simular: boolean, ids?: number[]): Observable<CopiaFeriados> {
    return this.http.post<CopiaFeriados>(`${this.url}/feriados/copiar`, { origen, destino, simular, ids });
  }

  // Departamentos
  departamentos(): Observable<Departamento[]> { return this.http.get<Departamento[]>(`${this.url}/departamentos`); }
  guardarDepartamento(d: Departamento): Observable<Departamento> {
    return d.id ? this.http.put<Departamento>(`${this.url}/departamentos/${d.id}`, d)
                : this.http.post<Departamento>(`${this.url}/departamentos`, d);
  }

  // Puestos
  puestos(): Observable<Puesto[]> { return this.http.get<Puesto[]>(`${this.url}/puestos`); }
  guardarPuesto(p: Puesto): Observable<Puesto> {
    return p.id ? this.http.put<Puesto>(`${this.url}/puestos/${p.id}`, p)
                : this.http.post<Puesto>(`${this.url}/puestos`, p);
  }
  /** Con personal, reemplazoId es el puesto al que pasa antes de borrarlo. */
  eliminarPuesto(id: number, reemplazoId?: number | null): Observable<any> {
    return this.http.delete(`${this.url}/puestos/${id}`, { params: reemplazoId ? { reemplazoId } : {} });
  }

  // Roles y reglas de aprobacion
  tiposUsuario(): Observable<TipoUsuario[]> { return this.http.get<TipoUsuario[]>(`${this.url}/tipos-usuario`); }
  actualizarTipoUsuario(t: TipoUsuario): Observable<TipoUsuario> {
    return this.http.put<TipoUsuario>(`${this.url}/tipos-usuario/${t.id}`, t);
  }
  crearTipoUsuario(d: NuevoRol): Observable<TipoUsuario> {
    return this.http.post<TipoUsuario>(`${this.url}/tipos-usuario`, d);
  }
  eliminarTipoUsuario(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.url}/tipos-usuario/${id}`);
  }
  reglas(): Observable<ReglaAprobacion[]> { return this.http.get<ReglaAprobacion[]>(`${this.url}/reglas-aprobacion`); }
  crearRegla(solicitanteId: number, aprobadorId: number): Observable<ReglaAprobacion[]> {
    return this.http.post<ReglaAprobacion[]>(`${this.url}/reglas-aprobacion`, { solicitanteId, aprobadorId });
  }
  eliminarRegla(id: number): Observable<any> { return this.http.delete(`${this.url}/reglas-aprobacion/${id}`); }

  // Alcance de responsabilidad: excepciones por persona
  alcanceEmpleados(): Observable<AlcanceEmpleado[]> { return this.http.get<AlcanceEmpleado[]>(`${this.url}/alcance-empleados`); }
  crearAlcanceEmpleado(empleadoId: number, tipoUsuarioId: number, permiso: 'GESTIONA' | 'VE', efecto: 'AGREGA' | 'QUITA'): Observable<AlcanceEmpleado[]> {
    return this.http.post<AlcanceEmpleado[]>(`${this.url}/alcance-empleados`, { empleadoId, tipoUsuarioId, permiso, efecto });
  }
  eliminarAlcanceEmpleado(id: number): Observable<any> { return this.http.delete(`${this.url}/alcance-empleados/${id}`); }

  // "Solo ve el horario": reglas por rol (permiso VE)
  reglasAlcance(permiso: 'GESTIONA' | 'VE' = 'VE'): Observable<ReglaAlcance[]> {
    return this.http.get<ReglaAlcance[]>(`${this.url}/reglas-alcance`, { params: { permiso } });
  }
  crearReglaAlcance(responsableId: number, aCargoId: number, permiso: 'GESTIONA' | 'VE' = 'VE'): Observable<ReglaAlcance[]> {
    return this.http.post<ReglaAlcance[]>(`${this.url}/reglas-alcance`, { responsableId, aCargoId, permiso });
  }
  eliminarReglaAlcance(id: number): Observable<any> { return this.http.delete(`${this.url}/reglas-alcance/${id}`); }

  // Arman el horario de su propio rol
  propioRol(): Observable<PropioRol[]> { return this.http.get<PropioRol[]>(`${this.url}/propio-rol`); }
  marcarPropioRol(empleadoId: number, valor: boolean): Observable<PropioRol[]> {
    return this.http.put<PropioRol[]>(`${this.url}/propio-rol/${empleadoId}`, { valor });
  }

  // Catalogos de solicitudes
  tiposSolicitud(): Observable<TipoSolicitud[]> { return this.http.get<TipoSolicitud[]>(`${this.url}/tipos-solicitud`); }
  actualizarTipoSolicitud(t: TipoSolicitud): Observable<TipoSolicitud> {
    return this.http.put<TipoSolicitud>(`${this.url}/tipos-solicitud/${t.id}`, t);
  }
  alertasAsistencia(): Observable<ConfigAlerta[]> { return this.http.get<ConfigAlerta[]>(`${this.url}/alertas-asistencia`); }
  guardarAlertasAsistencia(c: ConfigAlerta[]): Observable<ConfigAlerta[]> {
    return this.http.put<ConfigAlerta[]>(`${this.url}/alertas-asistencia`, c);
  }

  /** Recalcula en segundo plano el resumen del dashboard (sin fecha: todo el historial). */
  recalcularResumenAsistencia(desde: string | null): Observable<{ mensaje: string }> {
    return this.http.post<{ mensaje: string }>(`${this.url}/reportes/recalcular`, { desde });
  }

  turnosCatalogo(): Observable<TurnoCatalogo[]> { return this.http.get<TurnoCatalogo[]>(`${this.url}/turnos-catalogo`); }
  guardarTurnoCatalogo(t: TurnoCatalogo): Observable<TurnoCatalogo> {
    return t.id ? this.http.put<TurnoCatalogo>(`${this.url}/turnos-catalogo/${t.id}`, t)
                : this.http.post<TurnoCatalogo>(`${this.url}/turnos-catalogo`, t);
  }
  eliminarTurnoCatalogo(id: number): Observable<any> { return this.http.delete(`${this.url}/turnos-catalogo/${id}`); }
  funcionesTurno(): Observable<FuncionTurno[]> { return this.http.get<FuncionTurno[]>(`${this.url}/funciones-turno`); }
  guardarFuncionTurno(f: Partial<FuncionTurno>): Observable<FuncionTurno> {
    return f.id ? this.http.put<FuncionTurno>(`${this.url}/funciones-turno/${f.id}`, f)
                : this.http.post<FuncionTurno>(`${this.url}/funciones-turno`, f);
  }
  motivosLicencia(): Observable<MotivoLicencia[]> { return this.http.get<MotivoLicencia[]>(`${this.url}/motivos-licencia`); }
  guardarMotivo(m: Partial<MotivoLicencia>): Observable<MotivoLicencia> {
    return m.id ? this.http.put<MotivoLicencia>(`${this.url}/motivos-licencia/${m.id}`, m)
                : this.http.post<MotivoLicencia>(`${this.url}/motivos-licencia`, m);
  }

  // Usuarios
  usuarios(): Observable<UsuarioAdmin[]> { return this.http.get<UsuarioAdmin[]>(`${this.url}/usuarios`); }
  cambiarRol(id: number, rol: string): Observable<any> { return this.http.put(`${this.url}/usuarios/${id}/rol`, { rol }); }
  cambiarEstadoUsuario(id: number, activo: boolean): Observable<any> {
    return this.http.patch(`${this.url}/usuarios/${id}/estado`, { activo });
  }
  restablecerPassword(id: number, passwordNueva: string): Observable<any> {
    return this.http.post(`${this.url}/usuarios/${id}/restablecer-password`, { passwordNueva });
  }

  // Saldos
  saldosPagina(filtros: { q?: string; departamentoId?: number | ''; rol?: string; estado?: string; pagina?: number; tamano?: number }):
      Observable<Pagina<SaldoEmpleado>> {
    return this.http.get<Pagina<SaldoEmpleado>>(`${this.url}/saldos/pagina`, { params: parametros(filtros) });
  }
  saldos(): Observable<SaldoEmpleado[]> { return this.http.get<SaldoEmpleado[]>(`${this.url}/saldos`); }
  movimientos(empleadoId: number, tipo?: TipoSaldo): Observable<MovimientoSaldo[]> {
    const params = tipo ? new HttpParams().set('tipo', tipo) : undefined;
    return this.http.get<MovimientoSaldo[]>(`${this.url}/saldos/${empleadoId}/movimientos`, { params });
  }
  cargaInicial(empleadoId: number, vacaciones: number | null, compensacion: number | null, observacion?: string): Observable<any> {
    return this.http.post(`${this.url}/saldos/carga-inicial`, { empleadoId, vacaciones, compensacion, observacion });
  }
  ajustarSaldo(empleadoId: number, tipoSaldo: TipoSaldo, dias: number, observacion: string): Observable<any> {
    return this.http.post(`${this.url}/saldos/ajuste`, { empleadoId, tipoSaldo, dias, observacion });
  }

  // Feriados laborados y vacaciones
  feriadosLaborados(empleadoId?: number): Observable<FeriadoLaborado[]> {
    const params = empleadoId ? new HttpParams().set('empleadoId', empleadoId) : undefined;
    return this.http.get<FeriadoLaborado[]>(`${this.url}/feriados-laborados`, { params });
  }
  revertirFeriadoLaborado(id: number, motivo: string): Observable<FeriadoLaborado> {
    return this.http.post<FeriadoLaborado>(`${this.url}/feriados-laborados/${id}/revertir`, { motivo });
  }
  procesarVacaciones(): Observable<{ periodosAbonados: number }> {
    return this.http.post<{ periodosAbonados: number }>(`${this.url}/vacaciones/procesar`, {});
  }

  // Modo de marcación por equipo (reconocimiento facial o botón)
  marcacionEquipos(): Observable<ModoEquipo[]> {
    return this.http.get<ModoEquipo[]>(`${this.url}/marcacion-equipos`);
  }
  guardarMarcacionEquipo(departamentoId: number, modo: ModoMarcacion): Observable<ModoEquipo> {
    return this.http.put<ModoEquipo>(`${this.url}/marcacion-equipos/${departamentoId}`, { modo });
  }

  // Aprobación automática de compensaciones por equipo
  aprobacionAutomatica(): Observable<AprobacionAutomatica[]> {
    return this.http.get<AprobacionAutomatica[]>(`${this.url}/aprobacion-automatica`);
  }
  guardarAprobacionAutomatica(departamentoId: number, a: Partial<AprobacionAutomatica>): Observable<AprobacionAutomatica> {
    return this.http.put<AprobacionAutomatica>(`${this.url}/aprobacion-automatica/${departamentoId}`, a);
  }
}
