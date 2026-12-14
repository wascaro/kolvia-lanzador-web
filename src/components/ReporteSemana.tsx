'use client';
import { AccionesImagen } from './AccionesImagen';
import { Icono } from './Icono';
import { imagenCumplimiento } from '@/lib/imagen';
import { datosCumplimiento, ordenarPorAportes, primeraSemanaCompleta } from '@/lib/reportes';
import { ESTADOS, type MetricaFila } from '@/lib/dominio';
import { NOMBRE_FILTRO, type FiltroId } from './FiltroEstado';

const pct = (n: number | null) => (n === null ? '—' : `${Math.round(n * 100)}%`);
const nivel = (n: number | null, ok: number, medio: number) => (n === null ? '' : n >= ok ? 'g' : n >= medio ? 'y' : 'r');

/** «Cumplimiento de aportes» de una semana (reporte de la skill conteo-lobos), con imagen para WhatsApp. */
export function ReporteCumplimiento({ grupo, logo, semana, todas, mostradas, ingresos, filtro, q }: {
  grupo: string; logo?: string | null; semana: string; todas: MetricaFila[]; mostradas: MetricaFila[]; ingresos: Map<string, string>; filtro: FiltroId; q: string;
}) {
  const nota = [filtro !== 'todos' ? NOMBRE_FILTRO[filtro] : '', q.trim() ? `«${q.trim()}»` : ''].filter(Boolean).join(' · ') || undefined;
  const crear = () => imagenCumplimiento(datosCumplimiento(grupo, semana, todas, mostradas, ingresos, nota));
  return (
    <>
      <AccionesImagen crear={crear} nombre={`Cumplimiento ${grupo} ${semana}${nota ? ' ' + nota : ''}`} logo={logo} desactivado={mostradas.length === 0} />
      {mostradas.length === 0 && <div className="empty"><Icono n="users" />Nadie coincide con este filtro.</div>}
      {ordenarPorAportes(mostradas).map((f) => {
        const ing = ingresos.get(f.persona_id);
        const primera = f.estado === 'nuevo_ingreso' || (!!ing && primeraSemanaCompleta(ing) === semana);
        const desglose = f.es_historico ? 'Dato histórico: sin detalle por tipo de servicio'
          : [f.aporte_pasajeros && `${f.aporte_pasajeros} pas`, f.aporte_expresos && `${f.aporte_expresos} exp`, f.aporte_encomiendas && `${f.aporte_encomiendas} enc`].filter(Boolean).join(', ') || 'Sin aportes';
        return (
          <div key={f.persona_id} className="card cum" data-testid="fila-cumplimiento">
            <div className="c-top">
              <span className="tt nm"><b>{f.nombre}</b>{primera && <span className="tag1">1ª semana</span>}</span>
              <span className={`pill ${ESTADOS[f.estado].clase}`}>{ESTADOS[f.estado].texto}</span>
            </div>
            <p className="desg">{desglose}</p>
            <div className="nums">
              <div><b>{f.aportes}</b><small>Total</small></div>
              <div><b>{f.tomado}</b><small>Tomado</small></div>
              <div><b className={f.neto < 0 ? 'r' : 'g'}>{f.neto > 0 ? `+${f.neto}` : f.neto}</b><small>Neto</small></div>
              <div><b className={nivel(f.cuota, 1, 0.7)}>{pct(f.cuota)}</b><small>Cuota</small></div>
              <div><b className={nivel(f.balance, 0.9, 0.7)}>{pct(f.balance)}</b><small>Balance</small></div>
            </div>
            {f.motivo && <p className="motivo">{f.motivo}</p>}
          </div>
        );
      })}
    </>
  );
}
