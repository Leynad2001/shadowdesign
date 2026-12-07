import test from 'node:test';
import assert from 'node:assert/strict';
import { dimensiones } from './fotos.mjs';

test('reduce sin deformar y sin ampliar', () => {
  assert.deepEqual(dimensiones(4000, 3000, 1600), { ancho: 1600, alto: 1200 });
  assert.deepEqual(dimensiones(3000, 4000, 1600), { ancho: 1200, alto: 1600 });
  assert.deepEqual(dimensiones(800, 600, 1600), { ancho: 800, alto: 600 });
});
