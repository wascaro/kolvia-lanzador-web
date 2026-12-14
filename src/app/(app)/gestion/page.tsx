'use client';
import { useCallback, useEffect, useState } from 'react';
import { Buscador } from '@/components/Buscador';
import { normalizar } from '@/lib/promedio';
import { Icono } from '@/components/Icono';
import { Hoja } from '@/components/Hoja';
import { useToast } from '@/components/Toast';
import { useSesion } from '@/lib/sesion';
import { pinReiniciar, supabase } from '@/lib/supabase';
import { hoyStr, inicial } from '@/lib/dominio';
import { etiquetaSemana } from '@/lib/evolucion';
import { logoDesdeArchivo, useLogoGrupo } from '@/lib/logo';

interface Miembro {
  lanzador_habilitado: boolean;
  persona_id: string; rol: 'admin' | 'usuario'; fecha_ingreso: string;
  personas: { nombre: string; celular: string | null; auth_user_id: string | null } | null;
}
const msg = (e: { code?: string; message?: string } | null) =>
  e && (e.code === '42501' || e.code === '22023' || e.code === 'P0002') ? e.message ?? 'No autorizado' : 'No se pudo completar. Intenta de nuevo.';
const celValido = (c: string) => /^3\d{9}$/.test(c);

function CampoCelular({ valor, onCambio, etiqueta }: { valor: string; onCambio: (v: string) => void; etiqueta: string }) {
  return (
    <label className="field"><span>{etiqueta}</span>
      <div className="celf"><span className="pre">+57</span>
        <input inputMode="numeric" placeholder="3001234567" value={valor} aria-label={etiqueta} onChange={(e) => onCambio(e.target.value.replace(/\D/g, '').slice(0, 10))} /></div>
    </label>
  );
}

export default function Gestion() {
  const { grupo, grupos, esSuper, persona, recargar, elegirGrupo } = useSesion();
  const toast = useToast();
  const [miembros, setMiembros] = useState<Miembro[] | null>(null);
  const [q, setQ] = useState('');
  const [nombre, setNombre] = useState('');
  const [celular, setCelular] = useState('');
  const [error, setError] = useState('');
  const [numero, setNumero] = useState<{ m: Miembro; cel: string } | null>(null);
  const [ingreso, setIngreso] = useState<{ m: Miembro; fecha: string } | null>(null);
  const [confirmar, setConfirmar] = useState<{ tipo: 'quitar' | 'reiniciar'; m: Miembro } | null>(null);
  const [gNombre, setGNombre] = useState('');
  const [gMeta, setGMeta] = useState(10);
  const [aNombre, setANombre] = useState('');
  const [aCel, setACel] = useState('');
  const [metaLocal, setMetaLocal] = useState<{ id: string; v: number } | null>(null);
  const meta = metaLocal && metaLocal.id === grupo?.id ? metaLocal.v : grupo?.meta_semanal ?? 10;

  const { logo } = useLogoGrupo(grupo?.id);
  const [subiendo, setSubiendo] = useState(false);
  async function cambiarLogo(file: File | null) {
    if (!grupo) return;
    setError(''); setSubiendo(true);
    try {
      const data = file ? await logoDesdeArchivo(file) : null;
      const { error: e } = await supabase().rpc('cambiar_logo_grupo', { p_grupo: grupo.id, p_logo: data });
      if (e) setError(msg(e)); else { toast(file ? 'Logo actualizado' : 'Logo quitado'); window.dispatchEvent(new Event('logo-grupo')); }
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cambiar el logo'); }
    setSubiendo(false);
  }

  const [version, setVersion] = useState(0);
  const cargar = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!grupo) return;
    let vivo = true;
    void supabase().from('miembros').select('persona_id,rol,fecha_ingreso,lanzador_habilitado,personas(nombre,celular,auth_user_id)')
      .eq('grupo_id', grupo.id).is('fecha_salida', null).then(({ data }) => {
        if (!vivo) return;
        setMiembros(((data ?? []) as unknown as Miembro[]).sort((a, b) => (a.personas?.nombre ?? '').localeCompare(b.personas?.nombre ?? '', 'es')));
      });
    return () => { vivo = false; };
  }, [grupo, version]);

  async function rpc(nombreRpc: string, args: Record<string, unknown>, ok: string) {
    setError('');
    const { error: e } = await supabase().rpc(nombreRpc, args);
    if (e) { setError(msg(e)); return false; }
    toast(ok); cargar(); return true;
  }

  async function agregar() {
    if (!grupo || nombre.trim().length < 2) return;
    const ok = celular
      ? await rpc('agregar_miembro', { p_grupo: grupo.id, p_nombre: nombre.trim(), p_celular: celular, p_rol: 'usuario' }, 'Integrante agregado')
      : await rpc('agregar_miembro_sin_celular', { p_grupo: grupo.id, p_nombre: nombre.trim() }, 'Agregado sin número');
    if (ok) { setNombre(''); setCelular(''); }
  }
  async function guardarMeta(n: number) {
    if (!grupo) return;
    const v = Math.min(200, Math.max(1, n));
    setMetaLocal({ id: grupo.id, v });
    const { error: e } = await supabase().from('grupos').update({ meta_semanal: v }).eq('id', grupo.id);
    if (e) { setError(msg(e)); setMetaLocal(null); } else { toast('Meta actualizada'); await recargar(); }
  }
  async function crearGrupo() {
    if (gNombre.trim().length < 2) return;
    const conAdmin = aNombre.trim().length >= 2 && celValido(aCel);
    if ((aNombre || aCel) && !conAdmin) { setError('Para asignar administrador escribe su nombre y un celular válido.'); return; }
    const { data, error: e } = await supabase().rpc('crear_grupo', { p_nombre: gNombre.trim(), p_meta: gMeta, p_admin_nombre: conAdmin ? aNombre.trim() : null, p_admin_celular: conAdmin ? aCel : null });
    if (e) { setError(e.code === '23505' ? 'Ya existe un grupo con ese nombre.' : msg(e)); return; }
    setError(''); toast('Grupo creado'); setGNombre(''); setANombre(''); setACel(''); await recargar();
    if (typeof data === 'string') elegirGrupo(data);
  }

  return (
    <>
      <h1 className="h1">Gestión</h1>
      {error && <div className="errb" role="alert"><Icono n="x" />{error}</div>}

      {esSuper && (
        <section className="card">
          <b className="lbl" style={{ marginTop: 0 }}>Crear grupo</b>
          <label className="field"><span>Nombre del grupo</span><input value={gNombre} maxLength={60} onChange={(e) => setGNombre(e.target.value)} placeholder="Ej: Lobos" /></label>
          <div className="metarow" style={{ marginTop: 14 }}><span>Meta semanal<small>Aportes por persona</small></span>
            <div className="mstep"><button type="button" aria-label="Menos" onClick={() => setGMeta(Math.max(1, gMeta - 1))}><Icono n="minus" /></button><b>{gMeta}</b>
              <button type="button" aria-label="Más" onClick={() => setGMeta(gMeta + 1)}><Icono n="plus" /></button></div></div>
          <label className="field"><span>Administrador (opcional)</span><input value={aNombre} maxLength={80} onChange={(e) => setANombre(e.target.value)} placeholder="Nombre" /></label>
          <CampoCelular valor={aCel} onCambio={setACel} etiqueta="Celular del administrador" />
          <button type="button" className="btn primary" disabled={gNombre.trim().length < 2} onClick={() => void crearGrupo()}><Icono n="plus" />Crear grupo</button>
        </section>
      )}

      {esSuper && grupos.length > 0 && (
        <section className="card">
          <b className="lbl" style={{ marginTop: 0 }}>Grupos ({grupos.length})</b>
          {grupos.map((g) => (
            <button key={g.id} type="button" className={`gpick ${grupo?.id === g.id ? 'on' : ''}`} onClick={() => elegirGrupo(g.id)}>
              <span className="tile"><Icono n="users" /></span><span className="gt"><b>{g.nombre}</b><small>Meta {g.meta_semanal}</small></span>
              {grupo?.id === g.id ? <Icono n="check" /> : <span className="pill sin">Entrar</span>}
            </button>
          ))}
        </section>
      )}

      {grupo && (
        <>
          <section className="card">
            <b className="lbl" style={{ marginTop: 0 }}>{grupo.nombre}</b>
            <div className="metarow"><span>Meta semanal<small>Aportes por persona</small></span>
              <div className="mstep"><button type="button" aria-label="Menos" onClick={() => void guardarMeta(meta - 1)}><Icono n="minus" /></button><b>{meta}</b>
                <button type="button" aria-label="Más" onClick={() => void guardarMeta(meta + 1)}><Icono n="plus" /></button></div></div>
          </section>

          <section className="card">
            <b className="lbl" style={{ marginTop: 0 }}>Logo del grupo</b>
            <div className="logorow">
              <span className="logo-prev" role="img" aria-label={logo ? `Logo de ${grupo.nombre}` : 'Logo de Kolvia'} style={{ backgroundImage: `url("${logo ?? '/kolvia-icon.png'}")` }} />
              <span className="gt"><b>{logo ? 'Logo propio' : 'Logo de Kolvia'}</b><small>Aparece en los reportes en imagen</small></span>
            </div>
            <label className="btn ghost" style={{ cursor: subiendo ? 'wait' : 'pointer' }}>
              <Icono n="image" />{subiendo ? 'Subiendo…' : logo ? 'Cambiar logo' : 'Subir logo'}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={subiendo} aria-label="Subir logo del grupo"
                onChange={(e) => { const f = e.target.files?.[0] ?? null; e.target.value = ''; if (f) void cambiarLogo(f); }} />
            </label>
            {logo && <button type="button" className="btn plain" disabled={subiendo} onClick={() => void cambiarLogo(null)}>Quitar logo</button>}
          </section>

          <section className="card">
            <b className="lbl" style={{ marginTop: 0 }}>Agregar integrante</b>
            <label className="field"><span>Nombre</span><input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre como lo conoce el grupo" /></label>
            <CampoCelular valor={celular} onCambio={setCelular} etiqueta="Celular (opcional)" />
            <p className="hint" style={{ textAlign: 'left' }}>Sin celular cuenta en el reporte, pero no podrá entrar hasta que se lo asignes.</p>
            <button type="button" className="btn primary" disabled={nombre.trim().length < 2 || (celular !== '' && !celValido(celular))} onClick={() => void agregar()}><Icono n="user-plus" />Agregar</button>
          </section>

          <div className="sec-h"><b>Integrantes</b><span>{miembros?.length ?? 0}</span></div>
          <p className="hint" style={{ margin: '0 0 8px' }}>Lanzamiento gradual: habilita el lanzador a quien quieras probarlo. Los demás ven una pantalla de espera; el reporte lo ven todos.{miembros ? ` Habilitados: ${miembros.filter((x) => x.rol === 'admin' || x.lanzador_habilitado).length} de ${miembros.length}.` : ''}</p>
          {miembros === null && <div className="a-load"><span className="spin" />Cargando…</div>}
          {miembros && miembros.length > 0 && <div style={{ margin: '4px 0 8px' }}><Buscador valor={q} onCambio={setQ} /></div>}
          {miembros && miembros.length > 0 && !miembros.some((m) => normalizar(m.personas?.nombre ?? '').includes(normalizar(q))) && <div className="empty"><Icono n="users" />Nadie coincide con «{q}».</div>}
          {miembros?.filter((m) => normalizar(m.personas?.nombre ?? '').includes(normalizar(q))).map((m) => (
            <div key={m.persona_id} className="card">
              <div className="c-top">
                <span className="av" style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--fill)', display: 'grid', placeItems: 'center', fontWeight: 700 }}>{inicial(m.personas?.nombre)}</span>
                <div className="tt"><b>{m.personas?.nombre}</b><small>{m.personas?.celular ? `+57 ${m.personas.celular}` : 'Sin número'} · Ingresó el {etiquetaSemana(m.fecha_ingreso)} {m.fecha_ingreso.slice(0, 4)}</small></div>
                <span className={`pill ${m.rol === 'admin' ? 'adm' : 'usr'}`}>{m.rol === 'admin' ? 'Admin' : 'Usuario'}</span>
              </div>
              <div className="c-act">
                {m.rol !== 'admin' && (
                  <button type="button" role="switch" aria-checked={m.lanzador_habilitado} className={`mini${m.lanzador_habilitado ? ' dark' : ''}`}
                    onClick={() => void rpc('habilitar_lanzador', { p_grupo: grupo.id, p_persona: m.persona_id, p_habilitado: !m.lanzador_habilitado },
                      m.lanzador_habilitado ? `Lanzador desactivado para ${m.personas?.nombre}` : `Lanzador habilitado para ${m.personas?.nombre}`)}>
                    <Icono n="send" />Lanzador: {m.lanzador_habilitado ? 'habilitado' : 'sin habilitar'}</button>
                )}
                <button type="button" className="mini" onClick={() => setIngreso({ m, fecha: m.fecha_ingreso })}><Icono n="calendar" />Fecha de ingreso</button>
                {!m.personas?.celular && <button type="button" className="mini dark" onClick={() => setNumero({ m, cel: '' })}><Icono n="phone" />Asignar número</button>}
                {m.personas?.auth_user_id && m.persona_id !== persona?.id && <button type="button" className="mini" onClick={() => setConfirmar({ tipo: 'reiniciar', m })}><Icono n="lock" />Reiniciar código</button>}
                {esSuper && <button type="button" className="mini" onClick={() => void rpc('cambiar_rol', { p_grupo: grupo.id, p_persona: m.persona_id, p_rol: m.rol === 'admin' ? 'usuario' : 'admin' }, m.rol === 'admin' ? 'Ya no es administrador' : 'Ahora es administrador')}><Icono n="crown" />{m.rol === 'admin' ? 'Quitar admin' : 'Hacer admin'}</button>}
                {m.persona_id !== persona?.id && <button type="button" className="mini danger" onClick={() => setConfirmar({ tipo: 'quitar', m })}><Icono n="trash-2" />Quitar</button>}
              </div>
            </div>
          ))}
        </>
      )}

      <Hoja abierta={!!numero} onCerrar={() => setNumero(null)}>
        {numero && (
          <>
            <div className="sheet-title">Asignar número</div>
            <p className="sub">{numero.m.personas?.nombre} podrá entrar con este celular y crear su código. Si ese número ya está en otro grupo, se unen en una sola persona.</p>
            <CampoCelular valor={numero.cel} onCambio={(v) => setNumero({ ...numero, cel: v })} etiqueta="Celular" />
            <button type="button" className="btn primary" disabled={!celValido(numero.cel)}
              onClick={async () => { if (await rpc('asignar_celular', { p_grupo: grupo!.id, p_persona: numero.m.persona_id, p_celular: numero.cel }, 'Número asignado')) setNumero(null); }}>
              <Icono n="check" />Guardar número</button>
          </>
        )}
      </Hoja>

      <Hoja abierta={!!ingreso} onCerrar={() => setIngreso(null)}>
        {ingreso && (
          <>
            <div className="sheet-title">Fecha de ingreso</div>
            <p className="sub">{ingreso.m.personas?.nombre} se evalúa desde su primera semana completa (lunes a domingo). Si entró a mitad de semana, esa semana se muestra con * y no cuenta en el promedio ni en el estado.</p>
            <label className="field"><span>Día en que entró al grupo</span>
              <input type="date" value={ingreso.fecha} max={hoyStr()} min="2020-01-01" onChange={(e) => setIngreso({ ...ingreso, fecha: e.target.value })} /></label>
            <button type="button" className="btn primary" disabled={!ingreso.fecha || ingreso.fecha > hoyStr() || ingreso.fecha === ingreso.m.fecha_ingreso}
              onClick={async () => { if (await rpc('cambiar_fecha_ingreso', { p_grupo: grupo!.id, p_persona: ingreso.m.persona_id, p_fecha: ingreso.fecha }, 'Fecha de ingreso actualizada')) setIngreso(null); }}>
              <Icono n="check" />Guardar fecha</button>
          </>
        )}
      </Hoja>

      <Hoja abierta={!!confirmar} onCerrar={() => setConfirmar(null)}>
        {confirmar && (
          <>
            <div className="sheet-title">{confirmar.tipo === 'quitar' ? '¿Quitar del grupo?' : '¿Reiniciar el código?'}</div>
            <p className="sub">{confirmar.tipo === 'quitar'
              ? `${confirmar.m.personas?.nombre} dejará de ver este grupo. Sus servicios y aportes anteriores se conservan.`
              : `${confirmar.m.personas?.nombre} tendrá que crear un código nuevo la próxima vez que entre.`}</p>
            <button type="button" className="btn primary" onClick={async () => {
              const m = confirmar.m;
              if (confirmar.tipo === 'quitar') await rpc('quitar_miembro', { p_grupo: grupo!.id, p_persona: m.persona_id }, 'Integrante quitado');
              else { try { await pinReiniciar(grupo!.id, m.persona_id); toast('Código reiniciado'); cargar(); } catch { setError('No se pudo reiniciar el código.'); } }
              setConfirmar(null);
            }}>{confirmar.tipo === 'quitar' ? 'Sí, quitar' : 'Sí, reiniciar'}</button>
            <button type="button" className="btn plain" onClick={() => setConfirmar(null)}>Cancelar</button>
          </>
        )}
      </Hoja>
    </>
  );
}
