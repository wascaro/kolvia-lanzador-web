import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const configurado = Boolean(SUPABASE_URL && ANON);

let cliente: SupabaseClient | null = null;
/** Cliente del navegador: usa la anon key; la seguridad la imponen RLS y las funciones del backend. */
export function supabase(): SupabaseClient {
  if (!configurado) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY');
  cliente ??= createClient(SUPABASE_URL, ANON, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  return cliente;
}

export class ErrorApi extends Error {
  constructor(public codigo: string, mensaje: string, public extra: Record<string, unknown> = {}) { super(mensaje); }
}

async function funcion<T>(nombre: string, cuerpo: unknown, token?: string): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/${nombre}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: ANON, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(cuerpo),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.error) {
    const e = j?.error ?? {};
    throw new ErrorApi(e.code ?? 'red', e.message ?? 'No se pudo completar la solicitud', e);
  }
  return j.data as T;
}

export type EstadoCelular = { estado: 'no_registrado' | 'primer_ingreso' | 'existente'; bloqueado_hasta?: string | null };
export const pinEstado = (celular: string) => funcion<EstadoCelular>('pin-estado', { celular });
export const pinAcceso = (celular: string, codigo: string, crear: boolean) =>
  funcion<{ access_token: string; refresh_token: string; expires_in: number; persona: { id: string; nombre: string } }>(
    'pin-acceso', { celular, codigo, crear });
export async function pinReiniciar(grupoId: string, personaId: string) {
  const { data } = await supabase().auth.getSession();
  return funcion<{ reiniciado: boolean; tenia_cuenta: boolean }>('pin-reiniciar',
    { grupo_id: grupoId, persona_id: personaId }, data.session?.access_token);
}
