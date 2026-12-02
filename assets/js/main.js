/* =========================================================
   ShaDow_DeSign — Interacciones
   Sin dependencias. Todo degrada bien sin JS.
   ========================================================= */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = document.querySelector('.site-header');
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  /* ---------- 1. Cabecera con estado al hacer scroll ---------- */
  let lastScroll = -1;
  function onScroll() {
    const y = window.scrollY;
    if (y === lastScroll) return;
    lastScroll = y;
    header.classList.toggle('is-scrolled', y > 12);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- 2. Menú móvil ---------- */
  function setMenu(open) {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    mobileMenu.classList.toggle('is-open', open);
    document.body.classList.toggle('is-locked', open);
    if (open) {
      mobileMenu.removeAttribute('inert');
      const first = mobileMenu.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    } else {
      mobileMenu.setAttribute('inert', '');
    }
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', function () {
      setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
    });

    mobileMenu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuToggle.focus();
      }
    });

    document.addEventListener('click', function (e) {
      if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
      if (mobileMenu.contains(e.target) || menuToggle.contains(e.target)) return;
      setMenu(false);
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 980) setMenu(false);
    });
  }

  /* ---------- 3. Revelado al hacer scroll ---------- */
  const revealItems = Array.from(document.querySelectorAll('[data-reveal]'));

  // Retardo escalonado dentro de cada grupo.
  document.querySelectorAll('[data-reveal-group]').forEach(function (group) {
    Array.from(group.querySelectorAll(':scope > [data-reveal]')).forEach(function (el, i) {
      el.style.setProperty('--rd', Math.min(i * 80, 320) + 'ms');
    });
  });

  function showAll() {
    revealItems.forEach(function (el) { el.classList.add('is-in'); });
  }

  if (reduceMotion || !('IntersectionObserver' in window)) {
    showAll();
  } else {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });

    revealItems.forEach(function (el) { io.observe(el); });

    // Red de seguridad: nada debe quedar invisible.
    window.setTimeout(function () {
      revealItems.forEach(function (el) {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 1.2) el.classList.add('is-in');
      });
    }, 900);
  }

  /* ---------- 4. Contadores ---------- */
  const counters = Array.from(document.querySelectorAll('[data-count]'));

  function countUp(el) {
    const target = Number(el.getAttribute('data-count'));
    if (!Number.isFinite(target)) return;
    const prefix = el.getAttribute('data-prefix') || '';
    const suffix = el.getAttribute('data-suffix') || '';
    if (reduceMotion) {
      el.textContent = prefix + target + suffix;
      return;
    }
    const duration = 1400;
    const start = performance.now();

    function frame(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (counters.length) {
    if (!('IntersectionObserver' in window)) {
      counters.forEach(countUp);
    } else {
      const co = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          countUp(entry.target);
          co.unobserve(entry.target);
        });
      }, { threshold: 0.6 });
      counters.forEach(function (el) { co.observe(el); });
    }
  }

  /* ---------- 5. Acordeón de preguntas ---------- */
  const faqButtons = Array.from(document.querySelectorAll('.faq-trigger'));

  faqButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const panel = document.getElementById(btn.getAttribute('aria-controls'));
      const item = btn.closest('.faq-item');
      const isOpen = btn.getAttribute('aria-expanded') === 'true';

      // Cierra el resto: una respuesta a la vez.
      faqButtons.forEach(function (other) {
        if (other === btn) return;
        other.setAttribute('aria-expanded', 'false');
        const otherPanel = document.getElementById(other.getAttribute('aria-controls'));
        if (otherPanel) {
          otherPanel.classList.remove('is-open');
          otherPanel.setAttribute('aria-hidden', 'true');
        }
        const otherItem = other.closest('.faq-item');
        if (otherItem) otherItem.classList.remove('is-open');
      });

      btn.setAttribute('aria-expanded', String(!isOpen));
      if (panel) {
        panel.classList.toggle('is-open', !isOpen);
        panel.setAttribute('aria-hidden', String(isOpen));
      }
      if (item) item.classList.toggle('is-open', !isOpen);
    });
  });

  /* ---------- 5b. Volver arriba ---------- */
  const enlacesArriba = document.querySelectorAll('.footer-up, [data-volver-arriba]');
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');

  // El desplazamiento suave nativo ({behavior:'smooth'}) no funciona en todos
  // los navegadores/ajustes de Windows, así que se anima a mano.
  function subirArriba() {
    const desde = window.scrollY || document.documentElement.scrollTop || 0;
    if (desde <= 0) return;
    if (sinMovimiento.matches || !window.requestAnimationFrame) {
      window.scrollTo(0, 0);
      return;
    }
    const duracion = Math.min(600, 180 + desde * 0.1);
    const inicio = performance.now();
    function paso(ahora) {
      const t = Math.min(1, (ahora - inicio) / duracion);
      const suave = 1 - Math.pow(1 - t, 3);
      window.scrollTo(0, Math.round(desde * (1 - suave)));
      if (t < 1) window.requestAnimationFrame(paso);
      else window.scrollTo(0, 0);
    }
    window.requestAnimationFrame(paso);
  }

  enlacesArriba.forEach(function (enlace) {
    enlace.addEventListener('click', function (ev) {
      ev.preventDefault();
      subirArriba();
      const primero = document.querySelector('a.skip-link, .site-header a.brand, .hero h1');
      if (primero) {
        primero.setAttribute('tabindex', '-1');
        primero.focus({ preventScroll: true });
      }
      history.replaceState(null, '', location.pathname + location.search);
    });
  });

  /* ---------- 6. Enlace activo en la navegación ---------- */
  const navLinks = Array.from(document.querySelectorAll('.nav-desktop a[href^="#"]'));
  const sections = navLinks
    .map(function (link) { return document.querySelector(link.getAttribute('href')); })
    .filter(Boolean);

  if (sections.length && 'IntersectionObserver' in window) {
    const navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) {
          link.classList.toggle('is-active', link.getAttribute('href') === '#' + entry.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { navIO.observe(s); });
  }

  /* ---------- 7. Formulario → WhatsApp ---------- */
  const form = document.getElementById('contact-form');

  if (form) {
    const nameInput = document.getElementById('f-name');
    const contactInput = document.getElementById('f-contact');
    const serviceSelect = document.getElementById('f-service');
    const msgInput = document.getElementById('f-msg');
    const status = form.querySelector('.form-status');

    function setError(input, message) {
      const field = input.closest('.field');
      const box = field ? field.querySelector('.field-error') : null;
      if (field) field.classList.toggle('is-invalid', Boolean(message));
      if (!box) return;
      box.textContent = message || '';
      box.hidden = !message;
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    [nameInput, msgInput].forEach(function (input) {
      if (!input) return;
      input.addEventListener('input', function () {
        if (input.value.trim()) setError(input, '');
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (status) {
        status.textContent = '';
        status.classList.remove('is-error');
      }

      const name = nameInput ? nameInput.value.trim() : '';
      const message = msgInput ? msgInput.value.trim() : '';
      let invalid = false;

      if (name.length < 2) {
        setError(nameInput, 'Escribe tu nombre para saber con quién hablo.');
        invalid = true;
      }
      if (message.length < 10) {
        setError(msgInput, 'Cuéntame un poco más: al menos una frase sobre tu proyecto.');
        invalid = true;
      }
      if (invalid) {
        const bad = form.querySelector('.field.is-invalid input, .field.is-invalid textarea');
        if (bad) bad.focus({ preventScroll: false });
        if (status) {
          status.textContent = 'Revisa los campos marcados.';
          status.classList.add('is-error');
        }
        return;
      }

      const service = serviceSelect ? serviceSelect.value : 'Sitio web';
      const contact = contactInput ? contactInput.value.trim() : '';

      const parts = [
        'Hola Daniel, soy ' + name + '.',
        'Me interesa: ' + service + '.',
        message
      ];
      if (contact) parts.push('Puedes responderme por: ' + contact + '.');

      const url = 'https://wa.me/5359729996?text=' + encodeURIComponent(parts.join(' '));
      const opened = window.open(url, '_blank', 'noopener');

      if (status) {
        status.textContent = opened
          ? 'Abriendo WhatsApp con tu mensaje…'
          : 'No pudimos abrir WhatsApp. Escríbeme a +53 59729996.';
        status.classList.toggle('is-error', !opened);
      }

      if (opened) form.reset();
    });
  }
})();
