import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminParametrosBloqueComponent, CampoParametro } from './parametros-bloque';
import { AdminService } from '../../../services/admin';
import { NotificationService } from '../../../services/notification.service';
import { FuncionTurno, TurnoCatalogo } from '../../../interfaces/horario';
import { HorariosService } from '../../../services/horarios';
import { ModalComponent } from '../../shared/modal/modal.component';
import { CONFIG_TURNOS_DEFECTO, ConfigTurnos, duracionMinutos, entradaSugerida, formatoHoras, refrigerioSugerido, salidaSugerida } from '../../../utils/turnos';
import { mensajeError } from '../../../utils/format';

/** Cómo se arman los horarios: funciones de turno (LT, SP...), jornada de cada turno y entradas sugeridas. */
@Component({
  selector: 'app-admin-turnos',
  standalone: true,
  imports: [FormsModule, RouterLink, AdminParametrosBloqueComponent, ModalComponent],
  template: `
    <section class="card mb-5" data-catalogo-turnos>
      <div class="card-header">
        <div>
          <h3 class="card-title">Catálogo de turnos</h3>
          <p class="text-xs text-stone-500">Son los turnos que se ofrecen al armar un horario. Eliminar uno no cambia los horarios que ya lo tienen: solo deja de ofrecerse.</p>
        </div>
        <button class="btn-primary btn-sm shrink-0" (click)="abrirTurno()" data-nuevo-turno><i class="bi bi-plus-lg"></i> Nuevo turno</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Horario</th><th>Turno</th><th>Refrigerio</th><th>Funciones</th><th>Nombre</th><th class="text-right"></th></tr></thead>
          <tbody>
            @for (t of turnos; track t.id) {
              <tr [attr.data-turno]="t.horaEntrada + '-' + t.horaSalida">
                <td class="font-semibold tabular-nums whitespace-nowrap">{{ t.horaEntrada }} – {{ t.horaSalida }}
                  <span class="ml-1 text-xs font-normal text-stone-500">{{ horas(t) }}</span></td>
                <td><span [class]="t.turno === 'tarde' ? 'badge-blue' : 'badge-oro'">{{ t.turno === 'tarde' ? 'Tarde' : 'Mañana' }}</span></td>
                <td class="tabular-nums whitespace-nowrap text-stone-600">
                  @if (t.horaAlmuerzoInicio) { <i class="bi bi-cup-hot"></i> {{ t.horaAlmuerzoInicio }}–{{ t.horaAlmuerzoFin }} } @else { — }</td>
                <td>
                  @for (c of t.funciones; track c) { <span class="mr-1 rounded-full bg-sky-700 px-1.5 text-[10px] font-bold text-white" [title]="nombreFuncion(c)">{{ c }}</span> }
                  @empty { <span class="text-stone-400">—</span> }
                </td>
                <td class="text-stone-600">{{ t.nombre || '—' }}</td>
                <td class="whitespace-nowrap text-right">
                  <button class="btn-icon accion-editar" title="Editar" aria-label="Editar turno" (click)="abrirTurno(t)"><i class="bi bi-pencil-square"></i></button>
                  <button class="btn-icon text-red-600" title="Eliminar" aria-label="Eliminar turno" data-eliminar-turno (click)="eliminarTurno(t)"><i class="bi bi-trash"></i></button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="py-6 text-center text-sm text-stone-500">Aún no hay turnos. El editor de horarios ofrecerá solo los turnos sugeridos de mañana y tarde.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <app-modal [abierto]="!!formTurno" [titulo]="formTurno?.id ? 'Editar turno' : 'Nuevo turno'" icono="bi-clock" (cerrar)="formTurno = null">
      @if (formTurno; as f) {
        <div class="space-y-4" data-form-turno>
          <div>
            <label class="label">Turno</label>
            <div class="flex gap-2">
              @for (op of [{ v: 'manana', t: 'Mañana' }, { v: 'tarde', t: 'Tarde' }]; track op.v) {
                <label class="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm"
                       [class.border-vino-600]="f.turno === op.v" [class.bg-vino-50]="f.turno === op.v" [class.border-stone-200]="f.turno !== op.v">
                  <input type="radio" class="sr-only" name="turno" [value]="op.v" [ngModel]="f.turno" (ngModelChange)="cambiarTurno(f, $event)" /> {{ op.t }}
                </label>
              }
            </div>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label class="label">Entrada</label><input type="time" class="input" [ngModel]="f.horaEntrada" (ngModelChange)="cambiarEntrada(f, $event)" data-entrada /></div>
            <div><label class="label">Salida</label><input type="time" class="input" [(ngModel)]="f.horaSalida" data-salida /></div>
          </div>
          @if (f.turno === 'manana') {
            <div class="grid gap-4 sm:grid-cols-2">
              <div><label class="label">Inicio de refrigerio</label><input type="time" class="input" [ngModel]="f.horaAlmuerzoInicio" (ngModelChange)="cambiarRefrigerio(f, $event)" data-alm-inicio /></div>
              <div><label class="label">Fin de refrigerio</label><input type="time" class="input" [(ngModel)]="f.horaAlmuerzoFin" data-alm-fin /></div>
            </div>
          } @else {
            <p class="field-help">El turno tarde no lleva refrigerio.</p>
          }
          <p class="field-help -mt-2">Al cambiar la entrada se proponen la salida y el refrigerio según la jornada configurada abajo; al cambiar el inicio del refrigerio, su fin se calcula con la duración del refrigerio. Puede cambiarlos.</p>
          @if (funcionesActivas(f).length) {
            <div>
              <label class="label">Funciones <span class="font-normal text-stone-400">(opcional)</span></label>
              <div class="flex flex-wrap gap-2">
                @for (fn of funcionesActivas(f); track fn.codigo) {
                  <label class="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-1.5 text-sm">
                    <input type="checkbox" class="checkbox" [checked]="f.funciones.includes(fn.codigo)" (change)="alternarFuncion(f, fn.codigo)" />
                    <b>{{ fn.codigo }}</b> {{ fn.nombre }}
                  </label>
                }
              </div>
            </div>
          }
          <div><label class="label">Nombre <span class="font-normal text-stone-400">(opcional)</span></label>
            <input class="input" maxlength="60" placeholder="p. ej. Mañana presencial" [(ngModel)]="f.nombre" /></div>
        </div>
      }
      <div footer class="flex gap-2">
        <button class="btn-secondary" (click)="formTurno = null">Cancelar</button>
        <button class="btn-primary" [disabled]="guardandoTurno" (click)="guardarTurno()" data-guardar-turno>Guardar</button>
      </div>
    </app-modal>

    <section class="card" data-funciones-turno>
      <div class="card-header">
        <h3 class="card-title">Funciones de turno</h3>
        <p class="text-xs text-stone-500">Rol que cumple la persona en su turno. En Horarios se muestran por su código, p. ej. "08:30 – 17:30 (SP) (PRE)".</p>
      </div>
      <div class="card-body space-y-4">
        <div class="flex flex-wrap gap-2">
          <input class="input w-28 uppercase" [(ngModel)]="nuevaFuncion.codigo" placeholder="Código" maxlength="10" aria-label="Código" data-nueva-codigo />
          <input class="input min-w-48 flex-1" [(ngModel)]="nuevaFuncion.nombre" placeholder="Nombre (p. ej. Soporte presencial)" aria-label="Nombre"
                 (keyup.enter)="agregarFuncion()" data-nueva-nombre />
          <button class="btn-primary" [disabled]="!nuevaFuncion.codigo.trim() || !nuevaFuncion.nombre.trim()" (click)="agregarFuncion()" data-agregar-funcion>
            <i class="bi bi-plus-lg"></i> Agregar</button>
        </div>
        <ul class="divide-y divide-stone-100 rounded-lg border border-stone-200">
          @for (f of funciones; track f.id) {
            <li class="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm" [attr.data-funcion]="f.codigo">
              <span class="w-14 font-semibold" [class.text-stone-400]="!f.activo">{{ f.codigo }}</span>
              <input class="input min-w-48 flex-1 py-1!" [(ngModel)]="f.nombre" [attr.aria-label]="'Nombre de ' + f.codigo" />
              <button class="btn-secondary btn-sm" [disabled]="!f.nombre.trim() || f.nombre === nombresFuncion.get(f.id)" (click)="guardarFuncion(f)">Guardar</button>
              <label class="flex items-center gap-2 text-xs text-stone-500">
                <input type="checkbox" class="checkbox" [(ngModel)]="f.activo" (change)="guardarFuncion(f)" /> Activa
              </label>
            </li>
          } @empty {
            <li class="px-4 py-3 text-sm text-stone-500">Aún no hay funciones.</li>
          }
        </ul>
        <p class="field-help">Una función inactiva ya no se puede elegir, pero se sigue mostrando en los horarios que la tienen.</p>
      </div>
    </section>
    <app-admin-parametros-bloque [campos]="camposTurnos" />
    <p class="field-help mt-3">
      Los turnos de cada semana se arman en <a routerLink="/horarios" class="font-medium text-vino-700 hover:underline">Horarios</a>.
      Tolerancia, anticipación y salida automática están en
      <a routerLink="/admin/asistencia" class="font-medium text-vino-700 hover:underline">Reglas de marcación</a>.
    </p>
  `
})
export class AdminTurnosComponent implements OnInit {
  readonly camposTurnos: CampoParametro[] = [
    { clave: 'JORNADA_MANANA_HORAS', titulo: 'Jornada del turno mañana', unidad: 'horas', min: 1, max: 16, paso: 0.25,
      ayuda: 'Al armar un horario, la salida del turno mañana se calcula sola: entrada + estas horas, con 1 h de refrigerio incluida que empieza 4 h después de la entrada (por ejemplo, 9 → 08:30 a 17:30, refrigerio 12:30 a 13:30). Se puede cambiar en cada día.' },
    { clave: 'JORNADA_TARDE_HORAS', titulo: 'Jornada del turno tarde', unidad: 'horas', min: 1, max: 16, paso: 0.25,
      ayuda: 'Salida del turno tarde = entrada + estas horas, sin refrigerio (por ejemplo, 8 → 17:00 a 01:00). Se puede cambiar en cada día.' },
    { clave: 'ENTRADA_MANANA_SUGERIDA', titulo: 'Entrada sugerida del turno mañana',
      ayuda: 'Hora que se propone al elegir turno mañana al armar un horario (se puede cambiar en cada día).' },
    { clave: 'ENTRADA_TARDE_SUGERIDA', titulo: 'Entrada sugerida del turno tarde',
      ayuda: 'Hora que se propone al elegir turno tarde (por ejemplo, 17:00 → salida 01:00).' },
  ];
  private admin = inject(AdminService);
  private horariosService = inject(HorariosService);
  private notification = inject(NotificationService);
  funciones: FuncionTurno[] = [];
  turnos: TurnoCatalogo[] = [];
  formTurno: TurnoCatalogo | null = null;
  guardandoTurno = false;
  private config: ConfigTurnos = CONFIG_TURNOS_DEFECTO;
  /** Nombre guardado de cada función (Guardar solo se activa si cambió). */
  nombresFuncion = new Map<number, string>();
  nuevaFuncion = { codigo: '', nombre: '' };

  ngOnInit() {
    this.cargarFunciones();
    this.cargarTurnos();
    this.horariosService.configuracionTurnos().subscribe(c => this.config = c);
  }

  // ---------- Catálogo de turnos ----------

  cargarTurnos() {
    this.admin.turnosCatalogo().subscribe(t => this.turnos = t);
  }

  horas(t: TurnoCatalogo): string {
    const m = duracionMinutos(t.horaEntrada, t.horaSalida);
    return m ? formatoHoras(m) : '';
  }

  nombreFuncion(codigo: string): string {
    return this.funciones.find(f => f.codigo === codigo)?.nombre || codigo;
  }

  /** Funciones que se pueden elegir: las activas y las que el turno ya tiene. */
  funcionesActivas(t: TurnoCatalogo): FuncionTurno[] {
    return this.funciones.filter(f => f.activo || t.funciones.includes(f.codigo));
  }

  abrirTurno(t?: TurnoCatalogo) {
    if (t) {
      this.formTurno = { ...t, funciones: [...t.funciones] };
      return;
    }
    const f: TurnoCatalogo = { turno: 'manana', horaEntrada: '', horaSalida: '', horaAlmuerzoInicio: '', horaAlmuerzoFin: '', funciones: [], nombre: '' };
    this.cambiarEntrada(f, entradaSugerida('manana', this.config));
    this.formTurno = f;
  }

  /** Al cambiar la entrada se proponen la salida y el refrigerio (se pueden cambiar). */
  cambiarEntrada(f: TurnoCatalogo, entrada: string) {
    f.horaEntrada = entrada;
    if (!entrada) return;
    f.horaSalida = salidaSugerida(entrada, f.turno, this.config);
    const r = f.turno === 'manana' ? refrigerioSugerido(entrada, this.config) : { inicio: '', fin: '' };
    f.horaAlmuerzoInicio = r.inicio;
    f.horaAlmuerzoFin = r.fin;
  }

  /** Al cambiar el inicio del refrigerio, el fin se calcula solo con su duración (1 h por defecto). */
  cambiarRefrigerio(f: TurnoCatalogo, inicio: string) {
    f.horaAlmuerzoInicio = inicio;
    if (inicio) f.horaAlmuerzoFin = refrigerioSugerido(inicio, { ...this.config, refrigerioDespuesHoras: 0 }).fin;
  }

  cambiarTurno(f: TurnoCatalogo, turno: 'manana' | 'tarde') {
    f.turno = turno;
    this.cambiarEntrada(f, entradaSugerida(turno, this.config));
  }

  alternarFuncion(f: TurnoCatalogo, codigo: string) {
    f.funciones = f.funciones.includes(codigo) ? f.funciones.filter(c => c !== codigo) : [...f.funciones, codigo];
  }

  guardarTurno() {
    const f = this.formTurno;
    if (!f) return;
    this.guardandoTurno = true;
    this.admin.guardarTurnoCatalogo(f).subscribe({
      next: () => {
        this.guardandoTurno = false;
        this.formTurno = null;
        this.notification.success(f.id ? 'Turno actualizado.' : 'Turno agregado al catálogo.');
        this.cargarTurnos();
      },
      error: e => { this.guardandoTurno = false; this.notification.error(mensajeError(e)); }
    });
  }

  async eliminarTurno(t: TurnoCatalogo) {
    const ok = await this.notification.confirm({
      title: 'Eliminar turno',
      message: `Se quitará ${t.horaEntrada} – ${t.horaSalida}${t.funciones.length ? ' (' + t.funciones.join(', ') + ')' : ''} del catálogo. `
        + 'Los horarios que ya lo tienen no cambian; solo dejará de ofrecerse al armar horarios.',
      confirmText: 'Eliminar',
      type: 'danger'
    });
    if (!ok || !t.id) return;
    this.admin.eliminarTurnoCatalogo(t.id).subscribe({
      next: () => { this.notification.success('Turno eliminado del catálogo.'); this.cargarTurnos(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  cargarFunciones() {
    this.admin.funcionesTurno().subscribe(f => {
      this.funciones = f;
      this.nombresFuncion = new Map(f.map(x => [x.id, x.nombre]));
    });
  }

  agregarFuncion() {
    const codigo = this.nuevaFuncion.codigo.trim().toUpperCase();
    const nombre = this.nuevaFuncion.nombre.trim();
    if (!codigo || !nombre) return;
    this.admin.guardarFuncionTurno({ codigo, nombre, activo: true }).subscribe({
      next: () => { this.nuevaFuncion = { codigo: '', nombre: '' }; this.notification.success(`Función ${codigo} agregada.`); this.cargarFunciones(); },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  guardarFuncion(f: FuncionTurno) {
    this.admin.guardarFuncionTurno({ id: f.id, nombre: f.nombre.trim(), activo: f.activo }).subscribe({
      next: g => { this.nombresFuncion.set(g.id, g.nombre); this.notification.success(`Función ${g.codigo} guardada.`); },
      error: e => { this.notification.error(mensajeError(e)); this.cargarFunciones(); }
    });
  }
}
