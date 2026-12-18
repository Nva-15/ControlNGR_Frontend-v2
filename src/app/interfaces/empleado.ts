export type TipoDocumento = 'DNI' | 'CE';

/** Datos para crear/editar un empleado (incluye datos de acceso del usuario). */
export interface Empleado {
  id?: number;
  /** DNI (8 dígitos) o CE, carné de extranjería (de 8 a 11). */
  tipoDocumento?: TipoDocumento;
  dni: string;
  nombre: string;
  /** De él salen el cargo, el departamento y el rol. */
  puestoId?: number | null;
  email?: string;
  username?: string;
  password?: string;
  descripcion?: string;
  hobby?: string;
  cumpleanos?: string;
  ingreso?: string;
  foto?: string;
  activo?: boolean;
  identificador?: string;
  usuarioActivo?: boolean;
}

/** Empleado tal como lo devuelve la API. */
export interface EmpleadoResponse {
  /** Solo para el admin y la gestión (lista paginada de Empleados). */
  rostroRegistrado?: boolean;
  /** Datos de acceso: solo los reciben quienes administran al colaborador. */
  ultimoAcceso?: string | null;
  debeCambiarPassword?: boolean;
  id?: number;
  /** Solo llegan para el propio colaborador, quienes lo administran y el admin. */
  tipoDocumento?: TipoDocumento;
  dni?: string;
  nombre: string;
  /** Nombre de su puesto (se copia del puesto). */
  cargo: string;
  puestoId?: number | null;
  puestoNombre?: string | null;
  email: string;
  username?: string;
  rol: string;
  descripcion?: string;
  hobby?: string;
  cumpleanos?: string;
  ingreso?: string;
  foto?: string;
  activo?: boolean;
  identificador?: string;
  usuarioActivo?: boolean;
  departamentoId?: number | null;
  departamentoNombre?: string | null;
  /** false si su departamento está desactivado (no ingresa ni marca, y no sale en el organigrama). */
  departamentoActivo?: boolean;
}
