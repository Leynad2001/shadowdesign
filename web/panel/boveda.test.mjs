import test from 'node:test';
import assert from 'node:assert/strict';
import { derivarClave, cifrar, descifrar, hashContrasena, verificarContrasena, nuevoSalt } from './boveda.mjs';

test('cifra y descifra el token con la frase correcta', async () => {
  const salt = nuevoSalt();
  const clave = await derivarClave('frase de paso', salt);
  const paquete = await cifrar('ghp_ejemplo123', clave);
  assert.notEqual(paquete.datos, 'ghp_ejemplo123');
  assert.equal(await descifrar(paquete, clave), 'ghp_ejemplo123');
});

test('con otra frase no se descifra', async () => {
  const salt = nuevoSalt();
  const buena = await derivarClave('frase de paso', salt);
  const mala = await derivarClave('otra frase', salt);
  const paquete = await cifrar('ghp_ejemplo123', buena);
  await assert.rejects(() => descifrar(paquete, mala));
});

test('la contraseña se verifica contra su hash', async () => {
  const salt = nuevoSalt();
  const hash = await hashContrasena('shadow2026', salt);
  assert.equal(await verificarContrasena('shadow2026', salt, hash), true);
  assert.equal(await verificarContrasena('shadow2027', salt, hash), false);
});
