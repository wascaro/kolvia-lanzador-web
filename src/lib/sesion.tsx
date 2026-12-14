'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { configurado, supabase } from './supabase';

export interface Persona { id: string; nombre: string; celular: string | null; es_super: boolean }
export interface Grupo { id: string; nombre: string; meta_semanal: number }
export type Rol = 'admin' | 'usuario';

interface Ctx {
  estado: 'cargando' | 'sinconfig' | 'fuera' | 'dentro';
  persona: Persona | null;
  grupos: Grupo[];
  grupo: Grupo | null;
  rol: Rol | null;          // rol en el grupo actual (null para el super administrador)
  esSuper: boolean;
  esAdmin: boolean;         // admin del grupo actual o super
  puedeLanzar: boolean;     // el administrador le habilitó el lanzador (o es admin)
  elegirGrupo: (id: string) => void;
  recargar: () => Promise<void>;
  salir: () => Promise<void>;
}
const C = createContext<Ctx | null>(null);
export const useSesion = () => { const c = useContext(C); if (!c) throw new Error('Falta SesionProvider'); return c; };

const LS_GRUPO = 'kolvia.grupo';
const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export function SesionProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Ctx['estado']>(configurado ? 'cargando' : 'sinconfig');
  const [persona, setPersona] = useState<Persona | null>(null);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [roles, setRoles] = useState<Record<string, Rol>>({});
  const [habilitados, setHabilitados] = useState<Record<string, boolean>>({});
  const [grupoId, setGrupoId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!configurado) return;
    const sb = supabase();
    const { data: s } = await sb.auth.getSession();
    if (!s.session) { setPersona(null); setGrupos([]); setEstado('fuera'); return; }
    const uid = s.session.user.id;
    const { data: p } = await sb.from('personas').select('id,nombre,celular,es_super').eq('auth_user_id', uid).maybeSingle();
    if (!p) { await sb.auth.signOut(); setEstado('fuera'); return; }
    const [{ data: g }, { data: m }] = await Promise.all([
      sb.from('grupos').select('id,nombre,meta_semanal').order('nombre'),
      sb.from('miembros').select('grupo_id,rol,lanzador_habilitado').eq('persona_id', p.id).is('fecha_salida', null),
    ]);
    const lista = (g ?? []) as Grupo[];
    setPersona(p as Persona);
    setGrupos(lista);
    setRoles(Object.fromEntries((m ?? []).map((x) => [x.grupo_id, x.rol as Rol])));
    setHabilitados(Object.fromEntries((m ?? []).map((x) => [x.grupo_id, !!x.lanzador_habilitado])));
    const guardado = lsGet(LS_GRUPO);
    setGrupoId((actual) => [actual, guardado].find((id) => id && lista.some((x) => x.id === id)) ?? lista[0]?.id ?? null);
    setEstado('dentro');
  }, []);

  useEffect(() => {
    if (!configurado) return;
    // INITIAL_SESSION / SIGNED_IN / TOKEN_REFRESHED llegan por aquí; se difiere para no llamar a Auth dentro del callback.
    const { data: sub } = supabase().auth.onAuthStateChange((ev) => {
      if (ev === 'SIGNED_OUT') { setEstado('fuera'); setPersona(null); setGrupos([]); }
      else if (ev === 'INITIAL_SESSION' || ev === 'SIGNED_IN') setTimeout(() => void cargar(), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [cargar]);

  const valor = useMemo<Ctx>(() => {
    const grupo = grupos.find((g) => g.id === grupoId) ?? null;
    const esSuper = !!persona?.es_super;
    const rol = esSuper || !grupo ? null : roles[grupo.id] ?? null;
    return {
      estado, persona, grupos, grupo, rol, esSuper, esAdmin: esSuper || rol === 'admin',
      puedeLanzar: !esSuper && !!grupo && (rol === 'admin' || !!habilitados[grupo.id]),
      elegirGrupo: (id) => { setGrupoId(id); lsSet(LS_GRUPO, id); },
      recargar: cargar,
      salir: async () => { await supabase().auth.signOut(); setEstado('fuera'); setPersona(null); setGrupos([]); },
    };
  }, [estado, persona, grupos, roles, habilitados, grupoId, cargar]);

  return <C.Provider value={valor}>{children}</C.Provider>;
}
