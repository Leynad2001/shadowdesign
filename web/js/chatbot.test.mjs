import test from 'node:test';
import assert from 'node:assert/strict';
import { OPCIONES_CHAT, respuestaChat } from './chatbot.mjs';
import { textoComparacion, urlComparacion } from './comparar-barra.mjs';
import { icono } from './iconos.mjs';

test('el chatbot ofrece opciones en español', () => {
  assert.deepEqual(OPCIONES_CHAT, [
    'Buscar una casa',
    'Precios',
    'Pedir una visita',
    'Vender mi casa',
    'Hablar con una persona'
  ]);
});

test('el chatbot responde sobre precios, visitas y contacto', () => {
  const precio = respuestaChat('¿Cuánto cuesta una casa?');
  assert.match(precio.texto, /USD/);
  assert.ok(precio.enlaces.length > 0);

  const visita = respuestaChat('Quiero pedir una visita');
  assert.match(visita.texto, /ID/);
  assert.match(visita.texto, /WhatsApp/);
  assert.ok(visita.enlaces.some((enlace) => enlace.href.includes('wa.me')));

  const horario = respuestaChat('¿Qué horario tienen?');
  assert.match(horario.texto, /9:00 a 18:00/);
  assert.match(horario.texto, /casaalavistainmobiliaria@gmail\.com/);
});

test('el chatbot entiende comparación, primera vez y saludos', () => {
  const comparar = respuestaChat('¿Cómo comparo dos inmuebles?');
  assert.match(comparar.texto, /compar/i);
  assert.ok(comparar.enlaces.some((enlace) => enlace.href.includes('comparar.html')));

  const primera = respuestaChat('Es mi primera vez en el sitio');
  assert.match(primera.texto, /bienvenid/i);

  const saludo = respuestaChat('Hola');
  assert.match(saludo.texto, /Hola/);

  const fallback = respuestaChat('xyzzy');
  assert.match(fallback.texto, /No quiero equivocarle/);
  assert.ok(fallback.enlaces.some((enlace) => enlace.href.includes('wa.me')));
});

test('la barra de comparación redacta cantidades y arma la URL', () => {
  assert.equal(textoComparacion(1), '1 propiedad en comparación');
  assert.equal(textoComparacion(3), '3 propiedades en comparación');
  assert.equal(textoComparacion(0), '0 propiedades en comparación');

  const conIds = new URL(urlComparacion(['020', '010']));
  assert.equal(conIds.pathname.endsWith('/comparar.html'), true);
  assert.equal(conIds.searchParams.get('ids'), '020,010');

  const sinIds = new URL(urlComparacion([]));
  assert.equal(sinIds.searchParams.has('ids'), false);
});

test('el icono de habitaciones es una cama reconocible', () => {
  const cama = icono('cama');
  assert.match(cama, /M2 4v16/);
  assert.match(cama, /M2 17h20/);
  assert.equal(icono('no-existe'), icono('generico'));
});
