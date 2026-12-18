/** Cómo se dibuja un departamento en el organigrama (lo configura el administrador en Departamentos). */
export interface EstiloOrganigrama {
  id?: number;
  organigramaFila?: 'PRINCIPAL' | 'SECUNDARIA' | string | null;
  organigramaOrden?: number | null;
  organigramaColor?: string | null;
  organigramaIcono?: string | null;
}

/** Colores sugeridos para las tarjetas (también se puede elegir cualquier otro). */
export const COLORES_ORGANIGRAMA = [
  '#9b1437', '#2563eb', '#0f766e', '#b45309', '#7e22ce',
  '#be185d', '#0369a1', '#15803d', '#c2410c', '#4338ca', '#78716c',
];

/** Íconos que se pueden elegir para un departamento. */
export const ICONOS_ORGANIGRAMA: { icono: string; nombre: string }[] = [
  { icono: 'bi-building', nombre: 'Edificio' },
  { icono: 'bi-tools', nombre: 'Herramientas' },
  { icono: 'bi-headset', nombre: 'Auriculares' },
  { icono: 'bi-broadcast', nombre: 'Antena' },
  { icono: 'bi-folder2-open', nombre: 'Carpeta' },
  { icono: 'bi-box-seam', nombre: 'Caja' },
  { icono: 'bi-database', nombre: 'Base de datos' },
  { icono: 'bi-hdd-network', nombre: 'Red' },
  { icono: 'bi-laptop', nombre: 'Laptop' },
  { icono: 'bi-cpu', nombre: 'Procesador' },
  { icono: 'bi-shield-check', nombre: 'Seguridad' },
  { icono: 'bi-people', nombre: 'Personas' },
  { icono: 'bi-briefcase', nombre: 'Maletín' },
  { icono: 'bi-clipboard-data', nombre: 'Reportes' },
  { icono: 'bi-graph-up', nombre: 'Gráfico' },
  { icono: 'bi-telephone', nombre: 'Teléfono' },
  { icono: 'bi-cart', nombre: 'Carrito' },
  { icono: 'bi-truck', nombre: 'Camión' },
  { icono: 'bi-gear', nombre: 'Engranaje' },
];

/** Color de la tarjeta: el elegido o, si no hay, uno fijo de la paleta según el departamento. */
export function colorOrganigrama(d?: EstiloOrganigrama | null): string {
  if (d?.organigramaColor) return d.organigramaColor;
  const i = d?.id != null ? d.id % (COLORES_ORGANIGRAMA.length - 1) : COLORES_ORGANIGRAMA.length - 1;
  return COLORES_ORGANIGRAMA[i];
}

export function iconoOrganigrama(d?: EstiloOrganigrama | null): string {
  return d?.organigramaIcono || 'bi-building';
}

export function esFilaPrincipal(d?: EstiloOrganigrama | null): boolean {
  return d?.organigramaFila === 'PRINCIPAL';
}
