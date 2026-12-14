'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

/** Logo del grupo (PNG en base64). Si la columna aún no existe o falla, devuelve null y se usa el de Kolvia. */
export function useLogoGrupo(grupoId: string | undefined) {
  const [res, setRes] = useState<{ g: string; logo: string | null } | null>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!grupoId) return;
    let vivo = true;
    void supabase().from('grupos').select('logo').eq('id', grupoId).maybeSingle().then(({ data, error }) => {
      if (vivo) setRes({ g: grupoId, logo: error ? null : ((data as { logo: string | null } | null)?.logo ?? null) });
    });
    return () => { vivo = false; };
  }, [grupoId, v]);
  const recargar = useCallback(() => setV((x) => x + 1), []);
  useEffect(() => { // un cambio de logo en Gestión se refleja de inmediato en el encabezado
    window.addEventListener('logo-grupo', recargar);
    return () => window.removeEventListener('logo-grupo', recargar);
  }, [recargar]);
  const listo = !!res && res.g === grupoId;
  return { logo: listo ? res.logo : null, cargado: listo || !grupoId, recargar };
}

/** Reduce una imagen elegida a un PNG de hasta 256 px (se vuelve a codificar: nunca se guarda el archivo original). */
export async function logoDesdeArchivo(file: File): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error('Elige una imagen PNG o JPG');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la imagen')); i.src = url; });
    for (const lado of [256, 192, 128]) {
      const k = Math.min(1, lado / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL('image/png');
      if (data.length <= 150000) return data;
    }
    throw new Error('La imagen es muy pesada; prueba con una más simple');
  } finally { URL.revokeObjectURL(url); }
}
