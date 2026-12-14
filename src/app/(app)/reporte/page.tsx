'use client';
import { useEffect, useState } from 'react';
import { Icono } from '@/components/Icono';
import { copiarTexto, useToast } from '@/components/Toast';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { ESTADOS, inicial, lunesDe, rangoSemana, sumarDias, tarjeta, type MetricaFila } from '@/lib/dominio';

function Pill({ e }: { e: MetricaFila['estado'] }) {
  const x = ESTADOS[e];
  return <span className={`pill ${x.clase}`}>{x.texto}</span>;
}

export default function Reporte() {
  const { grupo, persona, esAdmin } = useSesion();
  const toast = useToast();
  const actual = lunesDe(new Date());
  const [semana, setSemana] = useState(actual);
  const [res, setRes] = useState<{ k: string; filas: MetricaFila[]; error: boolean } | null>(null);
  const clave = `${grupo?.id}:${semana}`;
  const filas = res?.k === clave ? res.filas : null;
  const error = res?.k === clave && res.error ? 'No se pudo cargar el reporte.' : '';

  useEffect(() => {
    if (!grupo) return;
    let vivo = true;
    void supabase().rpc('metricas_semana', { p_grupo: grupo.id, p_semana: semana }).then(({ data, error: e }) => {
      if (vivo) setRes({ k: `${grupo.id}:${semana}`, filas: e ? [] : ((data ?? []) as MetricaFila[]), error: !!e });
    });
    return () => { vivo = false; };
  }, [grupo, semana]);

  if (!grupo || !persona) return null;
  const nav = (
    <div className="weeknav">
      <button type="button" aria-label="Semana anterior" onClick={() => setSemana(sumarDias(semana, -7))}><Icono n="chevron-left" /></button>
      <b>{semana === actual ? 'Esta semana' : 'Semana'}<br /><small style={{ fontWeight: 500, color: 'var(--muted)' }}>{rangoSemana(semana)}</small></b>
      <button type="button" aria-label="Semana siguiente" disabled={semana >= actual} onClick={() => setSemana(sumarDias(semana, 7))}><Icono n="chevron-right" /></button>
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
        {error && <div className="errb" role="alert"><Icono n="x" />{error}</div>}
        {filas === null && <div className="a-load"><span className="spin" />Cargando…</div>}
        {filas !== null && !m && !error && <div className="empty"><Icono n="chart-column" />No hay datos tuyos para esta semana.</div>}
        {m && (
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
      </>
    );
  }

  const lista = filas ?? [];
  const cuenta = (e: MetricaFila['estado']) => lista.filter((f) => f.estado === e).length;
  const total = lista.reduce((s, f) => s + f.aportes, 0);
  return (
    <>
      <h1 className="h1">Reporte del grupo</h1>
      <p className="sub">{grupo.nombre} · meta de {grupo.meta_semanal} aportes por persona.</p>
      {nav}
      {error && <div className="errb" role="alert"><Icono n="x" />{error}</div>}
      {filas === null && <div className="a-load"><span className="spin" />Cargando…</div>}
      {filas !== null && (
        <>
          <div className="stats">
            <div className="stat dark"><b>{cuenta('cumplio')}</b><span>Cumplieron</span></div>
            <div className="stat"><b>{cuenta('no_cumple') + cuenta('critico')}</b><span>No cumplen</span></div>
            <div className="stat"><b>{total}</b><span>Aportes</span></div>
          </div>
          <button type="button" className="btn ghost" disabled={lista.length === 0} onClick={() => void copiar(lista.map(tarjeta).join('\n\n'), 'Tarjetas copiadas')}>
            <Icono n="copy" />Copiar todas las tarjetas</button>
          <div className="sec-h"><b>Integrantes</b><span>{lista.length}</span></div>
          {lista.length === 0 && <div className="empty"><Icono n="users" />Este grupo aún no tiene integrantes.</div>}
          {lista.map((f) => (
            <div key={f.persona_id} className="person">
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
              </div>
            </div>
          ))}
        </>
      )}
    </>
  );
}
