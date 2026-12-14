'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icono } from '@/components/Icono';
import { Hoja } from '@/components/Hoja';
import { useToast } from '@/components/Toast';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { RUTAS, hora12, lunesDe, money, pad, rangoSemana, sumarDias, tipoDe, waLink, ymd, mensaje, type RutaServicio, type TipoServicio } from '@/lib/dominio';

interface Servicio {
  id: string; numero: number; tipo: TipoServicio; cantidad: number; ruta: RutaServicio; sentido: 'hacia_bogota' | 'desde_bogota';
  sale_ya: boolean; fecha_hora: string | null; precio: number; silla: boolean; equipaje: boolean;
  barrio_origen: string | null; barrio_destino: string | null; nota: string | null;
  estado: 'abierto' | 'asignado' | 'cancelado'; tomado_por: string | null; created_at: string;
}
type Periodo = 'dia' | 'semana' | 'mes';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function rango(p: Periodo, desp: number): { desde: Date; hasta: Date; titulo: string } {
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  if (p === 'dia') {
    const d = new Date(hoy); d.setDate(d.getDate() + desp);
    const h = new Date(d); h.setDate(h.getDate() + 1);
    return { desde: d, hasta: h, titulo: desp === 0 ? 'Hoy' : desp === -1 ? 'Ayer' : `${d.getDate()} de ${MESES[d.getMonth()]}` };
  }
  if (p === 'semana') {
    const lun = sumarDias(lunesDe(hoy), desp * 7);
    const [y, m, d] = lun.split('-').map(Number);
    return { desde: new Date(y, m - 1, d), hasta: new Date(y, m - 1, d + 7), titulo: desp === 0 ? 'Esta semana' : rangoSemana(lun) };
  }
  const d = new Date(hoy.getFullYear(), hoy.getMonth() + desp, 1);
  return { desde: d, hasta: new Date(d.getFullYear(), d.getMonth() + 1, 1), titulo: `${MESES[d.getMonth()][0].toUpperCase()}${MESES[d.getMonth()].slice(1)} ${d.getFullYear()}` };
}

const hace = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400); return d === 1 ? 'ayer' : `hace ${d} días`;
};

export default function Servicios() {
  const { grupo, persona } = useSesion();
  const toast = useToast();
  const [lista, setLista] = useState<Servicio[] | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [companeros, setCompaneros] = useState<{ persona_id: string; nombre: string }[]>([]);
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [desp, setDesp] = useState(0);
  const [pestana, setPestana] = useState<'pend' | 'todos'>('pend');
  const [asignando, setAsignando] = useState<Servicio | null>(null);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [version, setVersion] = useState(0);
  const cargar = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!grupo || !persona) return;
    let vivo = true;
    void (async () => {
      const sb = supabase();
      const [{ data: s, error: e }, { data: c }] = await Promise.all([
        sb.from('servicios').select('id,numero,tipo,cantidad,ruta,sentido,sale_ya,fecha_hora,precio,silla,equipaje,barrio_origen,barrio_destino,nota,estado,tomado_por,created_at')
          .eq('grupo_id', grupo.id).eq('lanzado_por', persona.id).order('created_at', { ascending: false }).limit(1000),
        sb.rpc('companeros', { p_grupo: grupo.id }),
      ]);
      if (!vivo) return;
      if (e) { setError('No se pudieron cargar tus servicios.'); setLista([]); return; }
      setError(''); setLista((s ?? []) as Servicio[]);
      const cs = (c ?? []) as { persona_id: string; nombre: string }[];
      setCompaneros(cs.filter((x) => x.persona_id !== persona.id));
      setNombres(Object.fromEntries(cs.map((x) => [x.persona_id, x.nombre])));
    })();
    return () => { vivo = false; };
  }, [grupo, persona, version]);

  const { desde, hasta, titulo } = useMemo(() => rango(periodo, desp), [periodo, desp]);
  const enPeriodo = useMemo(() => (lista ?? []).filter((s) => { const t = new Date(s.created_at); return t >= desde && t < hasta; }), [lista, desde, hasta]);
  const pendientes = useMemo(() => (lista ?? []).filter((s) => s.estado === 'abierto'), [lista]);
  const lanzados = enPeriodo.filter((s) => s.estado !== 'cancelado').length;
  const asignados = enPeriodo.filter((s) => s.estado === 'asignado').length;
  const pendPeriodo = enPeriodo.filter((s) => s.estado === 'abierto').length;
  const visibles = pestana === 'pend' ? pendientes : enPeriodo;

  async function accion(rpc: string, args: Record<string, unknown>, ok: string) {
    const { error: e } = await supabase().rpc(rpc, args);
    if (e) { toast('No se pudo completar. Intenta de nuevo.'); return false; }
    toast(ok); cargar(); return true;
  }

  function borradorDe(s: Servicio) {
    const r = RUTAS[s.ruta];
    const [o, d] = s.sentido === 'hacia_bogota' ? [r.a, r.b] : [r.b, r.a];
    const f = s.fecha_hora ? new Date(s.fecha_hora) : new Date(s.created_at);
    return { tipo: s.tipo, cantidad: s.cantidad, origen: o, destino: d, fecha: ymd(f), hora: `${pad(f.getHours())}:${pad(f.getMinutes())}`,
      ya: s.sale_ya, precio: s.precio, silla: s.silla, equipaje: s.equipaje, barrio: s.barrio_origen ?? '', barrio2: s.barrio_destino ?? '', nota: s.nota ?? '', numero: s.numero };
  }

  if (!grupo || !persona) return null;
  return (
    <>
      <h1 className="h1">Mis servicios</h1>
      <p className="sub">Lo que lanzaste en {grupo.nombre}. Marca quién tomó cada uno para que cuente en tu reporte.</p>

      <div className="tabs-f" role="tablist" aria-label="Periodo">
        {([['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']] as const).map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={periodo === k} className={periodo === k ? 'on' : ''} onClick={() => { setPeriodo(k); setDesp(0); }}>{t}</button>
        ))}
      </div>
      <div className="weeknav">
        <button type="button" aria-label="Anterior" onClick={() => setDesp(desp - 1)}><Icono n="chevron-left" /></button>
        <b>{titulo}</b>
        <button type="button" aria-label="Siguiente" disabled={desp >= 0} onClick={() => setDesp(desp + 1)}><Icono n="chevron-right" /></button>
      </div>
      <div className="stats">
        <div className="stat dark"><b>{lanzados}</b><span>Lanzados</span></div>
        <div className="stat"><b>{asignados}</b><span>Asignados</span></div>
        <div className="stat"><b>{pendPeriodo}</b><span>Pendientes</span></div>
      </div>

      <div className="tabs-f t2" style={{ marginTop: 16 }} role="tablist" aria-label="Vista">
        <button type="button" role="tab" aria-selected={pestana === 'pend'} className={pestana === 'pend' ? 'on' : ''} onClick={() => setPestana('pend')}>Por asignar · {pendientes.length}</button>
        <button type="button" role="tab" aria-selected={pestana === 'todos'} className={pestana === 'todos' ? 'on' : ''} onClick={() => setPestana('todos')}>Todos · {enPeriodo.length}</button>
      </div>

      {error && <div className="errb" role="alert"><Icono n="x" />{error}</div>}
      {lista === null && <div className="a-load"><span className="spin" />Cargando…</div>}
      {lista !== null && visibles.length === 0 && (
        <div className="empty"><Icono n="list-checks" />{pestana === 'pend' ? 'No tienes servicios por asignar.' : 'No lanzaste servicios en este periodo.'}</div>
      )}
      {visibles.map((s) => {
        const t = tipoDe(s.tipo)!;
        const r = RUTAS[s.ruta];
        const [o, d] = s.sentido === 'hacia_bogota' ? [r.a, r.b] : [r.b, r.a];
        const f = s.fecha_hora ? new Date(s.fecha_hora) : null;
        const dos = s.tipo === 'pasajero' && s.cantidad === 2;
        return (
          <article key={s.id} className="card" style={s.estado === 'cancelado' ? { opacity: .6 } : undefined}>
            <div className="c-top">
              <span className="tile"><Icono n={t.ic} /></span>
              <div className="tt"><b>#{s.numero} · {dos ? '2 pasajeros' : t.nombre}</b><small>{hace(s.created_at)}</small></div>
              <span className="price">{money(s.precio)}{dos ? ' c/u' : ''}</span>
            </div>
            <div className="c-route">{o}<Icono n="arrow-right" />{d}</div>
            <div className="c-line"><Icono n="clock" />{s.sale_ya ? 'Salida inmediata' : f ? `${f.getDate()}/${f.getMonth() + 1} · ${hora12(`${pad(f.getHours())}:${pad(f.getMinutes())}`)}` : ''}</div>
            {s.barrio_origen && <div className="c-line"><Icono n="map-pin" />{s.barrio_origen}{s.barrio_destino ? ` · ${s.barrio_destino}` : ''}</div>}
            {s.estado === 'asignado' && <div className="c-state"><Icono n="check" />Lo tomó {nombres[s.tomado_por ?? ''] ?? 'un integrante'}</div>}
            {s.estado === 'cancelado' && <div className="c-line"><Icono n="x" />Cancelado</div>}
            {s.estado !== 'cancelado' && (
              <div className="c-act">
                <button type="button" className="mini dark" onClick={() => setAsignando(s)}><Icono n="user-plus" />{s.estado === 'asignado' ? 'Cambiar' : '¿Quién lo tomó?'}</button>
                {s.estado === 'asignado' && <button type="button" className="mini" onClick={() => void accion('liberar_servicio', { p_servicio: s.id }, 'Quedó sin asignar')}><Icono n="rotate-ccw" />Liberar</button>}
                <a className="mini wa" href={waLink(mensaje(borradorDe(s)))} target="_blank" rel="noopener noreferrer"><Icono n="share-2" />Reenviar</a>
                {borrando === s.id
                  ? <button type="button" className="mini danger sure" onClick={async () => { await accion('cancelar_servicio', { p_servicio: s.id }, 'Servicio cancelado'); setBorrando(null); }}><Icono n="trash-2" />Confirmar</button>
                  : <button type="button" className="mini danger" onClick={() => setBorrando(s.id)}><Icono n="trash-2" />Cancelar</button>}
              </div>
            )}
          </article>
        );
      })}

      <Hoja abierta={!!asignando} onCerrar={() => setAsignando(null)}>
        <div className="sheet-title">¿Quién lo tomó?</div>
        <p className="sub">Solo integrantes de {grupo.nombre}.</p>
        {companeros.length === 0 && <p className="hint">No hay más integrantes en el grupo.</p>}
        <div className="picks">
          {companeros.map((c) => (
            <button key={c.persona_id} type="button" className={`pick ${asignando?.tomado_por === c.persona_id ? 'on' : ''}`}
              onClick={async () => { if (asignando && await accion('asignar_servicio', { p_servicio: asignando.id, p_tomado_por: c.persona_id }, `Asignado a ${c.nombre}`)) setAsignando(null); }}>
              {c.nombre}</button>
          ))}
        </div>
      </Hoja>
    </>
  );
}
