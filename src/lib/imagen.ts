// Imágenes de los reportes (PNG) para compartir por WhatsApp. Se dibujan en un canvas con la fuente de la marca.
import type { EstadoSemana } from './estados.ts';

type Ctx = CanvasRenderingContext2D;
export const PAL = {
  bg: '#F5F0E4', card: '#FFFFFF', ink: '#16231D', muted: '#69726C', soft: '#4E5A53', line: '#E3D9C2', fill: '#EFE7D5',
  green: '#0B3D2E', greenSoft: '#DDEBE3', gold: '#C9A24B', goldText: '#8A6A1F', goldSoft: '#F3E9CF',
  red: '#B4382E', redSoft: '#F8E3DF', blue: '#33449A', blueSoft: '#E3E8F8', champ: '#D9C89E',
};
const F = "Poppins, system-ui, -apple-system, 'Segoe UI', sans-serif";
const PAD = 40;

const LOGO_KOLVIA = '/kolvia-icon.png';
let logoSrc: string = LOGO_KOLVIA;
let logo: HTMLImageElement | null = null;
/** Logo del grupo para el encabezado de las imágenes; sin logo se usa el de Kolvia. */
export function usarLogo(src: string | null | undefined) { logoSrc = src || LOGO_KOLVIA; }
const cargarImagen = (src: string) => new Promise<HTMLImageElement | null>((ok) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src;
});
async function preparar() {
  await Promise.all(['400', '500', '600', '700', '800'].map((w) => document.fonts.load(`${w} 16px Poppins`).catch(() => [])));
  logo = (await cargarImagen(logoSrc)) ?? (logoSrc !== LOGO_KOLVIA ? await cargarImagen(LOGO_KOLVIA) : null);
}

/** Dibuja dos veces: una para medir el alto y otra con el lienzo del tamaño exacto. */
async function generar(ancho: number, dibujar: (ctx: Ctx, w: number) => number): Promise<Blob> {
  await preparar();
  const m = document.createElement('canvas'); m.width = 10; m.height = 10;
  const alto = Math.ceil(dibujar(m.getContext('2d')!, ancho));
  const esc = 2;
  const c = document.createElement('canvas'); c.width = ancho * esc; c.height = alto * esc;
  const ctx = c.getContext('2d')!;
  ctx.scale(esc, esc);
  ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, ancho, alto);
  dibujar(ctx, ancho);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('No se pudo crear la imagen'))), 'image/png'));
}

// ---- primitivas
const fuente = (ctx: Ctx, size: number, weight = 500) => { ctx.font = `${weight} ${size}px ${F}`; };
function ruta(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k); ctx.closePath();
}
function caja(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, dash?: number[]) {
  ruta(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.setLineDash(dash ?? []); ctx.stroke(); ctx.setLineDash([]); }
}
function recortar(ctx: Ctx, s: string, max: number) {
  if (ctx.measureText(s).width <= max) return s;
  let t = s; while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}
interface OpTxt { size?: number; weight?: number; color?: string; align?: CanvasTextAlign; max?: number }
function txt(ctx: Ctx, s: string, x: number, y: number, o: OpTxt = {}) {
  fuente(ctx, o.size ?? 15, o.weight ?? 500);
  ctx.fillStyle = o.color ?? PAL.ink; ctx.textAlign = o.align ?? 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(o.max ? recortar(ctx, s, o.max) : s, x, y);
}
function lineas(ctx: Ctx, s: string, max: number, size: number, weight = 500): string[] {
  fuente(ctx, size, weight);
  const out: string[] = []; let cur = '';
  for (const p of s.split(/\s+/)) {
    const t = cur ? `${cur} ${p}` : p;
    if (ctx.measureText(t).width > max && cur) { out.push(cur); cur = p; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}
/** Párrafo con salto de línea automático; devuelve el alto usado. */
function parrafo(ctx: Ctx, s: string, x: number, y: number, max: number, o: OpTxt & { alto?: number } = {}): number {
  const size = o.size ?? 15, alto = o.alto ?? Math.round(size * 1.45);
  const ls = lineas(ctx, s, max, size, o.weight ?? 500);
  ls.forEach((l, i) => txt(ctx, l, x, y + alto / 2 + i * alto, { ...o, max: undefined }));
  return ls.length * alto;
}
function pill(ctx: Ctx, s: string, x: number, cy: number, fondo: string, color: string, size = 14): number {
  fuente(ctx, size, 700);
  const w = ctx.measureText(s).width + 26, h = size + 14;
  caja(ctx, x, cy - h / 2, w, h, h / 2, fondo);
  txt(ctx, s, x + 13, cy + 1, { size, weight: 700, color });
  return w;
}
function cabecera(ctx: Ctx, w: number, titulo: string, sub: string): number {
  if (logo) { // cabe en un recuadro de 64×64 sin deformarse
    const k = Math.min(64 / logo.width, 64 / logo.height), lw = logo.width * k, lh = logo.height * k;
    ctx.drawImage(logo, PAD + (64 - lw) / 2, 28 + (64 - lh) / 2, lw, lh);
  }
  txt(ctx, titulo, PAD + 80, 50, { size: 28, weight: 800, max: w - PAD * 2 - 80 });
  const h = parrafo(ctx, sub, PAD + 80, 72, w - PAD * 2 - 80, { size: 15, color: PAL.muted });
  return Math.max(110, 72 + h + 22);
}
function kpis(ctx: Ctx, x: number, y: number, w: number, items: { v: string; l: string; color?: string }[]): number {
  const gap = 16, cw = (w - gap * (items.length - 1)) / items.length, h = 92;
  items.forEach((it, i) => {
    const cx = x + i * (cw + gap);
    caja(ctx, cx, y, cw, h, 20, PAL.card, PAL.line);
    txt(ctx, it.v, cx + 24, y + 38, { size: 34, weight: 800, color: it.color ?? PAL.ink });
    txt(ctx, it.l, cx + 24, y + 71, { size: 14, color: PAL.muted, max: cw - 40 });
  });
  return h;
}
function pie(ctx: Ctx, w: number, y: number): number {
  txt(ctx, 'Lanzador Kolvia · www.kolvia.com.co', w - PAD, y + 14, { size: 12, color: PAL.muted, align: 'right' });
  return 40;
}
export const COLOR_ESTADO: Record<EstadoSemana | 'nuevo_ingreso', { f: string; c: string; t: string }> = {
  cumplio: { f: PAL.greenSoft, c: '#17703F', t: 'Cumplió' }, no_cumple: { f: PAL.goldSoft, c: PAL.goldText, t: 'No cumple' },
  critico: { f: PAL.redSoft, c: PAL.red, t: 'Crítico' }, nuevo_ingreso: { f: PAL.blueSoft, c: PAL.blue, t: 'Nuevo ingreso' },
};
const nivel = (ratio: number | null, ok: number, medio: number) => (ratio === null ? PAL.muted : ratio >= ok ? '#17703F' : ratio >= medio ? '#B25E0B' : PAL.red);

// ---- 1. Cumplimiento de aportes (semana)
export interface FilaCumplimiento {
  nombre: string; primeraSemana: boolean; aportes: number; pas: number; exp: number; enc: number; historico: boolean;
  tomado: number; neto: number; cuota: number; balance: number | null; estado: EstadoSemana | 'nuevo_ingreso'; motivo: string | null;
}
export interface DatosCumplimiento {
  grupo: string; rango: string; meta: number; filas: FilaCumplimiento[];
  kpi: { cumplieron: number; noCumplen: number; criticos: number; nuevos: number; aportes: number }; filtro?: string;
}
export const imagenCumplimiento = (d: DatosCumplimiento) => generar(1540, (ctx, w) => {
  const sub = `Cuota: ${d.meta} aportes · pasajero 1 · pacha 2 · expreso 4 · encomienda 1 · Cuota = aportes ÷ ${d.meta} · Balance = aportes ÷ tomado · Neto = aportes – tomado${d.filtro ? ` · Filtro: ${d.filtro}` : ''}`;
  let y = cabecera(ctx, w, `${d.grupo} · Cumplimiento de aportes · ${d.rango}`, sub);
  const items = [{ v: String(d.kpi.cumplieron), l: 'cumplieron', color: '#17703F' }, { v: String(d.kpi.noCumplen), l: 'no cumplen', color: '#B25E0B' }, { v: String(d.kpi.criticos), l: 'críticos', color: PAL.red }];
  if (d.kpi.nuevos) items.push({ v: String(d.kpi.nuevos), l: 'nuevo ingreso', color: PAL.blue });
  items.push({ v: String(d.kpi.aportes), l: 'aportes en la semana', color: PAL.ink });
  y += kpis(ctx, PAD, y, w - PAD * 2, items) + 22;

  const cols = [
    { t: 'Miembro', w: 230, a: 'left' }, { t: 'Aportes', w: 210, a: 'left' }, { t: 'Total', w: 80, a: 'center' }, { t: 'Tomado', w: 80, a: 'center' },
    { t: 'Neto', w: 70, a: 'center' }, { t: 'Cuota', w: 80, a: 'center' }, { t: 'Balance', w: 90, a: 'center' }, { t: 'Estado', w: 140, a: 'left' }, { t: 'Motivo', w: 0, a: 'left' },
  ] as const;
  const inner = w - PAD * 2 - 48;
  const fijo = cols.reduce((s, c) => s + c.w, 0);
  const anchos = cols.map((c) => c.w || inner - fijo);
  const xs = anchos.reduce<number[]>((a, v, i) => [...a, i ? a[i - 1] + anchos[i - 1] : PAD + 24], []);
  const rowH = 46, alto = 64 + Math.max(1, d.filas.length) * rowH + 16;
  caja(ctx, PAD, y, w - PAD * 2, alto, 24, PAL.card);
  cols.forEach((c, i) => {
    const cx = c.a === 'center' ? xs[i] + anchos[i] / 2 : xs[i];
    txt(ctx, c.t, cx, y + 32, { size: 14, weight: 600, color: PAL.muted, align: c.a });
  });
  ctx.strokeStyle = PAL.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(PAD + 24, y + 56); ctx.lineTo(w - PAD - 24, y + 56); ctx.stroke();
  if (d.filas.length === 0) txt(ctx, 'Sin integrantes con este filtro.', PAD + 24, y + 56 + rowH / 2 + 8, { color: PAL.muted });
  d.filas.forEach((f, i) => {
    const cy = y + 64 + i * rowH + rowH / 2;
    if (i) { ctx.strokeStyle = PAL.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(PAD + 24, cy - rowH / 2); ctx.lineTo(w - PAD - 24, cy - rowH / 2); ctx.stroke(); }
    fuente(ctx, 16, 600); const nw = Math.min(ctx.measureText(f.nombre).width, anchos[0] - 10);
    txt(ctx, f.nombre, xs[0], cy, { size: 16, weight: 600, max: anchos[0] - 10 });
    if (f.primeraSemana && nw < anchos[0] - 70) txt(ctx, '1ª semana', xs[0] + nw + 8, cy, { size: 12, weight: 700, color: PAL.blue });
    const desglose = f.historico ? '—' : [f.pas && `${f.pas} pas`, f.exp && `${f.exp} exp`, f.enc && `${f.enc} enc`].filter(Boolean).join(', ') || '—';
    txt(ctx, desglose, xs[1], cy, { size: 14, color: PAL.soft, max: anchos[1] - 10 });
    ctx.fillStyle = '#F3F1EA'; ctx.fillRect(xs[2], cy - rowH / 2 + 1, anchos[2], rowH - 1);
    txt(ctx, String(f.aportes), xs[2] + anchos[2] / 2, cy, { size: 17, weight: 800, align: 'center' });
    txt(ctx, String(f.tomado), xs[3] + anchos[3] / 2, cy, { size: 16, align: 'center' });
    txt(ctx, `${f.neto > 0 ? '+' : ''}${f.neto}`, xs[4] + anchos[4] / 2, cy, { size: 16, weight: 700, align: 'center', color: f.neto < 0 ? PAL.red : '#17703F' });
    txt(ctx, `${Math.round(f.cuota * 100)}%`, xs[5] + anchos[5] / 2, cy, { size: 16, weight: 700, align: 'center', color: nivel(f.cuota, 1, 0.7) });
    txt(ctx, f.balance === null ? '—' : `${Math.round(f.balance * 100)}%`, xs[6] + anchos[6] / 2, cy, { size: 16, weight: 700, align: 'center', color: nivel(f.balance, 0.9, 0.7) });
    const e = COLOR_ESTADO[f.estado]; pill(ctx, e.t, xs[7], cy, e.f, e.c);
    txt(ctx, (f.motivo ?? '—').replace(/\. /g, ' · ').replace(/^Dato histórico.*$/, 'Dato histórico'), xs[8], cy, { size: 14, color: PAL.soft, max: anchos[8] });
  });
  y += alto + 22;
  const cajas = [
    { t: 'Cumplió', c: '#17703F', x: `Cuota de 100 % o más y balance de 90 % o más (o no tomó nada).` },
    { t: 'No cumple', c: '#B25E0B', x: 'Cuota entre 70 % y 99 %, o balance entre 70 % y 89 %. Quien no tomó nada y aportó 5 o más queda aquí, no en crítico.' },
    { t: 'Crítico', c: PAL.red, x: 'Cuota por debajo de 70 % (y no aplica lo anterior), o balance por debajo de 70 %: toma mucho más de lo que aporta.' },
  ];
  const cw = (w - PAD * 2 - 32) / 3;
  const hh = Math.max(...cajas.map((b) => 56 + lineas(ctx, b.x, cw - 40, 15).length * 22)) + 8;
  cajas.forEach((b, i) => { const bx = PAD + i * (cw + 16); caja(ctx, bx, y, cw, hh, 20, PAL.card); txt(ctx, b.t, bx + 20, y + 28, { size: 17, weight: 700, color: b.c }); parrafo(ctx, b.x, bx + 20, y + 46, cw - 40, { size: 15, color: PAL.soft, alto: 22 }); });
  y += hh + 8;
  return y + pie(ctx, w, y);
});

// ---- 2. Flujo y señales (semana)
export interface DatosFlujo {
  grupo: string; rango: string; titulo: string; publicaciones: number; tomadas: number; aportes: number;
  dias: { etiqueta: string; publicadas: number; tomadas: number }[]; picos: string; senales: { titulo: string; texto: string }[]; nota: string;
}
export const imagenFlujo = (d: DatosFlujo) => generar(1000, (ctx, w) => {
  let y = cabecera(ctx, w, `${d.grupo} · Flujo y señales · ${d.titulo}`, d.rango);
  const pct = d.publicaciones ? Math.round((d.tomadas / d.publicaciones) * 100) : 0;
  y += kpis(ctx, PAD, y, w - PAD * 2, [{ v: String(d.publicaciones), l: 'publicaciones' }, { v: String(d.tomadas), l: `tomadas y confirmadas (${pct} %)` }, { v: String(d.aportes), l: 'aportes en la semana' }]) + 20;

  const pico = lineas(ctx, d.picos || ' ', w - PAD * 2 - 64, 14).length * 20;
  const ch = 330 + pico;
  caja(ctx, PAD, y, w - PAD * 2, ch, 24, PAL.card);
  txt(ctx, 'Publicaciones por día', PAD + 32, y + 40, { size: 20, weight: 800 });
  const gx = PAD + 56, gw = w - PAD * 2 - 88, gy = y + 100, gh = 140;
  const max = Math.max(5, ...d.dias.map((x) => x.publicadas));
  const bw = Math.min(70, gw / d.dias.length - 18);
  d.dias.forEach((dia, i) => {
    const cx = gx + (gw / d.dias.length) * (i + 0.5);
    const hT = (dia.publicadas / max) * gh, hO = (dia.tomadas / max) * gh;
    if (dia.publicadas) {
      ruta(ctx, cx - bw / 2, gy + gh - hT, bw, hT, 6); ctx.fillStyle = PAL.champ; ctx.fill();
      if (hO) { ctx.save(); ruta(ctx, cx - bw / 2, gy + gh - hT, bw, hT, 6); ctx.clip(); ctx.fillStyle = PAL.green; ctx.fillRect(cx - bw / 2, gy + gh - hO, bw, hO); ctx.restore(); }
    }
    txt(ctx, String(dia.publicadas), cx, gy + gh - hT - 14, { size: 15, weight: 700, align: 'center' });
    txt(ctx, dia.etiqueta, cx, gy + gh + 22, { size: 13, color: PAL.muted, align: 'center' });
  });
  const ly = y + 100 + gh + 54;
  caja(ctx, PAD + 32, ly - 6, 12, 12, 3, PAL.champ); txt(ctx, 'sin tomar', PAD + 52, ly, { size: 13, color: PAL.soft });
  caja(ctx, PAD + 140, ly - 6, 12, 12, 3, PAL.green); txt(ctx, 'tomadas y confirmadas', PAD + 160, ly, { size: 13, color: PAL.soft });
  parrafo(ctx, d.picos, PAD + 32, ly + 18, w - PAD * 2 - 64, { size: 14, color: PAL.muted, alto: 20 });
  y += ch + 20;

  const bloques = d.senales.map((s) => ({ s, h: 28 + lineas(ctx, s.texto, w - PAD * 2 - 160, 15).length * 22 + 14 }));
  const notaH = lineas(ctx, d.nota, w - PAD * 2 - 64, 13).length * 18;
  const sh = 70 + (bloques.length ? bloques.reduce((t, b) => t + b.h, 0) : 40) + notaH + 36;
  caja(ctx, PAD, y, w - PAD * 2, sh, 24, PAL.card);
  txt(ctx, 'Señales a revisar: ofertas parecidas que nadie tomó', PAD + 32, y + 40, { size: 20, weight: 800, max: w - PAD * 2 - 64 });
  let sy = y + 72;
  if (!bloques.length) txt(ctx, 'Sin señales a revisar esta semana.', PAD + 32, sy + 12, { size: 15, color: PAL.muted });
  bloques.forEach((b, i) => {
    ctx.beginPath(); ctx.arc(PAD + 52, sy + 14, 17, 0, Math.PI * 2); ctx.fillStyle = PAL.goldSoft; ctx.fill();
    txt(ctx, String.fromCharCode(65 + i), PAD + 52, sy + 15, { size: 15, weight: 800, color: PAL.goldText, align: 'center' });
    txt(ctx, b.s.titulo, PAD + 86, sy + 12, { size: 16, weight: 700, max: w - PAD * 2 - 130 });
    parrafo(ctx, b.s.texto, PAD + 86, sy + 24, w - PAD * 2 - 130, { size: 15, color: PAL.soft, alto: 22 });
    sy += b.h;
  });
  parrafo(ctx, d.nota, PAD + 32, y + sh - notaH - 20, w - PAD * 2 - 64, { size: 13, color: PAL.muted, alto: 18 });
  y += sh + 14;
  return y + pie(ctx, w, y);
});

// ---- 3. Promedio de aportes
export interface FilaPromedioImg {
  nombre: string; celdas: { v: number | null; incompleta: boolean }[]; total: number; promedio: number | null; cumplidas: number; evaluadas: number;
  estado: 'cumple' | 'no_cumple' | 'critico' | 'nuevo'; serie?: number[];
}
export interface DatosPromedio {
  grupo: string; titulo: string; sub: string; meta: number; etiquetas: string[]; filas: FilaPromedioImg[]; nota: string; filtro?: string;
  kpi: { cumple: number; noCumple: number; critico: number };
}
const EST_PROM = { cumple: COLOR_ESTADO.cumplio, no_cumple: COLOR_ESTADO.no_cumple, critico: COLOR_ESTADO.critico, nuevo: COLOR_ESTADO.nuevo_ingreso };
const fmt1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const imagenPromedio = (d: DatosPromedio) => generar(Math.max(1200, 520 + d.etiquetas.length * 70), (ctx, w) => {
  let y = cabecera(ctx, w, `${d.grupo} · ${d.titulo}`, d.sub + (d.filtro ? ` · Filtro: ${d.filtro}` : ''));
  const lim = Math.round(d.meta * 0.7);
  y += kpis(ctx, PAD, y, w - PAD * 2, [
    { v: String(d.kpi.cumple), l: `promedio de ${d.meta} o más`, color: '#17703F' },
    { v: String(d.kpi.noCumple), l: `promedio entre ${lim} y ${String(d.meta - 0.1).replace('.', ',')}`, color: '#B25E0B' },
    { v: String(d.kpi.critico), l: `promedio por debajo de ${lim}`, color: PAL.red }]) + 22;
  const n = d.etiquetas.length, wk = 62;
  const fijos = [{ t: 'Miembro', w: 230, a: 'left' }, ...d.etiquetas.map((e) => ({ t: e, w: wk, a: 'center' })),
    { t: 'Total', w: 80, a: 'center' }, { t: 'Promedio', w: 100, a: 'center' }, { t: 'Semanas que cumplió', w: 170, a: 'center' }, { t: 'Estado', w: 150, a: 'left' }] as { t: string; w: number; a: CanvasTextAlign }[];
  const tw = fijos.reduce((s, c) => s + c.w, 0), inner = w - PAD * 2 - 48, extra = Math.max(0, (inner - tw) / 2);
  fijos[0].w += extra;
  const xs = fijos.reduce<number[]>((a, c, i) => [...a, i ? a[i - 1] + fijos[i - 1].w : PAD + 24], []);
  const rowH = 46, alto = 70 + Math.max(1, d.filas.length) * rowH + 16;
  caja(ctx, PAD, y, w - PAD * 2, alto, 24, PAL.card);
  fijos.forEach((c, i) => txt(ctx, c.t, c.a === 'center' ? xs[i] + c.w / 2 : xs[i], y + 34, { size: 13, weight: 600, color: PAL.muted, align: c.a, max: c.w - 6 }));
  ctx.strokeStyle = PAL.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(PAD + 24, y + 58); ctx.lineTo(w - PAD - 24, y + 58); ctx.stroke();
  d.filas.forEach((f, i) => {
    const cy = y + 70 + i * rowH + rowH / 2;
    if (i) { ctx.strokeStyle = PAL.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(PAD + 24, cy - rowH / 2); ctx.lineTo(w - PAD - 24, cy - rowH / 2); ctx.stroke(); }
    txt(ctx, f.nombre, xs[0], cy, { size: 16, weight: 600, max: fijos[0].w - 8 });
    f.celdas.forEach((c, k) => txt(ctx, c.v === null ? '—' : `${c.v}${c.incompleta ? '*' : ''}`, xs[1 + k] + wk / 2, cy, { size: 16, weight: 700, align: 'center', color: c.v === null || c.incompleta ? '#A9A99F' : c.v >= d.meta ? '#17703F' : '#B25E0B' }));
    const b = 1 + n;
    txt(ctx, String(f.total), xs[b] + 40, cy, { size: 16, align: 'center' });
    ctx.fillStyle = '#F3F1EA'; ctx.fillRect(xs[b + 1], cy - rowH / 2 + 1, fijos[b + 1].w, rowH - 1);
    txt(ctx, f.promedio === null ? '—' : fmt1(f.promedio), xs[b + 1] + 50, cy, { size: 17, weight: 800, align: 'center' });
    txt(ctx, f.evaluadas ? `${f.cumplidas} de ${f.evaluadas}` : '—', xs[b + 2] + 85, cy, { size: 16, align: 'center' });
    const e = EST_PROM[f.estado]; pill(ctx, f.estado === 'nuevo' ? 'Nuevo' : e.t === 'Cumplió' ? 'Cumple' : e.t, xs[b + 3], cy, e.f, e.c);
  });
  y += alto + 18;
  const h = parrafo(ctx, d.nota, PAD, y, w - PAD * 2, { size: 14, color: PAL.muted, alto: 21 });
  y += h + 10;
  return y + pie(ctx, w, y);
});

// ---- 4. Comparativo por integrante (matriz de semanas)
export interface DatosMatriz {
  grupo: string; sub: string; meta: number; etiquetas: string[];
  filas: { nombre: string; celdas: (number | null)[]; incompletas: boolean[]; promedio: number | null }[]; nota: string; filtro?: string;
}
export const imagenMatriz = (d: DatosMatriz) => generar(Math.max(1000, 200 + 330 + d.etiquetas.length * 54), (ctx, w) => {
  let y = cabecera(ctx, w, `${d.grupo} · Comparativo de aportes por integrante`, d.sub + (d.filtro ? ` · Filtro: ${d.filtro}` : ''));
  const nW = 220, cW = 54, pW = 90, rowH = 40;
  const alto = 70 + Math.max(1, d.filas.length) * rowH + 16;
  caja(ctx, PAD, y, w - PAD * 2, alto, 24, PAL.card);
  const x0 = PAD + 24;
  txt(ctx, 'Miembro', x0, y + 36, { size: 13, weight: 600, color: PAL.muted });
  d.etiquetas.forEach((e, i) => txt(ctx, e, x0 + nW + i * cW + cW / 2, y + 36, { size: 11, weight: 600, color: PAL.muted, align: 'center' }));
  txt(ctx, 'Promedio', x0 + nW + d.etiquetas.length * cW + pW / 2, y + 36, { size: 13, weight: 600, color: PAL.muted, align: 'center' });
  d.filas.forEach((f, i) => {
    const cy = y + 70 + i * rowH + rowH / 2;
    txt(ctx, f.nombre, x0, cy, { size: 15, weight: 600, max: nW - 10 });
    f.celdas.forEach((v, k) => {
      const cx = x0 + nW + k * cW + 3, bw = cW - 6;
      if (v === null) { txt(ctx, '—', cx + bw / 2, cy, { size: 14, color: '#B9B6AB', align: 'center' }); return; }
      if (f.incompletas[k]) { caja(ctx, cx, cy - 15, bw, 30, 8, '#FFFFFF', PAL.line, [4, 3]); txt(ctx, `${v}*`, cx + bw / 2, cy, { size: 14, weight: 700, color: '#8B8E88', align: 'center' }); return; }
      const ok = v >= d.meta;
      caja(ctx, cx, cy - 15, bw, 30, 8, ok ? PAL.greenSoft : PAL.goldSoft);
      txt(ctx, String(v), cx + bw / 2, cy, { size: 14, weight: 700, color: ok ? '#17703F' : '#B25E0B', align: 'center' });
    });
    txt(ctx, f.promedio === null ? '—' : fmt1(f.promedio), x0 + nW + d.etiquetas.length * cW + pW / 2, cy, { size: 15, weight: 800, align: 'center' });
  });
  y += alto + 18;
  y += parrafo(ctx, d.nota, PAD, y, w - PAD * 2, { size: 14, color: PAL.muted, alto: 21 }) + 10;
  return y + pie(ctx, w, y);
});

// ---- 5. Panorama del grupo (toda la historia)
export interface DatosPanorama {
  grupo: string; sub: string; meta: number;
  semanas: { etiqueta: string; aportes: number; pct: number | null; cumplio: number; no_cumple: number; critico: number; nuevo: number }[];
  kpi: { total: string; promedio: string; mejor: string; semanas: string };
}
export const imagenPanorama = (d: DatosPanorama) => generar(Math.max(1100, 300 + d.semanas.length * 46), (ctx, w) => {
  let y = cabecera(ctx, w, `${d.grupo} · Comportamiento del grupo`, d.sub);
  y += kpis(ctx, PAD, y, w - PAD * 2, [{ v: d.kpi.total, l: 'aportes en total' }, { v: d.kpi.promedio, l: 'promedio por semana' }, { v: d.kpi.mejor, l: 'mejor semana' }, { v: d.kpi.semanas, l: 'semanas con datos' }]) + 22;
  const n = d.semanas.length, gx = PAD + 70, gw = w - PAD * 2 - 110, paso = gw / Math.max(1, n), cada = n > 14 ? Math.ceil(n / 14) : 1;
  const etiquetas = (cy: number) => d.semanas.forEach((s, i) => { if (i % cada === 0 || i === n - 1) txt(ctx, s.etiqueta, gx + paso * (i + 0.5), cy, { size: 11, color: PAL.muted, align: 'center' }); });

  // A) aportes totales + % que cumplieron
  const ah = 380;
  caja(ctx, PAD, y, w - PAD * 2, ah, 24, PAL.card);
  txt(ctx, 'Aportes del grupo por semana', PAD + 32, y + 40, { size: 20, weight: 800 });
  txt(ctx, 'Barras: aportes totales · Línea: % de integrantes que cumplieron', PAD + 32, y + 66, { size: 13, color: PAL.muted });
  const gy = y + 110, gh = 200, max = Math.max(10, ...d.semanas.map((s) => s.aportes));
  ctx.strokeStyle = PAL.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();
  const bw = Math.min(30, paso - 8);
  d.semanas.forEach((s, i) => {
    const cx = gx + paso * (i + 0.5), h = (s.aportes / max) * gh;
    ruta(ctx, cx - bw / 2, gy + gh - h, bw, h, 5); ctx.fillStyle = PAL.green; ctx.fill();
    if (paso >= 30) txt(ctx, String(s.aportes), cx, gy + gh - h - 12, { size: 11, weight: 700, align: 'center' });
  });
  const pts = d.semanas.map((s, i) => (s.pct === null ? null : [gx + paso * (i + 0.5), gy + gh - s.pct * gh] as [number, number]));
  ctx.beginPath(); let abierto = false;
  pts.forEach((p) => { if (!p) { abierto = false; return; } if (!abierto) { ctx.moveTo(p[0], p[1]); abierto = true; } else ctx.lineTo(p[0], p[1]); });
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
  pts.forEach((p, i) => { if (!p) return; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.5; ctx.stroke(); if (paso >= 40) txt(ctx, `${Math.round((d.semanas[i].pct ?? 0) * 100)}%`, p[0], p[1] - 14, { size: 10, weight: 700, color: PAL.goldText, align: 'center' }); });
  etiquetas(gy + gh + 22);
  y += ah + 20;

  // B) estados por semana (apilado)
  const bh = 340;
  caja(ctx, PAD, y, w - PAD * 2, bh, 24, PAL.card);
  txt(ctx, 'Cómo está el grupo cada semana', PAD + 32, y + 40, { size: 20, weight: 800 });
  const leyenda: [string, string][] = [['Cumplió', '#2E9E63'], ['No cumple', PAL.gold], ['Crítico', PAL.red], ['Nuevo ingreso', '#8EA0DC']];
  let lx = PAD + 32; leyenda.forEach(([t, c]) => { caja(ctx, lx, y + 62, 12, 12, 3, c); txt(ctx, t, lx + 18, y + 68, { size: 13, color: PAL.soft }); lx += 36 + ctx.measureText(t).width + 18; });
  const gy2 = y + 100, gh2 = 170, maxN = Math.max(1, ...d.semanas.map((s) => s.cumplio + s.no_cumple + s.critico + s.nuevo));
  d.semanas.forEach((s, i) => {
    const cx = gx + paso * (i + 0.5); let by = gy2 + gh2;
    ([[s.cumplio, '#2E9E63'], [s.no_cumple, PAL.gold], [s.critico, PAL.red], [s.nuevo, '#8EA0DC']] as [number, string][]).forEach(([v, c]) => {
      const h = (v / maxN) * gh2; if (!h) return; by -= h; ctx.fillStyle = c; ctx.fillRect(cx - bw / 2, by, bw, h - 1);
    });
  });
  etiquetas(gy2 + gh2 + 22);
  y += bh + 14;
  return y + pie(ctx, w, y);
});
