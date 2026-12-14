'use client';
export type FiltroId = 'todos' | 'cumplio' | 'no_cumple' | 'critico' | 'nuevo_ingreso';
export const NOMBRE_FILTRO: Record<FiltroId, string> = { todos: 'Todos', cumplio: 'Cumplió', no_cumple: 'No cumple', critico: 'Crítico', nuevo_ingreso: 'Nuevo ingreso' };

/** Filtro por estado de cada integrante, con el conteo de cada uno. */
export function FiltroEstado({ valor, onCambio, cuentas }: { valor: FiltroId; onCambio: (f: FiltroId) => void; cuentas: Record<FiltroId, number> }) {
  const ids = (Object.keys(NOMBRE_FILTRO) as FiltroId[]).filter((id) => id === 'todos' || id === valor || cuentas[id] > 0);
  return (
    <div className="filtro" role="group" aria-label="Filtrar por estado">
      {ids.map((id) => (
        <button key={id} type="button" className={valor === id ? 'on' : ''} aria-pressed={valor === id} onClick={() => onCambio(id)}>
          {NOMBRE_FILTRO[id]}<b>{cuentas[id]}</b>
        </button>
      ))}
    </div>
  );
}
