/** Compartir una imagen generada: hoja nativa del teléfono (WhatsApp), descarga o portapapeles. */
export type ResultadoCompartir = 'compartida' | 'cancelada' | 'descargada';

export function nombreArchivo(base: string) {
  return base.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') + '.png';
}

export function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function compartirImagen(blob: Blob, nombre: string, texto: string): Promise<ResultadoCompartir> {
  const file = new File([blob], nombre, { type: 'image/png' });
  try {
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: texto });
      return 'compartida';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelada';
  }
  descargar(blob, nombre); // computador: se descarga y se adjunta en WhatsApp Web
  return 'descargada';
}

export async function copiarImagen(blob: Blob): Promise<boolean> {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch { return false; }
}
