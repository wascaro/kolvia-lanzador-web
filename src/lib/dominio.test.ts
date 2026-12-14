import test from 'node:test';
import assert from 'node:assert/strict';
import { lunesDe, mensaje, money, pesoServicio, rangoSemana, sumarDias, tarjeta, type MetricaFila } from './dominio.ts';

test('pesos de aporte', () => {
  assert.equal(pesoServicio('pasajero', 1), 1);
  assert.equal(pesoServicio('pasajero', 2), 2);
  assert.equal(pesoServicio('pacha', 2), 2);
  assert.equal(pesoServicio('expreso', 1), 4);
  assert.equal(pesoServicio('encomienda', 1), 1);
});
test('dinero', () => { assert.equal(money(130000), '$130.000'); assert.equal(money(0), '$—'); });
test('semana lunes-domingo', () => {
  assert.equal(lunesDe(new Date(2026, 11, 13)), '2026-12-07'); // domingo 13 dic
  assert.equal(lunesDe(new Date(2026, 11, 7)), '2026-12-07'); // lunes
  assert.equal(sumarDias('2026-12-28', 7), '2027-01-04');
  assert.equal(rangoSemana('2026-11-30'), '30 nov – 6 dic');
});
test('mensaje de 2 pasajeros', () => {
  const m = mensaje({ tipo: 'pasajero', cantidad: 2, origen: 'Villavicencio', destino: 'Bogotá', fecha: '2026-12-14',
    hora: '07:00', ya: false, precio: 130000, silla: true, equipaje: false, barrio: 'Barzal', barrio2: '', nota: '', numero: 23 });
  assert.match(m, /^👤 \*2 PASAJEROS\* · #23\n📍 Villavicencio → Bogotá\n/);
  assert.match(m, /💰 \$130\.000 c\/u/);
  assert.match(m, /💺 Pide silla de adelante/);
  assert.match(m, /Pasajero 1 recoge en: Barzal/);
});
test('tarjeta', () => {
  const f: MetricaFila = { persona_id: 'x', nombre: 'Kolvía', aporte_pasajeros: 13, aporte_expresos: 1, aporte_encomiendas: 0, aportes: 17,
    tomado_pasajeros: 7, tomado_expresos: 0, tomado_encomiendas: 0, tomado: 7, neto: 10, meta: 10, cuota: 1.7, balance: 2.4, estado: 'cumplio', motivo: null };
  assert.equal(tarjeta(f), '*KOLVÍA*\n*APORTES*\n13 pasajeros\n1 expreso\n*SE BENEFICIO EN*\n7 pasajeros\n*TOTAL APORTES*\n17 aportes');
  assert.match(tarjeta({ ...f, aportes: 6, aporte_pasajeros: 6, aporte_expresos: 0, tomado: 8, tomado_pasajeros: 8 }), /6 aportes ⚠️ ⭕$/);
});
