import test from 'node:test';
import assert from 'node:assert/strict';

import { nivelDe } from './comparar.mjs';

test('nivel alto: casa amplia con tres extras', () => {
  const nivel = nivelDe({ metros: 200, habitaciones: 4, banos: 3, caracteristicas: ['patio', 'parqueo', 'terraza'] });
  assert.equal(nivel.puntos, 89);
  assert.equal(nivel.nivel, 'alto');
  assert.equal(nivel.etiqueta, 'Alto');
});

test('nivel medio: casa mediana con patio y parqueo', () => {
  const nivel = nivelDe({ metros: 120, habitaciones: 3, banos: 2, caracteristicas: ['patio', 'parqueo'] });
  assert.equal(nivel.nivel, 'medio');
});

test('nivel basico: apartamento pequeno sin extras', () => {
  const nivel = nivelDe({ metros: 55, habitaciones: 2, banos: 1, caracteristicas: [] });
  assert.equal(nivel.nivel, 'basico');
});

test('los extras no pasan de 30 puntos', () => {
  const nivel = nivelDe({
    metros: 0,
    habitaciones: 0,
    banos: 0,
    caracteristicas: ['piscina', 'terraza', 'patio', 'jardin', 'garaje', 'amueblado', 'cerca del mar']
  });
  assert.equal(nivel.puntos, 30);
});
