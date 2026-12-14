'use client';
import { useEffect, useState } from 'react';
import { AccionesImagen } from './AccionesImagen';
import { Icono } from './Icono';
import { imagenFlujo, type DatosFlujo } from '@/lib/imagen';
import { rangoSemana } from '@/lib/dominio';
import { supabase } from '@/lib/supabase';

interface Flujo {
  origen?: 'calculado' | 'importado'; publicaciones: number; tomadas: number; aportes: number;
  dias: { fecha: string; publicadas: number; tomadas: number }[];
  picos?: string; horas_pico?: number[]; expresos?: { publicados: number; tomados: number };
  senales: { titulo: string; texto: string }[]; nota?: string;
}
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const hora12 = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? ' a. m.' : ' p. m.'}`;
const NOTA = 'Son indicios, no pruebas: una publicación sin tomar puede ser una oferta real que nadie pudo cubrir. Solo ayuda a decidir qué conviene revisar.';

export function textoPicos(f: Flujo): string {
  if (f.picos) return f.picos;
  const partes: string[] = [];
  if (f.horas_pico?.length) partes.push(`Horas con más publicaciones: ${f.horas_pico.map(hora12).join(', ')}`);
  if (f.expresos && f.expresos.publicados) partes.push(`Expresos: ${f.expresos.publicados} publicados, ${f.expresos.tomados} tomados.`);
  return partes.map((x) => x.replace(/\.$/, '')).join('. ') + (partes.length ? '.' : '');
}
export function datosFlujo(grupo: string, semana: string, f: Flujo): DatosFlujo {
  return {
    grupo, rango: 'Semana de lunes a domingo', titulo: rangoSemana(semana), publicaciones: f.publicaciones, tomadas: f.tomadas, aportes: f.aportes,
    dias: DIAS.map((etiqueta, i) => ({ etiqueta, publicadas: f.dias[i]?.publicadas ?? 0, tomadas: f.dias[i]?.tomadas ?? 0 })),
    picos: textoPicos(f), senales: f.senales ?? [], nota: f.nota ?? NOTA,
  };
}

/** «Flujo y señales»: foto importada de la skill si existe; si no, se calcula con los servicios lanzados en la app. */
export function ReporteFlujo({ grupoId, grupo, semana, logo }: { grupoId: string; grupo: string; semana: string; logo?: string | null }) {
  const [res, setRes] = useState<{ k: string; flujo: Flujo | null; error: boolean } | null>(null);
  const clave = `${grupoId}:${semana}`;
  useEffect(() => {
    let vivo = true;
    void supabase().rpc('flujo_semana', { p_grupo: grupoId, p_semana: semana }).then(({ data, error }) => {
      if (vivo) setRes({ k: clave, flujo: error ? null : (data as Flujo | null), error: !!error });
    });
    return () => { vivo = false; };
  }, [grupoId, semana, clave]);

  if (!res || res.k !== clave) return <div className="a-load"><span className="spin" />Cargando…</div>;
  if (res.error) return <div className="errb" role="alert"><Icono n="x" />No se pudo cargar el flujo. Si acabas de actualizar, falta aplicar la última migración.</div>;
  const f = res.flujo;
  if (!f || (f.publicaciones === 0 && f.dias.every((d) => d.publicadas === 0))) {
    return <div className="empty" data-testid="flujo-vacio"><Icono n="chart-column" /><b>Sin datos de flujo</b><br />Esta semana no hay servicios lanzados desde la app ni un resumen importado.</div>;
  }
  const d = datosFlujo(grupo, semana, f);
  const max = Math.max(5, ...d.dias.map((x) => x.publicadas));
  const pctTom = f.publicaciones ? Math.round((f.tomadas / f.publicaciones) * 100) : 0;
  return (
    <>
      <AccionesImagen crear={() => imagenFlujo(d)} nombre={`Flujo y senales ${grupo} ${semana}`} logo={logo} />
      <div className="stats">
        <div className="stat dark"><b>{f.publicaciones}</b><span>Publicaciones</span></div>
        <div className="stat"><b>{f.tomadas}</b><span>Tomadas ({pctTom} %)</span></div>
        <div className="stat"><b>{f.aportes}</b><span>Aportes</span></div>
      </div>
      <div className="card">
        <div className="c-top"><span className="tt"><b>Publicaciones por día</b><small>Verde: tomadas · Beige: sin tomar</small></span></div>
        <div className="flujo-dias" role="img" aria-label="Publicaciones por día">
          {d.dias.map((x) => (
            <div key={x.etiqueta}>
              <span>{x.publicadas}</span>
              <i style={{ height: `${(x.publicadas / max) * 100}px` }}><s style={{ height: `${x.publicadas ? (x.tomadas / x.publicadas) * 100 : 0}%` }} /></i>
              <small>{x.etiqueta}</small>
            </div>
          ))}
        </div>
        {d.picos && <p className="hint" style={{ textAlign: 'left' }}>{d.picos}</p>}
      </div>
      <div className="sec-h"><b>Señales a revisar</b><span>{d.senales.length}</span></div>
      <div className="card">
        {d.senales.length === 0 && <p className="hint" style={{ margin: 0 }}>Sin señales a revisar esta semana.</p>}
        {d.senales.map((s, i) => (
          <div key={i} className="senal"><span className="l">{String.fromCharCode(65 + i)}</span><div><b>{s.titulo}</b><span>{s.texto}</span></div></div>
        ))}
      </div>
      <p className="hint" style={{ textAlign: 'left' }}>{d.nota}{f.origen === 'importado' ? ' · Resumen importado.' : ' · Calculado con los servicios lanzados en la app.'}</p>
    </>
  );
}
