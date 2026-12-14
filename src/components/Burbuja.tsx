/** Muestra un mensaje de WhatsApp con *negritas* como en el chat. */
export function Burbuja({ texto, testId }: { texto: string; testId?: string }) {
  const partes = texto.split(/(\*[^*\n]+\*)/g);
  return (
    <div className="bubble" data-testid={testId}>
      {partes.map((p, i) => (/^\*[^*\n]+\*$/.test(p) ? <b key={i}>{p.slice(1, -1)}</b> : <span key={i}>{p}</span>))}
    </div>
  );
}
