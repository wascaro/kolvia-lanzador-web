'use client';
import { useMemo, useState } from 'react';
import { AccionesImagen } from './AccionesImagen';
import { Buscador } from './Buscador';
import { Icono } from './Icono';
import { ReportePromedio } from './ReportePromedio';
import { imagenMatriz, imagenPanorama } from '@/lib/imagen';
import { etiquetaSemana, type PuntoSerie } from '@/lib/evolucion';
import { panoramaGrupo } from '@/lib/panorama';
import { normalizar, type MiembroBase } from '@/lib/promedio';

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
type Sub = 'panorama' | 'integrantes' | 'promedio';

/** Reportes de toda la historia del grupo: panorama, comparativo por integrante y promedios. */
export function ReporteGlobal({ grupo, logo, meta, serie, miembros }: { grupo: string; logo?: string | null; meta: number; serie: PuntoSerie[] | null; miembros: MiembroBase[] | null }) {
  const [sub, setSub] = useState<Sub>('panorama');
  const [hist, setHist] = useState(false);
  const [q, setQ] = useState('');
  const pano = useMemo(() => (serie && miembros ? panoramaGrupo(miembros, serie, meta) : null), [serie, miembros, meta]);
  const tabs = (
    <div className="subtabs" role="tablist" aria-label="Reportes globales">
      {([['panorama', 'Panorama'], ['integrantes', 'Por integrante'], ['promedio', 'Promedios']] as [Sub, string][]).map(([id, t]) => (
        <button key={id} type="button" role="tab" aria-selected={sub === id} className={sub === id ? 'on' : ''} onClick={() => setSub(id)}>{t}</button>
      ))}
    </div>
  );
  if (!pano) return <>{tabs}<div className="a-load"><span className="spin" />Cargando…</div></>;
  if (pano.semanas.length === 0) return <>{tabs}<div className="empty"><Icono n="chart-column" />Aún no hay semanas cerradas para comparar.</div></>;

  const et = pano.semanas.map((s) => etiquetaSemana(s.semana));
  const rango = `${et[0]} – ${et[et.length - 1]}`;
  const sub0 = `${pano.semanas.length} semanas cerradas · ${rango} · meta ${meta} por semana`;

  const panorama = () => {
    const max = Math.max(10, ...pano.semanas.map((s) => s.aportes));
    return (
      <>
        <AccionesImagen nombre={`Comportamiento del grupo ${grupo}`} logo={logo}
          crear={() => imagenPanorama({
            grupo, sub: sub0, meta,
            semanas: pano.semanas.map((s, i) => ({ etiqueta: et[i], aportes: s.aportes, pct: s.pctCumplio, cumplio: s.cumplio, no_cumple: s.no_cumple, critico: s.critico, nuevo: s.nuevo })),
            kpi: { total: String(pano.total), promedio: fmt(pano.promedioSemanal), mejor: pano.mejor ? `${pano.mejor.aportes} (${etiquetaSemana(pano.mejor.semana)})` : '—', semanas: String(pano.semanas.length) },
          })} />
        <div className="stats">
          <div className="stat dark"><b>{pano.total}</b><span>Aportes en total</span></div>
          <div className="stat"><b>{fmt(pano.promedioSemanal)}</b><span>Promedio por semana</span></div>
          <div className="stat"><b>{pano.mejor?.aportes ?? '—'}</b><span>Mejor semana</span></div>
        </div>
        <div className="card">
          <div className="c-top"><span className="tt"><b>Aportes del grupo por semana</b><small>{sub0}</small></span></div>
          <div className="mscroll">
            <div className="sbar" style={{ gridTemplateColumns: `repeat(${pano.semanas.length}, 44px)`, height: 190 }} data-testid="panorama-aportes">
              {pano.semanas.map((s, i) => (
                <div key={s.semana} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', fontSize: 12, fontWeight: 700 }}>
                  <span>{s.aportes}</span>
                  <i style={{ display: 'block', width: 26, height: `${(s.aportes / max) * 130}px`, background: 'var(--green,#0B3D2E)', borderRadius: '6px 6px 0 0', marginTop: 4 }} />
                  <small style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600, marginTop: 4 }}>{et[i]}</small>
                  <small style={{ fontSize: 11, color: '#8A6A1F', fontWeight: 700 }}>{s.pctCumplio === null ? '—' : `${Math.round(s.pctCumplio * 100)}%`}</small>
                </div>
              ))}
            </div>
          </div>
          <p className="hint" style={{ textAlign: 'left' }}>Debajo de cada semana: % de integrantes que cumplieron.</p>
        </div>
        <div className="card">
          <div className="c-top"><span className="tt"><b>Cómo está el grupo cada semana</b><small>Integrantes por estado</small></span></div>
          <div className="mscroll">
            <table className="matriz" data-testid="panorama-estados"><thead><tr><th />{et.map((e) => <th key={e}>{e}</th>)}</tr></thead>
              <tbody>
                {([['cumplio', 'Cumplió', 'ok'], ['no_cumple', 'No cumple', 'bajo'], ['critico', 'Crítico', 'bajo'], ['nuevo', 'Nuevo', 'inc']] as const).map(([k, t, c]) => (
                  <tr key={k}><td className="n">{t}</td>{pano.semanas.map((s) => <td key={s.semana} className={`c ${s[k] ? c : 'vac'}`} style={k === 'critico' && s[k] ? { background: 'var(--red-soft)', color: 'var(--red)' } : undefined}>{s[k] || '·'}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  };

  const integrantes = () => {
    const filas = pano.matriz.filter((f) => normalizar(f.nombre).includes(normalizar(q)));
    const nota = q.trim() ? `«${q.trim()}»` : undefined;
    return (
      <>
        <AccionesImagen nombre={`Comparativo por integrante ${grupo}${nota ? ' ' + nota : ''}`} logo={logo} desactivado={filas.length === 0}
          crear={() => imagenMatriz({
            grupo, sub: sub0, meta, etiquetas: et, filtro: nota, filas,
            nota: `Verde: ${meta} o más aportes en la semana. Amarillo: menos de ${meta}. * Semana de ingreso incompleta (no entra en el promedio). — Aún no era miembro.`,
          })} />
        <div style={{ margin: '10px 0' }}><Buscador valor={q} onCambio={setQ} /></div>
        {filas.length === 0 && <div className="empty"><Icono n="users" />Nadie coincide con «{q}».</div>}
        {filas.length > 0 && (
          <div className="card"><div className="mscroll">
            <table className="matriz" data-testid="matriz">
              <thead><tr><th />{et.map((e) => <th key={e}>{e}</th>)}<th>Prom.</th></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.persona_id}>
                    <td className="n">{f.nombre}</td>
                    {f.celdas.map((v, i) => (
                      <td key={i} className={`c ${v === null ? 'vac' : f.incompletas[i] ? 'inc' : v >= meta ? 'ok' : 'bajo'}`}>{v === null ? '—' : `${v}${f.incompletas[i] ? '*' : ''}`}</td>
                    ))}
                    <td className="p">{f.promedio === null ? '—' : fmt(f.promedio)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div></div>
        )}
        <p className="hint" style={{ textAlign: 'left' }}>Desliza hacia el lado para ver todas las semanas. Verde: {meta} o más. * Semana de ingreso incompleta.</p>
      </>
    );
  };

  return (
    <>
      {tabs}
      {sub === 'panorama' && panorama()}
      {sub === 'integrantes' && integrantes()}
      {sub === 'promedio' && (
        <>
          <div className="tabs-f t2" role="group" aria-label="Periodo del promedio">
            <button type="button" className={!hist ? 'on' : ''} aria-pressed={!hist} onClick={() => setHist(false)}>Últimas 5 sem.</button>
            <button type="button" className={hist ? 'on' : ''} aria-pressed={hist} onClick={() => setHist(true)}>Toda la historia</button>
          </div>
          <ReportePromedio grupo={grupo} logo={logo} meta={meta} serie={serie} miembros={miembros} n={hist ? pano.semanas.length : 5} historia={hist} />
        </>
      )}
    </>
  );
}
