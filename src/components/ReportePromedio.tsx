'use client';
import { Fragment, useMemo, useState } from 'react';
import { Evolucion } from './Evolucion';
import { Buscador } from './Buscador';
import { Icono } from './Icono';
import { copiarTexto, useToast } from './Toast';
import { etiquetaSemana, type PuntoSerie } from '@/lib/evolucion';
import { normalizar, promedioSemanas, type EstadoPromedio, type MiembroBase } from '@/lib/promedio';
import { AccionesImagen } from './AccionesImagen';
import { imagenPromedio } from '@/lib/imagen';

const ETIQUETA: Record<EstadoPromedio, { texto: string; clase: string }> = {
  cumple: { texto: 'Cumple', clase: 'ok' }, no_cumple: { texto: 'No cumple', clase: 'warn' },
  critico: { texto: 'Crítico', clase: 'bad' }, nuevo: { texto: 'Nuevo', clase: 'new' },
};
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const diaMes = (f: string) => etiquetaSemana(f);

/** «Promedio de aportes · últimas 5 semanas» (reporte de la skill conteo-lobos), con datos de la app y del histórico. */
export function ReportePromedio({ grupo, logo, meta, serie, miembros, n = 5, historia = false }: { grupo: string; logo?: string | null; meta: number; serie: PuntoSerie[] | null; miembros: MiembroBase[] | null; n?: number; historia?: boolean }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState<string | null>(null);
  const r = useMemo(() => (miembros && serie ? promedioSemanas(miembros, serie, meta, new Date(), n) : null), [miembros, serie, meta, n]);
  if (!r) return <div className="a-load"><span className="spin" />Cargando…</div>;
  const largo = historia; // en toda la historia no caben chips por semana

  const filas = r.filas.filter((f) => normalizar(f.nombre).includes(normalizar(q)));
  const incompletas = r.filas.filter((f) => f.ingreso);
  const rango = `${diaMes(r.semanas[0])} – ${diaMes(r.semanas[r.semanas.length - 1])}`;
  const copiar = async () => {
    const t = [`*PROMEDIO DE APORTES · ${largo ? 'TODA LA HISTORIA' : `ÚLTIMAS ${r.semanas.length} SEMANAS`}*`, ...r.filas.map((f) => `${f.nombre}: ${f.promedio === null ? 'nuevo' : fmt(f.promedio)} (${ETIQUETA[f.estado].texto})`)].join('\n');
    toast((await copiarTexto(t)) ? 'Resumen copiado' : 'No se pudo copiar');
  };

  const titulo = largo ? `Promedio de aportes · toda la historia (${r.semanas.length} semanas)` : `Promedio de aportes · últimas ${r.semanas.length} semanas`;
  const nota = q.trim() ? `«${q.trim()}»` : undefined;
  const crear = () => imagenPromedio({
    grupo, titulo, sub: `Semanas del ${rango} · meta ${meta} por semana · ordenado por promedio`, meta, etiquetas: r.semanas.map(diaMes), filtro: nota,
    kpi: { cumple: r.cumple, noCumple: r.noCumple, critico: r.critico },
    filas: filas.map((f) => ({ nombre: f.nombre, celdas: f.celdas.map((c) => ({ v: c.aportes, incompleta: c.incompleta })), total: f.total, promedio: f.promedio, cumplidas: f.cumplidas, evaluadas: f.evaluadas, estado: f.estado })),
    nota: `Promedio = total ÷ semanas evaluadas. Cumple: ${meta} o más. No cumple: de ${Math.round(meta * 0.7)} a menos de ${meta}. Crítico: menos de ${Math.round(meta * 0.7)}.${incompletas.length ? ' * Semana de ingreso incompleta: se muestra pero no entra en el promedio.' : ''}`,
  });
  return (
    <>
      <p className="sub" style={{ marginTop: 0 }}>Semanas del {rango} · meta {meta} por semana · ordenado por promedio.</p>
      <div className="stats">
        <div className="stat dark"><b>{r.cumple}</b><span>Promedio de {meta} o más</span></div>
        <div className="stat"><b>{r.noCumple}</b><span>Entre {Math.round(meta * 0.7)} y {meta - 0.1 > 0 ? String(meta - 0.1).replace('.', ',') : meta}</span></div>
        <div className="stat"><b>{r.critico}</b><span>Por debajo de {Math.round(meta * 0.7)}</span></div>
      </div>
      <AccionesImagen crear={crear} nombre={`${titulo} ${grupo}${nota ? ' ' + nota : ''}`} logo={logo} desactivado={filas.length === 0} />
      <button type="button" className="btn ghost" onClick={() => void copiar()}><Icono n="copy" />Copiar resumen</button>
      <div style={{ marginTop: 14 }}><Buscador valor={q} onCambio={setQ} /></div>
      {filas.length === 0 && <div className="empty"><Icono n="users" />Nadie coincide con «{q}».</div>}
      {filas.map((f) => (
        <Fragment key={f.persona_id}>
        <div className="card prom">
          <div className="c-top">
            <span className="tt"><b>{f.nombre}</b><small>{f.promedio === null ? 'Aún sin semanas completas' : `${f.cumplidas} de ${f.evaluadas} semanas cumplió · total ${f.total}`}</small></span>
            <span className="prom-n">{f.promedio === null ? '—' : fmt(f.promedio)}</span>
            <span className={`pill pr-${ETIQUETA[f.estado].clase}`}>{ETIQUETA[f.estado].texto}</span>
            <button type="button" className="mini light" aria-expanded={abierto === f.persona_id} aria-label={`Ver progreso de ${f.nombre}`} onClick={() => setAbierto(abierto === f.persona_id ? null : f.persona_id)}><Icono n="chart-column" /></button>
          </div>
          {!largo && <div className="semchips" role="list" aria-label={`Aportes de ${f.nombre} por semana`}>
            {f.celdas.map((c) => (
              <span key={c.semana} role="listitem" className={`semchip${c.aportes === null ? ' vacio' : c.incompleta ? ' inc' : c.aportes >= meta ? ' ok' : ' bajo'}`}>
                <b>{c.aportes === null ? '—' : `${c.aportes}${c.incompleta ? '*' : ''}`}</b><small>{diaMes(c.semana)}</small>
              </span>
            ))}
          </div>}
        </div>
        {abierto === f.persona_id && <Evolucion propio={false} puntos={(serie ?? []).filter((p) => p.persona_id === f.persona_id)} meta={meta} />}
        </Fragment>
      ))}
      <p className="hint" style={{ textAlign: 'left' }}>
        Promedio = total ÷ semanas evaluadas. Cumple: {meta} o más. No cumple: de {Math.round(meta * 0.7)} a menos de {meta}. Crítico: menos de {Math.round(meta * 0.7)}.
        {incompletas.length > 0 && <> * Semana de ingreso incompleta: se muestra pero no entra en el promedio ({incompletas.map((f) => `${f.nombre} entró el ${diaMes(f.ingreso!)}`).join('; ')}).</>}
      </p>
    </>
  );
}
