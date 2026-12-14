'use client';
import { etiquetaSemana, resumir, semanasDe, type PuntoSerie } from '@/lib/evolucion';
import { Icono } from './Icono';

const W = 340;
const ML = 30, MR = 10, MT = 22, MB = 26;

function escala(max: number) {
  const paso = max <= 20 ? 5 : max <= 50 ? 10 : 20;
  return Math.max(paso * 2, Math.ceil(max / paso) * paso);
}

function Linea({ semanas, meta }: { semanas: ReturnType<typeof semanasDe>; meta: number }) {
  const H = 170;
  const top = escala(Math.max(meta * 1.5, ...semanas.map((s) => s.aportes)));
  const x = (i: number) => ML + (semanas.length === 1 ? (W - ML - MR) / 2 : (i * (W - ML - MR)) / (semanas.length - 1));
  const y = (v: number) => MT + (1 - v / top) * (H - MT - MB);
  const cerradas = semanas.filter((s) => !s.enCurso);
  const ruta = cerradas.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(s.aportes).toFixed(1)}`).join(' ');
  const area = cerradas.length > 1 ? `${ruta} L${x(cerradas.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z` : '';
  const cada = semanas.length > 8 ? 2 : 1;
  const resumen = semanas.map((s) => `${etiquetaSemana(s.semana)}: ${s.aportes}`).join(', ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ev-svg" role="img" aria-label={`Aportes por semana. Meta ${meta}. ${resumen}`}>
      {[0, top].map((v) => (<g key={v}><line x1={ML} x2={W - MR} y1={y(v)} y2={y(v)} className="ev-grid" /><text x={ML - 6} y={y(v) + 4} textAnchor="end" className="ev-eje">{v}</text></g>))}
      <line x1={ML} x2={W - MR} y1={y(meta)} y2={y(meta)} className="ev-meta" />
      <text x={ML - 6} y={y(meta) + 4} textAnchor="end" className="ev-eje">{meta}</text>
      {area && <path d={area} className="ev-area" />}
      {ruta && <path d={ruta} className="ev-linea" />}
      {semanas.map((s, i) => {
        const cumple = s.aportes >= meta;
        return (
          <g key={s.semana}>
            {s.enCurso
              ? <circle cx={x(i)} cy={y(s.aportes)} r={5} className="ev-punto en-curso" />
              : <circle cx={x(i)} cy={y(s.aportes)} r={5} className={`ev-punto${cumple ? ' ok' : ''}`} />}
            <text x={x(i)} y={y(s.aportes) - 10} textAnchor="middle" className={`ev-val${s.enCurso ? ' tenue' : ''}`}>{s.aportes}</text>
            {i % cada === (semanas.length - 1) % cada && <text x={x(i)} y={H - 8} textAnchor="middle" className="ev-eje">{s.enCurso ? 'hoy' : etiquetaSemana(s.semana)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

function Barras({ semanas }: { semanas: ReturnType<typeof semanasDe> }) {
  const H = 160;
  const top = escala(Math.max(...semanas.map((s) => Math.max(s.aportes, s.tomado))));
  const paso = (W - ML - MR) / semanas.length;
  const bw = Math.min(14, paso / 2.6);
  const y = (v: number) => MT + (1 - v / top) * (H - MT - MB);
  const cada = semanas.length > 8 ? 2 : 1;
  const resumen = semanas.map((s) => `${etiquetaSemana(s.semana)}: lancé ${s.aportes}, tomé ${s.tomado}`).join('; ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ev-svg" role="img" aria-label={`Lanzado y tomado por semana. ${resumen}`}>
      {[0, top].map((v) => (<g key={v}><line x1={ML} x2={W - MR} y1={y(v)} y2={y(v)} className="ev-grid" /><text x={ML - 6} y={y(v) + 4} textAnchor="end" className="ev-eje">{v}</text></g>))}
      {semanas.map((s, i) => {
        const cx = ML + paso * i + paso / 2;
        return (
          <g key={s.semana} opacity={s.enCurso ? 0.55 : 1}>
            <rect x={cx - bw - 1} y={y(s.aportes)} width={bw} height={Math.max(0, y(0) - y(s.aportes))} rx={3} className="ev-b-lanzo" />
            <rect x={cx + 1} y={y(s.tomado)} width={bw} height={Math.max(0, y(0) - y(s.tomado))} rx={3} className="ev-b-tomo" />
            {semanas.length <= 8 && s.aportes > 0 && <text x={cx - bw / 2 - 1} y={y(s.aportes) - 4} textAnchor="middle" className="ev-val chico">{s.aportes}</text>}
            {semanas.length <= 8 && s.tomado > 0 && <text x={cx + bw / 2 + 1} y={y(s.tomado) - 4} textAnchor="middle" className="ev-val chico">{s.tomado}</text>}
            {i % cada === (semanas.length - 1) % cada && <text x={cx} y={H - 8} textAnchor="middle" className="ev-eje">{s.enCurso ? 'hoy' : etiquetaSemana(s.semana)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('es-CO');

/** Evolución de una persona: aportes contra la meta y lanzado contra tomado. `puntos` ya debe ser solo de esa persona. */
export function Evolucion({ puntos, meta, propio = true }: { puntos: PuntoSerie[]; meta: number; propio?: boolean }) {
  const semanas = semanasDe(puntos);
  const r = resumir(semanas, meta);
  if (r.cerradas === 0 && semanas.length <= 1) {
    return <div className="empty"><Icono n="chart-column" />Aún no hay semanas cerradas para mostrar la evolución.</div>;
  }
  const mensaje =
    r.tendencia === 'sube' ? { t: propio ? 'Vas creciendo' : 'Va creciendo', c: 'sube' } :
    r.tendencia === 'baja' ? { t: propio ? 'Vienes bajando' : 'Viene bajando', c: 'baja' } :
    r.tendencia === 'estable' ? { t: propio ? 'Te mantienes estable' : 'Se mantiene estable', c: 'igual' } : null;
  return (
    <div className="ev">
      <div className="ev-chips">
        <div className="ev-chip"><b>{fmt(r.promedio)}</b><span>Promedio por semana</span></div>
        <div className="ev-chip"><b>{r.cumplidas}<small>/{r.cerradas}</small></b><span>Semanas cumplidas</span></div>
        <div className="ev-chip"><b>{r.racha}</b><span>{r.racha === 1 ? 'Semana seguida' : 'Semanas seguidas'}</span></div>
      </div>
      {mensaje && (
        <div className={`ev-msg ${mensaje.c}`}>
          <b>{mensaje.t}</b>
          {r.cambio !== null && <span>{r.cambio > 0 ? '▲' : r.cambio < 0 ? '▼' : '='} {Math.abs(r.cambio)} frente a la semana anterior</span>}
        </div>
      )}
      <div className="card ev-card">
        <div className="c-top"><span className="tt"><b>{propio ? 'Mis aportes por semana' : 'Aportes por semana'}</b><small>Punto lleno: {propio ? 'cumpliste' : 'cumplió'} la meta de {meta}</small></span></div>
        <Linea semanas={semanas} meta={meta} />
      </div>
      {(
        <div className="card ev-card">
          <div className="c-top"><span className="tt"><b>{propio ? 'Lancé y tomé' : 'Lanzó y tomó'}</b><small>{r.balance === null ? (propio ? 'Aún no has tomado servicios' : 'Aún no ha tomado servicios') : `${propio ? 'Lanzas' : 'Lanza'} ${fmt(r.balance)} por cada 1 que ${propio ? 'tomas' : 'toma'}`}</small></span></div>
          <div className="ev-leyenda"><span><i className="lz" />Lanzado</span><span><i className="tm" />Tomado</span></div>
          <Barras semanas={semanas} />
        </div>
      )}
    </div>
  );
}
