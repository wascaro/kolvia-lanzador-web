import { lunesDe, sumarDias } from './dominio.ts';
import type { PuntoSerie } from './evolucion.ts';

export interface MiembroBase { persona_id: string; nombre: string; fecha_ingreso: string }
export interface Celda { semana: string; aportes: number | null; incompleta: boolean }
export type EstadoPromedio = 'cumple' | 'no_cumple' | 'critico' | 'nuevo';
export interface FilaPromedio {
  persona_id: string; nombre: string; celdas: Celda[];
  total: number; evaluadas: number; promedio: number | null; cumplidas: number;
  estado: EstadoPromedio; ingreso: string | null; // fecha de ingreso si alguna semana quedó incompleta
}
export interface Promedio { semanas: string[]; filas: FilaPromedio[]; cumple: number; noCumple: number; critico: number }

/** Quita tildes y mayúsculas para buscar por nombre. */
export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Promedio de aportes en las últimas `n` semanas cerradas (regla de la skill conteo-lobos):
 *  - antes de su ingreso la persona no cuenta («—»);
 *  - la semana en que ingresó a mitad de semana se muestra pero no entra en el promedio (incompleta);
 *  - promedio = total ÷ semanas evaluadas; Cumple ≥ meta, No cumple ≥ 70 % de la meta, Crítico por debajo.
 */
export function promedioSemanas(miembros: MiembroBase[], puntos: PuntoSerie[], meta: number, hoy: Date = new Date(), n = 5): Promedio {
  const actual = lunesDe(hoy);
  const semanas = Array.from({ length: n }, (_, i) => sumarDias(actual, -7 * (n - i)));
  const valor = new Map(puntos.map((p) => [`${p.persona_id}|${p.semana}`, p.aportes]));
  const filas: FilaPromedio[] = miembros.map((m) => {
    const celdas: Celda[] = semanas.map((semana) => {
      if (m.fecha_ingreso > sumarDias(semana, 6)) return { semana, aportes: null, incompleta: false };
      return { semana, aportes: valor.get(`${m.persona_id}|${semana}`) ?? 0, incompleta: m.fecha_ingreso > semana };
    });
    const ev = celdas.filter((c) => c.aportes !== null && !c.incompleta);
    const total = ev.reduce((t, c) => t + (c.aportes ?? 0), 0);
    const promedio = ev.length ? total / ev.length : null;
    const estado: EstadoPromedio = promedio === null ? 'nuevo' : promedio >= meta ? 'cumple' : promedio >= meta * 0.7 ? 'no_cumple' : 'critico';
    return {
      persona_id: m.persona_id, nombre: m.nombre, celdas, total, evaluadas: ev.length, promedio,
      cumplidas: ev.filter((c) => (c.aportes ?? 0) >= meta).length, estado,
      ingreso: celdas.some((c) => c.incompleta) ? m.fecha_ingreso : null,
    };
  });
  filas.sort((a, b) => (b.promedio ?? -1) - (a.promedio ?? -1) || a.nombre.localeCompare(b.nombre, 'es'));
  const cuenta = (e: EstadoPromedio) => filas.filter((f) => f.estado === e).length;
  return { semanas, filas, cumple: cuenta('cumple'), noCumple: cuenta('no_cumple'), critico: cuenta('critico') };
}
