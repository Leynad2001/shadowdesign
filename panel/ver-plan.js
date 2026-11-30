/* Lee un plan de trabajo ya descifrado y lo pinta.
   Los planes viajan cifrados dentro de datos.enc: el panel los descifra al
   entrar y deja la copia en localStorage. Esta página no descifra nada: si el
   navegador no tiene los datos, pide volver al panel. */

'use strict';

var CLAVE_DATOS = 'sd_panel_datos';

var clave = new URLSearchParams(location.search).get('p') || '';

function $(s) { return document.querySelector(s); }

function aviso(mensaje, detalle) {
  $('#plan-kicker').textContent = 'Plan de trabajo';
  $('#plan-titulo').textContent = 'No disponible';
  $('#plan-sub').textContent = '';
  $('#plan-toc').parentElement.hidden = true;
  $('#plan-cuerpo').innerHTML =
    '<h1 class="plan-title">' + mensaje + '</h1>' +
    '<p>' + detalle + '</p>' +
    '<p><a class="btn btn--plan" href="index.html">Ir al panel</a></p>';
  $('#plan-pie').textContent = 'Los planes de trabajo no se publican: se leen desde el panel.';
}

function leerLocal() {
  try {
    var texto = localStorage.getItem(CLAVE_DATOS);
    if (!texto) return null;
    var datos = JSON.parse(texto);
    return datos && Array.isArray(datos.clientes) ? datos : null;
  } catch (e) {
    return null;
  }
}

async function leerArchivo() {
  var res = await fetch('../AGENCIA/panel/datos.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('sin archivo');
  return res.json();
}

function pintar(datos) {
  var planes = datos && datos.planes;
  var plan = planes && Object.prototype.hasOwnProperty.call(planes, clave) ? planes[clave] : null;

  if (!plan) {
    if (!clave) {
      aviso('Falta el plan', 'La dirección no dice qué plan abrir.');
    } else {
      aviso('Plan no disponible', 'Este plan no está en este navegador. Abre el panel, entra con tu frase y vuelve a intentarlo.');
    }
    return;
  }

  var quien = plan.kicker || plan.cliente || '';
  document.title = (plan.titulo || 'Plan de trabajo') + ' — ' + quien + ' | ShaDow_DeSign';
  $('#plan-kicker').textContent = quien;
  $('#plan-titulo').textContent = plan.titulo || 'Plan de trabajo';
  $('#plan-sub').textContent = plan.sub || '';
  $('#plan-pie').textContent = plan.pie || '';

  var toc = $('#plan-toc');
  toc.innerHTML = (plan.toc || []).map(function (t) {
    return '<li><a href="#' + String(t.id).replace(/"/g, '&quot;') + '">' + t.texto + '</a></li>';
  }).join('');
  if (!toc.children.length) toc.parentElement.hidden = true;

  $('#plan-cuerpo').innerHTML = plan.cuerpo || '<p>El plan está vacío.</p>';
}

async function iniciar() {
  var local = leerLocal();
  if (local && local.planes && Object.prototype.hasOwnProperty.call(local.planes, clave)) {
    pintar(local);
    return;
  }
  // Sin copia descifrada en el navegador: en local se puede leer el JSON del
  // proyecto. En el panel online esto da 404 y se muestra el aviso.
  var archivo = null;
  try {
    archivo = await leerArchivo();
  } catch (e) {
    archivo = null;
  }
  if (archivo && archivo.planes && Object.prototype.hasOwnProperty.call(archivo.planes, clave)) {
    pintar(archivo);
    return;
  }
  pintar(local || archivo || {});
}

iniciar();
