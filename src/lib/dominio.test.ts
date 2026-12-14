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

import { resumir, semanasDe } from './evolucion.ts';
test('evolución: eje continuo, resumen y racha', () => {
  const hoy = new Date(2026, 11, 9); // miércoles 9 dic → semana actual lunes 7 dic
  const p = (semana: string, aportes: number, tomado = 0) => ({ persona_id: 'x', nombre: 'X', semana, aportes, tomado });
  const sem = semanasDe([p('2026-11-09', 12, 2), p('2026-11-23', 8, 9), p('2026-11-30', 14), p('2026-12-07', 3)], hoy);
  assert.deepEqual(sem.map((s) => s.semana), ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']); // la semana en curso (7 dic) no se muestra
  assert.equal(sem[1].aportes, 0); // semana sin registro
  const r = resumir(sem, 10);
  assert.equal(r.cerradas, 4);
  assert.equal(r.cumplidas, 2);
  assert.equal(r.racha, 1);        // solo la última cerrada (14) cumple; antes hubo 8
  assert.equal(r.ultima, 14);
  assert.equal(r.cambio, 6);
  assert.equal(r.promedio, 8.5);
  assert.equal(r.tendencia, 'sube'); // 3 últimas (0,8,14)=7.3 vs anterior 1 (12)
  assert.equal(Math.round((r.balance ?? 0) * 100), 309); // 34 lanzado / 11 tomado
});
test('evolución: sin datos', () => { assert.deepEqual(semanasDe([]), []); assert.equal(resumir([], 10).tendencia, null); });

import { normalizar, promedioSemanas } from './promedio.ts';
test('promedio de 5 semanas: ingreso a mitad de semana, nuevos y estados', () => {
  const hoy = new Date(2026, 11, 9); // semana en curso: lunes 7 dic; últimas 5 cerradas: 2 nov … 30 nov
  const pt = (id: string, semana: string, aportes: number) => ({ persona_id: id, nombre: id, semana, aportes, tomado: 0 });
  const ms = [
    { persona_id: 'a', nombre: 'Ana', fecha_ingreso: '2026-10-26' },
    { persona_id: 'p', nombre: 'Paola', fecha_ingreso: '2026-11-20' },   // entra a mitad de la semana del 16 nov
    { persona_id: 'n', nombre: 'Nuevo', fecha_ingreso: '2026-12-08' },   // aún sin semanas
    { persona_id: 'b', nombre: 'Beto', fecha_ingreso: '2026-10-26' },
  ];
  const pts = [
    ...['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'].map((s, i) => pt('a', s, [10, 12, 8, 15, 20][i])),
    pt('p', '2026-11-16', 5), pt('p', '2026-11-23', 15), pt('p', '2026-11-30', 22),
    ...['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'].map((s) => pt('b', s, 2)),
  ];
  const r = promedioSemanas(ms, pts, 10, hoy);
  assert.deepEqual(r.semanas, ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
  const f = (id: string) => r.filas.find((x) => x.persona_id === id)!;
  assert.equal(f('a').promedio, 13);   // 65 / 5
  assert.equal(f('a').cumplidas, 4);
  assert.equal(f('a').estado, 'cumple');
  assert.equal(f('p').celdas[0].aportes, null);          // antes de ingresar: «—»
  assert.equal(f('p').celdas[2].incompleta, true);       // semana de ingreso: se muestra, no cuenta
  assert.equal(f('p').total, 37);
  assert.equal(f('p').promedio, 18.5);
  assert.equal(f('p').ingreso, '2026-11-20');
  assert.equal(f('n').estado, 'nuevo');
  assert.equal(f('b').estado, 'critico');
  assert.deepEqual(r.filas.map((x) => x.persona_id), ['p', 'a', 'b', 'n']); // por promedio; sin promedio al final
  assert.equal(r.cumple, 2); assert.equal(r.critico, 1); assert.equal(r.noCumple, 0);
});
test('buscador: sin tildes ni mayúsculas', () => { assert.equal(normalizar(' Ángela Garzón '), 'angela garzon'); });

import { estadoSemana } from './estados.ts';
import { panoramaGrupo } from './panorama.ts';
test('estados de la semana (casos del reporte de la skill)', () => {
  const e = (a: number, t: number) => estadoSemana(a, t, 10);
  assert.equal(e(42, 12), 'cumplio');     // Carlos Fierro
  assert.equal(e(10, 0), 'cumplio');      // Jaime Garzón
  assert.equal(e(9, 0), 'no_cumple');     // Mariluz: aporta sin tomar
  assert.equal(e(8, 3), 'no_cumple');     // Oscar
  assert.equal(e(7, 0), 'no_cumple');     // Sofry: justo 70 %
  assert.equal(e(6, 6), 'critico');       // Juanita
  assert.equal(e(6, 12), 'critico');      // Ángela: toma el doble
  assert.equal(e(4, 0), 'critico');       // Tulio
  assert.equal(e(0, 0), 'critico');       // HH
});
test('panorama del grupo: semanas, estados y matriz', () => {
  const hoy = new Date(2026, 11, 9); // última cerrada: 30 nov
  const pt = (id: string, semana: string, aportes: number, tomado = 0) => ({ persona_id: id, nombre: id, semana, aportes, tomado });
  const ms = [
    { persona_id: 'a', nombre: 'Ana', fecha_ingreso: '2026-11-16' },
    { persona_id: 'b', nombre: 'Beto', fecha_ingreso: '2026-11-18' }, // entra a mitad de la semana del 16
  ];
  const pts = [pt('a', '2026-11-16', 12), pt('a', '2026-11-23', 4), pt('a', '2026-11-30', 15),
               pt('b', '2026-11-16', 3), pt('b', '2026-11-23', 11, 20), pt('b', '2026-11-30', 2)];
  const r = panoramaGrupo(ms, pts, 10, hoy);
  assert.deepEqual(r.semanas.map((s) => s.semana), ['2026-11-16', '2026-11-23', '2026-11-30']);
  assert.deepEqual(r.semanas.map((s) => s.aportes), [15, 15, 17]);
  assert.equal(r.semanas[0].nuevo, 1);         // Beto, primera semana incompleta: no se evalúa
  assert.equal(r.semanas[0].cumplio, 1);       // Ana
  assert.equal(r.semanas[1].critico, 2);       // Ana (4/10) y Beto (toma el doble)
  assert.equal(r.semanas[1].pctCumplio, 0);
  assert.equal(r.matriz[0].nombre, 'Ana');     // ordenada por la última semana
  assert.equal(r.matriz[1].incompletas[0], true);
  assert.equal(r.total, 47);
  assert.equal(r.mejor?.semana, '2026-11-30');
});
