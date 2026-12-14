'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Icono } from '@/components/Icono';
import { Hoja } from '@/components/Hoja';
import { Credito } from '@/components/Credito';
import type { NombreIcono } from '@/lib/iconos';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { inicial } from '@/lib/dominio';
import { MOSTRAR_SERVICIOS } from '@/lib/config';
import { useLogoGrupo } from '@/lib/logo';


export default function ShellApp({ children }: { children: ReactNode }) {
  const { estado, persona, grupo, grupos, rol, esSuper, esAdmin, puedeLanzar, elegirGrupo, salir } = useSesion();
  const { logo, cargado: logoListo } = useLogoGrupo(grupo?.id);
  const ruta = usePathname();
  const router = useRouter();
  const [hojaGrupo, setHojaGrupo] = useState(false);
  const [hojaMenu, setHojaMenu] = useState(false);
  const [pendientesN, setPendientes] = useState(0);
  const pendientes = persona && grupo && !esSuper ? pendientesN : 0;

  useEffect(() => { if (estado === 'fuera' || estado === 'sinconfig') router.replace('/login'); }, [estado, router]);
  useEffect(() => {
    if (estado !== 'dentro') return;
    if (esSuper && (ruta === '/lanzar' || ruta === '/servicios')) router.replace('/reporte');
    if (!MOSTRAR_SERVICIOS && ruta === '/servicios') router.replace(esSuper ? '/reporte' : '/lanzar');
    if (!esAdmin && ruta === '/gestion') router.replace('/lanzar');
  }, [estado, esSuper, esAdmin, ruta, router]);

  useEffect(() => {
    if (!MOSTRAR_SERVICIOS || !persona || !grupo || esSuper) return;
    let vivo = true;
    void supabase().from('servicios').select('id', { count: 'exact', head: true })
      .eq('grupo_id', grupo.id).eq('lanzado_por', persona.id).eq('estado', 'abierto')
      .then(({ count }) => { if (vivo) setPendientes(count ?? 0); });
    return () => { vivo = false; };
  }, [persona, grupo, esSuper, ruta]);

  if (estado !== 'dentro' || !persona) {
    return <div className="auth"><div className="a-wrap"><div className="a-load"><span className="spin" />Cargando…</div></div></div>;
  }

  const tabs: { href: string; icono: NombreIcono; texto: string; visible: boolean; badge?: number }[] = [
    { href: '/lanzar', icono: 'send', texto: 'Lanzar', visible: !esSuper },
    { href: '/servicios', icono: 'list-checks', texto: 'Servicios', visible: !esSuper && MOSTRAR_SERVICIOS, badge: pendientes },
    { href: '/reporte', icono: 'chart-column', texto: 'Reporte', visible: true },
    { href: '/gestion', icono: 'settings', texto: 'Gestión', visible: esAdmin },
  ];
  const conBarra = ruta === '/lanzar' && puedeLanzar;
  const rolTexto = esSuper ? 'Super administrador' : rol === 'admin' ? 'Administrador' : 'Usuario';

  return (
    <>
      <div className="wrap">
        <header className="top">
          <div className="brand">
            <span className="logo-img" role={logoListo ? 'img' : undefined} aria-hidden={logoListo ? undefined : true}
              aria-label={logoListo ? (logo && grupo ? `Logo de ${grupo.nombre}` : 'Kolvia') : undefined}
              style={logoListo ? { backgroundImage: `url("${logo ?? '/kolvia-icon.png'}")` } : undefined} />
            <div className="bt"><b>Lanzador</b>
              <button type="button" className="gsub" onClick={() => setHojaGrupo(true)} aria-label="Cambiar de grupo">
                {grupo ? grupo.nombre : 'Sin grupo'}<Icono n="chevron-down" />
              </button>
            </div>
          </div>
          <button type="button" className="yo" onClick={() => setHojaMenu(true)} aria-label="Mi cuenta">
            <span className="av">{inicial(persona.nombre)}</span>
            <span className="nm">{persona.nombre.split(' ')[0]}</span>
          </button>
        </header>
        <main className={conBarra ? 'con-barra' : ''}>
          {grupo ? children : (
            <div className="empty"><Icono n="users" />{esSuper ? 'Aún no hay grupos. Crea el primero en Gestión.' : 'Todavía no perteneces a ningún grupo. Pídele a tu administrador que te agregue.'}
              {esSuper && <Link className="btn primary" href="/gestion">Ir a Gestión</Link>}</div>
          )}
          <Credito />
        </main>
      </div>

      <nav className="tabs" aria-label="Secciones"><div className="in">
        {tabs.filter((t) => t.visible).map((t) => (
          <Link key={t.href} href={t.href} className={ruta === t.href ? 'on' : ''} aria-current={ruta === t.href ? 'page' : undefined}>
            <span className="ib"><Icono n={t.icono} />{!!t.badge && <span className="count">{t.badge}</span>}</span>{t.texto}
          </Link>
        ))}
      </div></nav>

      <Hoja abierta={hojaGrupo} onCerrar={() => setHojaGrupo(false)}>
        <div className="sheet-title">Tus grupos</div>
        {grupos.length === 0 && <p className="hint">Aún no tienes grupos.</p>}
        {grupos.map((g) => (
          <button key={g.id} type="button" className={`gpick ${grupo?.id === g.id ? 'on' : ''}`} onClick={() => { elegirGrupo(g.id); setHojaGrupo(false); }}>
            <span className="tile"><Icono n="users" /></span><span className="gt"><b>{g.nombre}</b><small>Meta: {g.meta_semanal} aportes por semana</small></span>
            {grupo?.id === g.id && <Icono n="check" />}
          </button>
        ))}
      </Hoja>

      <Hoja abierta={hojaMenu} onCerrar={() => setHojaMenu(false)}>
        <div className="me"><span className="av big">{inicial(persona.nombre)}</span>
          <div><b>{persona.nombre}</b><small>{persona.celular ? `+57 ${persona.celular}` : ''}</small></div></div>
        <span className={`pill ${esAdmin ? 'adm' : 'usr'}`}>{rolTexto}</span>
        <button type="button" className="btn ghost" onClick={async () => { setHojaMenu(false); await salir(); router.replace('/login'); }}>
          <Icono n="log-out" />Cerrar sesión
        </button>
        <Credito />
      </Hoja>
    </>
  );
}
