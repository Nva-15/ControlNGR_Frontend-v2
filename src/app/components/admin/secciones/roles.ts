import { Component, OnInit, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../../services/admin';
import { EmpleadosService } from '../../../services/empleados';
import { EmpleadoResponse } from '../../../interfaces/empleado';
import { esGestion, GESTION } from '../../../utils/roles';
import { NotificationService } from '../../../services/notification.service';
import { AlcanceEmpleado, ReglaAlcance, ReglaAprobacion, RolAsistencia, TipoUsuario } from '../../../interfaces/admin';
import { mensajeError } from '../../../utils/format';

@Component({
  selector: 'app-admin-roles',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <section class="card">
        <div class="card-header"><h3 class="card-title">Roles</h3></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr>
              <th>Rol</th><th class="text-center">Empleados</th><th>Nivel</th><th class="text-center">Registra solicitudes</th>
              <th class="text-center">Marca asistencia</th><th class="text-center" title="Recibe horario y aparece en el reporte de asistencia con tardanzas">Con horario</th>
              <th class="text-center">Activo</th>
            </tr></thead>
            <tbody>
              @for (t of roles; track t.id) {
                <tr [attr.data-rol]="t.codigo">
                  <td><p class="font-medium">{{ t.nombre }}</p></td>
                  @if (t.esSistema) {
                    <td colspan="6" class="text-xs text-stone-500">Cuenta técnica del panel maestro (no editable)</td>
                  } @else {
                    <td class="text-center tabular-nums">{{ asistencia(t)?.empleados ?? '—' }}</td>
                    <td><input type="number" class="input w-20 py-1!" [(ngModel)]="t.nivelJerarquia" (change)="guardarRol(t)" /></td>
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
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="field-help px-5 pb-4 pt-2">
          <b>Con horario</b>: recibe horario y aparece en el reporte con tardanzas. Sin marcar, el rol tiene <b>horario flexible</b>: marca cualquier día, sin tardanzas,
          y no aparece en Horarios ni en el reporte. Los cambios se aplican de inmediato; los horarios ya creados de un rol que pasa a flexible se conservan.
          La tolerancia y los demás tiempos están en <a routerLink="/admin/asistencia" class="font-medium text-vino-700 hover:underline">Reglas de marcación</a>.
        </p>
      </section>

      <section class="card">
        <div class="card-header"><h3 class="card-title">¿Quién aprueba a quién?</h3></div>
        <div class="card-body space-y-4">
          <div class="flex flex-wrap items-end gap-2">
            <div class="min-w-32 flex-1">
              <label class="label">Solicitudes de</label>
              <select class="select" [(ngModel)]="nuevaSolicitante">
                <option [ngValue]="null" disabled>Rol…</option>
                @for (t of rolesPersonal; track t.id) { <option [ngValue]="t.id">{{ t.nombre }}</option> }
              </select>
            </div>
            <div class="min-w-32 flex-1">
              <label class="label">Las aprueba</label>
              <select class="select" [(ngModel)]="nuevaAprobador">
                <option [ngValue]="null" disabled>Rol…</option>
                @for (t of rolesPersonal; track t.id) { <option [ngValue]="t.id">{{ t.nombre }}</option> }
              </select>
            </div>
            <button class="btn-primary" [disabled]="!nuevaSolicitante || !nuevaAprobador" (click)="agregarRegla()"><i class="bi bi-plus-lg"></i></button>
          </div>
          <ul class="divide-y divide-stone-100 rounded-lg border border-stone-200">
            @for (r of reglas; track r.id) {
              <li class="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span class="flex-1"><span class="font-medium">{{ nombre(r.solicitante) }}</span>
                  <i class="bi bi-arrow-right mx-2 text-stone-400"></i>
                  <span class="font-medium text-vino-700">{{ nombre(r.aprobador) }}</span></span>
                <button class="btn-icon accion-eliminar" title="Quitar" (click)="quitarRegla(r)"><i class="bi bi-x-lg"></i></button>
              </li>
            }
          </ul>
          <p class="field-help">Un rol puede tener varios aprobadores. Nadie puede aprobar sus propias solicitudes.</p>
        </div>
      </section>

      <section class="card" data-seccion="alcance">
        <div class="card-header"><h3 class="card-title">¿Quién gestiona a quién?</h3></div>
        <div class="card-body space-y-4">
          <div class="flex flex-wrap items-end gap-2">
            <div class="min-w-32 flex-1">
              <label class="label">Responsable</label>
              <select class="select" [(ngModel)]="alcanceResponsable" data-campo="alcance-responsable">
                <option [ngValue]="null" disabled>Rol…</option>
                @for (t of rolesGestion; track t.id) { <option [ngValue]="t.id">{{ t.nombre }}</option> }
              </select>
            </div>
            <div class="min-w-32 flex-1">
              <label class="label">Tiene a cargo</label>
              <select class="select" [(ngModel)]="alcanceACargo" data-campo="alcance-a-cargo">
                <option [ngValue]="null" disabled>Rol…</option>
                @for (t of rolesPersonal; track t.id) { <option [ngValue]="t.id">{{ t.nombre }}</option> }
              </select>
            </div>
            <button class="btn-primary" data-accion="agregar-alcance" [disabled]="!alcanceResponsable || !alcanceACargo" (click)="agregarAlcance()"><i class="bi bi-plus-lg"></i></button>
          </div>
          <ul class="divide-y divide-stone-100 rounded-lg border border-stone-200">
            @for (g of alcancePorResponsable; track g.responsable) {
              <li class="px-4 py-2.5 text-sm" [attr.data-responsable]="g.responsable">
                <p class="mb-1.5 font-medium">{{ nombre(g.responsable) }}</p>
                <div class="flex flex-wrap gap-1.5">
                  @for (r of g.reglas; track r.id) {
                    <span class="inline-flex items-center gap-1 rounded-full bg-vino-50 px-2.5 py-0.5 text-xs text-vino-700" [attr.data-a-cargo]="r.aCargo">
                      {{ nombre(r.aCargo) }}
                      <button class="text-stone-400 hover:text-red-600" title="Quitar" (click)="quitarAlcance(r)"><i class="bi bi-x"></i></button>
                    </span>
                  }
                </div>
              </li>
            } @empty {
              <li class="px-4 py-2.5 text-sm text-stone-500">Ningún rol tiene personal a cargo.</li>
            }
          </ul>
          <p class="field-help">Define a quién puede editar, ver en reportes y administrar cada rol. Nadie gestiona a su propio rol ni a un rango superior.</p>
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
    </div>
  `
})
export class AdminRolesComponent implements OnInit {
  private admin = inject(AdminService);
  private notification = inject(NotificationService);
  private empleados = inject(EmpleadosService);
  roles: TipoUsuario[] = [];
  private rolesAsistencia = new Map<number, RolAsistencia>();
  guardando: number | null = null;
  reglas: ReglaAprobacion[] = [];
  nuevaSolicitante: number | null = null;
  nuevaAprobador: number | null = null;
  reglasAlcance: ReglaAlcance[] = [];
  alcanceResponsable: number | null = null;
  alcanceACargo: number | null = null;
  excepciones: AlcanceEmpleado[] = [];
  responsables: EmpleadoResponse[] = [];
  excepcionEmpleado: number | null = null;
  excepcionEfecto: 'AGREGA' | 'QUITA' = 'QUITA';
  excepcionRol: number | null = null;

  ngOnInit() {
    this.admin.tiposUsuario().subscribe(r => this.roles = r);
    this.cargarAsistencia();
    this.cargarReglas();
    this.cargarAlcance();
    this.cargarExcepciones();
    // Solo los roles de gestión pueden tener excepciones de alcance
    forkJoin(GESTION.map(rol => this.empleados.pagina({ rol, tamano: 100 }))).subscribe(paginas =>
      this.responsables = paginas.flatMap(p => p.contenido).sort((a, b) => a.nombre.localeCompare(b.nombre)));
  }

  get rolesGestion() { return this.rolesPersonal.filter(r => esGestion(r.codigo)); }

  /** Reglas agrupadas por rol responsable, en el orden en que llegan (jerarquía). */
  get alcancePorResponsable() {
    const grupos: { responsable: string; reglas: ReglaAlcance[] }[] = [];
    for (const r of this.reglasAlcance) {
      const g = grupos.find(x => x.responsable === r.responsable);
      if (g) g.reglas.push(r); else grupos.push({ responsable: r.responsable, reglas: [r] });
    }
    return grupos;
  }

  cargarAlcance() { this.admin.reglasAlcance('GESTIONA').subscribe(r => this.reglasAlcance = r); }

  cargarExcepciones() { this.admin.alcanceEmpleados().subscribe(r => this.excepciones = r); }

  agregarAlcance() {
    this.admin.crearReglaAlcance(this.alcanceResponsable!, this.alcanceACargo!).subscribe({
      next: r => { this.reglasAlcance = r; this.alcanceResponsable = this.alcanceACargo = null; this.notification.success('Regla agregada.'); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  async quitarAlcance(r: ReglaAlcance) {
    const ok = await this.notification.confirm({
      title: 'Quitar regla', message: `${this.nombre(r.responsable)} dejará de gestionar a ${this.nombre(r.aCargo)}.`,
      confirmText: 'Quitar', type: 'danger'
    });
    if (!ok) return;
    this.admin.eliminarReglaAlcance(r.id).subscribe({
      next: () => { this.notification.success('Regla eliminada.'); this.cargarAlcance(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  agregarExcepcion() {
    this.admin.crearAlcanceEmpleado(this.excepcionEmpleado!, this.excepcionRol!, this.excepcionEfecto).subscribe({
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
    this.admin.reglas().subscribe(r => this.reglas = r.sort((a, b) => a.solicitante.localeCompare(b.solicitante)));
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

  guardarRol(t: TipoUsuario) {
    this.admin.actualizarTipoUsuario(t).subscribe({
      next: () => this.notification.success(`Rol "${t.nombre}" actualizado.`),
      error: e => this.notification.error(mensajeError(e))
    });
  }

  agregarRegla() {
    this.admin.crearRegla(this.nuevaSolicitante!, this.nuevaAprobador!).subscribe({
      next: () => { this.notification.success('Regla agregada.'); this.nuevaSolicitante = this.nuevaAprobador = null; this.cargarReglas(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  async quitarRegla(r: ReglaAprobacion) {
    const ok = await this.notification.confirm({
      title: 'Quitar regla', message: `${this.nombre(r.aprobador)} dejará de aprobar solicitudes de ${this.nombre(r.solicitante)}.`,
      confirmText: 'Quitar', type: 'danger'
    });
    if (!ok) return;
    this.admin.eliminarRegla(r.id).subscribe({
      next: () => { this.notification.success('Regla eliminada.'); this.cargarReglas(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }
}
