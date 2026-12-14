import { ICONOS, type NombreIcono } from '@/lib/iconos';

export function Icono({ n }: { n: NombreIcono }) {
  return <svg className="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONOS[n] }} />;
}
