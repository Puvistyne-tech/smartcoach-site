(function () {
  'use strict';

  var SC = window.SC;
  var t = SC.t;
  var canObserve = 'IntersectionObserver' in window;

  var sets = {
    mac: [
      ['workspace', 'mac-workspace'],
      ['court3d', 'mac-court3d'],
      ['skeletons', 'mac-skeletons'],
      ['stats', 'mac-stats'],
      ['score', 'mac-score-light', true],
      ['motion', 'mac-motion'],
      ['compare', 'mac-compare'],
      ['assistant', 'mac-assistant'],
      ['learn', 'mac-learn'],
      ['footwork', 'mac-footwork'],
      ['quiz', 'mac-quiz'],
      ['lessonLight', 'mac-lesson-light', true],
      ['comments', 'mac-comments'],
      ['share', 'mac-share'],
      ['devices', 'mac-devices'],
      ['settings', 'mac-settings'],
      ['workspaceLight', 'mac-workspace-light', true]
    ],
    phone: [
      ['home', 'phone-home'],
      ['record', 'phone-record'],
      ['sessions', 'phone-sessions'],
      ['hits', 'phone-session-hits'],
      ['score', 'phone-session-scorecard'],
      ['court', 'phone-session-court'],
      ['info', 'phone-session-info'],
      ['findMac', 'phone-find-mac'],
      ['linked', 'phone-linked'],
      ['people', 'phone-people'],
      ['person', 'phone-person'],
      ['learn', 'phone-learn'],
      ['more', 'phone-more']
    ]
  };

  var galleries = {};

  function gallery(root) {
    var kind = root.getAttribute('data-gallery');
    var items = sets[kind];
    var n = items.length;
    var view = root.querySelector('.gal-view');
    var tabsEl = root.querySelector('.gal-tabs');
    var countEl = root.querySelector('.gal-count');
    var textEl = root.querySelector('.gal-text');
    var index = 0;
    var timer = null;
    var touched = false;
    var primed = false;
    var nodes = [];
    var tabs = [];
    var track = null;

    if (kind === 'phone') {
      track = document.createElement('div');
      track.className = 'gal-track';
      view.appendChild(track);
    }

    items.forEach(function (item, i) {
      var img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      var box = img;
      if (kind === 'phone') {
        img.width = 390;
        img.height = 844;
        box = document.createElement('button');
        box.type = 'button';
        box.className = 'gal-phone';
        var frame = document.createElement('span');
        frame.className = 'phone';
        var screen = document.createElement('span');
        screen.className = 'phone-screen';
        screen.appendChild(img);
        frame.appendChild(screen);
        box.appendChild(frame);
        box.addEventListener('click', function () { show(i, true); });
        track.appendChild(box);
      } else {
        if (item[2]) img.className = 'light';
        view.appendChild(img);
      }
      nodes.push({ box: box, img: img });

      var tab = document.createElement('button');
      tab.type = 'button';
      tab.addEventListener('click', function () { show(i, true); });
      tabsEl.appendChild(tab);
      tabs.push(tab);
    });

    function key(i, part) { return 'gal.' + kind + '.' + items[i][0] + '.' + part; }

    function ensure(i) {
      i = (i + n) % n;
      var src = 'assets/' + items[i][1] + (kind === 'phone' ? '-' + SC.lang() : '') + '.webp';
      if (nodes[i].img.getAttribute('src') !== src) nodes[i].img.setAttribute('src', src);
    }

    function label() {
      tabs.forEach(function (tab, i) { tab.textContent = t(key(i, 't')); });
      nodes.forEach(function (node, i) {
        node.img.alt = t(key(i, 'c'));
        if (kind === 'phone') node.box.setAttribute('aria-label', t(key(i, 't')));
      });
      countEl.textContent = t('gal.count', { n: index + 1, total: n });
      textEl.textContent = t(key(index, 'c'));
    }

    function show(i, user) {
      index = (i + n) % n;
      if (user) {
        touched = true;
        stop();
      }
      if (!primed) return;
      var reach = kind === 'phone' ? 2 : 1;
      for (var d = -reach; d <= reach; d++) ensure(index + d);
      nodes.forEach(function (node, k) {
        node.box.classList.toggle('on', k === index);
        if (kind === 'phone') node.box.tabIndex = Math.abs(k - index) <= 2 ? 0 : -1;
      });
      if (track) track.style.setProperty('--i', String(index));
      view.classList.toggle('light', !!items[index][2]);
      tabs.forEach(function (tab, k) { tab.setAttribute('aria-pressed', String(k === index)); });
      var tab = tabs[index];
      var left = tab.offsetLeft - tabsEl.clientWidth / 2 + tab.offsetWidth / 2;
      if (tabsEl.scrollTo) tabsEl.scrollTo({ left: left, behavior: SC.reducedMotion() ? 'auto' : 'smooth' }); else tabsEl.scrollLeft = left;
      label();
    }

    function stop() {
      window.clearInterval(timer);
      timer = null;
    }

    function auto(ms) {
      stop();
      timer = window.setInterval(function () { show(index + 1, false); }, ms);
    }

    function prime() {
      if (primed) return;
      primed = true;
      show(index, false);
    }

    root.querySelector('.prev').addEventListener('click', function () { show(index - 1, true); });
    root.querySelector('.next').addEventListener('click', function () { show(index + 1, true); });

    var touch = null;
    root.addEventListener('touchstart', function (e) {
      touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (!touch) return;
      var dx = e.changedTouches[0].clientX - touch.x;
      var dy = e.changedTouches[0].clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1), true);
    }, { passive: true });

    if (canObserve) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) {
          prime();
          io.disconnect();
        }
      }, { rootMargin: '700px 0px' });
      io.observe(root);
    } else {
      prime();
    }

    label();
    galleries[kind] = {
      scene: function (on, film, duration) {
        stop();
        if (!on) return;
        prime();
        if (film) {
          touched = false;
          show(0, false);
          auto(Math.max(900, duration / n));
        } else if (!touched && !SC.reducedMotion()) {
          auto(3200);
        }
      },
      relabel: function () {
        if (primed) show(index, false); else label();
      }
    };
  }

  SC.each('[data-gallery]', gallery);

  var clips = [];
  SC.each('video.loop', function (video) {
    var button = video.parentNode.querySelector('.vid-toggle');
    var clip = { video: video, button: button, loaded: false, held: false, visible: false };
    clips.push(clip);

    function load() {
      if (clip.loaded) return;
      clip.loaded = true;
      SC.each('source', function (source) { source.setAttribute('src', source.getAttribute('data-src')); }, video);
      video.load();
    }

    function attempt() {
      load();
      var result = video.play();
      if (result && result.catch) result.catch(function () {});
    }

    function sync() {
      var on = !video.paused;
      button.classList.toggle('is-playing', on);
      button.setAttribute('aria-label', t(on ? 'video.pause' : 'video.play'));
    }
    clip.sync = sync;

    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    button.addEventListener('click', function () {
      if (video.paused) {
        clip.held = false;
        attempt();
      } else {
        clip.held = true;
        video.pause();
      }
    });

    if (canObserve) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          clip.visible = e.isIntersecting && e.intersectionRatio >= 0.3;
          if (e.isIntersecting) load();
          if (clip.visible && !clip.held && !SC.reducedMotion()) attempt(); else video.pause();
        });
      }, { threshold: [0, 0.3], rootMargin: '0px' }).observe(video);
    }
    sync();
  });

  var fig = window.SC_FIGURE;
  var canvas = document.getElementById('lab-canvas');
  var lab = null;
  if (fig && canvas && canvas.getContext) {
    lab = (function () {
      var ctx = canvas.getContext('2d');
      var size = canvas.width;
      var scale = size * 0.225;
      var cx = size * 0.4;
      var cy = size * 0.59;
      var times = fig.times;
      var first = times[0];
      var last = times[times.length - 1];
      var J = {};
      fig.joints.forEach(function (name, i) { J[name] = i; });
      var armBones = {};
      armBones[J.racket_shoulder + '-' + J.racket_elbow] = true;
      armBones[J.racket_elbow + '-' + J.racket_shoulder] = true;
      armBones[J.racket_elbow + '-' + J.racket_wrist] = true;
      armBones[J.racket_wrist + '-' + J.racket_elbow] = true;
      var elbowEl = document.getElementById('lab-elbow');
      var speedEl = document.getElementById('lab-speed');
      var timeEl = document.getElementById('lab-time');
      var phaseEl = document.getElementById('lab-phase');
      var toggle = document.getElementById('lab-toggle');
      var u = first;
      var hold = 0;
      var running = false;
      var held = false;
      var visible = false;
      var lastNow = 0;
      var lastRead = 0;
      var rate = 0.3;

      function pose(time) {
        var f = (Math.max(first, Math.min(last, time)) - first) / (last - first) * (times.length - 1);
        var i = Math.min(times.length - 2, Math.floor(f));
        var k = f - i;
        var a = fig.mean[i];
        var b = fig.mean[i + 1];
        return a.map(function (p, j) { return [p[0] + (b[j][0] - p[0]) * k, p[1] + (b[j][1] - p[1]) * k]; });
      }

      function px(p) { return [cx + p[0] * scale, cy - p[1] * scale]; }

      function trail(joint, colour, width) {
        var steps = 40;
        var prev = null;
        for (var s = 0; s <= steps; s++) {
          var time = first + (u - first) * s / steps;
          var point = px(pose(time)[joint]);
          if (prev) {
            ctx.beginPath();
            ctx.moveTo(prev[0], prev[1]);
            ctx.lineTo(point[0], point[1]);
            ctx.strokeStyle = colour;
            ctx.globalAlpha = 0.12 + 0.88 * Math.pow(s / steps, 2);
            ctx.lineWidth = width * (0.4 + 0.6 * s / steps);
            ctx.stroke();
          }
          prev = point;
        }
        ctx.globalAlpha = 1;
      }

      function draw() {
        var now = pose(u);
        ctx.clearRect(0, 0, size, size);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        var feet = cy + 1.62 * scale;
        ctx.beginPath();
        ctx.ellipse(cx - 0.1 * scale, feet, scale * 1.5, scale * 0.16, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(3, 20, 60, .35)';
        ctx.fill();

        trail(J.racket_elbow, '#bcd9ff', 5);
        trail(J.racket_wrist, '#ffd166', 9);

        fig.bones.forEach(function (bone) {
          var a = px(now[bone[0]]);
          var b = px(now[bone[1]]);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.strokeStyle = armBones[bone[0] + '-' + bone[1]] ? '#ffd166' : '#ffffff';
          ctx.lineWidth = 11;
          ctx.stroke();
        });
        now.forEach(function (p, j) {
          var at = px(p);
          ctx.beginPath();
          ctx.arc(at[0], at[1], j === J.head ? scale * 0.2 : 8, 0, Math.PI * 2);
          ctx.fillStyle = j === J.head ? '#ffffff' : '#0a52c4';
          ctx.fill();
          if (j !== J.head) {
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
          }
        });

        var near = Math.max(0, 1 - Math.abs(u) / 0.05);
        if (near > 0) {
          var hand = px(now[J.racket_wrist]);
          ctx.beginPath();
          ctx.arc(hand[0], hand[1], 18 + (1 - near) * 30, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 209, 102, ' + near.toFixed(2) + ')';
          ctx.lineWidth = 5;
          ctx.stroke();
        }
      }

      function read() {
        var now = pose(u);
        var s = now[J.racket_shoulder];
        var e = now[J.racket_elbow];
        var w = now[J.racket_wrist];
        var a = [s[0] - e[0], s[1] - e[1]];
        var b = [w[0] - e[0], w[1] - e[1]];
        var cos = (a[0] * b[0] + a[1] * b[1]) / (Math.sqrt(a[0] * a[0] + a[1] * a[1]) * Math.sqrt(b[0] * b[0] + b[1] * b[1]) || 1);
        var angle = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
        var dt = 0.02;
        var t0 = Math.max(first, u - dt);
        var t1 = Math.min(last, u + dt);
        var p0 = pose(t0)[J.racket_wrist];
        var p1 = pose(t1)[J.racket_wrist];
        var speed = Math.sqrt(Math.pow(p1[0] - p0[0], 2) + Math.pow(p1[1] - p0[1], 2)) / Math.max(0.001, t1 - t0);
        elbowEl.textContent = String(Math.round(angle));
        speedEl.textContent = speed.toFixed(1);
        timeEl.textContent = Math.abs(u).toFixed(2);
        phaseEl.textContent = Math.abs(u) < 0.012 ? t('motion.contact') : t(u < 0 ? 'motion.before' : 'motion.after');
      }

      function frame(now) {
        if (!running) return;
        if (!lastNow) lastNow = now;
        var dt = Math.min(0.1, (now - lastNow) / 1000);
        lastNow = now;
        if (hold > 0) {
          hold -= dt;
          if (hold <= 0) u = first;
        } else {
          u += dt * rate;
          if (u >= last) {
            u = last;
            hold = 0.7;
          }
        }
        draw();
        if (now - lastRead > 70) {
          lastRead = now;
          read();
        }
        window.requestAnimationFrame(frame);
      }

      function sync() {
        toggle.classList.toggle('is-playing', running);
        toggle.setAttribute('aria-label', t(running ? 'video.pause' : 'video.play'));
      }

      function start() {
        if (running) return;
        running = true;
        lastNow = 0;
        sync();
        window.requestAnimationFrame(frame);
      }

      function stop() {
        running = false;
        sync();
      }

      function still() {
        u = 0;
        draw();
        read();
      }

      toggle.addEventListener('click', function () {
        if (running) {
          held = true;
          stop();
        } else {
          held = false;
          if (u >= last || u === 0) u = first;
          start();
        }
      });

      if (canObserve) {
        new IntersectionObserver(function (entries) {
          entries.forEach(function (e) {
            visible = e.isIntersecting;
            if (visible && !held && !SC.reducedMotion()) start(); else stop();
          });
        }, { threshold: 0.2 }).observe(canvas);
      }

      still();
      sync();
      return {
        relabel: function () {
          document.getElementById('lab-source').textContent = t('motion.source', { n: fig.count });
          read();
          sync();
        }
      };
    })();
  }

  var durations = {};
  SC.each('.scene[data-scene]', function (el) {
    durations[el.getAttribute('data-scene')] = parseFloat(el.getAttribute('data-duration')) * 1000;
  });

  SC.onScene(function (id, on, film) {
    if (galleries[id]) galleries[id].scene(on, film, durations[id]);
  });

  function relabel() {
    Object.keys(galleries).forEach(function (kind) { galleries[kind].relabel(); });
    clips.forEach(function (clip) { clip.sync(); });
    if (lab) lab.relabel();
  }
  SC.onLanguage(relabel);
  relabel();
})();
