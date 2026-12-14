'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '@/components/Icono';
import { Hoja } from '@/components/Hoja';
import { Burbuja } from '@/components/Burbuja';
import { copiarTexto, useToast } from '@/components/Toast';
import { EsperaLanzador } from '@/components/EsperaLanzador';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import {
  OPCIONES_EXTRA, PRECIOS, RUTAS, TIPOS, hora12, hoyStr, mananaStr, mensaje, money, pad, pasoDe, waLink,
  type BorradorServicio, type RutaServicio, type TipoServicio,
} from '@/lib/dominio';

interface Estado {
  tipo: TipoServicio | null; cantidad: number; ruta: RutaServicio | null; dir: 0 | 1;
  fecha: string; hora: string; ya: boolean; otraHora: boolean; precio: number | null;
  silla: boolean; equipaje: boolean; barrio: string; barrio2: string; nota: string; otraRuta: boolean; det: boolean;
}
const vacio = (): Estado => ({ tipo: null, cantidad: 1, ruta: null, dir: 0, fecha: hoyStr(), hora: '', ya: false, otraHora: false,
  precio: null, silla: false, equipaje: false, barrio: '', barrio2: '', nota: '', otraRuta: false, det: false });

const franjas = (esHoy: boolean) => {
  const out: string[] = [];
  let min = 4 * 60;
  if (esHoy) { const d = new Date(); min = Math.ceil((d.getHours() * 60 + d.getMinutes() + 1) / 30) * 30; }
  for (let m = min; m < 24 * 60; m += 30) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  return out;
};

function Formulario() {
  const { grupo, persona } = useSesion();
  const toast = useToast();
  const [st, setSt] = useState<Estado>(vacio);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<{ numero: number; texto: string } | null>(null);
  const refs = useRef<Record<number, HTMLElement | null>>({});
  const vistos = useRef(1);

  const hecho = (i: number) => (i === 1 ? !!st.tipo : i === 2 ? !!st.ruta : i === 3 ? !!st.fecha && !!st.hora : (st.precio ?? 0) > 0);
  const pendiente = [1, 2, 3, 4].find((i) => !hecho(i)) ?? 5;
  const visibles = Math.min(4, pendiente);
  const completo = pendiente === 5;

  useEffect(() => {
    if (visibles > vistos.current) {
      const el = refs.current[visibles];
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
    vistos.current = Math.max(vistos.current, visibles);
  }, [visibles]);

  const set = (p: Partial<Estado>) => setSt((s) => ({ ...s, ...p }));
  const [origen, destino] = useMemo(() => {
    if (!st.ruta) return ['', ''];
    const r = RUTAS[st.ruta];
    return st.dir ? [r.b, r.a] : [r.a, r.b];
  }, [st.ruta, st.dir]);
  const base = st.tipo && st.ruta ? PRECIOS[st.ruta][st.tipo] : 0;
  const paso = st.tipo ? pasoDe(st.tipo) : 10000;

  function elegirTipo(t: TipoServicio) {
    const precio = st.ruta ? PRECIOS[st.ruta][t] : null;
    set({ tipo: t, cantidad: t === 'pasajero' ? st.cantidad : t === 'pacha' ? 2 : 1, precio, silla: false, equipaje: false });
  }
  function elegirRuta(r: RutaServicio) { set({ ruta: r, precio: st.tipo ? PRECIOS[r][st.tipo] : null }); }

  const borrador = (): BorradorServicio => ({
    tipo: st.tipo!, cantidad: st.tipo === 'pacha' ? 2 : st.tipo === 'pasajero' ? st.cantidad : 1, origen, destino,
    fecha: st.fecha, hora: st.hora, ya: st.ya, precio: st.precio ?? 0,
    silla: (st.tipo === 'pasajero' || st.tipo === 'pacha') && st.silla, equipaje: st.tipo !== 'encomienda' && st.equipaje,
    barrio: st.barrio.trim(), barrio2: st.tipo === 'pasajero' && st.cantidad === 2 ? st.barrio2.trim() : '', nota: st.nota.trim(),
  });

  async function guardar(): Promise<{ numero: number; texto: string } | null> {
    if (!grupo || !completo || guardando) return null;
    setGuardando(true); setError('');
    const b = borrador();
    const cuando = st.ya ? new Date().toISOString() : new Date(`${st.fecha}T${st.hora}:00-05:00`).toISOString();
    const { data, error: e } = await supabase().rpc('lanzar_servicio', {
      p_grupo: grupo.id, p_tipo: b.tipo, p_cantidad: b.cantidad, p_ruta: st.ruta,
      p_sentido: st.dir === 0 ? 'hacia_bogota' : 'desde_bogota', p_sale_ya: st.ya, p_fecha_hora: cuando, p_precio: b.precio,
      p_silla: b.silla, p_equipaje: b.equipaje, p_barrio_origen: b.barrio || null, p_barrio_destino: b.barrio2 || null, p_nota: b.nota || null,
    });
    setGuardando(false);
    const fila = Array.isArray(data) ? data[0] : data;
    if (e || !fila) { setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.'); return null; }
    const r = { numero: fila.numero as number, texto: mensaje({ ...b, numero: fila.numero }) };
    setResultado(r);
    return r;
  }

  async function soloCopiar() {
    const r = await guardar();
    if (r) { toast((await copiarTexto(r.texto)) ? 'Guardado y copiado. Pégalo en el grupo.' : 'Guardado. Copia el mensaje desde aquí.'); }
  }
  async function guardarYCompartir() {
    const r = await guardar();
    if (r) window.open(waLink(r.texto), '_blank', 'noopener');
  }
  function nuevo() { setResultado(null); setSt(vacio()); vistos.current = 1; window.scrollTo({ top: 0, behavior: 'smooth' }); }

  const esHoy = st.fecha === hoyStr();
  const lista = franjas(esHoy);
  const fuera = !!st.hora && !st.ya && !lista.includes(st.hora);
  const opciones = base > 0 ? Array.from({ length: OPCIONES_EXTRA + 1 }, (_, i) => base + i * paso) : [];
  const dos = st.tipo === 'pasajero' && st.cantidad === 2;
  const conSilla = st.tipo === 'pasajero' || st.tipo === 'pacha';
  const conEquipaje = st.tipo !== null && st.tipo !== 'encomienda';

  const cabecera = (i: number) => (
    <div className="step-h"><span className="num">{hecho(i) ? <Icono n="check" /> : i}</span><small>Paso {i} de 4</small></div>
  );
  const paso1 = (
    <section className={`step ${hecho(1) ? 'done' : ''}`} ref={(el) => { refs.current[1] = el; }}>
      {cabecera(1)}<h2 className="q">¿Qué vas a lanzar?</h2>
      <div className="grid2">
        {TIPOS.map((t) => (
          <button key={t.id} type="button" className={`opt ${st.tipo === t.id ? 'on' : ''}`} onClick={() => elegirTipo(t.id)}>
            <span className="tile"><Icono n={t.ic} /></span><b>{t.nombre}</b><small>{t.desc}</small>
          </button>
        ))}
      </div>
      {st.tipo === 'pasajero' && (
        <div className="panel"><p className="panel-t">¿Cuántos pasajeros?</p>
          <div className="seg2">
            <button type="button" className={`sbtn ${st.cantidad === 1 ? 'on' : ''}`} onClick={() => set({ cantidad: 1 })}><Icono n="user" />1 pasajero</button>
            <button type="button" className={`sbtn ${st.cantidad === 2 ? 'on' : ''}`} onClick={() => set({ cantidad: 2 })}><Icono n="users" />2 pasajeros</button>
          </div></div>
      )}
    </section>
  );

  const tarjetaRuta = (r: RutaServicio, etiqueta?: string) => {
    const R = RUTAS[r], on = st.ruta === r;
    const d = on ? st.dir : 0;
    const [o, de] = d ? [R.b, R.a] : [R.a, R.b];
    return (
      <div className={`rcard ${on ? 'on' : ''}`}>
        <button type="button" className="rsel" onClick={() => elegirRuta(r)} aria-label={`Elegir ${o} a ${de}`}>
          <span className="c">{etiqueta && <span className="tag">{etiqueta}</span>}<small>Sale de</small><b>{o}</b></span>
          <span className="ar"><Icono n="arrow-right" /></span>
          <span className="c"><small>Va para</small><b>{de}</b></span>
        </button>
        <button type="button" className="swap" aria-label="Invertir sentido" onClick={() => set(st.ruta === r ? { dir: st.dir ? 0 : 1 } : { ruta: r, dir: 1, precio: st.tipo ? PRECIOS[r][st.tipo] : null })}>
          <Icono n="arrow-left-right" /></button>
      </div>
    );
  };

  const paso2 = visibles >= 2 && (
    <section className={`step ${hecho(2) ? 'done' : ''}`} ref={(el) => { refs.current[2] = el; }}>
      {cabecera(2)}<h2 className="q">¿Cuál es la ruta?</h2>
      {tarjetaRuta('villavo')}
      {st.otraRuta || st.ruta === 'acacias' ? tarjetaRuta('acacias', 'Ocasional')
        : <button type="button" className="addr" onClick={() => set({ otraRuta: true })}><Icono n="plus" />Otra ruta: Acacías – Bogotá</button>}
    </section>
  );

  const paso3 = visibles >= 3 && (
    <section className={`step ${hecho(3) ? 'done' : ''}`} ref={(el) => { refs.current[3] = el; }}>
      {cabecera(3)}<h2 className="q">¿A qué hora sale?</h2>
      <div className="segc">
        <button type="button" className={esHoy ? 'on' : ''} onClick={() => set({ fecha: hoyStr(), hora: '', ya: false })}>Hoy</button>
        <button type="button" className={!esHoy ? 'on' : ''} onClick={() => set({ fecha: mananaStr(), hora: '', ya: false })}>Mañana</button>
      </div>
      <div className="hscroll">
        {esHoy && <button type="button" className={`chip ${st.ya ? 'on' : ''}`} onClick={() => { const d = new Date(); set({ ya: true, hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`, otraHora: false }); }}><Icono n="zap" />Ya</button>}
        {lista.map((h) => (
          <button key={h} type="button" className={`chip ${st.hora === h && !st.ya ? 'on' : ''}`} onClick={() => set({ hora: h, ya: false, otraHora: false })}>{hora12(h)}</button>
        ))}
        <button type="button" className={`chip ${st.otraHora || fuera ? 'on' : ''}`} onClick={() => set({ otraHora: !st.otraHora })}><Icono n="clock" />{fuera ? hora12(st.hora) : 'Otra'}</button>
      </div>
      {st.otraHora && (
        <label className="field"><span>Hora exacta</span>
          <input type="time" value={st.hora} onChange={(e) => set({ hora: e.target.value, ya: false })} aria-label="Hora exacta" /></label>
      )}
    </section>
  );

  const paso4 = visibles >= 4 && (
    <section className={`step ${hecho(4) ? 'done' : ''}`} ref={(el) => { refs.current[4] = el; }}>
      {cabecera(4)}<h2 className="q">¿Cuánto cobras?</h2>
      <div className="stepper">
        <button type="button" aria-label="Bajar precio" disabled={(st.precio ?? 0) - paso < base} onClick={() => set({ precio: Math.max(base, (st.precio ?? base) - paso) })}><Icono n="minus" /></button>
        <div><b>{money(st.precio ?? 0)}</b><small>{(st.precio ?? 0) === base ? 'Precio base' : `Base ${money(base)}`}{dos ? ' · por pasajero' : ''}</small></div>
        <button type="button" aria-label="Subir precio" onClick={() => set({ precio: (st.precio ?? base) + paso })}><Icono n="plus" /></button>
      </div>
      <div className="chips g4">
        {opciones.map((p, i) => (
          <button key={p} type="button" className={`chip pchip ${st.precio === p ? 'on' : ''}`} onClick={() => set({ precio: p })}>
            {money(p).replace('.000', 'k')}<small>{i === 0 ? 'Base' : `+${(p - base) / 1000}k`}</small></button>
        ))}
      </div>
    </section>
  );

  const detalles = completo && (
    <>
      <button type="button" className={`acc ${st.det ? 'open' : ''}`} onClick={() => set({ det: !st.det })} aria-expanded={st.det}>
        <Icono n="sliders-horizontal" /><span>Detalles opcionales</span><Icono n="chevron-down" />
      </button>
      {st.det && (
        <div className="accb">
          {conSilla && <button type="button" className={`tog ${st.silla ? 'on' : ''}`} onClick={() => set({ silla: !st.silla })}><span className="tile"><Icono n="armchair" /></span>Pide silla de adelante<span className="ck"><Icono n="check" /></span></button>}
          {conEquipaje && <button type="button" className={`tog ${st.equipaje ? 'on' : ''}`} onClick={() => set({ equipaje: !st.equipaje })}><span className="tile"><Icono n="luggage" /></span>Lleva equipaje grande<span className="ck"><Icono n="check" /></span></button>}
          <label className="field"><span>{dos ? 'Pasajero 1 recoge en' : 'Barrio o punto de recogida'}</span><input value={st.barrio} maxLength={60} onChange={(e) => set({ barrio: e.target.value })} placeholder="Ej: Barzal" /></label>
          {dos && <label className="field"><span>Pasajero 2 recoge en</span><input value={st.barrio2} maxLength={60} onChange={(e) => set({ barrio2: e.target.value })} /></label>}
          <label className="field"><span>Nota</span><input value={st.nota} maxLength={120} onChange={(e) => set({ nota: e.target.value })} placeholder="Algo más que deban saber" /></label>
        </div>
      )}
      <div className="prevc">
        <div className="prevh"><b className="lbl">Así se verá en el grupo</b></div>
        <Burbuja testId="vista-previa" texto={mensaje(borrador())} />
        <p className="hint">El número (#) se asigna al guardar.</p>
      </div>
      {error && <div className="errb" role="alert" style={{ marginTop: 14 }}><Icono n="x" />{error}</div>}
    </>
  );

  return (
    <>
      <div className="prog" aria-label={`Paso ${Math.min(visibles, 4)} de 4`}>
        <span>Paso {Math.min(visibles, 4)} de 4</span>
        <div className="segs">{[1, 2, 3, 4].map((i) => <i key={i} className={hecho(i) ? 'd' : i === visibles ? 'c' : ''} />)}</div>
      </div>
      {paso1}{paso2}{paso3}{paso4}{detalles}

      {completo && (
        <div className="actbar">
          <button type="button" className="abc" disabled={guardando} onClick={() => void soloCopiar()}><Icono n="copy" />Copiar</button>
          <button type="button" className="abl" disabled={guardando} onClick={() => void guardarYCompartir()}>
            {guardando ? <span className="spin" /> : <><Icono n="share-2" />Guardar y compartir</>}</button>
        </div>
      )}

      <Hoja abierta={!!resultado} onCerrar={nuevo}>
        {resultado && (
          <>
            <div className="okb"><Icono n="check" />Guardado como #{resultado.numero} · {persona?.nombre.split(' ')[0]}, ya cuenta en tu reporte</div>
            <Burbuja texto={resultado.texto} />
            <a className="btn wa" href={waLink(resultado.texto)} target="_blank" rel="noopener noreferrer"><Icono n="share-2" />Abrir WhatsApp</a>
            <button type="button" className="btn ghost" onClick={async () => toast((await copiarTexto(resultado.texto)) ? 'Mensaje copiado' : 'No se pudo copiar')}><Icono n="copy" />Copiar mensaje</button>
            <button type="button" className="btn plain" onClick={nuevo}><Icono n="plus" />Lanzar otro</button>
          </>
        )}
      </Hoja>
    </>
  );
}

export default function Lanzar() {
  const { puedeLanzar } = useSesion();
  return puedeLanzar ? <Formulario /> : <EsperaLanzador />;
}
