'use client';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Buscador } from '@/components/Buscador';
import { Evolucion } from '@/components/Evolucion';
import { ReporteCumplimiento } from '@/components/ReporteSemana';
import { ReporteFlujo } from '@/components/ReporteFlujo';
import { ReporteGlobal } from '@/components/ReporteGlobal';
import { FiltroEstado, type FiltroId } from '@/components/FiltroEstado';
import { Icono } from '@/components/Icono';
import { copiarTexto, useToast } from '@/components/Toast';
import { useSesion } from '@/lib/sesion';
import { useLogoGrupo } from '@/lib/logo';
import { supabase } from '@/lib/supabase';
import type { PuntoSerie } from '@/lib/evolucion';
import type { MiembroBase } from '@/lib/promedio';
import { cuentasPorEstado, filtrarFilas } from '@/lib/reportes';
import { ESTADOS, inicial, lunesDe, rangoSemana, sumarDias, tarjeta, type MetricaFila } from '@/lib/dominio';

function Pill({ e }: { e: MetricaFila['estado'] }) {
  const x = ESTADOS[e];
  return <span className={`pill ${x.clase}`}>{x.texto}</span>;
}

export default function Reporte() {
  const { grupo, persona, esAdmin } = useSesion();
  const toast = useToast();
  const actual = lunesDe(new Date());
  const [semana, setSemana] = useState(sumarDias(actual, -7)); // por defecto, la última semana cerrada
  const enCurso = semana === actual;
  const [res, setRes] = useState<{ k: string; filas: MetricaFila[]; error: boolean } | null>(null);
  const clave = `${grupo?.id}:${semana}`;
  const filas = res?.k === clave ? res.filas : null;
  const error = res?.k === clave && res.error ? 'No se pudo cargar el reporte.' : '';

  useEffect(() => {
    if (!grupo || semana === actual) return;
    let vivo = true;
    void supabase().rpc('metricas_semana', { p_grupo: grupo.id, p_semana: semana }).then(({ data, error: e }) => {
      if (vivo) setRes({ k: `${grupo.id}:${semana}`, filas: e ? [] : ((data ?? []) as MetricaFila[]), error: !!e });
    });
    return () => { vivo = false; };
  }, [grupo, semana, actual]);

  const [serieRes, setSerieRes] = useState<{ g: string; puntos: PuntoSerie[]; error: boolean } | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [vista, setVista] = useState<'semana' | 'global'>('semana');
  const [informe, setInforme] = useState<'cumplimiento' | 'flujo' | 'tarjetas'>('cumplimiento');
  const [filtro, setFiltro] = useState<FiltroId>('todos');
  const [q, setQ] = useState('');
  const [miem, setMiem] = useState<{ g: string; lista: MiembroBase[] } | null>(null);
  const serie = serieRes && serieRes.g === grupo?.id ? serieRes.puntos : null;
  const errorSerie = !!serieRes && serieRes.g === grupo?.id && serieRes.error;
  useEffect(() => {
    if (!grupo) return;
    let vivo = true;
    void supabase().rpc('serie_semanal', { p_grupo: grupo.id, p_desde: '2020-01-01' }).then(({ data, error: e }) => {
      if (vivo) setSerieRes({ g: grupo.id, puntos: (data ?? []) as PuntoSerie[], error: !!e });
    });
    return () => { vivo = false; };
  }, [grupo, actual]);

  const grupoId = grupo?.id;
  const { logo } = useLogoGrupo(esAdmin ? grupoId : undefined);
  useEffect(() => {
    if (!grupoId || !esAdmin) return;
    let vivo = true;
    void supabase().from('miembros').select('persona_id,fecha_ingreso,personas(nombre)').eq('grupo_id', grupoId).is('fecha_salida', null)
      .then(({ data }) => {
        if (!vivo) return;
        const lista = ((data ?? []) as unknown as { persona_id: string; fecha_ingreso: string; personas: { nombre: string } | null }[])
          .map((x) => ({ persona_id: x.persona_id, nombre: x.personas?.nombre ?? '—', fecha_ingreso: x.fecha_ingreso }));
        setMiem({ g: grupoId, lista });
      });
    return () => { vivo = false; };
  }, [grupoId, esAdmin]);
  const miembros = miem && miem.g === grupoId ? miem.lista : null;
  const ingresos = useMemo(() => new Map((miembros ?? []).map((m) => [m.persona_id, m.fecha_ingreso])), [miembros]);

  if (!grupo || !persona) return null;
  const nav = (
    <div className="weeknav">
      <button type="button" aria-label="Semana anterior" onClick={() => setSemana(sumarDias(semana, -7))}><Icono n="chevron-left" /></button>
      <b>{semana === actual ? 'Esta semana' : 'Semana'}<br /><small style={{ fontWeight: 500, color: 'var(--muted)' }}>{rangoSemana(semana)}</small></b>
      <button type="button" aria-label="Semana siguiente" disabled={semana >= actual} onClick={() => setSemana(sumarDias(semana, 7))}><Icono n="chevron-right" /></button>
    </div>
  );
  const curso = (
    <div className="empty" data-testid="semana-en-curso"><Icono n="chart-column" />
      <b>Semana en curso</b><br />Los resultados se publican cuando termina la semana, el domingo.
    </div>
  );
  const copiar = async (t: string, ok: string) => toast((await copiarTexto(t)) ? ok : 'No se pudo copiar');

  if (!esAdmin) {
    const m = filas?.find((f) => f.persona_id === persona.id) ?? null;
    return (
      <>
        <h1 className="h1">Mi reporte</h1>
        <p className="sub">Tus aportes en {grupo.nombre}. Solo el administrador ve los resultados de todo el grupo.</p>
        {nav}
        {enCurso && curso}
        {!enCurso && error && <div className="errb" role="alert"><Icono n="x" />{error}</div>}
        {!enCurso && filas === null && <div className="a-load"><span className="spin" />Cargando…</div>}
        {!enCurso && filas !== null && !m && !error && <div className="empty"><Icono n="chart-column" />No hay datos tuyos para esta semana.</div>}
        {!enCurso && m && (
          <>
            <div className="card">
              <div className="c-top"><span className="tt"><b>Aportes de la semana</b><small>Meta: {m.meta}</small></span><Pill e={m.estado} /></div>
              <div className="metabig"><b data-testid="aportes">{m.aportes}</b><span>de {m.meta}</span></div>
              <div className="bar"><i className={m.aportes >= m.meta ? 'full' : ''} style={{ width: `${Math.min(100, (m.aportes / m.meta) * 100)}%` }} /></div>
              {m.motivo && <p className="motivo">{m.motivo}</p>}
            </div>
            <div className="stats">
              <div className="stat dark"><b>{m.aportes}</b><span>Lancé</span></div>
              <div className="stat"><b>{m.tomado}</b><span>Tomé</span></div>
              <div className="stat"><b>{m.neto > 0 ? `+${m.neto}` : m.neto}</b><span>Neto</span></div>
            </div>
            <button type="button" className="btn ghost" onClick={() => void copiar(tarjeta(m), 'Tu tarjeta quedó copiada')}><Icono n="copy" />Copiar mi tarjeta</button>
          </>
        )}
        <div className="sec-h"><b>Mi evolución</b></div>
        {errorSerie && <div className="errb" role="alert"><Icono n="x" />No se pudo cargar tu evolución. Si acabas de actualizar, falta aplicar la última migración.</div>}
        {!errorSerie && (serie === null
          ? <div className="a-load"><span className="spin" />Cargando…</div>
          : <Evolucion puntos={serie.filter((p) => p.persona_id === persona.id)} meta={grupo.meta_semanal} />)}
      </>
    );
  }

  const lista = filas ?? [];
  const cuentas = cuentasPorEstado(lista);
  const visibles = filtrarFilas(lista, filtro, q);
  const total = lista.reduce((t, f) => t + f.aportes, 0);
  const buscarYFiltrar = lista.length > 0 && (
    <>
      <FiltroEstado valor={filtro} onCambio={setFiltro} cuentas={cuentas} />
      <div style={{ margin: '8px 0' }}><Buscador valor={q} onCambio={setQ} /></div>
    </>
  );
  return (
    <>
      <h1 className="h1">Reporte del grupo</h1>
      <p className="sub">{grupo.nombre} · meta de {grupo.meta_semanal} aportes por persona.</p>
      <div className="tabs-f t2 vistas" role="tablist" aria-label="Reportes">
        <button type="button" role="tab" aria-selected={vista === 'semana'} className={vista === 'semana' ? 'on' : ''} onClick={() => setVista('semana')}>Por semana</button>
        <button type="button" role="tab" aria-selected={vista === 'global'} className={vista === 'global' ? 'on' : ''} onClick={() => setVista('global')}>Global</button>
      </div>
      {vista === 'global' && <ReporteGlobal grupo={grupo.nombre} logo={logo} meta={grupo.meta_semanal} serie={errorSerie ? null : serie} miembros={miembros} />}
      {vista === 'semana' && nav}
      {vista === 'semana' && enCurso && curso}
      {vista === 'semana' && !enCurso && (
        <div className="subtabs" role="tablist" aria-label="Informe de la semana">
          {([['cumplimiento', 'Cumplimiento'], ['flujo', 'Flujo y señales'], ['tarjetas', 'Tarjetas']] as const).map(([id, t]) => (
            <button key={id} type="button" role="tab" aria-selected={informe === id} className={informe === id ? 'on' : ''} onClick={() => setInforme(id)}>{t}</button>
          ))}
        </div>
      )}
      {vista === 'semana' && !enCurso && informe === 'flujo' && <ReporteFlujo grupoId={grupo.id} grupo={grupo.nombre} logo={logo} semana={semana} />}
      {vista === 'semana' && !enCurso && informe !== 'flujo' && error && <div className="errb" role="alert"><Icono n="x" />{error}</div>}
      {vista === 'semana' && !enCurso && informe !== 'flujo' && filas === null && <div className="a-load"><span className="spin" />Cargando…</div>}
      {vista === 'semana' && !enCurso && informe !== 'flujo' && filas !== null && (
        <>
          <p className="total-aportes" data-testid="total-aportes"><b>{total}</b> aportes en la semana</p>
          {lista.length === 0 && <div className="empty"><Icono n="users" />Este grupo aún no tiene integrantes.</div>}
          {buscarYFiltrar}
          {informe === 'cumplimiento' && lista.length > 0 && (
            <ReporteCumplimiento grupo={grupo.nombre} logo={logo} semana={semana} todas={lista} mostradas={visibles} ingresos={ingresos} filtro={filtro} q={q} />
          )}
          {informe === 'tarjetas' && (
            <>
              <button type="button" className="btn ghost" disabled={visibles.length === 0} onClick={() => void copiar(visibles.map(tarjeta).join('\n\n'), 'Tarjetas copiadas')}>
                <Icono n="copy" />Copiar {visibles.length === lista.length ? 'todas las tarjetas' : `${visibles.length} tarjetas`}</button>
              <div className="sec-h"><b>Integrantes</b><span>{visibles.length}</span></div>
              {lista.length > 0 && visibles.length === 0 && <div className="empty"><Icono n="users" />Nadie coincide con este filtro.</div>}
              {visibles.map((f) => (
                <Fragment key={f.persona_id}>
                <div className="person">
                  <span className="av">{inicial(f.nombre)}</span>
                  <div className="pb">
                    <div className="n">{f.nombre}</div>
                    <div className="v">Lanzó {f.aportes} · tomó {f.tomado} · neto {f.neto > 0 ? `+${f.neto}` : f.neto}</div>
                    <div className="bar"><i className={f.aportes >= f.meta ? 'full' : ''} style={{ width: `${Math.min(100, (f.aportes / f.meta) * 100)}%` }} /></div>
                    {f.motivo && <div className="motivo">{f.motivo}</div>}
                  </div>
                  <div style={{ display: 'grid', gap: 8, justifyItems: 'end' }}>
                    <Pill e={f.estado} />
                    <button type="button" className="mini light" aria-label={`Copiar tarjeta de ${f.nombre}`} onClick={() => void copiar(tarjeta(f), `Tarjeta de ${f.nombre} copiada`)}><Icono n="copy" /></button>
                    <button type="button" className="mini light" aria-expanded={abierto === f.persona_id} aria-label={`Ver evolución de ${f.nombre}`} onClick={() => setAbierto(abierto === f.persona_id ? null : f.persona_id)}><Icono n="chart-column" /></button>
                  </div>
                </div>
                {abierto === f.persona_id && (serie === null
                  ? <div className="a-load"><span className="spin" />Cargando…</div>
                  : <Evolucion propio={f.persona_id === persona.id} puntos={serie.filter((p) => p.persona_id === f.persona_id)} meta={grupo.meta_semanal} />)}
                </Fragment>
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}
