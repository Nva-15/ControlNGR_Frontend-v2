import { TipoAcceso } from '../utils/roles';
import { SaldoResumen } from './saldo';

export interface Parametro {
  clave: string;
  valor: string;
  tipoDato: 'TEXTO' | 'NUMERO' | 'BOOLEANO' | 'FECHA' | 'HORA';
  descripcion?: string;
}

export interface SegmentoRed {
  id?: number;
  nombre: string;
  patron: string;
  descripcion?: string;
  activo: boolean;
}

export interface Feriado {
  id?: number;
  fecha: string;
  descripcion: string;
  tipo: string;
  activo: boolean;
}

export interface Departamento {
  id?: number;
  nombre: string;
  descripcion?: string;
  responsableId?: number | null;
  activo: boolean;
  /** Organigrama: fila (PRINCIPAL o SECUNDARIA), posición, color e ícono de su tarjeta. */
  organigramaFila?: 'PRINCIPAL' | 'SECUNDARIA';
  organigramaOrden?: number | null;
  organigramaColor?: string | null;
  organigramaIcono?: string | null;
  /** Solo al reactivarlo: colaboradores que volvieron a los horarios en ese momento. */
  incorporadosAlHorario?: number | null;
  /** Solo al reactivarlo: periodos de vacaciones abonados en ese momento. */
  vacacionesAbonadas?: number | null;
}

/** Puesto de un departamento: define el rol de quienes lo ocupan (GET /api/admin/puestos). */
export interface Puesto {
  id?: number;
  nombre: string;
  departamentoId: number | null;
  departamentoNombre?: string | null;
  departamentoActivo?: boolean;
  rol: string;
  rolNombre?: string;
  descripcion?: string | null;
  activo: boolean;
  /** Empleados (activos o no) que lo ocupan. */
  empleados?: number;
  /** Solo al editarlo: empleados a los que se les actualizó cargo, departamento o rol. */
  actualizados?: number;
}

export interface TipoUsuario {
  id: number;
  codigo: string;
  nombre: string;
  descripcion?: string;
  nivelJerarquia: number;
  puedeSolicitar: boolean;
  marcaAsistencia: boolean;
  esSistema: boolean;
  activo: boolean;
  /** GERENCIA, JEFATURA, SUPERVISION o PERSONAL. */
  tipoAcceso: TipoAcceso;
}

/** Datos para crear un rol desde el panel (el código sale del nombre). */
export interface NuevoRol {
  nombre: string;
  nivelJerarquia: number;
  tipoAcceso: TipoAcceso;
  puedeSolicitar: boolean;
  marcaAsistencia: boolean;
  conHorario: boolean;
}

/** Excepción de alcance para una persona: agrega o quita un rol. */
export interface AlcanceEmpleado {
  id: number;
  empleadoId: number;
  empleado: string;
  rolEmpleado: string;
  tipoUsuarioId: number;
  rol: string;
  permiso: 'GESTIONA' | 'VE';
  efecto: 'AGREGA' | 'QUITA';
}

export interface ReglaAlcance {
  id: number;
  responsableId: number;
  responsable: string;
  aCargoId: number;
  aCargo: string;
  permiso: 'GESTIONA' | 'VE';
}

export interface PropioRol {
  empleadoId: number;
  nombre: string;
  rol: string;
}

export interface ReglaAprobacion {
  id: number;
  solicitanteId: number;
  solicitante: string;
  aprobadorId: number;
  aprobador: string;
  activo: boolean;
}

export interface UsuarioAdmin {
  id: number;
  username: string;
  rol: string;
  rolNombre: string;
  activo: boolean;
  debeCambiarPassword: boolean;
  ultimoAcceso?: string;
  empleadoId?: number;
  empleadoNombre?: string;
  departamento?: string;
  empleadoActivo?: boolean;
}

export interface SaldoEmpleado {
  empleadoId: number;
  empleadoNombre: string;
  tipoDocumento?: 'DNI' | 'CE';
  dni: string;
  rol: string;
  departamento?: string;
  activo: boolean;
  /** false si su departamento está desactivado. */
  departamentoActivo?: boolean;
  ingreso?: string;
  vacaciones: SaldoResumen;
  compensacion: SaldoResumen;
}

/** Rol del personal con su configuracion de asistencia (GET /api/empleados/roles). */
export interface RolPersonal {
  codigo: string;
  nombre: string;
  nivel: number;
  /** Marca entrada y salida. */
  marcaAsistencia: boolean;
  /** Trabaja con horario: aparece en Horarios y en el reporte de asistencia. Si marca sin horario, es flexible. */
  conHorario: boolean;
}

/** Configuracion de asistencia de un rol en el panel admin. */
export interface RolAsistencia {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
  marcaAsistencia: boolean;
  conHorario: boolean;
  /** Empleados activos con este rol. */
  empleados: number;
}

/** Resultado (o vista previa) de copiar los feriados de un año a otro. */
export interface CopiaFeriados {
  origen: number;
  destino: number;
  creados: number;
  items: {
    id: number;
    descripcion: string;
    tipo: string;
    activo: boolean;
    fechaOrigen: string;
    fechaNueva: string | null;
    /** Jueves o Viernes Santo: la fecha se recalcula con la Pascua. */
    movil: boolean;
    estado: 'nuevo' | 'existe' | 'fecha_ocupada' | 'fecha_invalida' | 'copiado' | 'no_seleccionado';
  }[];
}

/** Respaldos de la base de datos (/api/admin/respaldos). */
export type FrecuenciaRespaldo = 'NINGUNA' | 'DIARIA' | 'SEMANAL' | 'MENSUAL';

export interface ProgramacionRespaldo {
  frecuencia: FrecuenciaRespaldo;
  hora: string;
  diaSemana: number;
  diaMes: number;
  conservar: number;
  incluirArchivos: boolean;
  actualizadoEn?: string;
  actualizadoPor?: string;
}

export interface Respaldo {
  id: number;
  archivo: string;
  /** SEGURIDAD: automático justo antes de restaurar. SUBIDO: ZIP subido desde el panel. */
  tipo: 'MANUAL' | 'PROGRAMADO' | 'SEGURIDAD' | 'SUBIDO';
  estado: 'EN_CURSO' | 'COMPLETADO' | 'FALLIDO';
  incluyeArchivos: boolean;
  tamanoBytes?: number | null;
  iniciadoEn: string;
  finalizadoEn?: string | null;
  mensaje?: string | null;
  creadoPor?: string | null;
  disponible: boolean;
}

export interface EstadoRespaldos {
  programacion: ProgramacionRespaldo;
  proximo?: string | null;
  enCurso: boolean;
  carpetaDisponible: boolean;
  respaldos: Respaldo[];
  restauraciones?: Restauracion[];
  /** Versión de la base del sistema instalado (no se restauran respaldos más nuevos). */
  versionBd?: string;
}

export interface Restauracion {
  id: number;
  archivo: string;
  respaldoSeguridad?: string | null;
  incluyoArchivos: boolean;
  estado: 'COMPLETADO' | 'FALLIDO';
  mensaje?: string | null;
  usuario: string;
  iniciadoEn: string;
  finalizadoEn: string;
}

/** Reglas de aprobación automática de compensaciones de un departamento. */
export interface AprobacionAutomatica {
  departamentoId: number;
  departamento: string;
  configurado: boolean;
  activo: boolean;
  cupoSemanal: number;
  maximoPorEmpleado: number;
  minimoEnTurno: number;
  antelacionHoras: number;
  /** Horas antes de la fecha pedida en que la solicitud debe estar decidida. */
  plazoRespuestaHoras: number;
  /** Horas antes de la fecha pedida en que se recuerda al supervisor (0 = sin recordatorio). */
  recordatorioHoras: number;
  alLlenarse: 'ESPERA' | 'RECHAZO';
  promoverEspera: boolean;
  actualizadoEn?: string | null;
  actualizadoPor?: string | null;
}

/** Una página de resultados filtrada en el servidor. */
export interface Pagina<T> {
  contenido: T[];
  total: number;
  pagina: number;
  tamano: number;
}
