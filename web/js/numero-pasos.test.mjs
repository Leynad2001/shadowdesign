import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valorConPaso } from './numero-pasos.mjs';

test('valorConPaso suma y resta el paso respetando el mínimo', () => {
  assert.equal(valorConPaso('500', 1, { paso: 500, minimo: 0 }), 1000);
  assert.equal(valorConPaso('500', -1, { paso: 500, minimo: 0 }), 0);
  assert.equal(valorConPaso('20', -1, { paso: 50, minimo: 0 }), 0);
  assert.equal(valorConPaso('200', 1, { paso: 50, minimo: 100 }), 250);
});

test('valorConPaso no inventa valores con campo vacío o inválido', () => {
  assert.equal(valorConPaso('', -1, { paso: 50, minimo: 0 }), null);
  assert.equal(valorConPaso('', 1, { paso: 50, minimo: 0 }), 50);
  assert.equal(valorConPaso('   ', 1, { paso: 500, minimo: 0 }), 500);
  assert.equal(valorConPaso('', 1, { paso: 50, minimo: 100 }), 100);
  assert.equal(valorConPaso('abc', 1, { paso: 50, minimo: 0 }), null);
  assert.equal(valorConPaso('100', 0, { paso: 50, minimo: 0 }), null);
});
