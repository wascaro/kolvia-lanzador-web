'use client';
import type { ReactNode } from 'react';

export function Hoja({ abierta, onCerrar, children }: { abierta: boolean; onCerrar: () => void; children: ReactNode }) {
  if (!abierta) return null;
  return (
    <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="sheet-card"><div className="grab" />{children}</div>
    </div>
  );
}
