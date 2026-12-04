(function () {
  'use strict';

  var cfg = window.SC_CONFIG || {};
  var all = window.SC_STRINGS || {};
  var languages = cfg.languages || ['en'];
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var lang = languages[0];
  var langListeners = [];
  var sceneListeners = [];

  function t(key, vars) {
    var value = all[lang] && all[lang][key];
    if (value == null) value = all.en && all.en[key];
    if (value == null) return key;
    if (typeof value === 'string' && vars) {
      value = value.replace(/\{(\w+)\}/g, function (m, k) {
        return vars[k] != null ? vars[k] : m;
      });
    }
    return value;
  }

  function each(selector, fn, root) {
    Array.prototype.forEach.call((root || document).querySelectorAll(selector), fn);
  }

  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) {
      return null;
    }
    return null;
  }

  function pickLanguage() {
    var fromUrl = null;
    try {
      fromUrl = new URLSearchParams(window.location.search).get('lang');
    } catch (e) {
      fromUrl = null;
    }
    var candidates = [fromUrl, store('sc.lang'), (navigator.language || '').slice(0, 2), cfg.defaultLanguage];
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] && languages.indexOf(candidates[i]) >= 0) return candidates[i];
    }
    return languages[0];
  }

  function applyLanguage(next, remember) {
    lang = next;
    if (remember) store('sc.lang', next);
    document.documentElement.lang = next;
    document.title = t('meta.title');
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', t('meta.description'));
    each('[data-i18n]', function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    each('[data-i18n-aria]', function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    each('[data-i18n-alt]', function (el) { el.setAttribute('alt', t(el.getAttribute('data-i18n-alt'))); });
    each('[data-i18n-ph]', function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); });
    each('[data-src-en]', function (el) {
      var src = el.getAttribute('data-src-' + next) || el.getAttribute('data-src-en');
      if (el.getAttribute('src') !== src) el.setAttribute('src', src);
    });
    each('.lang button', function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === next)); });
    langListeners.forEach(function (fn) { fn(next); });
  }

  var scenes = [];
  each('.scene[data-scene]', function (el) {
    scenes.push({ el: el, id: el.getAttribute('data-scene'), duration: parseFloat(el.getAttribute('data-duration')) * 1000 });
  });
  var total = scenes.reduce(function (sum, s) { return sum + s.duration; }, 0);
  var starts = [];
  scenes.reduce(function (sum, s) { starts.push(sum); return sum + s.duration; }, 0);

  var playing = false;
  var index = 0;
  var elapsed = 0;
  var lastTick = 0;
  var autoUntil = 0;
  var captionShown = null;

  var toggleBtn = document.getElementById('film-toggle');
  var fill = document.getElementById('film-fill');
  var marks = document.getElementById('film-marks');
  var nameEl = document.getElementById('film-name');
  var captionEl = document.getElementById('caption');
  var fullBtn = document.getElementById('film-full');

  function viewportHeight() { return window.innerHeight; }

  function sceneTop(i) { return scenes[i].el.getBoundingClientRect().top + window.pageYOffset; }

  function setActive(i) {
    scenes.forEach(function (s, k) {
      var on = k === i;
      if (on) s.el.classList.add('seen');
      if (s.el.classList.contains('active') !== on) {
        s.el.classList.toggle('active', on);
        sceneListeners.forEach(function (fn) { fn(s.id, on, playing); });
      }
    });
  }

  function renderBar() {
    var within = scenes[index].duration ? Math.min(1, elapsed / scenes[index].duration) : 0;
    fill.style.width = ((starts[index] + within * scenes[index].duration) / total * 100).toFixed(2) + '%';
    each('button', function (b, k) { b.classList.toggle('done', k <= index); }, marks);
    nameEl.innerHTML = '';
    var strong = document.createElement('b');
    strong.textContent = t('chapter.' + scenes[index].id);
    nameEl.appendChild(strong);
    nameEl.appendChild(document.createTextNode(t('film.sceneOf', { n: index + 1, total: scenes.length })));
  }

  function renderCaption() {
    var text = '';
    if (playing) {
      var lines = t('cap.' + scenes[index].id);
      if (Array.isArray(lines) && lines.length) {
        var k = Math.min(lines.length - 1, Math.floor(elapsed / scenes[index].duration * lines.length));
        text = lines[k];
      }
    }
    if (text === captionShown) return;
    captionShown = text;
    if (reduceQuery.matches) {
      captionEl.textContent = text;
      return;
    }
    captionEl.classList.add('swap');
    window.setTimeout(function () {
      captionEl.textContent = captionShown;
      captionEl.classList.remove('swap');
    }, 180);
  }

  function renderToggle() {
    document.body.classList.toggle('playing', playing);
    toggleBtn.classList.toggle('is-playing', playing);
    toggleBtn.setAttribute('aria-label', playing ? t('film.pause') : t('film.resume'));
  }

  var cutTimers = [];
  function scrollToScene(i, instant) {
    autoUntil = Date.now() + 1100;
    cutTimers.forEach(function (id) { window.clearTimeout(id); });
    cutTimers = [];
    if (playing && !instant && !reduceQuery.matches) {
      var body = document.body;
      body.classList.remove('cutting');
      body.getBoundingClientRect();
      body.classList.add('cutting');
      cutTimers.push(window.setTimeout(function () { window.scrollTo({ top: sceneTop(i), behavior: 'auto' }); }, 250));
      cutTimers.push(window.setTimeout(function () { body.classList.remove('cutting'); }, 700));
      return;
    }
    document.body.classList.remove('cutting');
    var behavior = instant || reduceQuery.matches ? 'auto' : 'smooth';
    window.scrollTo({ top: sceneTop(i), behavior: behavior });
  }

  function go(i, options) {
    options = options || {};
    index = Math.max(0, Math.min(scenes.length - 1, i));
    elapsed = 0;
    setActive(index);
    scrollToScene(index, options.instant);
    renderBar();
    renderCaption();
  }

  function play() {
    if (playing) return;
    playing = true;
    if (index === scenes.length - 1 && elapsed >= scenes[index].duration) index = 0;
    elapsed = 0;
    lastTick = 0;
    renderToggle();
    scenes[index].el.classList.remove('active');
    setActive(index);
    scrollToScene(index);
    renderCaption();
    window.requestAnimationFrame(tick);
  }

  function pause() {
    if (!playing) return;
    playing = false;
    renderToggle();
    renderCaption();
    sceneListeners.forEach(function (fn) { fn(scenes[index].id, true, false); });
  }

  function tick(now) {
    if (!playing) return;
    if (!lastTick) lastTick = now;
    var dt = Math.min(250, now - lastTick);
    lastTick = now;
    if (!document.hidden) elapsed += dt;
    var scene = scenes[index];
    var extra = scene.el.offsetHeight - viewportHeight();
    if (extra > 24 && Date.now() > autoUntil) {
      var lead = 1400;
      var tail = 900;
      var f = Math.max(0, Math.min(1, (elapsed - lead) / Math.max(1, scene.duration - lead - tail)));
      window.scrollTo(0, sceneTop(index) + f * extra);
    }
    if (elapsed >= scene.duration) {
      if (index >= scenes.length - 1) {
        elapsed = scene.duration;
        pause();
        renderBar();
        return;
      }
      go(index + 1);
    }
    renderBar();
    renderCaption();
    window.requestAnimationFrame(tick);
  }

  var drifting = [];
  each('[data-parallax]', function (el) {
    drifting.push({ el: el, k: parseFloat(el.getAttribute('data-parallax')) });
  });
  var driftQueued = false;
  function drift() {
    driftQueued = false;
    if (reduceQuery.matches) return;
    var vh = viewportHeight();
    drifting.forEach(function (o) {
      var r = o.el.parentNode.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var c = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
      o.el.style.transform = 'translate3d(0,' + (c * o.k).toFixed(1) + 'px,0)';
    });
  }

  function onScroll() {
    if (!driftQueued) {
      driftQueued = true;
      window.requestAnimationFrame(drift);
    }
    if (playing) return;
    var middle = window.pageYOffset + viewportHeight() * 0.45;
    var found = 0;
    for (var i = 0; i < scenes.length; i++) {
      if (sceneTop(i) <= middle) found = i;
    }
    var top = sceneTop(found);
    var height = scenes[found].el.offsetHeight;
    var within = Math.max(0, Math.min(1, (window.pageYOffset - top) / Math.max(1, height)));
    index = found;
    elapsed = within * scenes[found].duration;
    setActive(index);
    renderBar();
  }

  function userScrolled() {
    if (playing) pause();
  }

  function toggleFullscreen() {
    var doc = document;
    var root = doc.documentElement;
    var current = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (current) {
      (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
    } else {
      var request = root.requestFullscreen || root.webkitRequestFullscreen;
      if (request) {
        var result = request.call(root);
        if (result && result.catch) result.catch(function () {});
      }
    }
  }

  function buildMarks() {
    marks.innerHTML = '';
    scenes.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.style.left = (starts[i] / total * 100) + '%';
      b.style.width = (s.duration / total * 100) + '%';
      b.addEventListener('click', function () {
        go(i);
      });
      marks.appendChild(b);
    });
    labelMarks();
  }

  function labelMarks() {
    each('button', function (b, i) {
      var name = t('chapter.' + scenes[i].id);
      b.setAttribute('aria-label', t('film.chapter', { name: name }));
      b.setAttribute('data-name', name);
    }, marks);
  }

  function setupContact() {
    var email = (cfg.contactEmail || '').trim();
    var phone = (cfg.contactPhone || '').trim();
    var form = document.getElementById('ask-form');
    var done = document.getElementById('form-done');
    var again = document.getElementById('form-again');
    var nameInput = document.getElementById('f-name');
    var mailInput = document.getElementById('f-email');
    var tried = false;

    function direct(id, href, text) {
      var link = document.getElementById(id);
      if (!text) {
        link.hidden = true;
        return;
      }
      link.setAttribute('href', href);
      link.querySelector('b').textContent = text;
    }
    direct('direct-email', 'mailto:' + email, email);
    direct('direct-phone', 'tel:' + phone.replace(/[^+\d]/g, ''), phone);

    each('a.cta', function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        pause();
        go(scenes.length - 1);
        window.setTimeout(function () { nameInput.focus({ preventScroll: true }); }, reduceQuery.matches ? 0 : 700);
      });
    });

    function picked(name) {
      var out = [];
      each('input[name="' + name + '"]', function (c) { if (c.checked) out.push(c.value); }, form);
      return out;
    }

    function flag(id, bad, control) {
      document.getElementById('e-' + id).hidden = !bad;
      if (control) control.setAttribute('aria-invalid', String(bad));
      var box = control ? control.parentNode : document.getElementById('f-' + id);
      box.classList.toggle('bad', bad);
    }

    function validate() {
      var first = null;
      var badName = !nameInput.value.trim();
      var badMail = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mailInput.value.trim());
      var badRole = !picked('role').length;
      var badDevice = !picked('device').length;
      flag('name', badName, nameInput);
      flag('email', badMail, mailInput);
      flag('role', badRole, null);
      flag('device', badDevice, null);
      if (badDevice) first = form.querySelector('input[name="device"]');
      if (badRole) first = form.querySelector('input[name="role"]');
      if (badMail) first = mailInput;
      if (badName) first = nameInput;
      return first;
    }

    function mailto() {
      var sep = lang === 'fr' ? ' : ' : ': ';
      var name = nameInput.value.trim();
      var message = document.getElementById('f-message').value.trim();
      var lines = [
        t('form.b.intro'),
        '',
        t('form.b.name') + sep + name,
        t('form.b.email') + sep + mailInput.value.trim(),
        t('form.b.role') + sep + t('form.role.' + picked('role')[0]),
        t('form.b.device') + sep + picked('device').map(function (d) { return t('form.device.' + d); }).join(', ')
      ];
      if (message) lines.push('', t('form.b.message') + sep, message);
      return 'mailto:' + email + '?subject=' + encodeURIComponent(t('form.subject', { name: name })) + '&body=' + encodeURIComponent(lines.join('\r\n'));
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      tried = true;
      var first = validate();
      if (first) {
        done.hidden = true;
        first.focus();
        return;
      }
      var url = mailto();
      again.setAttribute('href', url);
      done.hidden = false;
      (cfg.openMail || function (u) { window.location.href = u; })(url);
    });
    ['input', 'change'].forEach(function (name) {
      form.addEventListener(name, function () {
        if (tried) validate();
        done.hidden = true;
      });
    });
  }

  function isControl(target) {
    return !!(target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]'));
  }

  function isButton(target) {
    return !!(target && target.closest && target.closest('button, a, [role="tab"]'));
  }

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var key = e.key;
    if (key === ' ' || key === 'Spacebar') {
      if (isControl(e.target) || isButton(e.target)) return;
      e.preventDefault();
      if (playing) pause(); else play();
      return;
    }
    if (isControl(e.target)) return;
    if (e.target && e.target.closest && e.target.closest('[role="tablist"]') && (key === 'ArrowLeft' || key === 'ArrowRight')) return;
    if (key === 'ArrowRight' || key === 'PageDown' || (key === 'ArrowDown' && playing)) {
      e.preventDefault();
      go(index + 1);
    } else if (key === 'ArrowLeft' || key === 'PageUp' || (key === 'ArrowUp' && playing)) {
      e.preventDefault();
      go(elapsed > 1500 && playing ? index : index - 1);
    } else if (key === 'f' || key === 'F') {
      toggleFullscreen();
    } else if (key === 'Escape') {
      pause();
    } else if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      userScrolled();
    }
  });

  var touchStart = null;
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1 || (e.target.closest && e.target.closest('.no-swipe, .player'))) {
      touchStart = null;
      return;
    }
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now() };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!touchStart) return;
    var dy = Math.abs(e.touches[0].clientY - touchStart.y);
    var dx = Math.abs(e.touches[0].clientX - touchStart.x);
    if (dy > 12 && dy > dx) userScrolled();
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!touchStart) return;
    var touch = e.changedTouches[0];
    var dx = touch.clientX - touchStart.x;
    var dy = touch.clientY - touchStart.y;
    var quick = Date.now() - touchStart.at < 700;
    touchStart = null;
    if (quick && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) go(index + (dx < 0 ? 1 : -1));
  }, { passive: true });

  window.addEventListener('wheel', userScrolled, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  toggleBtn.addEventListener('click', function () { if (playing) pause(); else play(); });
  document.getElementById('film-prev').addEventListener('click', function () { go(index - 1); });
  document.getElementById('film-next').addEventListener('click', function () { go(index + 1); });
  each('[data-film-play]', function (b) {
    b.addEventListener('click', function () {
      pause();
      index = 0;
      play();
      b.blur();
    });
  });
  document.getElementById('again').addEventListener('click', function () {
    pause();
    go(0);
  });
  each('.brand', function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      pause();
      go(0);
    });
  });

  var canFullscreen = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  if (canFullscreen) {
    fullBtn.addEventListener('click', toggleFullscreen);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (name) {
      document.addEventListener(name, function () {
        var on = !!(document.fullscreenElement || document.webkitFullscreenElement);
        fullBtn.setAttribute('aria-label', on ? t('film.exitFullscreen') : t('film.fullscreen'));
      });
    });
  } else {
    fullBtn.hidden = true;
  }

  each('.lang button', function (b) {
    var code = b.getAttribute('data-lang');
    if (all[code] && all[code]['lang.name']) b.setAttribute('aria-label', all[code]['lang.name']);
    b.addEventListener('click', function () { applyLanguage(code, true); });
  });

  each('[data-switch]', function (group) {
    var stack = document.getElementById(group.getAttribute('data-switch') + '-stack');
    each('button', function (b) {
      function choose() {
        each('button', function (other) {
          var on = other === b;
          other.classList.toggle('on', on);
          other.setAttribute('aria-pressed', String(on));
        }, group);
        var show = b.getAttribute('data-show');
        each('.stack-box > *', function (item, k) { item.classList.toggle('on', String(k) === show); }, stack);
      }
      b.addEventListener('click', choose);
      b.addEventListener('mouseenter', choose);
      b.addEventListener('focus', choose);
    }, group);
  });

  var autoSwitch = {};
  var spotTimer = null;
  sceneListeners.push(function (id, on, film) {
    if (id === 'finds' || id === 'compare') {
      window.clearTimeout(autoSwitch[id]);
      var group = document.querySelector('[data-switch="' + id + '"]');
      var buttons = group.querySelectorAll('button');
      if (on && film) {
        buttons[0].click();
        autoSwitch[id] = window.setTimeout(function () { buttons[buttons.length - 1].click(); }, 5000);
      }
    }
    if (id === 'who') {
      window.clearInterval(spotTimer);
      var cards = document.querySelectorAll('#who-cards .who');
      each('#who-cards .who', function (c) { c.classList.remove('spot'); });
      if (on && film) {
        var k = 0;
        var step = function () {
          each('#who-cards .who', function (c, i) { c.classList.toggle('spot', i === k); });
          k = (k + 1) % cards.length;
        };
        step();
        spotTimer = window.setInterval(step, 3300);
      }
    }
  });

  langListeners.push(function () {
    labelMarks();
    renderBar();
    renderToggle();
    captionShown = null;
    renderCaption();
    if (canFullscreen) fullBtn.setAttribute('aria-label', t('film.fullscreen'));
  });

  window.SC = {
    t: t,
    lang: function () { return lang; },
    onLanguage: function (fn) { langListeners.push(fn); },
    onScene: function (fn) { sceneListeners.push(fn); },
    isPlaying: function () { return playing; },
    reducedMotion: function () { return reduceQuery.matches; },
    each: each
  };

  buildMarks();
  setupContact();
  applyLanguage(pickLanguage(), false);
  window.addEventListener('DOMContentLoaded', function () { onScroll(); });
  window.addEventListener('load', function () { onScroll(); });
})();
