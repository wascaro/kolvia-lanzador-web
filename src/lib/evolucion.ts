import { lunesDe, sumarDias } from './dominio.ts';

export interface PuntoSerie { persona_id: string; nombre: string; semana: string; aportes: number; tomado: number }
export interface Semana { semana: string; aportes: number; tomado: number; enCurso: boolean }

/** Eje continuo de semanas (lunes) desde la primera con datos hasta la última CERRADA; la semana en curso no se muestra y las semanas sin registro cuentan 0. */
export function semanasDe(puntos: PuntoSerie[], hoy: Date = new Date(), max = 12): Semana[] {
  const actual = lunesDe(hoy);
  if (puntos.length === 0) return [];
  const porSemana = new Map(puntos.map((p) => [p.semana, p]));
  let primera = puntos.reduce((m, p) => (p.semana < m ? p.semana : m), actual);
  const tope = sumarDias(actual, -7 * max);
  if (primera < tope) primera = tope;
  const out: Semana[] = [];
  for (let s = primera; s < actual; s = sumarDias(s, 7)) {
    const p = porSemana.get(s);
    out.push({ semana: s, aportes: p?.aportes ?? 0, tomado: p?.tomado ?? 0, enCurso: false });
  }
  return out;
}

export interface Resumen {
  promedio: number;        // aportes por semana, semanas cerradas
  cumplidas: number;       // semanas cerradas con aportes >= meta
  cerradas: number;
  racha: number;           // semanas seguidas cumpliendo, hasta la última cerrada
  ultima: number | null;   // aportes de la última semana cerrada
  cambio: number | null;   // última cerrada menos la anterior
  tendencia: 'sube' | 'baja' | 'estable' | null;
  balance: number | null;  // lanzado / tomado en semanas cerradas (null si no tomó nada)
}

export function resumir(semanas: Semana[], meta: number): Resumen {
  const c = semanas.filter((s) => !s.enCurso);
  const n = c.length;
  const suma = c.reduce((t, s) => t + s.aportes, 0);
  const tom = c.reduce((t, s) => t + s.tomado, 0);
  let racha = 0;
  for (let i = n - 1; i >= 0 && c[i].aportes >= meta; i--) racha++;
  const ultima = n ? c[n - 1].aportes : null;
  const cambio = n >= 2 ? c[n - 1].aportes - c[n - 2].aportes : null;
  // Tendencia: promedio de las últimas 3 cerradas contra las 3 anteriores (necesita al menos 4).
  let tendencia: Resumen['tendencia'] = null;
  if (n >= 4) {
    const k = Math.min(3, Math.floor(n / 2));
    const prom = (xs: Semana[]) => xs.reduce((t, s) => t + s.aportes, 0) / xs.length;
    const d = prom(c.slice(n - k)) - prom(c.slice(n - 2 * k, n - k));
    tendencia = d > 1 ? 'sube' : d < -1 ? 'baja' : 'estable';
  }
  return {
    promedio: n ? suma / n : 0, cumplidas: c.filter((s) => s.aportes >= meta).length, cerradas: n,
    racha, ultima, cambio, tendencia, balance: tom > 0 ? suma / tom : null,
  };
}

/** Texto corto de lunes: "26 oct". */
export function etiquetaSemana(lunes: string): string {
  const [, m, d] = lunes.split('-').map(Number);
  return `${d} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1]}`;
}
