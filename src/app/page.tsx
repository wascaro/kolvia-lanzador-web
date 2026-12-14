'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSesion } from '@/lib/sesion';

export default function Inicio() {
  const { estado, esSuper, puedeLanzar } = useSesion();
  const router = useRouter();
  useEffect(() => {
    if (estado === 'fuera' || estado === 'sinconfig') router.replace('/login');
    if (estado === 'dentro') router.replace(esSuper || !puedeLanzar ? '/reporte' : '/lanzar');
  }, [estado, esSuper, puedeLanzar, router]);
  return <div className="auth"><div className="a-wrap"><div className="a-load"><span className="spin" />Cargando…</div></div></div>;
}
