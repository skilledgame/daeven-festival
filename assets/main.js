/* Dæven! 2027 – meny, nedtelling, video, skjema og animasjoner */
(function () {
  'use strict';
  var LINEUP_DATE = new Date('2027-01-24T00:00:00+01:00').getTime();
  var YOUTUBE_ID = 'vX5XR7uwkZk'; // Bytt til deres egen teaser når den er klar
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var body = document.body;

  /* Meny */
  var menu = document.getElementById('menu');
  var lastFocus = null;
  function openMenu() {
    lastFocus = document.activeElement;
    body.classList.add('menu-open');
    menu.setAttribute('aria-hidden', 'false');
    document.querySelectorAll('[data-menu-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    var c = menu.querySelector('.close'); if (c) c.focus();
  }
  function closeMenu() {
    body.classList.remove('menu-open');
    menu.setAttribute('aria-hidden', 'true');
    document.querySelectorAll('[data-menu-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (lastFocus) lastFocus.focus();
  }
  if (menu) {
    document.querySelectorAll('[data-menu-open]').forEach(function (b) { b.addEventListener('click', openMenu); });
    document.querySelectorAll('[data-menu-close]').forEach(function (b) { b.addEventListener('click', closeMenu); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('menu-open')) closeMenu(); });
    menu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { if (a.getAttribute('href').charAt(0) === '#') closeMenu(); }); });
  }

  /* Nedtelling */
  function pad(n) { return String(n).padStart(2, '0'); }
  var cdBars = document.querySelectorAll('[data-cdbar]');
  var cdUnits = { d: document.querySelector('[data-cd="d"]'), h: document.querySelector('[data-cd="h"]'), m: document.querySelector('[data-cd="m"]'), s: document.querySelector('[data-cd="s"]') };
  function tickCountdown() {
    var s = Math.max(0, Math.floor((LINEUP_DATE - Date.now()) / 1000));
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    var text = d + 'D  ' + pad(h) + 'T  ' + pad(m) + 'M  ' + pad(s) + 'S';
    cdBars.forEach(function (el) { el.textContent = text; });
    if (cdUnits.d) { cdUnits.d.textContent = pad(d); cdUnits.h.textContent = pad(h); cdUnits.m.textContent = pad(m); cdUnits.s.textContent = pad(s); }
  }
  tickCountdown();
  setInterval(tickCountdown, 1000);

  /* Video: spilles av rett på siden */
  document.querySelectorAll('[data-video]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + YOUTUBE_ID + '?autoplay=1&rel=0&playsinline=1';
      f.title = 'Dæven! teaser';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      btn.innerHTML = '';
      btn.appendChild(f);
      btn.removeAttribute('aria-label');
      btn.style.cursor = 'default';
      btn.disabled = true;
    }, { once: true });
  });

  /* Spørsmål som brikker */
  document.querySelectorAll('[data-chips]').forEach(function (group) {
    var chips = group.querySelectorAll('.chip');
    var out = document.querySelector(group.getAttribute('data-chips'));
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var on = chip.getAttribute('aria-pressed') === 'true';
        chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        if (!on) { chip.setAttribute('aria-pressed', 'true'); out.textContent = chip.getAttribute('data-a'); }
        else { out.textContent = ''; }
      });
    });
  });

  /* Spørsmål som trekkspill (info-siden) */
  document.querySelectorAll('.acc-q').forEach(function (q) {
    q.addEventListener('click', function () {
      var a = document.getElementById(q.getAttribute('aria-controls'));
      var open = q.getAttribute('aria-expanded') === 'true';
      q.setAttribute('aria-expanded', String(!open));
      q.querySelector('.dw').textContent = open ? '+' : '–';
      a.hidden = open;
    });
  });

  /* Påmeldingsskjema (Netlify Forms) */
  document.querySelectorAll('form[data-netlify]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = 'Sender …'; }
      var data = new URLSearchParams(new FormData(form)).toString();
      fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: data })
        .then(function (r) { if (!r.ok) throw new Error(r.status); })
        .then(function () {
          var done = document.createElement('p');
          done.className = 'dw done';
          done.textContent = 'Du er med!';
          form.replaceWith(done);
        })
        .catch(function () {
          if (btn) { btn.disabled = false; btn.textContent = 'Prøv igjen'; }
          alert('Noe gikk galt. Prøv igjen, eller send oss en e-post på info@dævenfestival.no.');
        });
    });
  });

  /* Scroll-animasjoner: spilles av når noe kommer inn på skjermen,
     og baklengs når det forsvinner ut igjen – både nedover og oppover. */
  if (!reduce && 'IntersectionObserver' in window) {
    // Elementer som starter helt skjult (klippet, krympet eller flyttet ut) blir ikke
    // registrert som synlige, så for dem følger vi med på foreldre-elementet i stedet.
    var targets = new Map();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        // Synlig, eller allerede scrollet forbi (over skjermen) = vis.
        // Under skjermen (du har scrollet opp igjen) = spill baklengs.
        var show = e.isIntersecting || e.boundingClientRect.top < 0;
        (targets.get(e.target) || []).forEach(function (el) { el.classList.toggle('on', show); });
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.rv, .rv-pop, .rv-zoom, .rv-wipe, .rv-roll, .rv-line').forEach(function (el) {
      var hidden = el.matches('.rv-wipe, .rv-roll, .rv-line');
      var t = hidden ? el.parentElement : el;
      if (!targets.has(t)) { targets.set(t, []); io.observe(t); }
      targets.get(t).push(el);
    });

    var bg = document.querySelector('.bg');
    if (bg) {
      var ticking = false;
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          bg.style.transform = 'translateY(' + (-window.scrollY * 0.12) + 'px)';
          ticking = false;
        });
      }, { passive: true });
    }
  } else {
    document.documentElement.classList.remove('js');
  }
})();
