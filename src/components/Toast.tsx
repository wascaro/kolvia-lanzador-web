'use client';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

const T = createContext<(t: string) => void>(() => {});
export const useToast = () => useContext(T);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [texto, setTexto] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mostrar = useCallback((t: string) => {
    setTexto(t); clearTimeout(timer.current); timer.current = setTimeout(() => setTexto(''), 2200);
  }, []);
  return <T.Provider value={mostrar}>{children}{texto && <div className="toast" role="status">{texto}</div>}</T.Provider>;
}

export async function copiarTexto(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* intento alterno */ }
  try {
    const ta = document.createElement('textarea'); ta.value = texto; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}
