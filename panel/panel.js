/* ShaDow_DeSign — Panel privado. Un cliente agrupa proyectos; cada proyecto lleva su plan. */

import { GITHUB } from './config.js';
import { crearAlmacenLocal, AlmacenGitHub } from './almacen.js';
import { probarAcceso, leerArchivo } from './github.js';
import { cifrarToken, descifrarToken } from './crypto.js';

'use strict';

const ES_LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const MODO = (() => {
  const pedido = new URLSearchParams(location.search).get('modo');
  if (pedido === 'github' || pedido === 'local') return pedido;
  return ES_LOCAL ? 'local' : 'github';
})();

let almacen = null;
let sha = null;
let ultimaSync = null;
let fraseUsada = '';
let actualizando = false;

var CLAVE_SESION = 'sd_panel_auth';
var CLAVE_HASH = 'sd_panel_hash';
var CLAVE_DATOS = 'sd_panel_datos';
var CLAVE_PENDIENTE = 'sd_panel_pendiente';
var CLAVE_GITHUB = 'sd_panel_github';
  var HASH_DEFECTO = '0fcfe5f02f538bd4e98f370acf52804ba54cbc6061d7cf8ad76f00e7eb076659';

  var ESTADOS = [
    'CONSULTA', 'BRIEF PENDIENTE', 'PRESUPUESTO PENDIENTE', 'APROBADO PARA PRODUCCIÓN',
    'EN PRODUCCIÓN', 'CONTROL DE CALIDAD', 'PENDIENTE DE APROBACIÓN HUMANA',
    'APROBADO', 'ENTREGADO'
  ];
  var TODOS = ESTADOS.concat(['ARCHIVADO']);
  var CLASE = {
    'CONSULTA': 'e-consulta', 'BRIEF PENDIENTE': 'e-brief',
    'PRESUPUESTO PENDIENTE': 'e-presupuesto', 'APROBADO PARA PRODUCCIÓN': 'e-aprobado-prod',
    'EN PRODUCCIÓN': 'e-produccion', 'CONTROL DE CALIDAD': 'e-calidad',
    'PENDIENTE DE APROBACIÓN HUMANA': 'e-aprobacion', 'APROBADO': 'e-aprobado',
    'ENTREGADO': 'e-entregado', 'ARCHIVADO': 'e-archivado',
    'CONCLUIDO': 'e-entregado'
  };

  var PAQUETES = ['Presencia', 'Crecimiento', 'Integral', 'Personalizado'];
  var PRECIOS_PLAN = {
    'Presencia': { precio: 50, modalidad: 'único' },
    'Crecimiento': { precio: 130, modalidad: 'mensual' },
    'Integral': { precio: 150, modalidad: 'mensual' }
  };
  var CATALOGO = {
    'Presencia': [
      { n: 'Logotipo + paleta + tipografía (manual de marca básico)', m: false },
      { n: 'Landing de una página (hasta 3 secciones), responsive', m: false },
      { n: 'Perfiles de redes configurados (foto, bio, enlaces)', m: false },
      { n: '4 piezas gráficas para redes', m: false }
    ],
    'Crecimiento': [
      { n: 'Logotipo + paleta + tipografía (manual de marca básico)', m: false },
      { n: 'Landing de una página (hasta 3 secciones), responsive', m: false },
      { n: 'Perfiles de redes configurados (foto, bio, enlaces)', m: false },
      { n: '4 piezas gráficas para redes', m: false },
      { n: 'Mantenimiento y actualización del sitio web', m: true },
      { n: '8 publicaciones al mes (calendario + copys)', m: true },
      { n: '2 videos cortos al mes (edición de material del cliente)', m: true },
      { n: 'Reporte mensual simple', m: true }
    ],
    'Integral': [
      { n: 'Identidad visual completa', m: false },
      { n: 'Sitio de hasta 6 secciones con SEO técnico básico', m: false },
      { n: 'Mantenimiento y actualización del sitio web', m: true },
      { n: '15 publicaciones al mes', m: true },
      { n: '4 videos cortos + 1 video promocional al mes', m: true },
      { n: 'Estrategia y seguimiento mensual', m: true }
    ]
  };

  function entregablesDelPlan(paquete) {
    return (CATALOGO[paquete] || []).map(function (e) {
      return { nombre: e.n, estado: 'PENDIENTE', mensual: e.m, confirmacionesMeses: [], origen: 'plan' };
    });
  }

  function nombresCatalogo(paquete) {
    return (CATALOGO[paquete] || []).map(function (e) { return e.n; });
  }

  // En planes predefinidos los entregables del catálogo no se editan ni se quitan.
  function esEntregableFijo(p, e) {
    if (!PRECIOS_PLAN[p.paquete]) return false;
    if (e.origen === 'manual') return false;
    return e.origen === 'plan' || nombresCatalogo(p.paquete).indexOf(e.nombre) !== -1;
  }

  var datos = null;
  var abiertos = new Set();
  var filtro = { texto: '', estado: '' };
  var modalCampos = [];
  var modalAlGuardar = null;
  var puedeGuardarDisco = false;
  var guardandoDisco = false;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // Siempre el visor: nunca se enlaza a panel/planes/, que no se publica.
  function destinoPlan(p) {
    var clave = String(p.planClave || '').trim();
    if (!clave) {
      var m = /([^/\\]+)\.html?$/i.exec(String(p.planUrl || ''));
      clave = m ? m[1] : '';
    }
    clave = clave.replace(/[^a-zA-Z0-9._-]/g, '');
    return clave ? 'ver-plan.html?p=' + encodeURIComponent(clave) : '';
  }
  function dinero(n) { return 'USD ' + (Number(n) || 0).toLocaleString('es-ES'); }
  function fecha(iso) {
    if (!iso) return '—';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function hoy() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function nuevoId(p) { return p + '_' + Date.now().toString(36).toUpperCase(); }
  function proyectos(c) { return (c && Array.isArray(c.proyectos)) ? c.proyectos : []; }
  function clientePorId(id) {
    if (!datos || !datos.clientes) return null;
    return datos.clientes.filter(function (c) { return c.id === id; })[0] || null;
  }
  function proyectoPorId(idC, idP) {
    var c = clientePorId(idC);
    if (!c) return null;
    return proyectos(c).filter(function (p) { return p.id === idP; })[0] || null;
  }
  function totalContrato(c) {
    return proyectos(c).reduce(function (s, p) {
      return s + (Number(p.precio) || 0) * (Number(p.contratoMeses) || 1);
    }, 0);
  }
  function cobradoCliente(c) {
    return proyectos(c).reduce(function (s, p) { return s + (Number(p.pagado) || 0); }, 0);
  }
  // Un contrato mensual se cobra mes a mes: solo vence lo ya transcurrido.
  // Los meses futuros del contrato no son deuda.
  function mesesVencidos(p) {
    var total = Math.max(1, Number(p.contratoMeses) || 1);
    if (p.modalidad !== 'mensual') return total;
    if (!p.inicio) return 0;
    var d = new Date(p.inicio + 'T00:00:00');
    if (isNaN(d.getTime())) return 0;
    return Math.min(total, mesesDesde(p.inicio));
  }
  function debeProyecto(p) {
    return Math.max(0, (Number(p.precio) || 0) * mesesVencidos(p) - (Number(p.pagado) || 0));
  }
  function debeCliente(c) {
    return proyectos(c).reduce(function (s, p) { return s + debeProyecto(p); }, 0);
  }
  function claseEstado(e) { return CLASE[e] || 'e-consulta'; }
  // ACTIVO solo mientras tenga un proyecto sin cerrar; si todo está entregado
  // o archivado, el cliente pasa a CONCLUIDO.
  function estadoCliente(c) {
    var ps = proyectos(c);
    if (!ps.length) return 'ACTIVO';
    var abiertos = ps.filter(function (p) {
      return p.estado !== 'ENTREGADO' && p.estado !== 'ARCHIVADO';
    });
    return abiertos.length ? 'ACTIVO' : 'CONCLUIDO';
  }
  function mesesDesde(iso) {
    if (!iso) return 0;
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return 0;
    var n = new Date();
    var m = (n.getFullYear() - d.getFullYear()) * 12 + n.getMonth() - d.getMonth();
    if (n.getDate() < d.getDate()) m--;
    return Math.max(0, m);
  }
  function avisar(t) {
    var e = $('#toast');
    if (!e) return;
    e.textContent = t;
    e.classList.add('visible');
    clearTimeout(avisar._t);
    avisar._t = setTimeout(function () { e.classList.remove('visible'); }, 2600);
  }

  /* --------------------------------------------------------------- ACCESO */

  function sha256(t) {
    if (!window.crypto || !window.crypto.subtle) {
      return Promise.reject(new Error('Abre el panel con http://localhost o https://.'));
    }
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (buf) {
      return Array.prototype.slice.call(new Uint8Array(buf))
        .map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }

  function mostrarPanel() {
    $('#acceso').hidden = true;
    var g = $('#acceso-github');
    if (g) g.hidden = true;
    var p = $('#panel');
    p.hidden = false;
    p.removeAttribute('inert');
    cargarDatos();
  }

  function conectarAcceso() {
    $('#form-acceso').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var pass = $('#pass'), error = $('#error-acceso'), btn = $('#btn-entrar');
      error.textContent = '';
      btn.disabled = true;
      sha256(pass.value).then(function (h) {
        if (h === (localStorage.getItem(CLAVE_HASH) || HASH_DEFECTO)) {
          sessionStorage.setItem(CLAVE_SESION, '1');
          pass.value = '';
          mostrarPanel();
        } else {
          error.textContent = 'Contraseña incorrecta.';
          pass.value = '';
          pass.focus();
        }
      }).catch(function (e) { error.textContent = e.message; })
        .then(function () { btn.disabled = false; });
    });
  }

  function leerTokenGuardado() {
    try {
      var raw = localStorage.getItem(CLAVE_GITHUB);
      if (!raw) return null;
      var j = JSON.parse(raw);
      return j && j.tokenSobre ? j : null;
    } catch (e) { return null; }
  }

  function configurarAccesoGitHub() {
    var guardado = leerTokenGuardado();
    var token = $('#gh-token'), borrar = $('#gh-borrar-token');
    if (guardado) {
      token.value = '';
      token.required = false;
      token.placeholder = 'Guardado en este dispositivo';
      borrar.hidden = false;
      $('#gh-frase').focus();
    } else {
      token.required = true;
      token.placeholder = '';
      borrar.hidden = true;
      token.focus();
    }
  }

  function volverAccesoGitHub(mensaje) {
    var p = $('#panel');
    p.hidden = true;
    p.setAttribute('inert', '');
    $('#acceso').hidden = true;
    $('#acceso-github').hidden = false;
    $('#gh-error').textContent = mensaje || '';
    configurarAccesoGitHub();
  }

  function conectarAccesoGitHub() {
    $('#form-github').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var error = $('#gh-error'), btn = $('#gh-entrar');
      error.textContent = '';
      btn.disabled = true;
      try {
        var frase = $('#gh-frase').value.trim();
        fraseUsada = frase;
        if (!frase) throw new Error('Escribe la frase de paso.');
        var token;
        var guardado = leerTokenGuardado();
        if (guardado) {
          try { token = await descifrarToken(guardado.tokenSobre, frase); }
          catch (e) { throw new Error('Frase incorrecta o token guardado dañado.'); }
        } else {
          token = $('#gh-token').value.trim();
          if (!token) throw new Error('Escribe el token de GitHub.');
          await probarAcceso({ owner: GITHUB.owner, repo: GITHUB.repo, token: token });
          try {
            await leerArchivo({ owner: GITHUB.owner, repo: GITHUB.repo, token: token, ruta: GITHUB.ruta });
          } catch (e) {
            if (e.codigo === 'token') {
              throw new Error('Ese token no puede leer shadow-datos. Créalo con Contents: Read and write y Metadata: Read-only sobre ese repositorio.');
            }
          }
          var sobre = await cifrarToken(token, frase);
          localStorage.setItem(CLAVE_GITHUB, JSON.stringify({
            owner: GITHUB.owner, repo: GITHUB.repo, tokenSobre: sobre
          }));
        }
        almacen = new AlmacenGitHub({
          owner: GITHUB.owner, repo: GITHUB.repo, token: token, frase: frase
        });
        sessionStorage.setItem(CLAVE_SESION, '1');
        $('#gh-frase').value = '';
        mostrarPanel();
      } catch (e) {
        error.textContent = e.message || 'No se pudo entrar.';
      } finally {
        btn.disabled = false;
      }
    });
    $('#gh-borrar-token').addEventListener('click', function () {
      localStorage.removeItem(CLAVE_GITHUB);
      almacen = null;
      $('#gh-error').textContent = '';
      configurarAccesoGitHub();
    });
  }

  function errorToken(e) {
    if (MODO === 'github') {
      localStorage.removeItem(CLAVE_GITHUB);
      almacen = null;
      volverAccesoGitHub('El token no puede leer el repositorio privado. Bórralo aquí abajo y entra con uno que tenga Contents: Read and write sobre shadow-datos.');
    } else {
      avisar('No se pudo guardar: ' + (e.message || 'token inválido'));
    }
  }

  /* ---------------------------------------------------------------- DATOS */

  async function cargarDatos(forzarRemoto) {
    try {
      var r = await almacen.cargar();
      sha = r.sha;
      if (MODO === 'github' && r.datos) {
        var pendiente = localStorage.getItem(CLAVE_PENDIENTE) === '1';
        var borrador = null;
        try { borrador = JSON.parse(localStorage.getItem(CLAVE_DATOS)); } catch (e) { borrador = null; }
        var nBorrador = borrador && Array.isArray(borrador.clientes) ? borrador.clientes.length : 0;
        var nRemoto = Array.isArray(r.datos.clientes) ? r.datos.clientes.length : 0;
        if (pendiente && !forzarRemoto && nBorrador > 0) {
          if (!window.confirm('Hay cambios locales sin guardar (' + nBorrador + ' cliente(s)). ¿Descartarlos y cargar la última versión de GitHub?')) {
            datos = borrador;
          } else {
            datos = r.datos;
            localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
            localStorage.removeItem(CLAVE_PENDIENTE);
          }
        } else {
          datos = r.datos;
          localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
          if (nRemoto > 0) localStorage.removeItem(CLAVE_PENDIENTE);
          if (pendiente && nBorrador === 0 && nRemoto > 0) {
            avisar('Se cargó la copia de GitHub (' + nRemoto + ' cliente(s)); el borrador local estaba vacío.');
          }
        }
      } else if (r.datos) {
        datos = r.datos;
        // Copia descifrada para el visor de planes (ver-plan.html) en otra pestaña.
        try { localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos)); } catch (e) { /* cuota */ }
      } else {
        datos = { version: 1, actualizado: hoy(), clientes: [] };
        if (MODO === 'github' && localStorage.getItem(CLAVE_PENDIENTE) === '1') {
          try {
            var borrador = JSON.parse(localStorage.getItem(CLAVE_DATOS));
            if (borrador && Array.isArray(borrador.clientes)) datos = borrador;
          } catch (e) { /* sin borrador válido */ }
        }
      }
      if (!Array.isArray(datos.clientes)) datos.clientes = [];
      // Si la copia remota no trae los planes, se toman del datos.json local para
      // poder guardarlos en GitHub (el cifrado ocurre en este navegador).
      if (MODO === 'github' && ES_LOCAL && (!datos.planes || !Object.keys(datos.planes).length)) {
        try {
          var ref = await fetch('../AGENCIA/panel/datos.json', { cache: 'no-store' });
          if (ref.ok) {
            var plano = await ref.json();
            if (plano && plano.planes && Object.keys(plano.planes).length) {
              datos.planes = plano.planes;
              datos.clientes.forEach(function (c) {
                (c.proyectos || []).forEach(function (p) {
                  if (!p.planClave && p.planUrl) {
                    var m = /([^/\\]+)\.html?$/i.exec(String(p.planUrl));
                    if (m) p.planClave = m[1];
                  }
                });
              });
              localStorage.setItem(CLAVE_PENDIENTE, '1');
              avisar('Planes tomados de datos.json. Pulsa Guardar en GitHub para subirlos.');
            }
          }
        } catch (e) { /* sin archivo local: se sigue sin planes */ }
      }
      abiertos = new Set(datos.clientes.map(function (c) { return c.id; }));
      pintarTodo();
      $('#aviso-local').hidden = !(localStorage.getItem(CLAVE_PENDIENTE) === '1' && localStorage.getItem(CLAVE_DATOS));
      if (MODO === 'github') {
        puedeGuardarDisco = true;
        $('#btn-clave').textContent = 'Cambiar frase';
        $('#btn-guardar-disco').textContent = 'Guardar en GitHub';
        pintarGuardado();
        actualizarUltimaSync();
      }
    } catch (e) {
      if (e.codigo === 'token') { errorToken(e); return; }
      datos = { version: 1, actualizado: hoy(), clientes: [] };
      abiertos = new Set();
      pintarTodo();
      avisar('No se pudo cargar: ' + e.message);
      var aviso = $('#aviso-local');
      if (aviso) {
        var texto = aviso.querySelector('p');
        if (texto) {
          texto.textContent = 'No se pudieron cargar los datos: ' + e.message +
            ' Revisa la frase de paso y vuelve a entrar.' +
            (MODO === 'github'
              ? ' La frase enviada tenía ' + fraseUsada.length + ' caracteres' +
                (MODO === 'github' && fraseUsada.length !== fraseUsada.trim().length ? ' (con espacios alrededor)' : '') + '.'
              : '');
        }
        aviso.hidden = false;
      }
    }
  }

  function guardar() {
    try {
      datos.actualizado = hoy();
      localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
      localStorage.setItem(CLAVE_PENDIENTE, '1');
    } catch (e) { avisar('No se pudo guardar en este navegador.'); }
    $('#aviso-local').hidden = false;
    pintarGuardado();
  }

  /* -------------------------------------------------------------- PINTADO */

  function pintarTodo() { pintarResumen(); pintarLista(); }

  function pintarResumen() {
    var activos = 0, prod = 0, cobrado = 0, contratado = 0, porCobrar = 0;
    datos.clientes.forEach(function (c) {
      if (estadoCliente(c) === 'ACTIVO') activos++;
      cobrado += cobradoCliente(c);
      contratado += totalContrato(c);
      porCobrar += debeCliente(c);
      proyectos(c).forEach(function (p) {
        if (['APROBADO PARA PRODUCCIÓN', 'EN PRODUCCIÓN', 'CONTROL DE CALIDAD',
          'PENDIENTE DE APROBACIÓN HUMANA'].indexOf(p.estado) !== -1) prod++;
      });
    });
    $('#kpi-clientes').textContent = activos;
    $('#kpi-produccion').textContent = prod;
    $('#kpi-cobrado').textContent = dinero(cobrado);
    $('#kpi-contratado').textContent = dinero(contratado);
    $('#kpi-porcobrar').textContent = dinero(porCobrar);
  }

  function coincide(c) {
    if (filtro.estado) {
      var ok = estadoCliente(c) === filtro.estado || proyectos(c).some(function (p) { return p.estado === filtro.estado; });
      if (!ok) return false;
    }
    if (filtro.texto) {
      var t = filtro.texto.toLowerCase();
      var texto = (c.nombre + ' ' + (c.notas || '')).toLowerCase();
      var enProys = proyectos(c).some(function (p) {
        return ((p.nombre || '') + ' ' + (p.paquete || '')).toLowerCase().indexOf(t) !== -1;
      });
      if (texto.indexOf(t) === -1 && !enProys) return false;
    }
    return true;
  }

  function pintarLista() {
    var visibles = datos.clientes.filter(coincide);
    $('#lista').innerHTML = visibles.length
      ? visibles.map(pintarCliente).join('')
      : '<p class="vacio">No hay clientes que coincidan con el filtro.</p>';
  }

  function pintarCliente(c) {
    var abierto = abiertos.has(c.id);
    var ps = proyectos(c);
    var total = totalContrato(c), pagado = cobradoCliente(c), debe = debeCliente(c);
    var abiertosCli = ps.filter(function (p) { return p.estado !== 'ENTREGADO' && p.estado !== 'ARCHIVADO'; });
    var actual = abiertosCli.filter(function (p) { return p.id === c.proyectoActual; })[0] || abiertosCli[0];
    var opciones = '<option value="">— Ninguno —</option>' + ps.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (actual && p.id === actual.id ? ' selected' : '') + '>' + esc(p.nombre) + '</option>';
    }).join('');
    var saldo = '<span class="saldo' + (debe > 0 ? ' debe' : '') + '">Pagado <b>' + dinero(pagado) +
      '</b> · ' + (debe > 0 ? 'Debe <b>' + dinero(debe) + '</b>' : 'Al día') + '</span>';

    return '<article class="cliente" data-cliente="' + esc(c.id) + '">' +
      '<button class="cliente-head" type="button" aria-expanded="' + abierto + '" aria-controls="cuerpo-' + esc(c.id) + '" data-accion="plegar" data-cliente="' + esc(c.id) + '">' +
        '<svg class="flecha" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '<span class="cliente-titulo"><h2>' + esc(c.nombre) + '</h2><span>' + (c.sitio ? esc(c.sitio) : 'Sin sitio web') + '</span></span>' +
        '<span class="cliente-datos"><span class="pill ' + claseEstado(estadoCliente(c)) + '">' + esc(estadoCliente(c)) + '</span>' +
          '<span>' + ps.length + ' proyecto(s) · total <b>' + dinero(total) + '</b></span>' +
          '<span>Actual <b>' + esc(actual ? actual.nombre : '—') + '</b></span>' + saldo + '</span>' +
      '</button>' +
      '<div class="cliente-cuerpo" id="cuerpo-' + esc(c.id) + '"' + (abierto ? '' : ' hidden') + '>' +
        (c.notas ? '<p class="cliente-nota">' + esc(c.notas) + '</p>' : '') +
        '<div class="proyecto-meta">' +
          '<label class="campo"><span>Fecha de alta</span><input type="date" value="' + esc(c.inicio || '') + '" data-campo="inicio" data-nivel="cliente" data-cliente="' + esc(c.id) + '"></label>' +
          '<label class="campo"><span>Proyecto actual</span><select data-campo="proyectoActual" data-nivel="cliente" data-cliente="' + esc(c.id) + '">' + opciones + '</select></label>' +
        '</div>' +
        (ps.length ? ps.map(function (p) { return pintarProyecto(c.id, p); }).join('') : '<p class="vacio">Este cliente aún no tiene proyectos.</p>') +
        '<div class="proyecto-meta" style="margin-top:16px">' +
          '<button class="btn btn--mini btn--primary" type="button" data-accion="nuevo-proyecto" data-cliente="' + esc(c.id) + '">+ Añadir proyecto</button>' +
          '<button class="btn btn--mini btn--ghost" type="button" data-accion="nueva-nota" data-cliente="' + esc(c.id) + '">+ Nota del cliente</button>' +
          '<button class="btn btn--mini btn--ghost" type="button" data-accion="borrar-cliente" data-cliente="' + esc(c.id) + '">Eliminar cliente</button>' +
        '</div>' +
      '</div></article>';
  }

  function pintarProyecto(idC, p) {
    var idx = ESTADOS.indexOf(p.estado);
    var continuo = !!p.continuo;
    var duracion = mesesDesde(p.inicio);
    var meses = Number(p.contratoMeses) || 1;
    var totalP = (Number(p.precio) || 0) * meses;
    var pagadoP = Number(p.pagado) || 0;
    var debeP = debeProyecto(p);
    var saldoP = '<span class="saldo' + (debeP > 0 ? ' debe' : '') + '">Pagado <b>' + dinero(pagadoP) +
      '</b> · ' + (debeP > 0 ? 'Debe <b>' + dinero(debeP) + '</b>' : 'Al día') + '</span>';
    var tieneCatalogo = !!CATALOGO[p.paquete];
    // Los planes de trabajo viven solo en el PC: no se publican en GitHub Pages.
    var planUrl = destinoPlan(p);
    var nodos = ESTADOS.map(function (n, i) {
      var k = (idx !== -1 && i < idx) ? 'is-done' : (idx !== -1 && i === idx ? 'is-actual' : '');
      return '<li class="' + k + '"><button type="button" data-accion="estado" data-cliente="' + esc(idC) +
        '" data-proyecto="' + esc(p.id) + '" data-valor="' + esc(n) + '"><span class="nodo">' + (i + 1) +
        '</span><span>' + esc(n) + '</span></button></li>';
    }).join('');

    var entregables = (p.entregables || []).map(function (e, i) {
      var fijo = esEntregableFijo(p, e);
      var hechos = e.confirmacionesMeses || [];
      var controles = fijo
        ? '<span class="candado" title="Entregable fijo del plan: se puede marcar como terminado, pero no editar ni quitar" aria-label="Fijo del plan">🔒</span>'
        : '<button class="btn btn--mini btn--ghost entregable-btn" type="button" data-accion="editar-entregable"' +
            ' data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '" data-indice="' + i + '">Editar</button>' +
          '<button class="btn btn--mini btn--ghost entregable-btn" type="button" data-accion="borrar-entregable"' +
            ' data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '" data-indice="' + i + '">Quitar</button>';
      var nombre = '<span class="entregable-nombre">' + esc(e.nombre) + '</span>';
      if (e.mensual && meses > 1) {
        var chips = '';
        for (var m = 1; m <= meses; m++) {
          var marcado = hechos.indexOf(m) !== -1;
          chips += '<button type="button" class="mes-chip' + (marcado ? ' marcado' : '') + '" data-accion="mes-entregable"' +
            ' data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '" data-indice="' + i + '" data-mes="' + m +
            '" aria-pressed="' + marcado + '">' + m + '</button>';
        }
        chips += '<button type="button" class="mes-limpiar" data-accion="limpiar-meses"' +
          ' data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '" data-indice="' + i + '"' +
          (hechos.length ? '' : ' disabled') +
          ' title="Borra todos los meses marcados de este entregable">Limpiar</button>';
        return '<li class="entregable mensual">' + nombre +
          '<span class="mini-pill" data-contador="' + i + '">' + hechos.length + '/' + meses + ' meses</span>' +
          controles + '<div class="meses-grid">' + chips + '</div></li>';
      }
      var hecho = e.estado === 'ENTREGADO';
      return '<li class="entregable' + (hecho ? ' hecho' : '') + '">' +
        '<input type="checkbox" data-accion="entregable"' +
          ' data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '" data-indice="' + i + '"' +
          (hecho ? ' checked' : '') + '>' +
        nombre + '<span class="mini-pill">' + (hecho ? 'Entregado' : 'Pendiente') + '</span>' + controles + '</li>';
    }).join('');

    var notas = (p.notas || []).map(function (n) {
      return '<div class="nota"><time>' + fecha(n.fecha) + '</time><span>' + esc(n.texto) + '</span></div>';
    }).join('');

    return '<div class="proyecto" data-proyecto="' + esc(p.id) + '">' +
      '<div class="proyecto-head"><h3>' + esc(p.nombre) + '</h3>' +
        '<span class="pill ' + claseEstado(p.estado) + '">' + esc(p.estado) + '</span>' +
        '<span class="pill e-consulta">' + esc(p.paquete || 'Personalizado') + '</span>' +
        (continuo ? '<span class="pill pill--continuo">Continuo · ' + duracion + ' meses</span>' : '') +
        saldoP +
        (planUrl ? '<a class="btn btn--mini btn--plan" href="' + esc(planUrl) + '" target="_blank" rel="noopener">Ver plan de trabajo</a>' : '') +
        '<button class="btn btn--mini" type="button" data-accion="avanzar" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '">Avanzar</button>' +
        '<button class="btn btn--mini btn--ghost" type="button" data-accion="nota-proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '">+ Nota</button>' +
        (tieneCatalogo ? '<button class="btn btn--mini btn--ghost" type="button" data-accion="cargar-plan" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '">Cargar entregables del plan</button>' : '') +
        '<button class="btn btn--mini btn--ghost" type="button" data-accion="add-entregable" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '">+ Entregable</button>' +
        '<button class="btn btn--mini btn--ghost" type="button" data-accion="mover-proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '">Mover a otro cliente</button>' +
        '<button class="btn btn--mini btn--ghost" type="button" data-accion="borrar-proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '">Eliminar proyecto</button>' +
      '</div>' +
      '<ol class="stepper">' + nodos + '</ol>' +
      '<div class="proyecto-meta">' +
        '<div class="campo campo-readonly"><span>Plan (no editable)</span><input type="text" value="' + esc(p.paquete || 'Personalizado') + '" readonly></div>' +
        '<label class="campo"><span>Pago mensual (USD)</span><input type="number" min="0" step="1" value="' + (Number(p.precio) || 0) +
          '" data-campo="precio" data-nivel="proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '"></label>' +
        '<div class="campo campo-readonly"><span>Modalidad</span><input type="text" value="' + esc(p.modalidad || 'único') + '" readonly></div>' +
        '<label class="campo"><span>Meses del contrato</span><input type="number" min="1" step="1" value="' + meses +
          '" data-campo="contratoMeses" data-nivel="proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '"></label>' +
        '<label class="campo"><span>Pagado (USD)</span><input type="number" min="0" step="1" value="' + (Number(p.pagado) || 0) +
          '" data-campo="pagado" data-nivel="proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '"></label>' +
        '<label class="campo"><span>Inicio</span><input type="date" value="' + esc(p.inicio || '') +
          '" data-campo="inicio" data-nivel="proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '"></label>' +
        (continuo
          ? '<div class="campo campo-readonly"><span>Entrega</span><input type="text" value="Servicio continuo, sin cierre" readonly></div>'
          : '<label class="campo"><span>Entrega</span><input type="date" value="' + esc(p.entrega || '') +
            '" data-campo="entrega" data-nivel="proyecto" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '"></label>') +
        '<label class="campo campo-check"><input type="checkbox" data-accion="continuo" data-cliente="' + esc(idC) + '" data-proyecto="' + esc(p.id) + '"' +
          (continuo ? ' checked' : '') + '><span>Servicio continuo</span></label>' +
        '<div class="campo campo-readonly"><span>Total contrato</span><input type="text" value="' + dinero(totalP) + '" readonly></div>' +
        '<div class="campo campo-readonly"><span>Debe vencido</span><input type="text" value="' + dinero(Math.max(0, debeP)) + '" readonly title="Solo los meses ya transcurridos: los meses futuros del contrato no son deuda"></div>' +
      '</div>' +
      '<div class="bloque-titulo">Entregables</div>' +
      (entregables ? '<ul class="entregables">' + entregables + '</ul>' : '<p class="vacio">Sin entregables todavía.</p>') +
      '<div class="bloque-titulo">Notas</div>' +
      (notas ? '<div class="notas">' + notas + '</div>' : '<p class="vacio">Sin notas todavía.</p>') +
    '</div>';
  }

  /* ------------------------------------------------------------- ACCIONES */

  function cambiarEstado(idC, idP, valor) {
    var p = proyectoPorId(idC, idP);
    if (!p || p.estado === valor) return;
    p.estado = valor;
    if (!p.inicio) p.inicio = hoy();
    if (valor === 'ENTREGADO') {
      if (!p.entrega) p.entrega = hoy();
      var meses = Number(p.contratoMeses) || 1;
      (p.entregables || []).forEach(function (e) {
        if (e.mensual) {
          if (!e.confirmacionesMeses) e.confirmacionesMeses = [];
          for (var m = 1; m <= meses; m++) if (e.confirmacionesMeses.indexOf(m) === -1) e.confirmacionesMeses.push(m);
        }
        e.estado = 'ENTREGADO';
      });
    }
    if (!p.notas) p.notas = [];
    p.notas.push({ fecha: hoy(), texto: 'Estado actualizado a ' + valor + ' (automático)' });
    if (p.notas.length > 60) p.notas.splice(0, p.notas.length - 60);
    guardar(); pintarTodo(); avisar('Estado: ' + valor);
  }

  function conectarLista() {
    var cont = $('#lista');

    cont.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-accion]');
      if (!b) return;
      var a = b.getAttribute('data-accion');
      var idC = b.getAttribute('data-cliente');
      var idP = b.getAttribute('data-proyecto');

      if (a === 'plegar') {
        var cuerpo = $('#cuerpo-' + idC), abierto = !abiertos.has(idC);
        if (abierto) abiertos.add(idC); else abiertos.delete(idC);
        b.setAttribute('aria-expanded', String(abierto));
        if (cuerpo) cuerpo.hidden = !abierto;
        return;
      }
      if (a === 'avanzar') {
        var p = proyectoPorId(idC, idP), i = ESTADOS.indexOf(p ? p.estado : '');
        if (!p) return;
        if (i === -1) cambiarEstado(idC, idP, ESTADOS[0]);
        else if (i < ESTADOS.length - 1) cambiarEstado(idC, idP, ESTADOS[i + 1]);
        else avisar('El proyecto ya está entregado.');
        return;
      }
      if (a === 'estado') { cambiarEstado(idC, idP, b.getAttribute('data-valor')); return; }
      if (a === 'nueva-nota') { abrirNota(idC, null); return; }
      if (a === 'nota-proyecto') { abrirNota(idC, idP); return; }
      if (a === 'nuevo-proyecto') { abrirNuevoProyecto(idC); return; }
      if (a === 'borrar-cliente') { borrarCliente(idC); return; }
      if (a === 'borrar-proyecto') { borrarProyecto(idC, idP); return; }
      if (a === 'mover-proyecto') { moverProyecto(idC, idP); return; }
      if (a === 'add-entregable') { anadirEntregable(idC, idP); return; }
      if (a === 'editar-entregable') { editarEntregable(idC, idP, Number(b.getAttribute('data-indice'))); return; }
      if (a === 'borrar-entregable') { borrarEntregable(idC, idP, Number(b.getAttribute('data-indice'))); return; }

      if (a === 'cargar-plan') {
        var pPlan = proyectoPorId(idC, idP);
        if (!pPlan) return;
        var actuales = pPlan.entregables || [];
        var nombres = nombresCatalogo(pPlan.paquete);
        var agregados = 0;
        var lista = entregablesDelPlan(pPlan.paquete).map(function (e) {
          var previo = actuales.filter(function (x) { return x.nombre === e.nombre; })[0];
          if (previo) {
            e.estado = previo.estado || 'PENDIENTE';
            e.confirmacionesMeses = previo.confirmacionesMeses || [];
          } else agregados++;
          return e;
        });
        var extras = actuales.filter(function (x) {
          return !esEntregableFijo(pPlan, x) && nombres.indexOf(x.nombre) === -1;
        });
        pPlan.entregables = lista.concat(extras);
        guardar(); pintarTodo();
        avisar(agregados ? agregados + ' entregables cargados.' : 'Los entregables del plan ya estaban completos.');
        return;
      }

      if (a === 'mes-entregable') {
        var pM = proyectoPorId(idC, idP);
        var eM = pM && pM.entregables ? pM.entregables[Number(b.getAttribute('data-indice'))] : null;
        if (!pM || !eM) return;
        var mes = Number(b.getAttribute('data-mes'));
        var totalM = Number(pM.contratoMeses) || 1;
        if (!eM.confirmacionesMeses) eM.confirmacionesMeses = [];
        var yaMarcado = eM.confirmacionesMeses.indexOf(mes) !== -1;
        if (yaMarcado) {
          eM.confirmacionesMeses = eM.confirmacionesMeses.filter(function (x) { return x !== mes; });
        } else {
          for (var mPrev = 1; mPrev <= mes; mPrev++) {
            if (eM.confirmacionesMeses.indexOf(mPrev) === -1) eM.confirmacionesMeses.push(mPrev);
          }
          eM.confirmacionesMeses.sort(function (x, y) { return x - y; });
        }
        eM.estado = eM.confirmacionesMeses.length >= totalM ? 'ENTREGADO' : 'PENDIENTE';
        var cuadricula = b.closest('.meses-grid');
        if (cuadricula) {
          Array.prototype.forEach.call(cuadricula.querySelectorAll('.mes-chip'), function (chip) {
            var mChip = Number(chip.getAttribute('data-mes'));
            var activo = eM.confirmacionesMeses.indexOf(mChip) !== -1;
            chip.classList.toggle('marcado', activo);
            chip.setAttribute('aria-pressed', String(activo));
          });
          var btnLimpiar = cuadricula.querySelector('[data-accion="limpiar-meses"]');
          if (btnLimpiar) btnLimpiar.disabled = eM.confirmacionesMeses.length === 0;
        }
        var ctr = b.closest('.entregable').querySelector('[data-contador]');
        if (ctr) ctr.textContent = eM.confirmacionesMeses.length + '/' + totalM + ' meses';
        guardar();
        return;
      }

      if (a === 'limpiar-meses') {
        var pL = proyectoPorId(idC, idP);
        var eL = pL && pL.entregables ? pL.entregables[Number(b.getAttribute('data-indice'))] : null;
        if (!pL || !eL) return;
        if (!eL.confirmacionesMeses || !eL.confirmacionesMeses.length) return;
        if (!window.confirm('¿Borrar los meses marcados de "' + eL.nombre + '"?')) return;
        eL.confirmacionesMeses = [];
        eL.estado = 'PENDIENTE';
        var gridL = b.closest('.meses-grid');
        if (gridL) {
          Array.prototype.forEach.call(gridL.querySelectorAll('.mes-chip'), function (chip) {
            chip.classList.remove('marcado');
            chip.setAttribute('aria-pressed', 'false');
          });
        }
        var ctrL = b.closest('.entregable').querySelector('[data-contador]');
        if (ctrL) ctrL.textContent = '0/' + (Number(pL.contratoMeses) || 1) + ' meses';
        b.disabled = true;
        guardar();
        return;
      }
    });

    cont.addEventListener('change', function (ev) {
      var el = ev.target;

      if (el.matches('[data-accion="continuo"]')) {
        var pC = proyectoPorId(el.getAttribute('data-cliente'), el.getAttribute('data-proyecto'));
        if (!pC) return;
        pC.continuo = el.checked;
        if (el.checked) pC.entrega = '';
        guardar(); pintarTodo();
        avisar(pC.continuo ? 'Servicio continuo activado.' : 'Servicio continuo desactivado.');
        return;
      }

      if (el.matches('[data-accion="entregable"]')) {
        var pE = proyectoPorId(el.getAttribute('data-cliente'), el.getAttribute('data-proyecto'));
        var eE = pE && pE.entregables ? pE.entregables[Number(el.getAttribute('data-indice'))] : null;
        if (!eE) return;
        eE.estado = el.checked ? 'ENTREGADO' : 'PENDIENTE';
        var fila = el.closest('.entregable');
        if (fila) {
          fila.classList.toggle('hecho', el.checked);
          var mini = $('.mini-pill', fila);
          if (mini) mini.textContent = el.checked ? 'Entregado' : 'Pendiente';
        }
        guardar();
        return;
      }

      if (el.getAttribute('data-nivel') === 'cliente') {
        var c = clientePorId(el.getAttribute('data-cliente'));
        if (!c) return;
        c[el.getAttribute('data-campo')] = el.value;
        guardar(); pintarTodo();
        return;
      }

      if (el.getAttribute('data-nivel') === 'proyecto') {
        var p = proyectoPorId(el.getAttribute('data-cliente'), el.getAttribute('data-proyecto'));
        if (!p) return;
        var clave = el.getAttribute('data-campo');
        if (clave === 'precio' || clave === 'pagado' || clave === 'contratoMeses') {
          p[clave] = Number(el.value) || (clave === 'contratoMeses' ? 1 : 0);
          if (clave === 'contratoMeses') p.contratoMeses = Math.max(1, p.contratoMeses);
        } else {
          p[clave] = el.value;
        }
        guardar(); pintarTodo();
        avisar('Proyecto actualizado.');
      }
    });
  }

  /* ---------------------------------------------------------------- MODAL */

  function campoHtml(c) {
    var id = 'm_' + c.name;
    var etiqueta = '<label class="campo" for="' + id + '"><span>' + esc(c.label) + '</span>';
    var valor = c.value == null ? '' : String(c.value);
    if (c.type === 'check') {
      return '<label class="campo campo-check"><input type="checkbox" id="' + id + '" name="' + esc(c.name) + '"' +
        (c.checked ? ' checked' : '') + (c.required ? ' required' : '') + '><span>' + esc(c.label) + '</span></label>';
    }
    if (c.type === 'select') {
      return etiqueta + '<select id="' + id + '" name="' + esc(c.name) + '"' + (c.required ? ' required' : '') + '>' +
        (c.options || []).map(function (o) {
          return '<option value="' + esc(o) + '"' + (o === valor ? ' selected' : '') + '>' + esc(o) + '</option>';
        }).join('') + '</select></label>';
    }
    if (c.type === 'textarea') {
      return etiqueta + '<textarea id="' + id + '" name="' + esc(c.name) + '"' + (c.required ? ' required' : '') + '>' + esc(valor) + '</textarea></label>';
    }
    var extra = c.type === 'number' ? ' min="0" step="' + (c.step || '1') + '"' : '';
    return etiqueta + '<input id="' + id + '" name="' + esc(c.name) + '" type="' + (c.type || 'text') +
      '" value="' + esc(valor) + '"' + extra + (c.required ? ' required' : '') + '></label>';
  }

  function abrirModal(titulo, campos, alGuardar) {
    modalCampos = campos;
    modalAlGuardar = alGuardar;
    $('#modal-titulo').textContent = titulo;
    $('#modal-campos').innerHTML = campos.map(campoHtml).join('');

    var form = $('#modal-form');
    var planSel = form.elements['paquete'];
    var mesesSel = form.elements['contratoMeses'];
    if (planSel && mesesSel && form.elements['precio']) {
      function aplicarPlan() {
        var info = PRECIOS_PLAN[planSel.value];
        form.elements['precio'].value = info ? info.precio : 0;
        form.elements['modalidad'].value = info ? info.modalidad : 'mensual';
        mesesSel.value = info && info.modalidad === 'mensual' ? 12 : 1;
        form.elements['modalidad'].disabled = !!info;
      }
      planSel.addEventListener('change', aplicarPlan);
      aplicarPlan();
    }

    var dlg = $('#modal');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    var primero = $('#modal-campos input, #modal-campos select, #modal-campos textarea');
    if (primero) setTimeout(function () { primero.focus(); }, 30);
  }

  function cerrarModal() {
    var d = $('#modal');
    if (typeof d.close === 'function') d.close(); else d.removeAttribute('open');
  }

  function conectarModal() {
    $('#modal-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = {};
      modalCampos.forEach(function (c) {
        var el = ev.target.elements[c.name];
        v[c.name] = el ? (el.type === 'checkbox' ? el.checked : el.value) : '';
      });
      if (modalAlGuardar) modalAlGuardar(v);
      cerrarModal();
    });
    $('#modal-cancelar').addEventListener('click', function (ev) { ev.preventDefault(); cerrarModal(); });
  }

  /* --------------------------------------------------------- FORMULARIOS */

  function abrirNuevoCliente() {
    abrirModal('Nuevo cliente', [
      { name: 'nombre', label: 'Nombre del cliente', required: true },
      { name: 'sitio', label: 'Sitio web (opcional)' },
      { name: 'inicio', label: 'Fecha de alta', type: 'date', value: hoy() },
      { name: 'notas', label: 'Notas', type: 'textarea' }
    ], function (v) {
      var c = {
        id: nuevoId('CLI'), nombre: v.nombre.trim(), sitio: v.sitio.trim(),
        estado: 'ACTIVO', inicio: v.inicio, notas: v.notas.trim(),
        proyectoActual: '', proyectos: []
      };
      datos.clientes.push(c);
      abiertos.add(c.id);
      guardar(); pintarTodo();
      avisar('Cliente registrado. Ahora añade su primer proyecto.');
    });
  }

  function abrirNuevoProyecto(idC) {
    var c = clientePorId(idC);
    if (!c) return;
    abrirModal('Nuevo proyecto — ' + c.nombre, [
      { name: 'nombre', label: 'Nombre del proyecto', required: true },
      { name: 'paquete', label: 'Plan (Presencia 50 único · Crecimiento 130/mes · Integral 150/mes · Personalizado)', type: 'select', options: PAQUETES, value: 'Presencia' },
      { name: 'contratoMeses', label: 'Meses del contrato', type: 'number', value: '1' },
      { name: 'precio', label: 'Pago mensual acordado (USD)', type: 'number', value: '50' },
      { name: 'modalidad', label: 'Modalidad', type: 'select', options: ['único', 'mensual'], value: 'único' },
      { name: 'inicio', label: 'Inicio', type: 'date', value: hoy() },
      { name: 'entrega', label: 'Entrega comprometida', type: 'date' },
      { name: 'continuo', label: 'Servicio continuo (sin fecha de fin)', type: 'check' },
      { name: 'plan', label: 'Incluir entregables del plan', type: 'check', checked: true }
    ], function (v) {
      var info = PRECIOS_PLAN[v.paquete];
      var p = {
        id: nuevoId('PRY'), nombre: v.nombre.trim(), paquete: v.paquete,
        precio: Number(v.precio) || (info ? info.precio : 0),
        contratoMeses: Number(v.contratoMeses) || 1,
        modalidad: info ? info.modalidad : v.modalidad,
        inicio: v.inicio, entrega: v.continuo ? '' : v.entrega,
        pagado: 0, continuo: !!v.continuo, estado: 'CONSULTA',
        entregables: v.plan ? entregablesDelPlan(v.paquete) : [], notas: []
      };
      c.proyectos.push(p);
      if (!c.proyectoActual) c.proyectoActual = p.id;
      guardar(); pintarTodo();
      avisar('Proyecto añadido con el plan ' + p.paquete + '.');
    });
  }

  function abrirNota(idC, idP) {
    var destino = idP ? proyectoPorId(idC, idP) : clientePorId(idC);
    if (!destino) return;
    abrirModal(idP ? 'Nueva nota del proyecto' : 'Nueva nota del cliente', [
      { name: 'texto', label: 'Nota', type: 'textarea', required: true }
    ], function (v) {
      if (idP) {
        if (!destino.notas) destino.notas = [];
        destino.notas.push({ fecha: hoy(), texto: v.texto.trim() });
      } else {
        var previo = destino.notas ? String(destino.notas) : '';
        destino.notas = previo ? previo + ' · ' + v.texto.trim() : v.texto.trim();
      }
      guardar(); pintarTodo(); avisar('Nota guardada.');
    });
  }

  function anadirEntregable(idC, idP) {
    var p = proyectoPorId(idC, idP);
    if (!p) return;
    abrirModal('Nuevo entregable', [
      { name: 'nombre', label: 'Nombre del entregable', required: true },
      { name: 'mensual', label: 'Se confirma cada mes del contrato', type: 'check' }
    ], function (v) {
      if (!p.entregables) p.entregables = [];
      p.entregables.push({ nombre: v.nombre.trim(), estado: 'PENDIENTE', mensual: !!v.mensual, confirmacionesMeses: [], origen: 'manual' });
      guardar(); pintarTodo(); avisar('Entregable añadido.');
    });
  }

  function editarEntregable(idC, idP, idx) {
    var p = proyectoPorId(idC, idP);
    var e = p && p.entregables ? p.entregables[idx] : null;
    if (!e || esEntregableFijo(p, e)) return;
    abrirModal('Editar entregable', [
      { name: 'nombre', label: 'Nombre del entregable', required: true, value: e.nombre },
      { name: 'mensual', label: 'Se confirma cada mes del contrato', type: 'check', checked: !!e.mensual }
    ], function (v) {
      var eraMensual = !!e.mensual;
      e.nombre = v.nombre.trim();
      e.mensual = !!v.mensual;
      if (eraMensual !== e.mensual) {
        e.confirmacionesMeses = [];
        e.estado = 'PENDIENTE';
      }
      guardar(); pintarTodo(); avisar('Entregable actualizado.');
    });
  }

  function borrarEntregable(idC, idP, idx) {
    var p = proyectoPorId(idC, idP);
    var e = p && p.entregables ? p.entregables[idx] : null;
    if (!e || esEntregableFijo(p, e)) return;
    abrirModal('Quitar entregable', [
      { name: 'conf', label: 'Sí, quitar "' + e.nombre + '"', type: 'check', required: true }
    ], function () {
      p.entregables.splice(idx, 1);
      guardar(); pintarTodo(); avisar('Entregable quitado.');
    });
  }

  function borrarCliente(idC) {
    var c = clientePorId(idC);
    if (!c) return;
    abrirModal('Eliminar cliente', [
      { name: 'conf', label: 'Sí, eliminar a ' + c.nombre + ' y sus ' + proyectos(c).length + ' proyectos', type: 'check', required: true }
    ], function () {
      datos.clientes = datos.clientes.filter(function (x) { return x.id !== idC; });
      abiertos.delete(idC);
      guardar(); pintarTodo(); avisar('Cliente eliminado.');
    });
  }

  function borrarProyecto(idC, idP) {
    var c = clientePorId(idC);
    if (!c) return;
    abrirModal('Eliminar proyecto', [
      { name: 'conf', label: 'Sí, eliminar el proyecto', type: 'check', required: true }
    ], function () {
      c.proyectos = proyectos(c).filter(function (x) { return x.id !== idP; });
      if (c.proyectoActual === idP) c.proyectoActual = c.proyectos.length ? c.proyectos[0].id : '';
      guardar(); pintarTodo(); avisar('Proyecto eliminado.');
    });
  }

  function moverProyecto(idC, idP) {
    var origen = clientePorId(idC);
    var p = proyectoPorId(idC, idP);
    var otros = datos.clientes.filter(function (x) { return x.id !== idC; });
    if (!origen || !p || !otros.length) { avisar('No hay otro cliente al que moverlo.'); return; }
    abrirModal('Mover proyecto', [
      { name: 'destino', label: 'Cliente destino', type: 'select', options: otros.map(function (x) { return x.nombre; }) }
    ], function (v) {
      var dest = datos.clientes.filter(function (x) { return x.nombre === v.destino; })[0];
      if (!dest) return;
      origen.proyectos = proyectos(origen).filter(function (x) { return x.id !== idP; });
      if (origen.proyectoActual === idP) origen.proyectoActual = origen.proyectos.length ? origen.proyectos[0].id : '';
      if (!dest.proyectos) dest.proyectos = [];
      dest.proyectos.push(p);
      if (!dest.proyectoActual) dest.proyectoActual = p.id;
      guardar(); pintarTodo(); avisar('Proyecto movido a ' + dest.nombre + '.');
    });
  }

  function abrirCambioClave() {
    if (MODO === 'github') { abrirCambioFrase(); return; }
    abrirModal('Cambiar contraseña', [
      { name: 'actual', label: 'Contraseña actual', type: 'password', required: true },
      { name: 'nueva', label: 'Nueva contraseña', type: 'password', required: true },
      { name: 'repetir', label: 'Repite la nueva contraseña', type: 'password', required: true }
    ], function (v) {
      sha256(v.actual).then(function (h) {
        if (h !== (localStorage.getItem(CLAVE_HASH) || HASH_DEFECTO)) { avisar('Contraseña actual incorrecta.'); return; }
        if (v.nueva.length < 6) { avisar('Usa al menos 6 caracteres.'); return; }
        if (v.nueva !== v.repetir) { avisar('Las contraseñas no coinciden.'); return; }
        return sha256(v.nueva).then(function (nh) {
          localStorage.setItem(CLAVE_HASH, nh);
          avisar('Contraseña actualizada en este navegador.');
        });
      }).catch(function (e) { avisar(e.message); });
    });
  }

  function abrirCambioFrase() {
    abrirModal('Cambiar frase de paso', [
      { name: 'actual', label: 'Frase actual', type: 'password', required: true },
      { name: 'nueva', label: 'Frase nueva', type: 'password', required: true },
      { name: 'repetir', label: 'Repite la frase nueva', type: 'password', required: true }
    ], async function (v) {
      try {
        if (v.actual !== almacen.frase) throw new Error('La frase actual no coincide.');
        if (v.nueva.length < 6) throw new Error('Usa al menos 6 caracteres.');
        if (v.nueva !== v.repetir) throw new Error('Las frases no coinciden.');
        var guardado = leerTokenGuardado();
        if (guardado) {
          var sobre = await cifrarToken(almacen.token, v.nueva);
          localStorage.setItem(CLAVE_GITHUB, JSON.stringify({
            owner: guardado.owner, repo: guardado.repo, tokenSobre: sobre
          }));
        }
        almacen.frase = v.nueva;
        await guardarEnDisco();
        avisar('Frase cambiada. Los commits anteriores conservan la frase vieja.');
      } catch (e) { avisar(e.message); }
    });
  }

  /* ------------------------------------------------------- GUARDAR EN DISCO */

  function pintarGuardado() {
    var btn = $('#btn-guardar-disco');
    if (!btn) return;
    var pendiente = localStorage.getItem(CLAVE_PENDIENTE) === '1';
    btn.disabled = !puedeGuardarDisco || guardandoDisco;
    btn.classList.toggle('btn--pendiente', puedeGuardarDisco && pendiente && !guardandoDisco);
    if (guardandoDisco) btn.textContent = 'Guardando…';
    else if (puedeGuardarDisco && pendiente) btn.textContent = MODO === 'github' ? 'Guardar en GitHub •' : 'Guardar cambios •';
    else btn.textContent = MODO === 'github' ? 'Guardar en GitHub' : 'Guardar en disco';
    btn.title = MODO === 'github'
      ? 'Cifra y sube los datos al repositorio privado de GitHub'
      : (puedeGuardarDisco
        ? 'Escribe AGENCIA/panel/datos.json y guarda una copia del anterior'
        : 'Este servidor no permite guardar; usa Exportar copia');
  }

  function comprobarGuardado() {
    if (MODO === 'github') {
      puedeGuardarDisco = true;
      pintarGuardado();
      return;
    }
    fetch('../api/estado', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { puedeGuardarDisco = !!(j && j.guardable); })
      .catch(function () { puedeGuardarDisco = false; })
      .then(function () { pintarGuardado(); });
  }

  async function guardarEnDisco() {
    if (!datos || !puedeGuardarDisco || guardandoDisco) return;
    guardandoDisco = true;
    pintarGuardado();
    datos.actualizado = hoy();
    try {
      var r = await almacen.guardar(datos);
      if (r && r.sinCambios) {
        localStorage.removeItem(CLAVE_PENDIENTE);
        $('#aviso-local').hidden = true;
        guardandoDisco = false;
        pintarGuardado();
        avisar('Sin cambios que guardar.');
        return;
      }
      if (!r || r.ok === false) throw new Error((r && r.error) || 'No se pudo guardar');
      localStorage.removeItem(CLAVE_PENDIENTE);
      $('#aviso-local').hidden = true;
      guardandoDisco = false;
      pintarGuardado();
      var btn = $('#btn-guardar-disco');
      if (btn) btn.textContent = 'Guardado ✓';
      setTimeout(pintarGuardado, 2200);
      ultimaSync = new Date();
      actualizarUltimaSync();
      avisar(MODO === 'github' ? 'Guardado en GitHub.' : 'Guardado en datos.json.');
    } catch (e) {
      guardandoDisco = false;
      pintarGuardado();
      if (e.codigo === 'conflicto') {
        if (window.confirm('Los datos cambiaron en GitHub. ¿Recargar la última versión?')) {
          await cargarDatos(true);
          ultimaSync = new Date();
          actualizarUltimaSync();
          avisar('Datos recargados desde GitHub.');
        } else if (window.confirm('¿Sobrescribir los cambios de GitHub con los de este navegador?')) {
          try {
            var f = await almacen.guardar(datos, { forzar: true });
            if (!f || f.ok === false) throw new Error((f && f.error) || 'No se pudo guardar');
            localStorage.removeItem(CLAVE_PENDIENTE);
            $('#aviso-local').hidden = true;
            pintarGuardado();
            ultimaSync = new Date();
            actualizarUltimaSync();
            avisar('Guardado en GitHub (sobrescrito).');
          } catch (err) { avisar('No se pudo sobrescribir: ' + err.message); }
        } else {
          avisar('No se guardó. Tus cambios siguen solo en este navegador.');
        }
      } else if (e.codigo === 'token') {
        errorToken(e);
      } else {
        avisar('No se pudo guardar: ' + e.message + (MODO === 'local' ? ' Usa Exportar copia.' : ''));
      }
    }
  }

  function actualizarUltimaSync() {
    var el = $('#ultima-sync');
    if (!el) return;
    if (MODO === 'github') {
      var cuenta = datos && Array.isArray(datos.clientes) ? datos.clientes.length : 0;
      var proyectos = datos && Array.isArray(datos.clientes)
        ? datos.clientes.reduce(function (a, c) { return a + ((c.proyectos || []).length); }, 0)
        : 0;
      el.textContent = 'Última sincronización: ' + (ultimaSync
        ? ultimaSync.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })
        : '—') + ' · ' + cuenta + ' cliente(s) · ' + proyectos + ' proyecto(s)';
      return;
    }
    fetch('../AGENCIA/panel/sincronizacion.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var f = j && (j.actualizado || j.fecha);
        el.textContent = 'Última sincronización: ' + (f ? fecha(f) : '—');
      })
      .catch(function () { el.textContent = 'Última sincronización: —'; });
  }

  /* --------------------------------------------------------- EXPORT/IMPORT */

  function exportar() {
    datos.actualizado = hoy();
    var url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url; a.download = 'datos-' + hoy() + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    avisar('Copia exportada.');
  }

  async function descartarLocal() {
    localStorage.removeItem(CLAVE_DATOS);
    localStorage.removeItem(CLAVE_PENDIENTE);
    if (MODO === 'github') {
      avisar('Recargando desde GitHub…');
      if (almacen) almacen.descartar();
      await cargarDatos(true);
      return;
    }
    avisar('Recargando…');
    setTimeout(function () { location.reload(); }, 600);
  }

  async function actualizarDesdeRemoto() {
    var btn = $('#btn-actualizar');
    if (!almacen || actualizando) return;
    var pendiente = localStorage.getItem(CLAVE_PENDIENTE) === '1';
    if (pendiente && !window.confirm('Tienes cambios sin guardar. ¿Descartarlos y traer la última versión?')) {
      avisar('No se actualizó: sigues con tus cambios locales.');
      return;
    }
    actualizando = true;
    btn.disabled = true;
    var original = btn.textContent;
    btn.textContent = 'Actualizando…';
    try {
      if (MODO === 'github') {
        localStorage.removeItem(CLAVE_PENDIENTE);
      } else {
        localStorage.removeItem(CLAVE_DATOS);
        localStorage.removeItem(CLAVE_PENDIENTE);
      }
      await cargarDatos(true);
      ultimaSync = new Date();
      actualizarUltimaSync();
      avisar(MODO === 'github' ? 'Datos actualizados desde GitHub.' : 'Datos actualizados desde datos.json.');
    } catch (e) {
      avisar('No se pudo actualizar: ' + (e.message || e));
    } finally {
      actualizando = false;
      btn.disabled = false;
      btn.textContent = original;
    }
  }

  function conectarPanel() {
    $('#btn-guardar-disco').addEventListener('click', guardarEnDisco);
    $('#btn-actualizar').addEventListener('click', actualizarDesdeRemoto);
    $('#btn-exportar').addEventListener('click', exportar);
    $('#btn-descartar').addEventListener('click', descartarLocal);
    $('#btn-clave').addEventListener('click', abrirCambioClave);
    $('#btn-salir').addEventListener('click', function () {
      sessionStorage.removeItem(CLAVE_SESION);
      location.reload();
    });
    $('#btn-nuevo-cliente').addEventListener('click', abrirNuevoCliente);
    $('#buscar').addEventListener('input', function (e) { filtro.texto = e.target.value.trim(); pintarLista(); });
    $('#importar').addEventListener('change', function (e) {
      if (!e.target.files || !e.target.files[0]) return;
      var lector = new FileReader();
      lector.onload = function () {
        try {
          var j = JSON.parse(lector.result);
          if (!j || !Array.isArray(j.clientes)) throw new Error('Formato no válido');
          datos = j;
          abiertos = new Set(datos.clientes.map(function (c) { return c.id; }));
          guardar(); pintarTodo(); avisar('Datos importados.');
        } catch (err) { avisar('No se pudo importar: ' + err.message); }
      };
      lector.readAsText(e.target.files[0], 'utf-8');
      e.target.value = '';
    });
    $('#filtro-estado').innerHTML = '<option value="">Todos los estados</option>' +
      TODOS.concat(['CONCLUIDO']).map(function (e) {
        return '<option value="' + esc(e) + '">' + esc(e) + '</option>';
      }).join('');
    $('#filtro-estado').addEventListener('change', function (e) { filtro.estado = e.target.value; pintarLista(); });
  }

  function registrarServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && !ES_LOCAL) return;
    navigator.serviceWorker.register('./sw.js').catch(function () { /* sin PWA, el panel sigue */ });
  }

  function textoAviso() {
    var p = $('#aviso-texto');
    if (!p) return;
    p.innerHTML = MODO === 'github'
      ? 'Tienes cambios guardados solo en este navegador. Pulsa <b>Guardar en GitHub</b> para subirlos cifrados; si no, se pierden al limpiar el navegador.'
      : 'Hay cambios guardados solo en este navegador. Usa <b>Guardar en disco</b> para escribirlos en <code>datos.json</code>, o exporta el JSON.';
  }

  function init() {
    textoAviso();
    registrarServiceWorker();
    conectarModal(); conectarPanel(); conectarLista();
    if (MODO === 'github') {
      $('#acceso').hidden = true;
      $('#acceso-github').hidden = false;
      conectarAccesoGitHub();
      configurarAccesoGitHub();
      puedeGuardarDisco = true;
      $('#btn-clave').textContent = 'Cambiar frase';
      pintarGuardado();
      actualizarUltimaSync();
    } else {
      $('#acceso-github').hidden = true;
      $('#acceso').hidden = false;
      almacen = crearAlmacenLocal();
      conectarAcceso();
      pintarGuardado();
      comprobarGuardado();
      actualizarUltimaSync();
      if (sessionStorage.getItem(CLAVE_SESION) === '1') mostrarPanel(); else $('#pass').focus();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
