'use client';
import { useState } from 'react';
import { Icono } from './Icono';
import { useToast } from './Toast';
import { copiarImagen, descargar, nombreArchivo } from '@/lib/compartir';
import { usarLogo } from '@/lib/imagen';

/** Copia el reporte como imagen para pegarlo en WhatsApp. `crear` dibuja la imagen en el momento. */
export function AccionesImagen({ crear, nombre, logo, desactivado = false }: {
  crear: () => Promise<Blob>; nombre: string; logo?: string | null; desactivado?: boolean;
}) {
  const toast = useToast();
  const [ocupado, setOcupado] = useState(false);
  const copiar = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      usarLogo(logo);
      const blob = await crear();
      if (await copiarImagen(blob)) toast('Imagen copiada: pégala en WhatsApp');
      else { descargar(blob, nombreArchivo(nombre)); toast('Tu navegador no permite copiar imágenes: la descargamos'); }
    } catch { toast('No se pudo crear la imagen'); }
    setOcupado(false);
  };
  return (
    <button type="button" className="btn ghost" disabled={desactivado || ocupado} onClick={() => void copiar()}>
      <Icono n="image" />{ocupado ? 'Creando imagen…' : 'Copiar imagen'}</button>
  );
}
