import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../services/admin';
import { EmpleadosService } from '../../../services/empleados';
import { NotificationService } from '../../../services/notification.service';
import { Departamento } from '../../../interfaces/admin';
import { ModalComponent } from '../../shared/modal/modal.component';
import { mensajeError } from '../../../utils/format';
import { ROLES } from '../../../utils/roles';

const LIDERES: string[] = [ROLES.DIRECTOR, ROLES.GERENTE, ROLES.JEFE, ROLES.SUPERVISOR, ROLES.GESTOR];

@Component({
  selector: 'app-admin-departamentos',
  standalone: true,
  imports: [FormsModule, ModalComponent],
  template: `
    <div class="card">
      <div class="card-header justify-end!">
        <button class="btn-primary btn-sm" (click)="abrir()"><i class="bi bi-plus-lg"></i> Nuevo departamento</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Nombre</th><th>Descripción</th><th>Responsable</th><th>Personal</th><th class="text-right"></th></tr></thead>
          <tbody>
            @for (d of departamentos; track d.id) {
              <tr>
                <td class="font-medium">{{ d.nombre }}@if (!d.activo) { <span class="badge-red ml-2" data-inactivo title="Su personal no puede ingresar ni marcar asistencia"><i class="bi bi-slash-circle"></i> Inactivo</span> }</td>
                <td class="text-stone-600">{{ d.descripcion }}</td>
                <td>{{ nombreEmpleado(d.responsableId) }}</td>
                <td class="tabular-nums">{{ cantidad(d.id) }}</td>
                <td class="text-right"><button class="btn-icon accion-editar" title="Editar" (click)="abrir(d)"><i class="bi bi-pencil-square"></i></button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <app-modal [abierto]="!!form" [titulo]="form?.id ? 'Editar departamento' : 'Nuevo departamento'" (cerrar)="form = null">
      @if (form; as f) {
        <div class="space-y-4">
          <div><label class="label">Nombre</label><input class="input" [(ngModel)]="f.nombre" /></div>
          <div><label class="label">Descripción</label><input class="input" [(ngModel)]="f.descripcion" /></div>
          <div>
            <label class="label">Responsable</label>
            <select class="select" [(ngModel)]="f.responsableId">
              <option [ngValue]="null">Sin responsable</option>
              @for (e of responsablesPosibles(f.responsableId); track e.id) { <option [ngValue]="e.id">{{ e.nombre }}</option> }
            </select>
          </div>
          <label class="flex items-center gap-2 text-sm"><input type="checkbox" class="checkbox" [(ngModel)]="f.activo" /> Activo</label>
          @if (!f.activo) {
            <div class="alert-danger" data-aviso-inactivo>
              <i class="bi bi-exclamation-octagon"></i>
              <p class="text-sm">Con el departamento desactivado, su personal no puede ingresar al sistema ni marcar asistencia,
                no aparece en el organigrama ni en los horarios, y sus solicitudes pendientes quedan en pausa.
                Al activarlo de nuevo todos recuperan el acceso.
                @if (f.id && cantidad(f.id)) { <b>Afecta a {{ cantidad(f.id) }} colaborador(es) activo(s).</b> }</p>
            </div>
          }
        </div>
      }
      <div footer class="flex gap-2">
        <button class="btn-secondary" (click)="form = null">Cancelar</button>
        <button class="btn-primary" (click)="guardar()">Guardar</button>
      </div>
    </app-modal>
  `
})
export class AdminDepartamentosComponent implements OnInit {
  private admin = inject(AdminService);
  private empleadosService = inject(EmpleadosService);
  private notification = inject(NotificationService);
  departamentos: Departamento[] = [];
  empleados: any[] = [];
  form: Departamento | null = null;

  ngOnInit() {
    this.cargar();
    this.empleadosService.getEmpleados().subscribe(e => this.empleados = e.filter(x => x.activo).sort((a, b) => a.nombre.localeCompare(b.nombre)));
  }

  cargar() { this.admin.departamentos().subscribe(d => this.departamentos = d); }

  /** Responsable: personal habilitado (no de un departamento desactivado); se mantiene el ya asignado. */
  responsablesPosibles(actual?: number | null) {
    return this.empleados.filter(e => e.departamentoActivo !== false || e.id === actual);
  }

  nombreEmpleado(id?: number | null) { return this.empleados.find(e => e.id === id)?.nombre || '—'; }
  cantidad(id?: number) { return this.empleados.filter(e => e.departamentoId === id).length; }

  abrir(d?: Departamento) {
    this.form = d ? { ...d } : { nombre: '', descripcion: '', responsableId: null, activo: true };
  }

  /** Jefaturas y supervisión del departamento: se nombran al desactivarlo para que no se bloqueen por error. */
  private lideres(id: number): string[] {
    return this.empleados.filter(e => e.departamentoId === id && LIDERES.includes((e.rol || '').toLowerCase()))
      .map(e => `${e.nombre} (${e.rol})`);
  }

  async guardar() {
    if (!this.form) return;
    const antes = this.departamentos.find(d => d.id === this.form!.id);
    if (this.form.id && antes?.activo && !this.form.activo) {
      const n = this.cantidad(this.form.id);
      const lideres = this.lideres(this.form.id);
      const ok = await this.notification.confirm({
        title: `Desactivar ${this.form.nombre}`,
        message: (n
          ? `${n} colaborador(es) activo(s) no podrán ingresar al sistema ni marcar asistencia hasta que lo active de nuevo.`
          : 'No tiene colaboradores activos. Quien se asigne luego no podrá ingresar ni marcar hasta que lo active de nuevo.')
          + (lideres.length ? ` También se bloquea a: ${lideres.join(', ')}.` : ''),
        confirmText: 'Desactivar',
        type: 'danger'
      });
      if (!ok) return;
    }
    this.admin.guardarDepartamento(this.form).subscribe({
      next: d => {
        this.form = null;
        const partes = [
          d.incorporadosAlHorario ? `${d.incorporadosAlHorario} colaborador(es) volvieron a los horarios desde hoy` : '',
          d.vacacionesAbonadas ? `se abonaron ${d.vacacionesAbonadas} periodo(s) de vacaciones pendientes` : ''
        ].filter(Boolean);
        this.notification.success(partes.length
          ? `Departamento reactivado: ${partes.join(' y ')}.`
          : 'Departamento guardado.');
        this.cargar();
      },
      error: e => this.notification.error(mensajeError(e))
    });
  }
}
