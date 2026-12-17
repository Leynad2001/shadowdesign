import test from 'node:test';
import assert from 'node:assert/strict';

import { retardoCascada } from './animar.mjs';

test('retardoCascada escala de 55 en 55 y se corta en el sexto', () => {
  assert.equal(retardoCascada(0), 0);
  assert.equal(retardoCascada(1), 55);
  assert.equal(retardoCascada(5), 275);
  assert.equal(retardoCascada(6), 275);
  assert.equal(retardoCascada(40), 275);
});

test('retardoCascada nunca devuelve valores raros', () => {
  assert.equal(retardoCascada(-3), 0);
  assert.equal(retardoCascada(Number.NaN), 0);
  assert.equal(retardoCascada(2.7), 110);
});
