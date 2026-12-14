'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icono } from '@/components/Icono';
import { Credito } from '@/components/Credito';
import { configurado, ErrorApi, pinAcceso, pinEstado, supabase } from '@/lib/supabase';
import { useSesion } from '@/lib/sesion';

type Paso = 'celular' | 'codigo' | 'crear' | 'confirmar';

function Teclado({ valor, onCambio, error }: { valor: string; onCambio: (v: string) => void; error: boolean }) {
  const tecla = (d: string) => (
    <button key={d} type="button" className="key" onClick={() => valor.length < 4 && onCambio(valor + d)}>{d}</button>
  );
  return (
    <>
      <div className={`dots${error ? ' err' : ''}`} aria-label={`${valor.length} de 4 dígitos`}>
        {[0, 1, 2, 3].map((i) => <i key={i} className={i < valor.length ? 'on' : ''} />)}
      </div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(tecla)}
        <span />
        {tecla('0')}
        <button type="button" className="key k-del" aria-label="Borrar" onClick={() => onCambio(valor.slice(0, -1))}><Icono n="delete" /></button>
      </div>
    </>
  );
}

function Formulario() {
  const router = useRouter();
  const { estado } = useSesion();
  const [paso, setPaso] = useState<Paso>('celular');
  const [celular, setCelular] = useState('');
  const [codigo, setCodigo] = useState('');
  const [primero, setPrimero] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { if (estado === 'dentro') router.replace('/'); }, [estado, router]);

  if (!configurado) {
    return (
      <div className="auth"><div className="a-wrap"><div className="a-card">
        <h1 className="a-h">Falta configurar</h1>
        <p className="a-sub">Define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (ver .env.example).</p>
      </div></div></div>
    );
  }

  const volver = () => { setPaso('celular'); setCodigo(''); setPrimero(''); setError(''); };
  const mensajeError = (e: unknown) => {
    if (e instanceof ErrorApi) {
      if (e.codigo === 'bloqueado') {
        const h = e.extra.bloqueado_hasta ? new Date(String(e.extra.bloqueado_hasta)) : null;
        return h ? `Demasiados intentos. Vuelve a intentar a las ${h.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}.` : e.message;
      }
      return e.message;
    }
    return 'No se pudo conectar. Revisa tu internet e intenta de nuevo.';
  };

  async function continuar() {
    setOcupado(true); setError('');
    try {
      const r = await pinEstado(celular);
      if (r.estado === 'no_registrado') setError('Este número no está registrado. Pídele a tu administrador que te agregue al grupo.');
      else if (r.bloqueado_hasta) setError(mensajeError(new ErrorApi('bloqueado', '', { bloqueado_hasta: r.bloqueado_hasta })));
      else setPaso(r.estado === 'primer_ingreso' ? 'crear' : 'codigo');
    } catch (e) { setError(mensajeError(e)); } finally { setOcupado(false); }
  }

  async function entrar(cod: string, crear: boolean) {
    setOcupado(true); setError('');
    try {
      const s = await pinAcceso(celular, cod, crear);
      const { error: e } = await supabase().auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
      if (e) throw e;
      // SIGNED_IN carga la sesión y el efecto de arriba redirige; el spinner sigue hasta entonces.
    } catch (e) { setError(mensajeError(e)); setCodigo(''); setOcupado(false); }
  }

  function cambioCodigo(v: string) {
    setError(''); setCodigo(v);
    if (v.length < 4) return;
    if (paso === 'codigo') void entrar(v, false);
    else if (paso === 'crear') { setPrimero(v); setCodigo(''); setPaso('confirmar'); }
    else if (paso === 'confirmar') {
      if (v === primero) void entrar(v, true);
      else { setError('Los códigos no coinciden. Crea el código de nuevo.'); setPrimero(''); setCodigo(''); setPaso('crear'); }
    }
  }

  const titulo = paso === 'crear' ? 'Crea tu código' : paso === 'confirmar' ? 'Confirma tu código' : 'Ingresa tu código';
  return (
    <div className="auth"><div className="a-wrap">
      <div className="a-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="a-logo" src="/kolvia-icon-claro.png" alt="Kolvia" />
        <div className="a-brand"><b>KOLVIA</b><span>Lanzador de servicios</span></div>
      </div>
      <div className="a-card">
        {paso === 'celular' ? (
          <>
            <h1 className="a-h">Ingresa con tu celular</h1>
            <p className="a-sub">Solo pueden entrar las personas que su administrador agregó a un grupo.</p>
            <label className="field"><span>Número de celular</span>
              <div className="celf"><span className="pre">+57</span>
                <input inputMode="numeric" autoComplete="tel-national" placeholder="3001234567" value={celular} aria-label="Número de celular"
                  onChange={(e) => { setCelular(e.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && /^3\d{9}$/.test(celular) && !ocupado) void continuar(); }} />
              </div>
            </label>
            <button type="button" className="a-btn" disabled={!/^3\d{9}$/.test(celular) || ocupado} onClick={() => void continuar()}>
              {ocupado ? <span className="spin" /> : <>Continuar<Icono n="arrow-right" /></>}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="a-back" onClick={volver}><Icono n="chevron-left" />+57 {celular}</button>
            {paso !== 'codigo' && <div className="a-tag"><Icono n="lock" />{paso === 'crear' ? 'Primer ingreso' : 'Un paso más'}</div>}
            <h1 className="a-h">{titulo}</h1>
            <p className="a-sub">{paso === 'crear' ? 'Elige 4 números que recuerdes. Con ellos entrarás siempre.' : paso === 'confirmar' ? 'Escríbelo otra vez para confirmarlo.' : 'Tu código de 4 números.'}</p>
            {ocupado ? <div className="a-load"><span className="spin" />Verificando…</div> : <Teclado valor={codigo} onCambio={cambioCodigo} error={!!error} />}
          </>
        )}
        {error && <p className="a-err" role="alert">{error}</p>}
      </div>
      <Credito oscuro />
    </div></div>
  );
}

// Next conserva el estado de las rutas ya visitadas: se remonta el formulario al entrar y al salir de la sesión
// para que un celular o un código anterior no queden en pantalla.
export default function Login() {
  const { estado } = useSesion();
  return <Formulario key={estado === 'dentro' ? 'dentro' : 'fuera'} />;
}
