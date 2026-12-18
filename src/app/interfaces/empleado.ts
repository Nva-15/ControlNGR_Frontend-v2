/** Datos para crear/editar un empleado (incluye datos de acceso del usuario). */
export interface Empleado {
  id?: number;
  dni: string;
  nombre: string;
  cargo: string;
  nivel: string;
  departamentoId?: number | null;
  email?: string;
  username?: string;
  password?: string;
  rol: string;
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
  /** Solo llega para el propio colaborador, quienes lo administran y el admin. */
  dni?: string;
  nombre: string;
  cargo: string;
  nivel: string;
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
