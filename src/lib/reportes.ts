import { lunesDe, rangoSemana, sumarDias, type MetricaFila } from './dominio.ts';
import type { DatosCumplimiento, FilaCumplimiento } from './imagen.ts';
import type { FiltroId } from '../components/FiltroEstado.tsx';

export const normalizarTxt = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Primer lunes completo del miembro (su ingreso, o el lunes siguiente si entró a mitad de semana). */
export function primeraSemanaCompleta(ingreso: string): string {
  const lunes = lunesDe(new Date(ingreso + 'T12:00:00'));
  return lunes === ingreso ? lunes : sumarDias(lunes, 7);
}

export function cuentasPorEstado(filas: MetricaFila[]): Record<FiltroId, number> {
  const c = { todos: filas.length, cumplio: 0, no_cumple: 0, critico: 0, nuevo_ingreso: 0 };
  for (const f of filas) c[f.estado]++;
  return c;
}

export function filtrarFilas<T extends { nombre: string; estado: MetricaFila['estado'] }>(filas: T[], filtro: FiltroId, q: string): T[] {
  const n = normalizarTxt(q);
  return filas.filter((f) => (filtro === 'todos' || f.estado === filtro) && normalizarTxt(f.nombre).includes(n));
}

export const ordenarPorAportes = (filas: MetricaFila[]) => [...filas].sort((a, b) => b.aportes - a.aportes || a.nombre.localeCompare(b.nombre, 'es'));

export function datosCumplimiento(grupo: string, semana: string, todas: MetricaFila[], mostradas: MetricaFila[], ingresos: Map<string, string>, nombreFiltro?: string): DatosCumplimiento {
  const fila = (f: MetricaFila): FilaCumplimiento => {
    const ing = ingresos.get(f.persona_id);
    return {
      nombre: f.nombre, primeraSemana: f.estado === 'nuevo_ingreso' || (!!ing && primeraSemanaCompleta(ing) === semana),
      aportes: f.aportes, pas: f.aporte_pasajeros, exp: f.aporte_expresos, enc: f.aporte_encomiendas, historico: !!f.es_historico,
      tomado: f.tomado, neto: f.neto, cuota: f.cuota, balance: f.balance, estado: f.estado, motivo: f.motivo,
    };
  };
  const c = cuentasPorEstado(todas);
  return {
    grupo, rango: rangoSemana(semana), meta: todas[0]?.meta ?? 10, filas: ordenarPorAportes(mostradas).map(fila),
    kpi: { cumplieron: c.cumplio, noCumplen: c.no_cumple, criticos: c.critico, nuevos: c.nuevo_ingreso, aportes: todas.reduce((s, f) => s + f.aportes, 0) },
    filtro: nombreFiltro,
  };
}
