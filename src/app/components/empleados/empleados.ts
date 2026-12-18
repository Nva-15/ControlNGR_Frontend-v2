import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { EmpleadosService, PerfilDepartamento } from '../../services/empleados';
import { AuthService } from '../../services/auth';
import { ExportService } from '../../services/export';
import { NotificationService } from '../../services/notification.service';
import { ApiConfigService } from '../../services/api-config.service';
import { EmpleadoResponse } from '../../interfaces/empleado';
import { normalizar } from '../../utils/filtros';
import { ModalComponent } from '../shared/modal/modal.component';
import { MenuAccionesComponent } from '../shared/menu-acciones/menu-acciones.component';
import { PaginacionComponent } from '../shared/paginacion/paginacion.component';
import { Pagina } from '../../interfaces/admin';
import { AvatarComponent } from '../shared/avatar/avatar.component';
import { CamaraFacialComponent } from '../shared/camara-facial/camara-facial.component';
import { FacialService } from '../../services/facial';
import { fechaCorta, hoyIso, mensajeError } from '../../utils/format';
import { puedeAsignarRol, rolBadge, rolLabel } from '../../utils/roles';

@Component({
  selector: 'app-empleados',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, ModalComponent, AvatarComponent, CamaraFacialComponent, MenuAccionesComponent, PaginacionComponent, RouterLink],
  templateUrl: './empleados.html'
})
export class EmpleadosComponent implements OnInit {
  private fb = inject(FormBuilder);
  private empService = inject(EmpleadosService);
  auth = inject(AuthService);
  private exportService = inject(ExportService);
  private notification = inject(NotificationService);
  private http = inject(HttpClient);
  private api = inject(ApiConfigService);
  private facial = inject(FacialService);

  // Reconocimiento facial
  conRostro = new Set<number>();
  rostroPara: EmpleadoResponse | null = null;
  rostroConsentimiento = false;
  rostroCapturando = false;
  rostroGuardando = false;

  // Lista paginada en el servidor
  lista: Pagina<EmpleadoResponse> | null = null;
  private esperaBusqueda: any;
  private pedido = 0;
  exportando = false;
  /** Incluye los desactivados (marcados) para poder filtrar a su personal. */
  departamentos: { id: number; nombre: string; activo?: boolean }[] = [];
  roles: { codigo: string; nombre: string; nivel: number }[] = [];
  /** Cargo, nivel y rol típicos de cada departamento: se proponen al registrar a alguien nuevo. */
  private perfiles = new Map<number, PerfilDepartamento>();
  cargando = true;

  // Filtros
  busqueda = '';
  filtroDepartamento: number | '' = '';
  filtroRol = '';
  filtroEstado: 'activos' | 'inactivos' | 'depto_inactivo' | 'todos' = 'activos';

  // Formulario
  formAbierto = false;
  editando: EmpleadoResponse | null = null;
  form: FormGroup = this.crearForm();
  guardando = false;
  fotoArchivo: File | null = null;
  fotoPreview: string | null = null;

  // Restablecer contraseña
  resetDe: EmpleadoResponse | null = null;
  resetClave = '';

  readonly fechaCorta = fechaCorta;
  readonly rolLabel = rolLabel;
  fechaHora(iso: string) { return `${fechaCorta(iso)} ${iso.substring(11, 16)}`; }

  /** El cargo solo se muestra si dice algo más que el rol (evita "Help Desk" / "Help Desk"). */
  cargoExtra(e: { cargo?: string; rol?: string }): string {
    const cargo = (e.cargo || '').trim();
    const igual = (x?: string) => !!x && normalizar(x) === normalizar(cargo);
    if (!cargo || igual(rolLabel(e.rol)) || igual(this.roles.find(r => r.codigo === e.rol)?.nombre)) return '';
    return cargo;
  }
  readonly rolBadge = rolBadge;

  niveles = [
    { value: 'jefe', label: 'Jefatura / Gerencia' },
    { value: 'supervisor', label: 'Supervisor' },
    { value: 'tecnico', label: 'Técnico' },
    { value: 'hd', label: 'Help Desk' },
    { value: 'noc', label: 'NOC' },
    { value: 'bo', label: 'Back Office' },
    { value: 'asistente', label: 'Asistente' },
  ];

  ngOnInit() {
    // Las jefaturas y supervisores empiezan viendo su departamento; el admin y la gerencia, a todos
    const depto = this.auth.empleado()?.departamentoId;
    if (depto && !this.auth.isAdmin() && !this.auth.isGerencia()) this.filtroDepartamento = depto;
    this.cargar();
    this.empService.departamentos(true).subscribe(d => this.departamentos = d);
    this.empService.roles().subscribe(r => this.roles = r);
    if (this.puedeCrear) {
      this.empService.perfilesDepartamento().subscribe({
        next: p => this.perfiles = new Map(p.map(x => [x.departamentoId, x])), error: () => {}
      });
    }
  }

  get puedeCrear(): boolean {
    return this.auth.puedeCrearEmpleados();
  }

  /** Cambiar rol, usuario y contraseña (administrador y gerencia). */
  get gestionaAcceso(): boolean {
    return this.auth.puedeGestionarAcceso();
  }

  /** Cambiar el rol: administrador y gerencia; el supervisor, entre técnico, HD, NOC y BO. */
  get puedeCambiarRol(): boolean {
    return this.gestionaAcceso || this.auth.isSupervisor();
  }

  /** Roles que el usuario puede asignar (más el rol actual del empleado que se edita). */
  get rolesAsignables() {
    const actual = this.editando?.rol;
    return this.roles.filter(r => r.codigo === actual || puedeAsignarRol(this.auth.rol(), r.codigo));
  }

  /** Editando su propio registro: solo datos personales. */
  get editandoPropio(): boolean {
    return !!this.editando && this.esPropio(this.editando);
  }

  private get filtros() {
    return { q: this.busqueda.trim(), departamentoId: this.filtroDepartamento, rol: this.filtroRol, estado: this.filtroEstado };
  }

  cargar(pagina = this.lista?.pagina ?? 0) {
    const pedido = ++this.pedido;
    this.cargando = true;
    this.empService.pagina({ ...this.filtros, pagina, tamano: 20 }).subscribe({
      next: p => {
        if (pedido !== this.pedido) return;
        // Si se borró el último de una página, vuelve a la anterior
        if (!p.contenido.length && p.total && pagina > 0) { this.cargar(pagina - 1); return; }
        this.lista = p;
        this.conRostro = new Set(p.contenido.filter(e => e.rostroRegistrado).map(e => e.id!));
        this.cargando = false;
      },
      error: e => { this.cargando = false; this.notification.error(mensajeError(e)); }
    });
  }

  filtrar() { this.cargar(0); }

  /** Busca al dejar de escribir. */
  buscar() {
    clearTimeout(this.esperaBusqueda);
    this.esperaBusqueda = setTimeout(() => this.cargar(0), 350);
  }

  get filtrados(): EmpleadoResponse[] { return this.lista?.contenido || []; }

  get hayFiltros() { return !!(this.busqueda.trim() || this.filtroDepartamento || this.filtroRol || this.filtroEstado !== 'activos'); }

  limpiarFiltros() {
    this.busqueda = ''; this.filtroDepartamento = ''; this.filtroRol = ''; this.filtroEstado = 'activos';
    this.cargar(0);
  }

  // ==================== PERMISOS ====================

  /** Las jefaturas abren la ficha de asistencia del colaborador (Reportes → Ficha). */
  get esJefatura(): boolean { return this.auth.isGestion(); }

  puedeEditar(e: EmpleadoResponse) { return this.auth.puedeEditarEmpleado({ id: e.id, rol: e.rol }); }

  esPropio(e: EmpleadoResponse) { return e.id === this.auth.empleado()?.id; }

  puedeAdministrar(e: EmpleadoResponse) { return !this.esPropio(e) && this.auth.puedeEditarEmpleado({ rol: e.rol }); }

  // ==================== FORMULARIO ====================

  private crearForm(): FormGroup {
    const hoy = hoyIso();
    return this.fb.group({
      tipoDoc: ['DNI'],
      dni: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
      nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      cargo: ['', [Validators.required, Validators.maxLength(100)]],
      departamentoId: [null as number | null],
      nivel: ['tecnico', Validators.required],
      rol: ['tecnico', Validators.required],
      email: ['', [Validators.email, Validators.maxLength(100)]],
      cumpleanos: [''],
      ingreso: [hoy, Validators.required],
      username: [''],
      password: [''],
      hobby: ['', Validators.maxLength(255)],
      descripcion: ['', Validators.maxLength(500)],
      activo: [true],
      usuarioActivo: [true],
    });
  }

  /** Un empleado inactivo no puede ingresar al sistema: se desmarca y bloquea "Puede ingresar". */
  private vincularEstado(form: FormGroup) {
    const activo = form.get('activo')!;
    const acceso = form.get('usuarioActivo')!;
    const aplicar = (valor: boolean, cambio: boolean) => {
      if (activo.disabled) return;
      if (!valor) {
        acceso.setValue(false, { emitEvent: false });
        acceso.disable({ emitEvent: false });
      } else {
        if (acceso.disabled) acceso.enable({ emitEvent: false });
        if (cambio) acceso.setValue(true, { emitEvent: false });
      }
    };
    aplicar(!!activo.value, false);
    activo.valueChanges.subscribe(v => aplicar(!!v, true));
  }

  /**
   * En el formulario solo se asignan departamentos activos; el desactivado al que ya pertenece el empleado
   * se muestra (sin poder elegirlo de nuevo) para que no aparezca vacío.
   */
  get departamentosAsignables() {
    const actual = this.editando?.departamentoId;
    return this.departamentos.filter(d => d.activo !== false || d.id === actual);
  }

  get departamentoInactivoElegido() {
    const id = this.form?.get('departamentoId')?.value;
    return id != null && this.departamentos.some(d => d.id === id && d.activo === false);
  }

  /** DNI: 8 dígitos. CE (carné de extranjería): de 8 a 11, según el año en que se emitió. */
  get maxDocumento() { return this.form?.get('tipoDoc')?.value === 'CE' ? 11 : 8; }

  cambiarTipoDoc() {
    const ctrl = this.form.get('dni')!;
    const patron = this.form.get('tipoDoc')!.value === 'CE' ? /^\d{8,11}$/ : /^\d{8}$/;
    ctrl.setValidators([Validators.required, Validators.pattern(patron)]);
    // Al pasar de CE a DNI se recortan los dígitos que sobran
    if (ctrl.enabled && (ctrl.value || '').length > this.maxDocumento) ctrl.setValue(ctrl.value.slice(0, this.maxDocumento));
    ctrl.updateValueAndValidity();
  }

  /** Solo deja dígitos (también al pegar "72 636 913" o con guiones) y no pasa del máximo del tipo. */
  soloDigitos(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const limpio = input.value.replace(/\D/g, '').slice(0, this.maxDocumento);
    if (limpio !== input.value) {
      input.value = limpio;
      this.form.get('dni')!.setValue(limpio);
    }
  }

  nuevo() {
    this.editando = null;
    this.form = this.crearForm();
    this.vincularEstado(this.form);
    this.proponerPorDepartamento(this.form);
    this.fotoArchivo = null;
    this.fotoPreview = null;
    this.formAbierto = true;
  }

  /**
   * Al registrar: elegir el departamento propone su cargo, nivel y rol más comunes (NOC → "Operador NOC",
   * nivel NOC, rol NOC). Solo llena lo que aún no se tocó; todo se puede cambiar.
   */
  private proponerPorDepartamento(form: FormGroup) {
    form.get('departamentoId')!.valueChanges.subscribe((id: number | null) => {
      const p = id ? this.perfiles.get(id) : undefined;
      if (!p) return;
      const proponer = (campo: string, valor: string | null, valido = true) => {
        const c = form.get(campo)!;
        if (valor && valido && !c.dirty && !c.disabled) c.setValue(valor);
      };
      proponer('cargo', p.cargo);
      proponer('nivel', p.nivel, this.niveles.some(n => n.value === p.nivel));
      proponer('rol', p.rol, this.rolesAsignables.some(r => r.codigo === p.rol));
    });
  }

  editar(e: EmpleadoResponse) {
    this.editando = e;
    this.form = this.crearForm();
    this.form.patchValue({
      tipoDoc: e.tipoDocumento || ((e.dni || '').length > 8 ? 'CE' : 'DNI'),
      dni: e.dni || '', nombre: e.nombre, cargo: e.cargo, departamentoId: e.departamentoId ?? null,
      nivel: e.nivel || 'tecnico', rol: e.rol, email: e.email || '', cumpleanos: e.cumpleanos || '',
      ingreso: e.ingreso || '', username: e.username || '', hobby: e.hobby || '', descripcion: e.descripcion || '',
      activo: !!e.activo, usuarioActivo: !!e.usuarioActivo
    });
    this.cambiarTipoDoc();
    this.form.get('dni')!.disable();
    this.form.get('tipoDoc')!.disable();
    if (!this.puedeCambiarRol || this.esPropio(e)) this.form.get('rol')!.disable();
    if (!this.gestionaAcceso || this.esPropio(e)) this.form.get('username')!.disable();
    if (this.esPropio(e)) {
      // Rol, estado, cargo, área y fecha de ingreso los cambia su jefatura
      ['cargo', 'nivel', 'departamentoId', 'ingreso', 'activo', 'usuarioActivo']
        .forEach(c => this.form.get(c)!.disable());
    }
    this.vincularEstado(this.form);
    this.fotoArchivo = null;
    this.fotoPreview = null;
    this.formAbierto = true;
  }

  invalido(campo: string): boolean {
    const c = this.form.get(campo);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  private readonly NOMBRES_CAMPO: Record<string, string> = {
    dni: 'Documento', nombre: 'Nombre completo', email: 'Correo', ingreso: 'Fecha de ingreso', cargo: 'Cargo',
    nivel: 'Nivel', rol: 'Rol', descripcion: 'Sobre el colaborador', hobby: 'Pasatiempos'
  };

  /** Mensaje del campo con error (se muestra debajo, en rojo). */
  error(campo: string): string {
    const e = this.form.get(campo)?.errors;
    if (!e) return '';
    if (e['required']) {
      return campo === 'ingreso' ? 'Indique la fecha de ingreso (define sus vacaciones y su asistencia)'
        : `Indique ${campo === 'cargo' ? 'el cargo' : campo === 'nombre' ? 'el nombre' : 'este dato'}`;
    }
    if (e['email']) return 'Correo no válido (ejemplo: usuario@ngr.com.pe)';
    if (e['minlength']) return `Mínimo ${e['minlength'].requiredLength} caracteres`;
    if (e['maxlength']) return `Máximo ${e['maxlength'].requiredLength} caracteres`;
    if (e['pattern'] && campo === 'dni') return this.form.get('tipoDoc')!.value === 'CE' ? 'Entre 8 y 11 dígitos' : '8 dígitos';
    return 'Revise este dato';
  }

  seleccionarFoto(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/bmp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.notification.error('Use una imagen JPG, PNG, GIF o BMP de hasta 5 MB.');
      return;
    }
    this.fotoArchivo = file;
    const reader = new FileReader();
    reader.onload = () => this.fotoPreview = reader.result as string;
    reader.readAsDataURL(file);
  }

  guardar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const faltan = Object.keys(this.form.controls).filter(k => this.form.get(k)!.invalid).map(k => this.NOMBRES_CAMPO[k] ?? k);
      this.notification.warning(`Revise: ${faltan.join(', ')}.`, 'Faltan datos');
      // Lleva la vista al primer campo con error
      setTimeout(() => {
        const campo = document.querySelector<HTMLElement>('[data-form-empleado] [formcontrolname].ng-invalid');
        campo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        campo?.focus({ preventScroll: true });
      });
      return;
    }
    const v = this.form.getRawValue();
    const datos: any = {
      nombre: v.nombre.trim(), cargo: v.cargo.trim(), nivel: v.nivel, departamentoId: v.departamentoId,
      email: v.email?.trim().toLowerCase() || undefined, cumpleanos: v.cumpleanos || undefined, ingreso: v.ingreso,
      hobby: v.hobby?.trim() || '', descripcion: v.descripcion?.trim() || '',
      activo: v.activo, usuarioActivo: v.usuarioActivo
    };
    if (this.puedeCrear && !this.editandoPropio) datos.rol = v.rol;
    if (this.gestionaAcceso && !this.editandoPropio && v.username?.trim()) datos.username = v.username.trim();
    if (!v.activo) datos.usuarioActivo = false;

    this.guardando = true;
    const peticion = this.editando
      ? this.empService.updateEmpleado(this.editando.id!, datos)
      : this.empService.createEmpleado({ ...datos, tipoDocumento: v.tipoDoc, dni: v.dni.trim(), password: (this.gestionaAcceso && v.password?.trim()) || undefined });

    peticion.subscribe({
      next: (res: any) => {
        const id = this.editando?.id ?? res?.id;
        if (this.fotoArchivo && id) {
          this.subirFoto(id);
        } else {
          this.finalizarGuardado();
        }
      },
      error: e => {
        this.guardando = false;
        this.notification.error(mensajeError(e, 'No se pudo guardar el empleado'));
      }
    });
  }

  private subirFoto(id: number) {
    const form = new FormData();
    form.append('archivo', this.fotoArchivo!);
    this.http.post<any>(`${this.api.apiUrl}/imagenes/upload/${id}`, form).subscribe({
      next: () => this.finalizarGuardado(),
      error: e => {
        this.notification.warning(mensajeError(e, 'El empleado se guardó, pero la foto no se pudo subir.'));
        this.finalizarGuardado();
      }
    });
  }

  private finalizarGuardado() {
    const nuevo = !this.editando;
    this.guardando = false;
    this.formAbierto = false;
    this.notification.success(nuevo
      ? 'Empleado registrado. Deberá cambiar la contraseña inicial en su primer ingreso.'
      : 'Empleado actualizado.');
    this.cargar();
  }

  // ==================== ACCIONES ====================

  async cambiarEstado(e: EmpleadoResponse) {
    const activar = !e.activo;
    const ok = await this.notification.confirm({
      title: activar ? 'Activar empleado' : 'Desactivar empleado',
      message: activar ? `${e.nombre} podrá volver a ingresar al sistema.` : `${e.nombre} no podrá ingresar ni marcar asistencia.`,
      confirmText: activar ? 'Activar' : 'Desactivar', type: activar ? 'success' : 'warning'
    });
    if (!ok) return;
    this.empService.cambiarEstadoUsuario(e.id!, activar).subscribe({
      next: () => { this.notification.success('Estado actualizado.'); this.cargar(); },
      error: err => this.notification.error(mensajeError(err))
    });
  }

  // ==================== RECONOCIMIENTO FACIAL ====================

  tieneRostro(e: EmpleadoResponse): boolean {
    return this.conRostro.has(e.id!);
  }

  /** Registro en persona: el colaborador esta presente frente a la camara y acepta. */
  abrirRegistroRostro(e: EmpleadoResponse) {
    this.rostroPara = e;
    this.rostroConsentimiento = false;
    this.rostroCapturando = false;
    this.rostroGuardando = false;
  }

  cerrarRegistroRostro() {
    this.rostroPara = null;
    this.rostroCapturando = false;
  }

  rostroCapturado(descriptores: number[][]) {
    const e = this.rostroPara;
    if (!e) return;
    this.rostroGuardando = true;
    this.facial.registrarPara(e.id!, descriptores, this.rostroConsentimiento).subscribe({
      next: () => {
        this.notification.success(`Rostro de ${e.nombre} registrado.`, 'Reconocimiento facial');
        this.conRostro.add(e.id!);
        this.cerrarRegistroRostro();
      },
      error: err => {
        this.rostroGuardando = false;
        this.rostroCapturando = false;
        this.notification.error(mensajeError(err, 'No se pudo registrar el rostro'), 'Reconocimiento facial', 8000);
      }
    });
  }

  async restablecerRostro(e: EmpleadoResponse) {
    const ok = await this.notification.confirm({
      title: 'Restablecer rostro',
      message: `Se borrará el rostro registrado de ${e.nombre}. Deberá registrarlo de nuevo para poder marcar asistencia.`,
      confirmText: 'Restablecer', type: 'warning'
    });
    if (!ok) return;
    this.facial.restablecer(e.id!).subscribe({
      next: () => { this.conRostro.delete(e.id!); this.notification.success('Rostro restablecido.'); },
      error: err => this.notification.error(mensajeError(err))
    });
  }

  async eliminar(e: EmpleadoResponse) {
    const ok = await this.notification.confirm({
      title: 'Eliminar empleado',
      message: `Se eliminará a ${e.nombre} de forma permanente. Si tiene registros asociados, mejor desactívelo.`,
      confirmText: 'Eliminar', type: 'danger'
    });
    if (!ok) return;
    this.empService.deleteEmpleado(e.id!).subscribe({
      next: () => { this.notification.success('Empleado eliminado.'); this.cargar(); },
      error: err => this.notification.error(mensajeError(err))
    });
  }

  abrirReset(e: EmpleadoResponse) {
    this.resetDe = e;
    this.resetClave = '';
  }

  confirmarReset() {
    if (!this.resetDe) return;
    this.empService.cambiarPasswordAdmin(this.resetDe.id!, this.resetClave).subscribe({
      next: () => { this.notification.success('Contraseña restablecida. Deberá cambiarla al ingresar.'); this.resetDe = null; },
      error: e => this.notification.error(mensajeError(e))
    });
  }

  // ==================== EXPORTAR ====================

  private filas(lista: EmpleadoResponse[]) {
    return lista.map(e => ({
      Nombre: e.nombre, Documento: e.dni ? `${e.tipoDocumento || 'DNI'} ${e.dni}` : '', Cargo: e.cargo, Departamento: e.departamentoNombre || '',
      Rol: rolLabel(e.rol), Correo: e.email || '', Ingreso: fechaCorta(e.ingreso), Cumpleaños: fechaCorta(e.cumpleanos),
      Estado: e.activo ? 'Activo' : 'Inactivo'
    }));
  }

  /** Exporta todo lo filtrado (no solo la página): se pide al servidor solo al pulsar el botón. */
  private conTodos(hacer: (lista: EmpleadoResponse[]) => void) {
    this.exportando = true;
    this.empService.pagina({ ...this.filtros, pagina: 0, tamano: 5000, exportar: true }).subscribe({
      next: p => { this.exportando = false; hacer(p.contenido); },
      error: e => { this.exportando = false; this.notification.error(mensajeError(e)); }
    });
  }

  exportarExcel() { this.conTodos(l => this.exportService.exportToExcel(this.filas(l), `empleados_${hoyIso()}`, 'Empleados')); }

  exportarPDF() {
    const cols = ['Nombre', 'Documento', 'Cargo', 'Departamento', 'Rol', 'Correo', 'Ingreso', 'Estado'].map(c => ({ header: c, dataKey: c }));
    this.conTodos(l => this.exportService.exportToPDF(this.filas(l), cols, { title: 'Empleados', filename: `empleados_${hoyIso()}` }));
  }
}
