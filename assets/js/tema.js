/* ShaDow_DeSign — Tema claro / oscuro */
(function(){
  'use strict';

  var HTML = document.documentElement;
  var KEY = 'sd_tema';
  var SEL_BTN = '[data-tema-toggle]';
  var SEL_ICO = '.tema-ico';
  var CLS_SOL = '.ico-sol';
  var CLS_LUNA = '.ico-luna';

  function temaActual(){
    return HTML.getAttribute('data-tema') || 'oscuro';
  }

  function icono(tema){
    var esClaro = tema === 'claro';
    document.querySelectorAll(SEL_ICO).forEach(function(svg){
      var sol = svg.querySelector(CLS_SOL);
      var luna = svg.querySelector(CLS_LUNA);
      if(sol) sol.style.display = esClaro ? '' : 'none';
      if(luna) luna.style.display = esClaro ? 'none' : '';
    });
  }

  function estadoBotones(tema){
    var esClaro = tema === 'claro';
    document.querySelectorAll(SEL_BTN).forEach(function(btn){
      btn.setAttribute('aria-pressed', String(esClaro));
      btn.setAttribute('aria-label', esClaro ? 'Activar modo oscuro' : 'Activar modo claro');
    });
    icono(tema);
  }

  function aplicar(tema){
    HTML.setAttribute('data-tema', tema);
    try { localStorage.setItem(KEY, tema); } catch(e) {}
    var m = document.querySelector('meta[name="theme-color"]');
    if(m) m.setAttribute('content', tema === 'claro' ? '#F7F3F8' : '#05050A');
    estadoBotones(tema);
  }

  document.querySelectorAll(SEL_BTN).forEach(function(btn){
    btn.addEventListener('click', function(){
      var actual = temaActual();
      aplicar(actual === 'claro' ? 'oscuro' : 'claro');
    });
  });

  // Inicializar aria/icono según el tema ya aplicado por el script inline del <head>
  estadoBotones(temaActual());

  // Si el usuario cambia la preferencia del sistema y no hay elección guardada, respetarla
  try {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function(ev){
      if (!localStorage.getItem(KEY)) {
        aplicar(ev.matches ? 'claro' : 'oscuro');
      }
    });
  } catch(e) {}
})();
