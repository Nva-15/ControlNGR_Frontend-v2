import { Component, OnInit, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EmpleadosService } from '../../services/empleados';
import { EmpleadoResponse } from '../../interfaces/empleado';
import { AvatarComponent } from '../shared/avatar/avatar.component';
import { ModalComponent } from '../shared/modal/modal.component';
import { nivelDe, rolBadge, rolLabel, rolesCatalogo, tipoDe } from '../../utils/roles';
import { RolesCatalogoService } from '../../services/roles-catalogo';
import { normalizar } from '../../utils/filtros';
import { fotoUrl } from '../../utils/format';
import { ApiConfigService } from '../../services/api-config.service';
import { DepartamentoLista } from '../../services/empleados';
import { colorOrganigrama, esFilaPrincipal, iconoOrganigrama } from '../../utils/organigrama';
import { forkJoin } from 'rxjs';

const NEUTRO = '#78716c';

/** Líderes técnicos primero, luego por nombre. */
function porLiderazgo(a: EmpleadoResponse, b: EmpleadoResponse): number {
  const lt = (e: EmpleadoResponse) => /\(lt\)|lider tecnico/.test(normalizar(e.cargo)) ? 0 : 1;
  return lt(a) - lt(b) || a.nombre.localeCompare(b.nombre);
}

interface Nivel {
  titulo: string;
  personas: EmpleadoResponse[];
}

interface Equipo {
  departamento: string;
  principal: boolean;
  orden: number;
  titulo: string;
  color: string;
  icono: string;
  etiquetaLideres: string;
  lideres: EmpleadoResponse[];
  personas: EmpleadoResponse[];
}

interface Cumple {
  emp: EmpleadoResponse;
  fecha: Date;
  esHoy: boolean;
}

/**
 * Organigrama: dirección, gerencia y jefatura en una franja; debajo cada equipo con su supervisión
 * (o gestión) y su personal. Incluye buscador, vista de lista y cumpleaños de la semana.
 */
@Component({
  selector: 'app-organigrama',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet, AvatarComponent, ModalComponent],
  templateUrl: './organigrama.html'
})
export class OrganigramaComponent implements OnInit {
  private empService = inject(EmpleadosService);
  private api = inject(ApiConfigService);
  private catalogo = inject(RolesCatalogoService);

  cargando = true;
  niveles: Nivel[] = [];
  equipos: Equipo[] = [];
  cumpleanos: Cumple[] = [];
  seleccionado: EmpleadoResponse | null = null;
  /** Foto de la ficha vista en grande (su tamaño real, hasta 400 px). */
  fotoAmpliada: string | null = null;

  vista: 'arbol' | 'lista' = 'arbol';
  busqueda = '';
  totalPersonas = 0;
  totalSupervisores = 0;

  ngOnInit() {
    // Un departamento desactivado no se dibuja: los demás ocupan su lugar
    forkJoin({ empleados: this.empService.getEmpleados(), departamentos: this.empService.departamentos(), roles: this.catalogo.cargar() }).subscribe({
      next: ({ empleados: data, departamentos }) => {
        const activos = data.filter(e => e.activo !== false && e.departamentoActivo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre));
        this.construir(activos, departamentos);
        this.calcularCumpleanos(activos);
        this.cargando = false;
      },
      error: () => this.cargando = false
    });
  }

  private construir(empleados: EmpleadoResponse[], departamentos: DepartamentoLista[]) {
    // Los niveles salen del tipo de acceso de cada rol (Panel maestro), no de su nombre
    const tipo = (e: EmpleadoResponse) => tipoDe(e.rol);
    const esAlta = (e: EmpleadoResponse) => tipo(e) === 'GERENCIA' || tipo(e) === 'JEFATURA';
    const nivelDireccion = Math.max(0, ...rolesCatalogo().filter(r => r.tipoAcceso === 'GERENCIA').map(r => r.nivel));
    const deptoDe = (e: EmpleadoResponse) => e.departamentoNombre || 'Sin departamento';
    const deptosEquipo = new Set(empleados.filter(e => !esAlta(e)).map(deptoDe));
    // El departamento de la dirección y la gerencia es la cabecera del área, no un equipo
    const deptosDireccion = new Set(empleados.filter(e => tipo(e) === 'GERENCIA').map(deptoDe));
    const almacen = [...deptosEquipo].find(d => normalizar(d).includes('almacen'));

    // Gestores y jefaturas que dirigen un equipo se muestran dentro de él, como "Gestión"
    const equipoQueGestiona = (e: EmpleadoResponse): string | null => {
      if (tipo(e) !== 'JEFATURA') return null;
      if (almacen && normalizar(e.cargo).includes('almacen')) return almacen;
      // Encabeza el equipo de su departamento, salvo el de la dirección (ahí va en la franja Jefatura)
      return deptosDireccion.has(deptoDe(e)) ? null : deptoDe(e);
    };

    const de = (f: (e: EmpleadoResponse) => boolean) => empleados.filter(e => f(e) && !equipoQueGestiona(e));
    const esDireccion = (e: EmpleadoResponse) => tipo(e) === 'GERENCIA' && nivelDe(e.rol) >= nivelDireccion;
    this.niveles = [
      { titulo: 'Dirección', personas: de(esDireccion) },
      { titulo: 'Gerencia', personas: de(e => tipo(e) === 'GERENCIA' && !esDireccion(e)) },
      { titulo: 'Jefatura', personas: de(e => tipo(e) === 'JEFATURA') },
    ].filter(n => n.personas.length);

    const enFranja = new Set(this.niveles.flatMap(n => n.personas.map(p => p.id)));
    const grupos = new Map<string, { lideres: EmpleadoResponse[]; personas: EmpleadoResponse[]; gestion: boolean; supervision: boolean }>();
    const grupo = (d: string) => {
      if (!grupos.has(d)) grupos.set(d, { lideres: [], personas: [], gestion: false, supervision: false });
      return grupos.get(d)!;
    };
    for (const e of empleados) {
      if (enFranja.has(e.id)) continue;
      const gestiona = equipoQueGestiona(e);
      if (gestiona) {
        const g = grupo(gestiona);
        g.lideres.push(e);
        g.gestion = true;
      } else if (tipo(e) === 'SUPERVISION') {
        const g = grupo(deptoDe(e));
        g.lideres.push(e);
        g.supervision = true;
      } else {
        grupo(deptoDe(e)).personas.push(e);
      }
    }

    const porNombre = new Map(departamentos.map(d => [d.nombre, d]));
    this.equipos = [...grupos.entries()]
      .map(([departamento, g]) => {
        const d = porNombre.get(departamento);
        return {
          departamento,
          principal: esFilaPrincipal(d),
          orden: d?.organigramaOrden ?? Number.MAX_SAFE_INTEGER,
          titulo: departamento,
          color: d ? colorOrganigrama(d) : NEUTRO,
          icono: iconoOrganigrama(d),
          etiquetaLideres: g.gestion && g.supervision ? 'Supervisión y gestión' : g.gestion ? 'Gestión' : 'Supervisión',
          lideres: g.lideres.sort((a, b) => a.nombre.localeCompare(b.nombre)),
          personas: g.personas.sort(porLiderazgo),
        };
      })
      .sort((a, b) => Number(b.principal) - Number(a.principal) || a.orden - b.orden
        || a.departamento.localeCompare(b.departamento));

    this.totalPersonas = empleados.length;
    this.totalSupervisores = empleados.filter(e => tipo(e) === 'SUPERVISION').length;
  }

  // ---------- Búsqueda y vistas ----------

  private coincide(e: EmpleadoResponse): boolean {
    const q = normalizar(this.busqueda.trim());
    return !q || normalizar(e.nombre).includes(q) || normalizar(e.cargo).includes(q);
  }

  get nivelesVisibles(): Nivel[] {
    return this.niveles
      .map(n => ({ ...n, personas: n.personas.filter(p => this.coincide(p)) }))
      .filter(n => n.personas.length);
  }

  get equiposVisibles(): Equipo[] {
    return this.equipos
      .map(eq => ({ ...eq, lideres: eq.lideres.filter(p => this.coincide(p)), personas: eq.personas.filter(p => this.coincide(p)) }))
      .filter(eq => eq.lideres.length || eq.personas.length);
  }

  /** Fila principal (bajo la jefatura) y secundaria, según lo configurado en Departamentos. */
  get filaPrincipal(): Equipo[] {
    return this.equiposVisibles.filter(eq => eq.principal);
  }

  get filaSecundaria(): Equipo[] {
    return this.equiposVisibles.filter(eq => !eq.principal);
  }

  /** Columnas de la fila principal: tantas como equipos, hasta 3, para que no queden huecos. */
  get columnasPrincipal(): string {
    const n = this.filaPrincipal.length;
    return n >= 3 ? 'md:grid-cols-2 xl:grid-cols-3' : n === 2 ? 'md:grid-cols-2' : '';
  }

  /** Bajadas desde la jefatura hasta cada equipo de la fila principal (cuando caben en una sola fila). */
  get bajadas(): number[] {
    const n = this.filaPrincipal.length;
    return n === 2 || n === 3 ? Array.from({ length: n }, (_, i) => i) : [];
  }

  /** Vista de lista: todos, en el orden del organigrama. */
  get lista(): { p: EmpleadoResponse; equipo: string; color: string }[] {
    const franja = this.nivelesVisibles.flatMap(n => n.personas.map(p => ({ p, equipo: n.titulo, color: NEUTRO })));
    const equipos = this.equiposVisibles.flatMap(eq =>
      [...eq.lideres, ...eq.personas].map(p => ({ p, equipo: eq.titulo, color: eq.color })));
    return [...franja, ...equipos];
  }

  get sinResultados(): boolean {
    return !this.nivelesVisibles.length && !this.equiposVisibles.length;
  }

  rolClase(r: string): string { return rolBadge(r); }
  rolTexto(r: string): string { return rolLabel(r); }

  // ---------- Ficha del colaborador ----------

  /** Foto grande en la ficha: 180 px en computadora, 150 px en celular. */
  get tamanoFoto(): number {
    return window.matchMedia('(min-width: 40rem)').matches ? 180 : 150;
  }

  fotoDe(p: EmpleadoResponse): string | null {
    return fotoUrl(this.api.baseUrl, p.foto);
  }

  /** Equipo (o nivel de liderazgo) de la persona, con su color, para la ficha. */
  equipoDe(p: EmpleadoResponse): { titulo: string; color: string } | null {
    const eq = this.equipos.find(e => e.lideres.some(x => x.id === p.id) || e.personas.some(x => x.id === p.id));
    if (eq) return { titulo: eq.titulo, color: eq.color };
    const nivel = this.niveles.find(n => n.personas.some(x => x.id === p.id));
    return nivel ? { titulo: nivel.titulo, color: NEUTRO } : null;
  }

  /** Esc o clic fuera: primero se cierra la foto ampliada, luego la ficha. */
  cerrarFicha() {
    if (this.fotoAmpliada) {
      this.fotoAmpliada = null;
      return;
    }
    this.seleccionado = null;
  }

  // ---------- Cumpleaños ----------

  private calcularCumpleanos(empleados: EmpleadoResponse[]) {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const limite = new Date(hoy);
    limite.setDate(hoy.getDate() + 7);
    this.cumpleanos = empleados
      .filter(e => e.cumpleanos)
      .map(e => {
        const [, m, d] = e.cumpleanos!.substring(0, 10).split('-').map(Number);
        let fecha = new Date(hoy.getFullYear(), m - 1, d);
        if (fecha < hoy) fecha = new Date(hoy.getFullYear() + 1, m - 1, d);
        return { emp: e, fecha, esHoy: fecha.getTime() === hoy.getTime() };
      })
      .filter(c => c.fecha <= limite)
      .sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  }

  fechaCumple(c: Cumple): string {
    return c.esHoy ? '¡Hoy!' : c.fecha.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric' });
  }

  antiguedad(ingreso?: string): string {
    if (!ingreso) return '—';
    const [y, m, d] = ingreso.substring(0, 10).split('-').map(Number);
    const inicio = new Date(y, m - 1, d);
    const hoy = new Date();
    let anios = hoy.getFullYear() - inicio.getFullYear();
    let meses = hoy.getMonth() - inicio.getMonth();
    if (hoy.getDate() < inicio.getDate()) meses--;
    if (meses < 0) { anios--; meses += 12; }
    const partes = [];
    if (anios > 0) partes.push(`${anios} año${anios !== 1 ? 's' : ''}`);
    if (meses > 0) partes.push(`${meses} mes${meses !== 1 ? 'es' : ''}`);
    return partes.join(' y ') || 'Menos de un mes';
  }

  fechaLarga(iso?: string): string {
    if (!iso) return '—';
    const [y, m, d] = iso.substring(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' });
  }
}
