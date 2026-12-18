export interface NotificacionResumen {
  solicitudesPendientes: number;
  solicitudesAprobadas: number;
  solicitudesRechazadas: number;
  eventosSinResponder: number;
  /** Alertas de asistencia nuevas de su equipo (jefaturas). */
  alertasAsistencia?: number;
  /** El panel habilitó "Mi récord" y la persona marca asistencia: muestra "Mi asistencia" en el menú. */
  miRecordHabilitado?: boolean;
  /** Avisos del sistema sin leer (compensación reservada, aprobada, rechazada...). */
  avisosNuevos?: number;
  totalNotificaciones: number;
}

/** Aviso dentro del sistema para el colaborador. */
export interface AvisoEmpleado {
  id: number;
  solicitudId?: number | null;
  titulo: string;
  mensaje: string;
  creadoEn: string;
  leido: boolean;
}
