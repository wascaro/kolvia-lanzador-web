// Reglas y textos del lanzador (precios, tipos, mensaje de WhatsApp). Sin dependencias de React.
import type { NombreIcono } from './iconos';

export type TipoServicio = 'pasajero' | 'pacha' | 'expreso' | 'encomienda';
export type RutaServicio = 'villavo' | 'acacias';

export const TIPOS: { id: TipoServicio; nombre: string; icono: string; ic: NombreIcono; desc: string }[] = [
  { id: 'pasajero', nombre: 'Pasajero', icono: '👤', ic: 'user', desc: '1 o 2, recorridos distintos' },
  { id: 'pacha', nombre: 'Pacha', icono: '👥', ic: 'users', desc: '2 pax, mismo recorrido' },
  { id: 'expreso', nombre: 'Expreso', icono: '🚗', ic: 'car', desc: 'Carro completo' },
  { id: 'encomienda', nombre: 'Encomienda', icono: '📦', ic: 'package', desc: 'Paquete o sobre' },
];
export const RUTAS: Record<RutaServicio, { a: string; b: string }> = {
  villavo: { a: 'Villavicencio', b: 'Bogotá' },
  acacias: { a: 'Acacías', b: 'Bogotá' },
};
export const PRECIOS: Record<RutaServicio, Record<TipoServicio, number>> = {
  villavo: { pasajero: 130000, pacha: 260000, expreso: 360000, encomienda: 50000 },
  acacias: { pasajero: 220000, pacha: 400000, expreso: 480000, encomienda: 70000 },
};
export const OPCIONES_EXTRA = 3;
export const pasoDe = (t: TipoServicio) => (t === 'encomienda' ? 5000 : 10000);
export const tipoDe = (id: string) => TIPOS.find((t) => t.id === id);

/** Aportes que suma un servicio (pasajero 1 c/u, pacha 2, expreso 4, encomienda 1). */
export const pesoServicio = (tipo: TipoServicio, cantidad: number) =>
  tipo === 'pasajero' ? cantidad : tipo === 'pacha' ? 2 : tipo === 'expreso' ? 4 : 1;

export const pad = (n: number) => String(n).padStart(2, '0');
export const money = (n: number) => (n > 0 ? '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '$—');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const hoyStr = () => ymd(new Date());
export const mananaStr = () => ymd(new Date(Date.now() + 864e5));

export function hora12(hhmm: string) {
  if (!hhmm) return '';
  const [h0, m] = hhmm.split(':').map(Number);
  return `${h0 % 12 || 12}:${pad(m)} ${h0 < 12 ? 'am' : 'pm'}`;
}
export function fechaLarga(f: string) {
  if (!f) return '';
  const [y, m, d] = f.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const pre = f === hoyStr() ? 'hoy ' : f === mananaStr() ? 'mañana ' : '';
  return cap(`${pre}${DIAS[dt.getDay()]} ${d} ${MESES[m - 1]}`);
}
export const inicial = (n?: string | null) => (String(n || '?').trim()[0] || '?').toUpperCase();

export interface BorradorServicio {
  tipo: TipoServicio; cantidad: number; origen: string; destino: string;
  fecha: string; hora: string; ya: boolean; precio: number;
  silla: boolean; equipaje: boolean; barrio: string; barrio2: string; nota: string;
  numero?: number | null;
}

export function mensaje(s: BorradorServicio): string {
  const t = tipoDe(s.tipo)!;
  const L: string[] = [];
  const dos = s.tipo === 'pasajero' && s.cantidad === 2;
  const titulo = s.tipo === 'pasajero' ? (dos ? '2 PASAJEROS' : 'PASAJERO') : t.nombre.toUpperCase();
  L.push(`${t.icono} *${titulo}*${s.numero ? ' · #' + s.numero : ''}`);
  L.push(`📍 ${s.origen} → ${s.destino}`);
  if (s.ya && s.fecha === hoyStr()) L.push(`🕐 Sale ya · ${hora12(s.hora)}`);
  else if (s.fecha) L.push(`🕐 ${fechaLarga(s.fecha)}${s.hora ? ' · ' + hora12(s.hora) : ''}`);
  L.push(`💰 ${s.precio > 0 ? money(s.precio) + (dos ? ' c/u' : '') : '(elige el precio)'}`);
  if (s.silla) L.push('💺 Pide silla de adelante');
  if (s.equipaje) L.push('🧳 Lleva equipaje grande');
  if (dos && (s.barrio || s.barrio2)) {
    if (s.barrio) L.push(`🏘️ Pasajero 1 recoge en: ${s.barrio}`);
    if (s.barrio2) L.push(`🏘️ Pasajero 2 recoge en: ${s.barrio2}`);
  } else if (s.barrio) L.push(`🏘️ Recoge en: ${s.barrio}`);
  if (s.nota) L.push(`📝 ${s.nota}`);
  return L.join('\n');
}
export const waLink = (m: string) => 'https://wa.me/?text=' + encodeURIComponent(m);

/** Lunes (YYYY-MM-DD) de la semana de una fecha. */
export function lunesDe(d: Date): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return ymd(x);
}
export function sumarDias(f: string, n: number): string {
  const [y, m, d] = f.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n));
}
export function rangoSemana(lunes: string): string {
  const dom = sumarDias(lunes, 6);
  const [, m1, d1] = lunes.split('-').map(Number);
  const [, m2, d2] = dom.split('-').map(Number);
  return m1 === m2 ? `${d1} – ${d2} ${MESES[m2 - 1]}` : `${d1} ${MESES[m1 - 1]} – ${d2} ${MESES[m2 - 1]}`;
}

export interface MetricaFila {
  persona_id: string; nombre: string;
  aporte_pasajeros: number; aporte_expresos: number; aporte_encomiendas: number; aportes: number;
  tomado_pasajeros: number; tomado_expresos: number; tomado_encomiendas: number; tomado: number;
  neto: number; meta: number; cuota: number; balance: number | null;
  estado: 'cumplio' | 'no_cumple' | 'critico' | 'nuevo_ingreso'; motivo: string | null;
  es_historico?: boolean; // dato del histórico importado: sin desglose por tipo
}
const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

/** Tarjeta para copiar y pegar en el grupo (formato de la skill conteo-lobos). */
export function tarjeta(m: MetricaFila): string {
  const L = [`*${m.nombre.toUpperCase()}*`, '*APORTES*'];
  if (m.aporte_pasajeros) L.push(plural(m.aporte_pasajeros, 'pasajero', 'pasajeros'));
  if (m.aporte_expresos) L.push(plural(m.aporte_expresos, 'expreso', 'expresos'));
  if (m.aporte_encomiendas) L.push(plural(m.aporte_encomiendas, 'encomienda', 'encomiendas'));
  if (m.aportes === 0) L.push('0 aportes');
  L.push('*SE BENEFICIO EN*');
  if (m.tomado === 0) L.push('0');
  else {
    if (m.tomado_pasajeros) L.push(plural(m.tomado_pasajeros, 'pasajero', 'pasajeros'));
    if (m.tomado_expresos) L.push(plural(m.tomado_expresos, 'expreso', 'expresos'));
    if (m.tomado_encomiendas) L.push(plural(m.tomado_encomiendas, 'encomienda', 'encomiendas'));
  }
  L.push('*TOTAL APORTES*', plural(m.aportes, 'aporte', 'aportes'));
  const aviso = (m.estado !== 'nuevo_ingreso' && m.aportes < m.meta ? ' ⚠️' : '') + (m.tomado > m.aportes ? ' ⭕' : '');
  L[L.length - 1] += aviso;
  return L.join('\n');
}

export const ESTADOS = {
  cumplio: { texto: 'Cumplió', clase: 'ok' },
  no_cumple: { texto: 'No cumple', clase: 'falta' },
  critico: { texto: 'Crítico', clase: 'solo' },
  nuevo_ingreso: { texto: 'Nuevo ingreso', clase: 'nuevo' },
} as const;
