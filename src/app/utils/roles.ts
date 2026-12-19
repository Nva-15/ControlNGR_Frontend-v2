/** Codigo del rol administrador del sistema (el resto de roles se crean desde el panel). */
export const ROLES = {
  ADMIN: 'admin',
} as const;

/** Que puede hacer un rol: lo elige el admin en el Panel maestro. */
export type TipoAcceso = 'GERENCIA' | 'JEFATURA' | 'SUPERVISION' | 'PERSONAL';

/** Rol tal como lo devuelve GET /api/alcance/roles. */
export interface RolCatalogo {
  codigo: string;
  nombre: string;
  nivel: number;
  tipoAcceso: TipoAcceso;
  activo: boolean;
}

/**
 * Respaldo mientras no llega el catalogo (o si falla): el mismo mapeo de la migracion V28.
 * Sirve tambien para la sesion guardada antes de que existiera tipoAcceso.
 */
export const TIPO_POR_CODIGO: Record<string, TipoAcceso> = {
  director: 'GERENCIA',
  gerente: 'GERENCIA',
  jefe: 'JEFATURA',
  gestor: 'JEFATURA',
  supervisor: 'SUPERVISION',
  tecnico: 'PERSONAL',
  hd: 'PERSONAL',
  noc: 'PERSONAL',
  bo: 'PERSONAL',
  asistente: 'PERSONAL',
};

const NIVEL_POR_CODIGO: Record<string, number> = {
  director: 100, gerente: 90, jefe: 80, gestor: 80, supervisor: 60,
  tecnico: 10, hd: 10, noc: 10, bo: 10, asistente: 10,
};

export const ROL_LABELS: Record<string, string> = {
  admin: 'Administrador del sistema',
  director: 'Director',
  gerente: 'Gerente',
  jefe: 'Jefe',
  supervisor: 'Supervisor',
  gestor: 'Gestor',
  tecnico: 'Técnico',
  hd: 'Help Desk',
  noc: 'NOC',
  bo: 'Back Office',
  asistente: 'Asistente',
};

/** Catalogo respaldo con los roles de siempre. */
export function catalogoDeRespaldo(): RolCatalogo[] {
  return Object.keys(TIPO_POR_CODIGO)
    .map(codigo => ({ codigo, nombre: ROL_LABELS[codigo] ?? codigo, nivel: NIVEL_POR_CODIGO[codigo] ?? 0,
      tipoAcceso: TIPO_POR_CODIGO[codigo], activo: true }))
    .sort((a, b) => b.nivel - a.nivel);
}

let catalogo: Map<string, RolCatalogo> | null = null;

/** Registra el catalogo de roles que manda el backend (lo llama RolesCatalogoService). */
export function registrarCatalogo(roles: RolCatalogo[]) {
  catalogo = new Map(roles.map(r => [r.codigo.toLowerCase(), r]));
}

/** Roles conocidos, del mayor al menor nivel (catalogo o respaldo). */
export function rolesCatalogo(): RolCatalogo[] {
  return catalogo ? [...catalogo.values()].sort((a, b) => b.nivel - a.nivel) : catalogoDeRespaldo();
}

/** Tipo de acceso de un codigo de rol; null para admin o sin rol. Un rol desconocido es Personal. */
export function tipoDe(rol?: string | null): TipoAcceso | null {
  const r = (rol || '').toLowerCase();
  if (!r || r === ROLES.ADMIN) return null;
  return catalogo?.get(r)?.tipoAcceso ?? TIPO_POR_CODIGO[r] ?? 'PERSONAL';
}

export function nivelDe(rol?: string | null): number {
  const r = (rol || '').toLowerCase();
  return catalogo?.get(r)?.nivel ?? NIVEL_POR_CODIGO[r] ?? 0;
}

export function rolLabel(rol?: string | null): string {
  if (!rol) return 'Sin rol';
  const r = rol.toLowerCase();
  return catalogo?.get(r)?.nombre ?? ROL_LABELS[r] ?? rol;
}

export function tipoEsGestion(t?: string | null): boolean {
  return t === 'SUPERVISION' || t === 'JEFATURA' || t === 'GERENCIA';
}

export function tipoEsJefatura(t?: string | null): boolean {
  return t === 'JEFATURA' || t === 'GERENCIA';
}

/** Ven a toda la empresa. */
export function esGerencia(rol?: string | null): boolean {
  return tipoDe(rol) === 'GERENCIA';
}

/** Administran accesos dentro de su linea. */
export function esJefatura(rol?: string | null): boolean {
  return tipoEsJefatura(tipoDe(rol));
}

/** Tienen personal a cargo: gestionan horarios, eventos y empleados. */
export function esGestion(rol?: string | null): boolean {
  return tipoEsGestion(tipoDe(rol));
}

/** Codigos de todo el personal (todos los roles menos admin). */
export function rolesPersonal(): string[] {
  return rolesCatalogo().map(r => r.codigo);
}

/** Clase de insignia por tipo de acceso. */
export function rolBadge(rol?: string | null): string {
  const r = (rol || '').toLowerCase();
  if (r === ROLES.ADMIN) return 'badge-gray';
  const t = tipoDe(r);
  if (t === 'GERENCIA' || t === 'JEFATURA') return 'badge-vino';
  if (t === 'SUPERVISION') return 'badge-oro';
  return 'badge-blue';
}
