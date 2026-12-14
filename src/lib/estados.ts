export type EstadoSemana = 'cumplio' | 'no_cumple' | 'critico';

/** Mismas reglas que metricas_semana (skill conteo-lobos): el peor de cuota y balance; quien aporta sin tomar sube de crítico a no cumple. */
export function estadoSemana(aportes: number, tomado: number, meta: number): EstadoSemana {
  if ((aportes / meta < 0.7 && !(tomado === 0 && aportes >= 5)) || (tomado > 0 && aportes < 0.7 * tomado)) return 'critico';
  if (aportes >= meta && (tomado === 0 || aportes >= 0.9 * tomado)) return 'cumplio';
  return 'no_cumple';
}
