import { Icono } from './Icono';

export function Credito({ oscuro = false }: { oscuro?: boolean }) {
  return (
    <a className={`credito${oscuro ? ' osc' : ''}`} href="https://www.kolvia.com.co/" target="_blank" rel="noopener noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={oscuro ? '/kolvia-icon-claro.png' : '/kolvia-icon.png'} alt="" />
      <span>Desarrollado por <b>Kolvia</b></span><Icono n="external-link" />
    </a>
  );
}
