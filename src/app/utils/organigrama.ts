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

export interface IconoOrganigrama { icono: string; nombre: string; claves: string; }

/** Íconos que se pueden elegir para un departamento, por categoría; "claves" son las palabras del buscador. */
export const CATEGORIAS_ICONOS: { categoria: string; iconos: IconoOrganigrama[] }[] = [
  { categoria: 'Tecnología', iconos: [
    { icono: 'bi-laptop', nombre: 'Laptop', claves: 'laptop computadora portátil' },
    { icono: 'bi-pc-display', nombre: 'Pc', claves: 'pc computadora escritorio' },
    { icono: 'bi-display', nombre: 'Monitor', claves: 'monitor pantalla' },
    { icono: 'bi-cpu', nombre: 'Procesador', claves: 'procesador hardware' },
    { icono: 'bi-motherboard', nombre: 'Placa', claves: 'placa hardware' },
    { icono: 'bi-memory', nombre: 'Memoria', claves: 'memoria ram' },
    { icono: 'bi-device-hdd', nombre: 'Disco', claves: 'disco duro almacenamiento' },
    { icono: 'bi-device-ssd', nombre: 'Ssd', claves: 'ssd disco' },
    { icono: 'bi-printer', nombre: 'Impresora', claves: 'impresora' },
    { icono: 'bi-phone', nombre: 'Celular', claves: 'celular móvil teléfono' },
    { icono: 'bi-tablet', nombre: 'Tablet', claves: 'tablet' },
    { icono: 'bi-keyboard', nombre: 'Teclado', claves: 'teclado' },
    { icono: 'bi-code-slash', nombre: 'Código', claves: 'código desarrollo programación software' },
    { icono: 'bi-terminal', nombre: 'Terminal', claves: 'terminal consola sistemas' },
    { icono: 'bi-window-stack', nombre: 'Aplicaciones', claves: 'aplicaciones software' },
    { icono: 'bi-robot', nombre: 'Robot', claves: 'robot automatización' },
    { icono: 'bi-qr-code', nombre: 'Código', claves: 'código qr' },
    { icono: 'bi-upc-scan', nombre: 'Escáner', claves: 'escáner código de barras inventario' },
  ] },
  { categoria: 'Redes y servidores', iconos: [
    { icono: 'bi-hdd-network', nombre: 'Red', claves: 'red servidor' },
    { icono: 'bi-hdd-rack', nombre: 'Rack', claves: 'rack servidor centro de datos' },
    { icono: 'bi-server', nombre: 'Servidor', claves: 'servidor' },
    { icono: 'bi-router', nombre: 'Router', claves: 'router red' },
    { icono: 'bi-ethernet', nombre: 'Cable', claves: 'cable red ethernet' },
    { icono: 'bi-wifi', nombre: 'Wifi', claves: 'wifi inalámbrico red' },
    { icono: 'bi-broadcast', nombre: 'Antena', claves: 'antena monitoreo noc transmisión' },
    { icono: 'bi-reception-4', nombre: 'Señal', claves: 'señal cobertura' },
    { icono: 'bi-diagram-3', nombre: 'Red', claves: 'red estructura diagrama' },
    { icono: 'bi-cloud', nombre: 'Nube', claves: 'nube cloud' },
    { icono: 'bi-cloud-arrow-up', nombre: 'Nube', claves: 'nube respaldo subir' },
    { icono: 'bi-database', nombre: 'Base', claves: 'base de datos data' },
    { icono: 'bi-activity', nombre: 'Actividad', claves: 'actividad monitoreo' },
    { icono: 'bi-speedometer2', nombre: 'Rendimiento', claves: 'rendimiento velocidad indicadores' },
  ] },
  { categoria: 'Soporte', iconos: [
    { icono: 'bi-tools', nombre: 'Herramientas', claves: 'herramientas soporte técnico mantenimiento' },
    { icono: 'bi-wrench-adjustable', nombre: 'Llave', claves: 'llave reparación mantenimiento' },
    { icono: 'bi-screwdriver', nombre: 'Destornillador', claves: 'destornillador reparación' },
    { icono: 'bi-headset', nombre: 'Auriculares', claves: 'auriculares help desk mesa de ayuda' },
    { icono: 'bi-life-preserver', nombre: 'Ayuda', claves: 'ayuda soporte rescate' },
    { icono: 'bi-question-circle', nombre: 'Preguntas', claves: 'preguntas ayuda' },
    { icono: 'bi-bug', nombre: 'Error', claves: 'error incidencia bug' },
    { icono: 'bi-ticket-perforated', nombre: 'Ticket', claves: 'ticket incidencia' },
    { icono: 'bi-gear', nombre: 'Engranaje', claves: 'engranaje configuración' },
    { icono: 'bi-gear-wide-connected', nombre: 'Procesos', claves: 'procesos engranajes operaciones' },
    { icono: 'bi-lightning-charge', nombre: 'Energía', claves: 'energía eléctrico urgente' },
  ] },
  { categoria: 'Oficina y gestión', iconos: [
    { icono: 'bi-building', nombre: 'Edificio', claves: 'edificio empresa' },
    { icono: 'bi-buildings', nombre: 'Sedes', claves: 'sedes edificios' },
    { icono: 'bi-briefcase', nombre: 'Maletín', claves: 'maletín gestión negocio' },
    { icono: 'bi-folder2-open', nombre: 'Carpeta', claves: 'carpeta archivo back office' },
    { icono: 'bi-archive', nombre: 'Archivo', claves: 'archivo documentos' },
    { icono: 'bi-file-earmark-text', nombre: 'Documento', claves: 'documento' },
    { icono: 'bi-clipboard-data', nombre: 'Reportes', claves: 'reportes informe' },
    { icono: 'bi-clipboard-check', nombre: 'Calidad', claves: 'calidad revisión control' },
    { icono: 'bi-journal-text', nombre: 'Registro', claves: 'registro bitácora' },
    { icono: 'bi-calendar3', nombre: 'Calendario', claves: 'calendario planificación' },
    { icono: 'bi-kanban', nombre: 'Proyectos', claves: 'proyectos tablero kanban' },
    { icono: 'bi-list-check', nombre: 'Tareas', claves: 'tareas lista' },
    { icono: 'bi-pencil-square', nombre: 'Editar', claves: 'editar redacción' },
    { icono: 'bi-book', nombre: 'Biblioteca', claves: 'biblioteca capacitación manual' },
    { icono: 'bi-mortarboard', nombre: 'Capacitación', claves: 'capacitación formación educación' },
  ] },
  { categoria: 'Finanzas y comercial', iconos: [
    { icono: 'bi-cash-coin', nombre: 'Dinero', claves: 'dinero caja finanzas' },
    { icono: 'bi-currency-dollar', nombre: 'Dólar', claves: 'dólar dinero finanzas' },
    { icono: 'bi-wallet2', nombre: 'Billetera', claves: 'billetera pagos tesorería' },
    { icono: 'bi-credit-card', nombre: 'Tarjeta', claves: 'tarjeta pagos' },
    { icono: 'bi-bank', nombre: 'Banco', claves: 'banco finanzas' },
    { icono: 'bi-calculator', nombre: 'Calculadora', claves: 'calculadora contabilidad' },
    { icono: 'bi-receipt', nombre: 'Recibo', claves: 'recibo facturación' },
    { icono: 'bi-graph-up', nombre: 'Gráfico', claves: 'gráfico ventas crecimiento' },
    { icono: 'bi-bar-chart', nombre: 'Estadísticas', claves: 'estadísticas análisis' },
    { icono: 'bi-pie-chart', nombre: 'Análisis', claves: 'análisis distribución' },
    { icono: 'bi-percent', nombre: 'Descuentos', claves: 'descuentos porcentaje' },
    { icono: 'bi-cart', nombre: 'Carrito', claves: 'carrito ventas compras' },
    { icono: 'bi-bag', nombre: 'Bolsa', claves: 'bolsa compras tienda' },
    { icono: 'bi-shop', nombre: 'Tienda', claves: 'tienda local comercial' },
    { icono: 'bi-tag', nombre: 'Precio', claves: 'precio etiqueta' },
    { icono: 'bi-megaphone', nombre: 'Marketing', claves: 'marketing publicidad anuncios' },
  ] },
  { categoria: 'Logística y almacén', iconos: [
    { icono: 'bi-box-seam', nombre: 'Caja', claves: 'caja almacén inventario paquete' },
    { icono: 'bi-boxes', nombre: 'Cajas', claves: 'cajas almacén stock' },
    { icono: 'bi-truck', nombre: 'Camión', claves: 'camión transporte despacho' },
    { icono: 'bi-truck-front', nombre: 'Vehículo', claves: 'vehículo flota transporte' },
    { icono: 'bi-car-front', nombre: 'Auto', claves: 'auto vehículo movilidad' },
    { icono: 'bi-airplane', nombre: 'Avión', claves: 'avión viajes' },
    { icono: 'bi-geo-alt', nombre: 'Ubicación', claves: 'ubicación sede mapa' },
    { icono: 'bi-map', nombre: 'Mapa', claves: 'mapa rutas' },
    { icono: 'bi-signpost-2', nombre: 'Dirección', claves: 'dirección rutas' },
    { icono: 'bi-basket', nombre: 'Canasta', claves: 'canasta productos' },
    { icono: 'bi-recycle', nombre: 'Reciclaje', claves: 'reciclaje medio ambiente' },
    { icono: 'bi-house-door', nombre: 'Casa', claves: 'casa local' },
    { icono: 'bi-door-open', nombre: 'Acceso', claves: 'acceso recepción' },
  ] },
  { categoria: 'Personas', iconos: [
    { icono: 'bi-people', nombre: 'Personas', claves: 'personas equipo recursos humanos' },
    { icono: 'bi-person-badge', nombre: 'Fotocheck', claves: 'fotocheck identificación personal' },
    { icono: 'bi-person-workspace', nombre: 'Puesto', claves: 'puesto trabajo oficina' },
    { icono: 'bi-person-gear', nombre: 'Administración', claves: 'administración personal' },
    { icono: 'bi-person-check', nombre: 'Selección', claves: 'selección aprobación personal' },
    { icono: 'bi-person-vcard', nombre: 'Ficha', claves: 'ficha datos personal' },
    { icono: 'bi-diagram-2', nombre: 'Organización', claves: 'organización jerarquía' },
    { icono: 'bi-heart-pulse', nombre: 'Salud', claves: 'salud bienestar médico' },
    { icono: 'bi-hospital', nombre: 'Salud', claves: 'salud clínica' },
    { icono: 'bi-emoji-smile', nombre: 'Clima', claves: 'clima laboral atención' },
    { icono: 'bi-award', nombre: 'Premio', claves: 'premio reconocimiento calidad' },
    { icono: 'bi-trophy', nombre: 'Trofeo', claves: 'trofeo logros' },
    { icono: 'bi-hand-thumbs-up', nombre: 'Satisfacción', claves: 'satisfacción atención' },
  ] },
  { categoria: 'Seguridad', iconos: [
    { icono: 'bi-shield-check', nombre: 'Seguridad', claves: 'seguridad protección' },
    { icono: 'bi-shield-lock', nombre: 'Ciberseguridad', claves: 'ciberseguridad seguridad informática' },
    { icono: 'bi-lock', nombre: 'Candado', claves: 'candado acceso' },
    { icono: 'bi-key', nombre: 'Llave', claves: 'llave accesos' },
    { icono: 'bi-fingerprint', nombre: 'Huella', claves: 'huella biometría' },
    { icono: 'bi-camera-video', nombre: 'Cámara', claves: 'cámara vigilancia cctv' },
    { icono: 'bi-eye', nombre: 'Vigilancia', claves: 'vigilancia auditoría' },
    { icono: 'bi-exclamation-triangle', nombre: 'Riesgos', claves: 'riesgos alertas' },
    { icono: 'bi-fire', nombre: 'Incendios', claves: 'incendios emergencia' },
    { icono: 'bi-cone-striped', nombre: 'Obras', claves: 'obras seguridad industrial' },
  ] },
  { categoria: 'Comunicación', iconos: [
    { icono: 'bi-telephone', nombre: 'Teléfono', claves: 'teléfono llamadas' },
    { icono: 'bi-chat-dots', nombre: 'Chat', claves: 'chat mensajes' },
    { icono: 'bi-envelope', nombre: 'Correo', claves: 'correo email' },
    { icono: 'bi-bell', nombre: 'Avisos', claves: 'avisos notificaciones' },
    { icono: 'bi-broadcast-pin', nombre: 'Emisión', claves: 'emisión radio' },
    { icono: 'bi-mic', nombre: 'Micrófono', claves: 'micrófono prensa' },
    { icono: 'bi-camera', nombre: 'Fotografía', claves: 'fotografía cámara' },
    { icono: 'bi-globe', nombre: 'Web', claves: 'web internet global' },
    { icono: 'bi-translate', nombre: 'Idiomas', claves: 'idiomas traducción' },
    { icono: 'bi-newspaper', nombre: 'Noticias', claves: 'noticias comunicaciones' },
  ] },
];

export const ICONOS_ORGANIGRAMA: IconoOrganigrama[] = CATEGORIAS_ICONOS.flatMap(c => c.iconos);

/** Lee un color escrito a mano (#abc, abc, #aabbcc o aabbcc) y lo devuelve como #aabbcc; null si no es válido. */
export function leerHex(texto: string | null | undefined): string | null {
  const t = (texto || '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(t)) return '#' + t;
  if (/^[0-9a-f]{3}$/.test(t)) return '#' + t.split('').map(c => c + c).join('');
  return null;
}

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
