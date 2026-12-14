'use client';
import { Icono } from './Icono';

export function Buscador({ valor, onCambio, placeholder = 'Buscar integrante' }: { valor: string; onCambio: (v: string) => void; placeholder?: string }) {
  return (
    <div className="buscador">
      <Icono n="search" />
      <input type="text" inputMode="search" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoComplete="off" />
      {valor && <button type="button" aria-label="Borrar búsqueda" onClick={() => onCambio('')}><Icono n="x" /></button>}
    </div>
  );
}
