import { lunesDe, sumarDias } from './dominio.ts';
import { estadoSemana } from './estados.ts';
import type { PuntoSerie } from './evolucion.ts';
import type { MiembroBase } from './promedio.ts';

export interface SemanaGlobal {
  semana: string; aportes: number; tomado: number;
  cumplio: number; no_cumple: number; critico: number; nuevo: number;
  pctCumplio: number | null; // cumplieron / evaluados
}
export interface FilaMatriz { persona_id: string; nombre: string; celdas: (number | null)[]; incompletas: boolean[]; promedio: number | null }
export interface Panorama { semanas: SemanaGlobal[]; matriz: FilaMatriz[]; total: number; promedioSemanal: number; mejor: SemanaGlobal | null }

/** Todas las semanas cerradas desde la primera con datos (de la app o del histórico) hasta la última cerrada. */
export function panoramaGrupo(miembros: MiembroBase[], puntos: PuntoSerie[], meta: number, hoy: Date = new Date()): Panorama {
  const actual = lunesDe(hoy);
  const ultima = sumarDias(actual, -7);
  const conDatos = puntos.map((p) => p.semana);
  const ingresos = miembros.map((m) => lunesDe(new Date(m.fecha_ingreso + 'T12:00:00')));
  const primera = [...conDatos, ...ingresos].filter((s) => s <= ultima).sort()[0];
  if (!primera) return { semanas: [], matriz: [], total: 0, promedioSemanal: 0, mejor: null };
  const valor = new Map(puntos.map((p) => [`${p.persona_id}|${p.semana}`, p]));
  const claves: string[] = [];
  for (let s = primera; s <= ultima; s = sumarDias(s, 7)) claves.push(s);

  const semanas: SemanaGlobal[] = claves.map((semana) => {
    const g: SemanaGlobal = { semana, aportes: 0, tomado: 0, cumplio: 0, no_cumple: 0, critico: 0, nuevo: 0, pctCumplio: null };
    for (const m of miembros) {
      const p = valor.get(`${m.persona_id}|${semana}`);
      const ap = p?.aportes ?? 0, tm = p?.tomado ?? 0;
      g.aportes += ap; g.tomado += tm; // lo registrado cuenta aunque sea anterior al ingreso
      if (m.fecha_ingreso > sumarDias(semana, 6)) continue;
      if (m.fecha_ingreso > semana) g.nuevo++;
      else g[estadoSemana(ap, tm, meta)]++;
    }
    const ev = g.cumplio + g.no_cumple + g.critico;
    g.pctCumplio = ev ? g.cumplio / ev : null;
    return g;
  });

  const matriz: FilaMatriz[] = miembros.map((m) => {
    const celdas = claves.map((s) => (m.fecha_ingreso > sumarDias(s, 6) ? null : valor.get(`${m.persona_id}|${s}`)?.aportes ?? 0));
    const incompletas = claves.map((s) => m.fecha_ingreso > s && m.fecha_ingreso <= sumarDias(s, 6));
    const ev = celdas.filter((c, i) => c !== null && !incompletas[i]) as number[];
    return { persona_id: m.persona_id, nombre: m.nombre, celdas, incompletas, promedio: ev.length ? ev.reduce((a, b) => a + b, 0) / ev.length : null };
  });
  const ult = claves.length - 1;
  matriz.sort((a, b) => (b.celdas[ult] ?? -1) - (a.celdas[ult] ?? -1) || a.nombre.localeCompare(b.nombre, 'es'));

  const total = semanas.reduce((t, s) => t + s.aportes, 0);
  const mejor = semanas.reduce<SemanaGlobal | null>((m, s) => (!m || s.aportes > m.aportes ? s : m), null);
  return { semanas, matriz, total, promedioSemanal: semanas.length ? total / semanas.length : 0, mejor };
}
