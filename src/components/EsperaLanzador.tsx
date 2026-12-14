'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icono } from './Icono';
import { useSesion } from '@/lib/sesion';

/** Pantalla para quien aún no tiene habilitado el lanzador (piloto gradual). */
export function EsperaLanzador() {
  const { grupo, recargar } = useSesion();
  const [buscando, setBuscando] = useState(false);
  return (
    <div className="espera" data-testid="espera-lanzador">
      <span className="espera-ic"><Icono n="send" /></span>
      <h1 className="h1">Muy pronto podrás lanzar desde aquí</h1>
      <p className="sub">
        Estamos probando el lanzador de servicios con un grupo pequeño de compañeros{grupo ? ` de ${grupo.nombre}` : ''}.
        Cuando tu administrador te lo habilite, esta pantalla se convertirá en el lanzador.
      </p>
      <ul className="espera-lista">
        <li><Icono n="check" />Lanzas un servicio en pocos pasos y se guarda con su número.</li>
        <li><Icono n="check" />Copias el mensaje listo para tu grupo de WhatsApp.</li>
        <li><Icono n="check" />Marcas quién lo tomó para que cuente en tu reporte.</li>
      </ul>
      <Link href="/reporte" className="btn primary"><Icono n="chart-column" />Ver mi reporte</Link>
      <button type="button" className="btn ghost" disabled={buscando} onClick={async () => { setBuscando(true); await recargar(); setBuscando(false); }}>
        {buscando ? 'Revisando…' : 'Ya me habilitaron, actualizar'}</button>
    </div>
  );
}
