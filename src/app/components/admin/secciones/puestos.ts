import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../services/admin';
import { EmpleadosService } from '../../../services/empleados';
import { NotificationService } from '../../../services/notification.service';
import { Departamento, Puesto, RolPersonal } from '../../../interfaces/admin';
import { ModalComponent } from '../../shared/modal/modal.component';
import { mensajeError } from '../../../utils/format';
import { normalizar } from '../../../utils/filtros';
import { rolBadge } from '../../../utils/roles';

/**
 * Catálogo de puestos: cada uno pertenece a un departamento y define el rol de quienes lo ocupan.
 * Al registrar a alguien se elige su puesto y de él salen el cargo, el departamento y el rol.
 */
@Component({
  selector: 'app-admin-puestos',
  standalone: true,
  imports: [FormsModule, ModalComponent],
  template: `
    <div class="card">
      <div class="card-header flex-wrap gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <div class="relative w-64">
            <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"></i>
            <input class="input pl-9!" placeholder="Buscar puesto" [(ngModel)]="busqueda" data-buscar-puesto />
          </div>
          <select class="select w-64" [(ngModel)]="filtroDepartamento" aria-label="Filtrar por departamento" data-filtro-depto>
            <option value="">Todos los departamentos</option>
            <option value="ninguno">Sin departamento</option>
            @for (d of departamentos; track d.id) { <option [ngValue]="d.id">{{ d.nombre }}{{ d.activo ? '' : ' (inactivo)' }}</option> }
          </select>
        </div>
        <button class="btn-primary btn-sm" (click)="abrir()" data-nuevo-puesto><i class="bi bi-plus-lg"></i> Nuevo puesto</button>
      </div>
      @if (!cargado) {
        <div class="flex justify-center py-12"><span class="spinner"></span></div>
      } @else if (!filtrados.length) {
        <div class="empty-state"><i class="bi bi-person-badge text-4xl"></i><p>No hay puestos con esos filtros.</p></div>
      } @else {
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Puesto</th><th>Departamento</th><th>Rol</th><th>Personal</th><th class="text-right"></th></tr></thead>
            <tbody>
              @for (p of filtrados; track p.id) {
                <tr [attr.data-puesto]="p.nombre">
                  <td>
                    <p class="flex items-center gap-2 font-medium">{{ p.nombre }}
                      @if (!p.activo) { <span class="badge-gray" title="No se asigna a nadie más; quienes ya lo ocupan lo conservan">Inactivo</span> }
                    </p>
                    @if (p.descripcion) { <p class="text-xs text-stone-500">{{ p.descripcion }}</p> }
                  </td>
                  <td class="text-stone-600">{{ p.departamentoNombre || 'Sin departamento' }}
                    @if (p.departamentoActivo === false) { <span class="badge-red ml-1" title="No se asigna a nadie mientras el departamento esté desactivado">Depto. inactivo</span> }
                  </td>
                  <td><span [class]="rolBadge(p.rol)">{{ p.rolNombre }}</span></td>
                  <td class="tabular-nums">{{ p.empleados || 0 }}</td>
                  <td class="text-right whitespace-nowrap">
                    <button class="btn-icon accion-editar" title="Editar" (click)="abrir(p)"><i class="bi bi-pencil-square"></i></button>
                    @if (!p.empleados) {
                      <button class="btn-icon text-red-600" title="Eliminar" (click)="eliminar(p)" data-eliminar-puesto><i class="bi bi-trash"></i></button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <app-modal [abierto]="!!form" [titulo]="form?.id ? 'Editar puesto' : 'Nuevo puesto'" (cerrar)="form = null">
      @if (form; as f) {
        <div class="space-y-4" data-form-puesto>
          <div>
            <label class="label">Nombre del puesto <span class="text-red-600">*</span></label>
            <input class="input" [(ngModel)]="f.nombre" maxlength="150" placeholder="Ej.: Analista de Data Maestra" data-nombre-puesto />
            <p class="field-help">Es el cargo que verá el colaborador en su perfil, el organigrama y los reportes.</p>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label">Departamento</label>
              <select class="select" [(ngModel)]="f.departamentoId" data-depto-puesto>
                <option [ngValue]="null">Sin departamento</option>
                @for (d of departamentos; track d.id) { <option [ngValue]="d.id">{{ d.nombre }}{{ d.activo ? '' : ' (inactivo)' }}</option> }
              </select>
            </div>
            <div>
              <label class="label">Rol (perfil de acceso) <span class="text-red-600">*</span></label>
              <select class="select" [(ngModel)]="f.rol" data-rol-puesto>
                <option value="" disabled>Elija un rol</option>
                @for (r of roles; track r.codigo) { <option [value]="r.codigo">{{ r.nombre }}</option> }
              </select>
            </div>
          </div>
          <p class="field-help -mt-2">El rol define qué puede hacer en el sistema: aprobar, gestionar personal, marcar, registrar solicitudes
            (se configura en <b>Roles y aprobaciones</b>).</p>
          <div>
            <label class="label">Descripción</label>
            <input class="input" [(ngModel)]="f.descripcion" maxlength="255" placeholder="Funciones principales (opcional)" />
          </div>
          <label class="flex items-center gap-2 text-sm"><input type="checkbox" class="checkbox" [(ngModel)]="f.activo" /> Activo</label>
          @if (!f.activo) {
            <p class="field-help">Un puesto inactivo no se asigna a nadie más; quienes ya lo ocupan lo conservan.</p>
          }
          @if (cambiosQueAfectan(f); as cambios) {
            <div class="alert-warning" data-aviso-ocupantes>
              <i class="bi bi-exclamation-triangle"></i>
              <p class="text-sm">Lo ocupan <b>{{ original(f)?.empleados }} colaborador(es)</b>: también se les cambiará {{ cambios }}.</p>
            </div>
          }
        </div>
      }
      <div footer class="flex gap-2">
        <button class="btn-secondary" (click)="form = null">Cancelar</button>
        <button class="btn-primary" [disabled]="guardando" (click)="guardar()" data-guardar-puesto>Guardar</button>
      </div>
    </app-modal>
  `
})
export class AdminPuestosComponent implements OnInit {
  private admin = inject(AdminService);
  private empleados = inject(EmpleadosService);
  private notification = inject(NotificationService);
  puestos: Puesto[] = [];
  departamentos: Departamento[] = [];
  roles: RolPersonal[] = [];
  busqueda = '';
  filtroDepartamento: number | '' | 'ninguno' = '';
  form: Puesto | null = null;
  cargado = false;
  guardando = false;
  readonly rolBadge = rolBadge;

  ngOnInit() {
    this.cargar();
    this.admin.departamentos().subscribe(d => this.departamentos = d);
    this.empleados.roles().subscribe(r => this.roles = r);
  }

  cargar() {
    this.admin.puestos().subscribe({
      next: p => { this.puestos = p; this.cargado = true; },
      error: e => { this.cargado = true; this.notification.error(mensajeError(e)); }
    });
  }

  get filtrados(): Puesto[] {
    const q = normalizar(this.busqueda.trim());
    return this.puestos.filter(p =>
      (!q || normalizar(p.nombre).includes(q)) &&
      (this.filtroDepartamento === '' ||
        (this.filtroDepartamento === 'ninguno' ? p.departamentoId == null : p.departamentoId === this.filtroDepartamento)));
  }

  abrir(p?: Puesto) {
    const depto = typeof this.filtroDepartamento === 'number' ? this.filtroDepartamento : null;
    this.form = p ? { ...p } : { nombre: '', departamentoId: depto, rol: '', descripcion: '', activo: true };
  }

  original(f: Puesto) { return f.id ? this.puestos.find(p => p.id === f.id) : undefined; }

  /** Qué datos de sus ocupantes cambiarían al guardar ("el cargo, el departamento y el rol"). */
  cambiosQueAfectan(f: Puesto): string {
    const o = this.original(f);
    if (!o?.empleados) return '';
    const cambios = [
      (f.nombre || '').trim() !== o.nombre ? 'el cargo' : '',
      (f.departamentoId ?? null) !== (o.departamentoId ?? null) ? 'el departamento' : '',
      f.rol !== o.rol ? 'el rol' : '',
    ].filter(Boolean);
    return cambios.length > 1 ? `${cambios.slice(0, -1).join(', ')} y ${cambios[cambios.length - 1]}` : cambios.join('');
  }

  async guardar() {
    const f = this.form;
    if (!f) return;
    if (!f.nombre?.trim()) { this.notification.warning('Escriba el nombre del puesto.'); return; }
    if (!f.rol) { this.notification.warning('Elija el rol del puesto.'); return; }
    const o = this.original(f);
    if (o?.empleados && f.rol !== o.rol) {
      const rol = this.roles.find(r => r.codigo === f.rol)?.nombre || f.rol;
      const ok = await this.notification.confirm({
        title: 'Cambiar el rol del puesto',
        message: `Los ${o.empleados} colaborador(es) de "${o.nombre}" pasarán a tener el rol ${rol}, con sus permisos y reglas de aprobación y asistencia.`,
        confirmText: 'Cambiar rol',
        type: 'warning'
      });
      if (!ok) return;
    }
    this.guardando = true;
    this.admin.guardarPuesto({ ...f, nombre: f.nombre.trim() }).subscribe({
      next: p => {
        this.guardando = false;
        this.form = null;
        this.notification.success(p.actualizados
          ? `Puesto guardado: se actualizó a ${p.actualizados} colaborador(es).`
          : 'Puesto guardado.');
        this.cargar();
      },
      error: e => { this.guardando = false; this.notification.error(mensajeError(e)); }
    });
  }

  async eliminar(p: Puesto) {
    const ok = await this.notification.confirm({
      title: `Eliminar ${p.nombre}`, message: 'Nadie ocupa este puesto. ¿Eliminarlo?', confirmText: 'Eliminar', type: 'danger'
    });
    if (!ok) return;
    this.admin.eliminarPuesto(p.id!).subscribe({
      next: () => { this.notification.success('Puesto eliminado.'); this.cargar(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }
}
