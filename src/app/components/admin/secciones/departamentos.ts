import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../services/admin';
import { EmpleadosService } from '../../../services/empleados';
import { NotificationService } from '../../../services/notification.service';
import { Departamento } from '../../../interfaces/admin';
import { ModalComponent } from '../../shared/modal/modal.component';
import { mensajeError } from '../../../utils/format';
import { ROLES } from '../../../utils/roles';
import { CATEGORIAS_ICONOS, COLORES_ORGANIGRAMA, colorOrganigrama, iconoOrganigrama, leerHex } from '../../../utils/organigrama';
import { normalizar } from '../../../utils/filtros';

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
          <thead><tr><th>Nombre</th><th>Descripción</th><th>Responsable</th><th>Personal</th><th>Organigrama</th><th class="text-right"></th></tr></thead>
          <tbody>
            @for (d of departamentos; track d.id) {
              <tr>
                <td class="font-medium">{{ d.nombre }}@if (!d.activo) { <span class="badge-red ml-2" data-inactivo title="Su personal no puede ingresar ni marcar asistencia"><i class="bi bi-slash-circle"></i> Inactivo</span> }</td>
                <td class="text-stone-600">{{ d.descripcion }}</td>
                <td>{{ nombreEmpleado(d.responsableId) }}</td>
                <td class="tabular-nums">{{ cantidad(d.id) }}</td>
                <td class="whitespace-nowrap" data-organigrama>
                  @if (d.activo) {
                    <span class="inline-flex items-center gap-2 text-sm">
                      <span class="dep-icono" [style.--c]="color(d)"><i class="bi" [class]="icono(d)"></i></span>
                      {{ d.organigramaFila === 'PRINCIPAL' ? 'Principal' : 'Secundaria' }} · {{ d.organigramaOrden }}
                    </span>
                  } @else { <span class="text-sm text-stone-400">No aparece</span> }
                </td>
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
          <fieldset class="rounded-xl border border-stone-200 p-4" data-config-organigrama>
            <legend class="px-1 text-sm font-semibold text-stone-800"><i class="bi bi-diagram-3"></i> Organigrama</legend>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="label">Fila</label>
                <select class="select" [(ngModel)]="f.organigramaFila">
                  <option value="PRINCIPAL">Principal</option>
                  <option value="SECUNDARIA">Secundaria</option>
                </select>
              </div>
              <div>
                <label class="label">Orden en su fila</label>
                <input class="input" type="number" min="1" max="999" [(ngModel)]="f.organigramaOrden" />
              </div>
            </div>
            <p class="mt-1 text-xs text-stone-500">La principal va justo bajo la jefatura; la secundaria, debajo. Menor número, más a la izquierda. {{ vecinos(f) }}</p>
            <label class="label mt-4">Color</label>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" class="dep-color dep-color-auto" [class.dep-color-activo]="!f.organigramaColor"
                      title="Automático" aria-label="Color automático" (click)="elegirColor(f, null)">
                <i class="bi bi-magic"></i>
              </button>
              @for (c of colores; track c) {
                <button type="button" class="dep-color" [style.--c]="c" [class.dep-color-activo]="f.organigramaColor === c"
                        [title]="c" [attr.aria-label]="'Color ' + c" (click)="elegirColor(f, c)"></button>
              }
            </div>
            <div class="mt-2 flex flex-wrap items-center gap-2" data-color-personalizado>
              <label class="dep-personalizado" [class.dep-personalizado-activo]="esPersonalizado(f)" [style.--c]="color(f)"
                     title="Elegir cualquier color">
                <span class="dep-personalizado-muestra"></span>
                <i class="bi bi-palette"></i> Personalizado
                <input type="color" class="sr-only" aria-label="Elegir cualquier color" [ngModel]="color(f)" (ngModelChange)="elegirColor(f, $event)" />
              </label>
              <div class="relative w-32">
                <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-stone-400">#</span>
                <input class="input pl-6! font-mono uppercase" maxlength="7" placeholder="1E90FF" aria-label="Código HEX del color"
                       data-hex [ngModel]="hex" (ngModelChange)="escribirHex(f, $event)" />
              </div>
              @if (hexInvalido) { <span class="text-xs text-red-600">Use 3 o 6 caracteres de 0-9 y A-F.</span> }
            </div>
            <label class="label mt-4">Ícono</label>
            <div class="relative mb-2">
              <i class="bi bi-search pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400"></i>
              <input class="input pl-9!" placeholder="Buscar: red, almacén, dinero..." aria-label="Buscar ícono" data-buscar-icono
                     [(ngModel)]="buscarIcono" />
            </div>
            <div class="max-h-64 space-y-3 overflow-y-auto rounded-lg border border-stone-100 p-2" data-iconos>
              @for (cat of categoriasVisibles; track cat.categoria) {
                <div>
                  <p class="mb-1.5 text-xs font-semibold tracking-wide text-stone-500 uppercase">{{ cat.categoria }}</p>
                  <div class="flex flex-wrap gap-1.5">
                    @for (i of cat.iconos; track i.icono) {
                      <button type="button" class="dep-icono-opcion" [class.dep-icono-activo]="icono(f) === i.icono" [style.--c]="color(f)"
                              [title]="i.nombre" [attr.aria-label]="i.nombre" (click)="f.organigramaIcono = i.icono">
                        <i class="bi" [class]="i.icono"></i>
                      </button>
                    }
                  </div>
                </div>
              } @empty {
                <p class="py-4 text-center text-sm text-stone-500">No hay íconos para "{{ buscarIcono }}".</p>
              }
            </div>
            <div class="mt-4 flex items-center gap-3 rounded-lg border border-stone-200 px-4 py-3" [style.border-top]="'4px solid ' + color(f)" data-vista-previa>
              <span class="dep-icono" [style.--c]="color(f)"><i class="bi" [class]="icono(f)"></i></span>
              <span class="flex-1 font-semibold text-stone-900">{{ f.nombre || 'Departamento' }}</span>
              <span class="text-xs text-stone-500">Vista previa</span>
            </div>
          </fieldset>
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

  readonly colores = COLORES_ORGANIGRAMA;
  buscarIcono = '';
  /** Lo escrito en el campo HEX (sin #) y si no es un color válido. */
  hex = '';
  hexInvalido = false;

  /** Categorías con los íconos que coinciden con la búsqueda (por nombre o palabras clave). */
  get categoriasVisibles() {
    const q = normalizar(this.buscarIcono.trim());
    if (!q) return CATEGORIAS_ICONOS;
    return CATEGORIAS_ICONOS
      .map(c => ({ ...c, iconos: c.iconos.filter(i => normalizar(i.claves + ' ' + c.categoria).includes(q)) }))
      .filter(c => c.iconos.length);
  }

  /** Color elegido fuera de la paleta sugerida. */
  esPersonalizado(f: Departamento) {
    return !!f.organigramaColor && !COLORES_ORGANIGRAMA.includes(f.organigramaColor);
  }

  elegirColor(f: Departamento, c: string | null) {
    f.organigramaColor = c ? c.toLowerCase() : null;
    this.hex = c ? c.replace('#', '').toUpperCase() : '';
    this.hexInvalido = false;
  }

  escribirHex(f: Departamento, texto: string) {
    this.hex = (texto || '').replace('#', '').toUpperCase();
    if (!this.hex) { f.organigramaColor = null; this.hexInvalido = false; return; }
    const c = leerHex(this.hex);
    this.hexInvalido = !c;
    if (c) f.organigramaColor = c;
  }
  color(d: Departamento) { return colorOrganigrama(d); }
  icono(d: Departamento) { return iconoOrganigrama(d); }

  /** Quiénes más están en la misma fila del organigrama (activos), para elegir el orden. */
  vecinos(f: Departamento): string {
    const otros = this.departamentos
      .filter(d => d.activo && d.id !== f.id && (d.organigramaFila || 'SECUNDARIA') === (f.organigramaFila || 'SECUNDARIA'))
      .sort((a, b) => (a.organigramaOrden ?? 0) - (b.organigramaOrden ?? 0))
      .map(d => `${d.organigramaOrden} ${d.nombre}`);
    return otros.length ? `En esta fila: ${otros.join(', ')}.` : 'Es el único de esta fila.';
  }

  abrir(d?: Departamento) {
    this.buscarIcono = '';
    this.hex = (d?.organigramaColor || '').replace('#', '').toUpperCase();
    this.hexInvalido = false;
    const siguiente = Math.max(0, ...this.departamentos.map(x => x.organigramaOrden ?? 0)) + 1;
    this.form = d ? { ...d } : { nombre: '', descripcion: '', responsableId: null, activo: true,
      organigramaFila: 'SECUNDARIA', organigramaOrden: siguiente, organigramaColor: null, organigramaIcono: null };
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
