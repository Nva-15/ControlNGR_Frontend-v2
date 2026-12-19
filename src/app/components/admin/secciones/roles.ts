import { Component, OnInit, inject } from '@angular/core';
import { Observable, forkJoin, switchMap } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../../services/admin';
import { EmpleadosService } from '../../../services/empleados';
import { EmpleadoResponse } from '../../../interfaces/empleado';
import { TipoAcceso, esGestion } from '../../../utils/roles';
import { ModalComponent } from '../../shared/modal/modal.component';
import { RolesCatalogoService } from '../../../services/roles-catalogo';
import { NotificationService } from '../../../services/notification.service';
import { AlcanceEmpleado, NuevoRol, PropioRol, ReglaAlcance, ReglaAprobacion, RolAsistencia, TipoUsuario } from '../../../interfaces/admin';
import { mensajeError } from '../../../utils/format';

/** Una fila de "¿Quién está a cargo de quién?": "A cargo" vive en reglas_aprobacion y "Solo ve" en reglas_alcance (VE). */
interface Relacion { id: number; relacion: 'GESTIONA' | 'VE'; personal: string; con: string; }

@Component({
  selector: 'app-admin-roles',
  standalone: true,
  imports: [FormsModule, RouterLink, ModalComponent],
  template: `
    <div class="space-y-6">
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">Roles</h3>
          <button class="btn-primary btn-sm" data-accion="nuevo-rol" (click)="abrirNuevo()"><i class="bi bi-plus-lg"></i> Nuevo rol</button>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr>
              <th>Rol</th><th class="text-center">Empleados</th><th>Nivel</th><th>Tipo de acceso</th><th class="text-center">Registra solicitudes</th>
              <th class="text-center">Marca asistencia</th><th class="text-center" title="Recibe horario y aparece en el reporte de asistencia con tardanzas">Con horario</th>
              <th class="text-center">Activo</th><th></th>
            </tr></thead>
            <tbody>
              @for (t of roles; track t.id) {
                <tr [attr.data-rol]="t.codigo">
                  <td><p class="font-medium">{{ t.nombre }}</p></td>
                  @if (t.esSistema) {
                    <td colspan="8" class="text-xs text-stone-500">Cuenta técnica del panel maestro (no editable)</td>
                  } @else {
                    <td class="text-center tabular-nums">{{ asistencia(t)?.empleados ?? '—' }}</td>
                    <td><input type="number" class="input w-20 py-1!" [(ngModel)]="t.nivelJerarquia" (change)="guardarRol(t)" /></td>
                    <td>
                      <select class="select w-36 py-1!" data-campo="tipo-acceso" [ngModel]="t.tipoAcceso" (ngModelChange)="cambiarTipo(t, $event, sel)" #sel>
                        @for (o of tipos; track o.valor) { <option [value]="o.valor">{{ o.nombre }}</option> }
                      </select>
                    </td>
                    <td class="text-center"><input type="checkbox" class="checkbox" [(ngModel)]="t.puedeSolicitar" (change)="guardarRol(t)" /></td>
                    @if (asistencia(t); as a) {
                      <td class="text-center">
                        <input type="checkbox" class="checkbox" data-marca [checked]="a.marcaAsistencia" [disabled]="guardando === a.id"
                               (change)="cambiarAsistencia(a, { marcaAsistencia: !a.marcaAsistencia })" />
                      </td>
                      <td class="text-center">
                        @if (a.marcaAsistencia) {
                          <input type="checkbox" class="checkbox" data-horario [checked]="a.conHorario" [disabled]="guardando === a.id"
                                 (change)="cambiarAsistencia(a, { conHorario: !a.conHorario })" />
                        } @else { <span class="text-stone-400" title="No marca asistencia">—</span> }
                      </td>
                    } @else { <td></td><td></td> }
                    <td class="text-center"><input type="checkbox" class="checkbox" [(ngModel)]="t.activo" (change)="guardarRol(t)" /></td>
                    <td class="text-right">
                      @if (asistencia(t)?.empleados === 0) {
                        <button class="btn-icon accion-eliminar" data-accion="eliminar-rol" title="Eliminar rol" (click)="eliminarRol(t)"><i class="bi bi-trash"></i></button>
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="field-help px-5 pt-3 space-y-0.5" data-ayuda="tipos-acceso">
          <p><b>Tipo de acceso</b> (cada tipo incluye lo del anterior):</p>
          <p><b>Personal</b>: inicio, perfil, sus saldos y solicitudes, eventos, marcar asistencia y ver su horario.</p>
          <p><b>Supervisión</b>: puede tener gente a cargo; empleados, horarios y reportes de su línea, eventos y herramientas.</p>
          <p><b>Jefatura</b>: además administra accesos (usuario, contraseña y rol) de su línea y ve todos sus departamentos.</p>
          <p><b>Gerencia</b>: ve a toda la empresa, cambia el estado de la semana y ve solicitudes y saldos de todos.</p>
        </div>
        <p class="field-help px-5 pb-4 pt-2">
          <b>Con horario</b>: recibe horario y aparece en el reporte con tardanzas. Sin marcar, el rol tiene <b>horario flexible</b>: marca cualquier día, sin tardanzas,
          y no aparece en Horarios ni en el reporte. Los cambios se aplican de inmediato; los horarios ya creados de un rol que pasa a flexible se conservan.
          La tolerancia y los demás tiempos están en <a routerLink="/admin/asistencia" class="font-medium text-vino-700 hover:underline">Reglas de marcación</a>.
        </p>
      </section>

      <section class="card">
        <div class="card-header"><h3 class="card-title">¿Quién está a cargo de quién?</h3></div>
        <div class="card-body space-y-4">
          <div class="flex flex-wrap items-end gap-2">
            <div class="min-w-32 flex-1">
              <label class="label">Personal de</label>
              <select class="select" [(ngModel)]="nuevaSolicitante">
                <option [ngValue]="null" disabled>Rol…</option>
                @for (t of rolesPersonal; track t.id) { <option [ngValue]="t.id">{{ t.nombre }}</option> }
              </select>
            </div>
            <div class="min-w-40 flex-1">
              <label class="label">Relación</label>
              <select class="select" [(ngModel)]="nuevaRelacion" data-campo="relacion">
                <option value="GESTIONA">A cargo (aprueba y gestiona)</option>
                <option value="VE">Solo ve el horario</option>
              </select>
            </div>
            <div class="min-w-32 flex-1">
              <label class="label">Con</label>
              <select class="select" [(ngModel)]="nuevaAprobador">
                <option [ngValue]="null" disabled>Rol…</option>
                @for (t of rolesPersonal; track t.id) { <option [ngValue]="t.id">{{ t.nombre }}</option> }
              </select>
            </div>
            <button class="btn-primary" [disabled]="!nuevaSolicitante || !nuevaAprobador" (click)="agregarRegla()"><i class="bi bi-plus-lg"></i></button>
          </div>
          <ul class="divide-y divide-stone-100 rounded-lg border border-stone-200">
            @for (r of relaciones; track r.relacion + r.id) {
              <li class="flex items-center gap-3 px-4 py-2.5 text-sm" [attr.data-relacion]="r.relacion + '-' + r.personal + '-' + r.con">
                <span class="flex-1"><span class="font-medium">{{ nombre(r.personal) }}</span>
                  <i class="bi bi-arrow-right mx-2 text-stone-400"></i>
                  <span class="font-medium text-vino-700">{{ nombre(r.con) }}</span></span>
                @if (r.relacion === 'VE') {
                  <span class="badge-blue">Solo ve el horario</span>
                } @else {
                  <span class="badge-vino">A cargo</span>
                }
                <button class="btn-icon accion-eliminar" title="Quitar" (click)="quitarRelacion(r)"><i class="bi bi-x-lg"></i></button>
              </li>
            }
          </ul>
          <p class="field-help">Cada responsable aprueba las solicitudes de su línea directa y gestiona (edita, ve reportes y saldos) a toda la línea que depende de ella. Nadie gestiona a alguien de su mismo nivel o superior ni aprueba sus propias solicitudes.
            <b>Solo ve el horario</b>: mira los turnos publicados, sin saldos, asistencia ni datos personales. Quien tiene a alguien a cargo ya ve su horario; cada uno ve siempre el suyo.</p>
        </div>
      </section>

      <section class="card" data-seccion="excepciones">
        <div class="card-header"><h3 class="card-title">Excepciones por persona</h3></div>
        <div class="card-body space-y-4">
          <div class="flex flex-wrap items-end gap-2">
            <div class="min-w-48 flex-[2]">
              <label class="label">Persona</label>
              <select class="select" [(ngModel)]="excepcionEmpleado" data-campo="excepcion-empleado">
                <option [ngValue]="null" disabled>Empleado…</option>
                @for (e of responsables; track e.id) { <option [ngValue]="e.id">{{ e.nombre }} ({{ nombre(e.rol || '') }})</option> }
              </select>
            </div>
            <div class="min-w-40 flex-1">
              <label class="label">Relación</label>
              <select class="select" [(ngModel)]="excepcionPermiso" data-campo="excepcion-permiso">
                <option value="GESTIONA">A cargo (aprueba y gestiona)</option>
                <option value="VE">Solo ve el horario</option>
              </select>
            </div>
            <div class="min-w-28 flex-1">
              <label class="label">Cambio</label>
              <select class="select" [(ngModel)]="excepcionEfecto" data-campo="excepcion-efecto">
                <option value="AGREGA">Agrega</option>
                <option value="QUITA">Quita</option>
              </select>
            </div>
            <div class="min-w-32 flex-1">
              <label class="label">Rol</label>
              <select class="select" [(ngModel)]="excepcionRol" data-campo="excepcion-rol">
                <option [ngValue]="null" disabled>Rol…</option>
                @for (t of rolesPersonal; track t.id) { <option [ngValue]="t.id">{{ t.nombre }}</option> }
              </select>
            </div>
            <button class="btn-primary" data-accion="agregar-excepcion" [disabled]="!excepcionEmpleado || !excepcionRol" (click)="agregarExcepcion()"><i class="bi bi-plus-lg"></i></button>
          </div>
          <ul class="divide-y divide-stone-100 rounded-lg border border-stone-200">
            @for (x of excepciones; track x.id) {
              <li class="flex items-center gap-3 px-4 py-2.5 text-sm" [attr.data-excepcion]="x.empleadoId + '-' + x.rol">
                <span class="flex-1"><span class="font-medium">{{ x.empleado }}</span>
                  <span class="text-stone-500"> ({{ nombre(x.rolEmpleado) }})</span>
                  @if (x.permiso === 'VE') { <span class="badge-blue ml-2">Solo ve</span> }
                  <span class="mx-2" [class.text-emerald-700]="x.efecto === 'AGREGA'" [class.text-red-700]="x.efecto === 'QUITA'">{{ x.efecto === 'AGREGA' ? 'Agrega' : 'Quita' }}</span>
                  <span class="font-medium text-vino-700">{{ nombre(x.rol) }}</span></span>
                <button class="btn-icon accion-eliminar" title="Quitar" (click)="quitarExcepcion(x)"><i class="bi bi-x-lg"></i></button>
              </li>
            } @empty {
              <li class="px-4 py-2.5 text-sm text-stone-500">Sin excepciones: todos siguen la regla de su rol.</li>
            }
          </ul>
          <p class="field-help">Ajusta el alcance de una persona sin cambiar su rol.</p>
        </div>
      </section>

      <section class="card" data-seccion="propio-rol">
        <div class="card-header"><h3 class="card-title">Arman el horario de su propio rol</h3></div>
        <div class="card-body space-y-4">
          <div class="flex flex-wrap items-end gap-2">
            <div class="min-w-48 flex-[2]">
              <label class="label">Persona</label>
              <select class="select" [(ngModel)]="propioRolEmpleado" data-campo="propio-rol-empleado">
                <option [ngValue]="null" disabled>Empleado…</option>
                @for (e of candidatosPropioRol; track e.id) { <option [ngValue]="e.id">{{ e.nombre }} ({{ nombre(e.rol || '') }})</option> }
              </select>
            </div>
            <button class="btn-primary" data-accion="agregar-propio-rol" [disabled]="!propioRolEmpleado" (click)="marcarPropioRol(propioRolEmpleado!, true)">
              <i class="bi bi-plus-lg"></i> Agregar</button>
          </div>
          <ul class="divide-y divide-stone-100 rounded-lg border border-stone-200">
            @for (p of propioRol; track p.empleadoId) {
              <li class="flex items-center gap-3 px-4 py-2.5 text-sm" [attr.data-propio-rol]="p.empleadoId">
                <span class="flex-1"><span class="font-medium">{{ p.nombre }}</span>
                  <span class="text-stone-500"> arma el horario de {{ nombre(p.rol) }}</span></span>
                <button class="btn-icon accion-eliminar" title="Quitar" (click)="quitarPropioRol(p)"><i class="bi bi-x-lg"></i></button>
              </li>
            } @empty {
              <li class="px-4 py-2.5 text-sm text-stone-500">Nadie arma el horario de su propio rol.</li>
            }
          </ul>
          <p class="field-help">Puede editar y publicar el horario de todos los de su mismo rol, incluido el suyo. No le permite aprobar solicitudes. Al publicar se avisa a su responsable.</p>
        </div>
      </section>
    </div>

    <app-modal [abierto]="!!nuevo" titulo="Nuevo rol" (cerrar)="nuevo = null">
      @if (nuevo; as n) {
        <div class="space-y-4" data-form="nuevo-rol">
          <div><label class="label">Nombre</label><input class="input" data-campo="nuevo-nombre" maxlength="60" [(ngModel)]="n.nombre" /></div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label class="label">Nivel</label><input class="input" type="number" min="1" max="99" data-campo="nuevo-nivel" [(ngModel)]="n.nivelJerarquia" /></div>
            <div>
              <label class="label">Tipo de acceso</label>
              <select class="select" data-campo="nuevo-tipo" [(ngModel)]="n.tipoAcceso">
                @for (o of tipos; track o.valor) { <option [value]="o.valor">{{ o.nombre }}</option> }
              </select>
            </div>
          </div>
          <label class="flex items-center gap-2 text-sm"><input type="checkbox" class="checkbox" [(ngModel)]="n.puedeSolicitar" /> Registra solicitudes</label>
          <label class="flex items-center gap-2 text-sm"><input type="checkbox" class="checkbox" [(ngModel)]="n.marcaAsistencia" (ngModelChange)="!$event && (n.conHorario = false)" /> Marca asistencia</label>
          <label class="flex items-center gap-2 text-sm"><input type="checkbox" class="checkbox" [disabled]="!n.marcaAsistencia" [(ngModel)]="n.conHorario" /> Con horario</label>
          <p class="field-help">Después agregue a quién gestiona en la tabla de abajo y cree un puesto para asignar personas.</p>
        </div>
      }
      <div footer class="flex gap-2">
        <button class="btn-secondary" (click)="nuevo = null">Cancelar</button>
        <button class="btn-primary" data-accion="crear-rol" [disabled]="!nuevo?.nombre?.trim() || creando" (click)="crearRol()">Crear rol</button>
      </div>
    </app-modal>
  `
})
export class AdminRolesComponent implements OnInit {
  private admin = inject(AdminService);
  private notification = inject(NotificationService);
  private empleados = inject(EmpleadosService);
  private catalogo = inject(RolesCatalogoService);
  roles: TipoUsuario[] = [];
  private rolesAsistencia = new Map<number, RolAsistencia>();
  guardando: number | null = null;
  reglas: ReglaAprobacion[] = [];
  reglasVe: ReglaAlcance[] = [];
  relaciones: Relacion[] = [];
  nuevaSolicitante: number | null = null;
  nuevaRelacion: 'GESTIONA' | 'VE' = 'GESTIONA';
  nuevaAprobador: number | null = null;
  excepcionPermiso: 'GESTIONA' | 'VE' = 'GESTIONA';
  propioRol: PropioRol[] = [];
  personal: EmpleadoResponse[] = [];
  propioRolEmpleado: number | null = null;
  excepciones: AlcanceEmpleado[] = [];
  responsables: EmpleadoResponse[] = [];
  excepcionEmpleado: number | null = null;
  excepcionEfecto: 'AGREGA' | 'QUITA' = 'QUITA';
  excepcionRol: number | null = null;

  ngOnInit() {
    this.admin.tiposUsuario().subscribe(r => this.roles = r);
    this.cargarAsistencia();
    this.cargarReglas();
    this.cargarExcepciones();
    this.cargarPropioRol();
    this.catalogo.cargar().pipe(
      switchMap(roles => forkJoin(roles.map(r => this.empleados.pagina({ rol: r.codigo, tamano: 100 }))))
    ).subscribe(paginas => {
      this.personal = paginas.flatMap(p => p.contenido).sort((a, b) => a.nombre.localeCompare(b.nombre));
      // Solo los roles de gestión pueden tener excepciones de alcance
      this.responsables = this.personal.filter(e => esGestion(e.rol));
    });
  }

  get candidatosPropioRol() {
    return this.personal.filter(e => !this.propioRol.some(p => p.empleadoId === e.id));
  }

  cargarPropioRol() { this.admin.propioRol().subscribe(r => this.propioRol = r); }

  marcarPropioRol(empleadoId: number, valor: boolean) {
    this.admin.marcarPropioRol(empleadoId, valor).subscribe({
      next: r => {
        this.propioRol = r; this.propioRolEmpleado = null;
        this.notification.success(valor ? 'Ahora arma el horario de su propio rol.' : 'Ya no arma el horario de su propio rol.');
      },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  async quitarPropioRol(p: PropioRol) {
    const ok = await this.notification.confirm({
      title: 'Quitar', message: `${p.nombre} dejará de armar el horario de ${this.nombre(p.rol)}.`,
      confirmText: 'Quitar', type: 'danger'
    });
    if (ok) this.marcarPropioRol(p.empleadoId, false);
  }

  cargarExcepciones() { this.admin.alcanceEmpleados().subscribe(r => this.excepciones = r); }

  agregarExcepcion() {
    this.admin.crearAlcanceEmpleado(this.excepcionEmpleado!, this.excepcionRol!, this.excepcionPermiso, this.excepcionEfecto).subscribe({
      next: r => { this.excepciones = r; this.excepcionEmpleado = this.excepcionRol = null; this.notification.success('Excepción agregada.'); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  async quitarExcepcion(x: AlcanceEmpleado) {
    const ok = await this.notification.confirm({
      title: 'Quitar excepción', message: `${x.empleado} volverá a seguir la regla de su rol.`,
      confirmText: 'Quitar', type: 'danger'
    });
    if (!ok) return;
    this.admin.eliminarAlcanceEmpleado(x.id).subscribe({
      next: () => { this.notification.success('Excepción eliminada.'); this.cargarExcepciones(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  get rolesPersonal() { return this.roles.filter(r => !r.esSistema); }

  nombre(codigo: string) { return this.roles.find(r => r.codigo === codigo)?.nombre || codigo; }

  cargarReglas() {
    forkJoin([this.admin.reglas(), this.admin.reglasAlcance('VE')]).subscribe(([aCargo, ve]) => {
      this.reglas = aCargo;
      this.reglasVe = ve;
      this.relaciones = [
        ...aCargo.map(r => ({ id: r.id, relacion: 'GESTIONA' as const, personal: r.solicitante, con: r.aprobador })),
        ...ve.map(r => ({ id: r.id, relacion: 'VE' as const, personal: r.aCargo, con: r.responsable }))
      ].sort((a, b) => this.nombre(a.personal).localeCompare(this.nombre(b.personal)) || a.relacion.localeCompare(b.relacion));
    });
  }

  private cargarAsistencia() {
    this.admin.rolesAsistencia().subscribe(r => this.rolesAsistencia = new Map(r.map(x => [x.id, x])));
  }

  /** Marca asistencia y horario del rol (antes en Asistencia y horarios). */
  asistencia(t: TipoUsuario) { return this.rolesAsistencia.get(t.id); }

  cambiarAsistencia(r: RolAsistencia, cambios: { marcaAsistencia?: boolean; conHorario?: boolean }) {
    this.guardando = r.id;
    this.admin.configurarRolAsistencia(r.id, cambios).subscribe({
      next: roles => {
        this.rolesAsistencia = new Map(roles.map(x => [x.id, x]));
        this.guardando = null;
        const n = this.rolesAsistencia.get(r.id)!;
        const estado = !n.marcaAsistencia ? 'no marca asistencia' : n.conHorario ? 'marca con horario y aparece en el reporte' : 'marca con horario flexible';
        this.notification.success(`${n.nombre}: ${estado}.`);
      },
      error: e => { this.guardando = null; this.notification.error(mensajeError(e)); this.cargarAsistencia(); }
    });
  }

  readonly tipos: { valor: TipoAcceso; nombre: string }[] = [
    { valor: 'GERENCIA', nombre: 'Gerencia' },
    { valor: 'JEFATURA', nombre: 'Jefatura' },
    { valor: 'SUPERVISION', nombre: 'Supervisión' },
    { valor: 'PERSONAL', nombre: 'Personal' },
  ];
  nuevo: NuevoRol | null = null;
  creando = false;

  nombreTipo(t: string) { return this.tipos.find(o => o.valor === t)?.nombre ?? t; }

  abrirNuevo() {
    this.nuevo = { nombre: '', nivelJerarquia: 10, tipoAcceso: 'PERSONAL', puedeSolicitar: true, marcaAsistencia: true, conHorario: true };
  }

  crearRol() {
    if (!this.nuevo) return;
    this.creando = true;
    this.admin.crearTipoUsuario({ ...this.nuevo, nombre: this.nuevo.nombre.trim() }).subscribe({
      next: t => {
        this.creando = false;
        this.nuevo = null;
        this.notification.success(`Rol "${t.nombre}" creado.`);
        this.recargarRoles();
      },
      error: e => { this.creando = false; this.notification.error(mensajeError(e)); }
    });
  }

  async cambiarTipo(t: TipoUsuario, tipo: TipoAcceso, sel: HTMLSelectElement) {
    const anterior = t.tipoAcceso;
    if (tipo === anterior) return;
    const n = this.asistencia(t)?.empleados ?? 0;
    const ok = await this.notification.confirm({
      title: 'Cambiar tipo de acceso',
      message: `${n} persona(s) con el rol ${t.nombre} pasarán a tener acceso de ${this.nombreTipo(tipo)}.`,
      confirmText: 'Cambiar'
    });
    if (!ok) { sel.value = anterior; return; }
    t.tipoAcceso = tipo;
    this.admin.actualizarTipoUsuario(t).subscribe({
      next: () => { this.notification.success(`Rol "${t.nombre}": acceso de ${this.nombreTipo(tipo)}.`); this.catalogo.recargar().subscribe(); },
      error: e => { t.tipoAcceso = anterior; sel.value = anterior; this.notification.error(mensajeError(e)); }
    });
  }

  async eliminarRol(t: TipoUsuario) {
    const ok = await this.notification.confirm({
      title: 'Eliminar rol', message: `Se eliminará el rol ${t.nombre} y sus reglas de a cargo y excepciones.`,
      confirmText: 'Eliminar', type: 'danger'
    });
    if (!ok) return;
    this.admin.eliminarTipoUsuario(t.id).subscribe({
      next: () => { this.notification.success(`Rol "${t.nombre}" eliminado.`); this.recargarRoles(); this.cargarReglas(); this.cargarExcepciones(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  private recargarRoles() {
    this.admin.tiposUsuario().subscribe(r => this.roles = r);
    this.cargarAsistencia();
    this.catalogo.recargar().subscribe();
  }

  guardarRol(t: TipoUsuario) {
    this.admin.actualizarTipoUsuario(t).subscribe({
      next: () => this.notification.success(`Rol "${t.nombre}" actualizado.`),
      error: e => this.notification.error(mensajeError(e))
    });
  }

  agregarRegla() {
    // "Personal de" es quien queda a cargo o es visto; "Con" es quien aprueba y gestiona, o solo ve el horario
    const alta: Observable<unknown> = this.nuevaRelacion === 'VE'
      ? this.admin.crearReglaAlcance(this.nuevaAprobador!, this.nuevaSolicitante!, 'VE')
      : this.admin.crearRegla(this.nuevaSolicitante!, this.nuevaAprobador!);
    alta.subscribe({
      next: () => { this.notification.success('Regla agregada.'); this.nuevaSolicitante = this.nuevaAprobador = null; this.cargarReglas(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  async quitarRelacion(r: Relacion) {
    const message = r.relacion === 'VE'
      ? `${this.nombre(r.con)} dejará de ver el horario de ${this.nombre(r.personal)}.`
      : `${this.nombre(r.personal)} dejará de estar a cargo de ${this.nombre(r.con)} (ni aprobará sus solicitudes ni gestionará a su línea).`;
    const ok = await this.notification.confirm({ title: 'Quitar regla', message, confirmText: 'Quitar', type: 'danger' });
    if (!ok) return;
    const baja: Observable<unknown> = r.relacion === 'VE' ? this.admin.eliminarReglaAlcance(r.id) : this.admin.eliminarRegla(r.id);
    baja.subscribe({
      next: () => { this.notification.success('Regla eliminada.'); this.cargarReglas(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }
}
