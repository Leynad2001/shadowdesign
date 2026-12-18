// Pruebas del formulario de contacto: mensaje armado y enlace a WhatsApp.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { digitosWhatsApp, mensajeContacto, enlaceWhatsApp } from './contacto.mjs';

test('digitosWhatsApp deja solo números', () => {
  assert.equal(digitosWhatsApp('+53 5052 4448'), '5350524448');
  assert.equal(digitosWhatsApp('5353396474'), '5353396474');
  assert.equal(digitosWhatsApp(''), '');
  assert.equal(digitosWhatsApp(null), '');
});

test('mensajeContacto arma el texto completo con todos los campos', () => {
  const texto = mensajeContacto({
    nombre: '  Ana   María ',
    motivo: 'Visitar una propiedad',
    contacto: 'ana@example.cu',
    inmueble: 'REF-005',
    mensaje: 'Me interesa la casa de la foto. ¿Se puede ver el sábado?'
  });
  assert.equal(texto, [
    'Hola, soy Ana María.',
    'Motivo: Visitar una propiedad.',
    'Propiedad: REF-005.',
    'Puede responderme en: ana@example.cu.',
    '',
    'Me interesa la casa de la foto. ¿Se puede ver el sábado?'
  ].join('\n'));
});

test('mensajeContacto usa Consulta general y omite los opcionales vacíos', () => {
  const texto = mensajeContacto({ nombre: 'Luis', mensaje: '¿Tienen casas en Vedado?' });
  assert.equal(texto, [
    'Hola, soy Luis.',
    'Motivo: Consulta general.',
    '',
    '¿Tienen casas en Vedado?'
  ].join('\n'));
});

test('mensajeContacto tolera un objeto vacío sin romperse', () => {
  const texto = mensajeContacto();
  assert.equal(texto, 'Hola, soy un visitante de la web.\nMotivo: Consulta general.');
});

test('mensajeContacto normaliza saltos de línea y respeta el máximo del mensaje', () => {
  const largo = 'a'.repeat(1200);
  const texto = mensajeContacto({ nombre: 'Eva', mensaje: largo });
  assert.ok(texto.includes('a'.repeat(800)));
  assert.ok(!texto.includes('a'.repeat(801)));
});

test('enlaceWhatsApp codifica el mensaje y el número', () => {
  const enlace = enlaceWhatsApp('+53 5052 4448', 'Hola, soy Ana.\nMotivo: Consulta general.');
  assert.equal(enlace, 'https://wa.me/5350524448?text=Hola%2C%20soy%20Ana.%0AMotivo%3A%20Consulta%20general.');
});

test('enlaceWhatsApp falla si falta el número del sitio', () => {
  assert.throws(() => enlaceWhatsApp('', 'Hola'), /Falta el número de WhatsApp/);
});
