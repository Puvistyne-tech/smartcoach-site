(function () {
  'use strict';

  var SC = window.SC;
  var t = SC.t;
  var NS = 'http://www.w3.org/2000/svg';
  var M = 40;

  var hits = [
    { at: 0.6, who: 'near', stroke: 'serve', from: [3.5, 8.9], height: 0.9 },
    { at: 2.0, who: 'far', stroke: 'clear', from: [2.6, 1.7], height: 1 },
    { at: 3.6, who: 'near', stroke: 'drop', from: [4.6, 12.3], height: 0.55 },
    { at: 4.9, who: 'far', stroke: 'net', from: [1.5, 5.3], height: 0.25 },
    { at: 5.8, who: 'near', stroke: 'lift', from: [1.9, 7.9], height: 1 },
    { at: 7.4, who: 'far', stroke: 'smash', from: [4.8, 1.3], height: 0.2 },
    { at: 8.1, who: 'near', stroke: 'block', from: [1.6, 10.2], height: 0.3 },
    { at: 9.1, who: 'far', stroke: 'lift', from: [4.3, 5.4], height: 1 },
    { at: 10.7, who: 'near', stroke: 'smash', from: [3.2, 12.3], height: 0.2 }
  ];
  var landing = { at: 11.3, point: [1.3, 3.3] };
  var duration = 12.6;
  var base = { near: [3.05, 10.1], far: [3.05, 3.3] };

  hits.forEach(function (h, i) {
    h.to = i + 1 < hits.length ? hits[i + 1].from : landing.point;
    h.until = i + 1 < hits.length ? hits[i + 1].at : landing.at;
  });

  function keyframes(who) {
    var own = hits.filter(function (h) { return h.who === who; });
    var frames = [{ at: 0, p: who === 'near' ? own[0].from : base.far }];
    own.forEach(function (h, i) {
      frames.push({ at: h.at, p: h.from });
      var next = own[i + 1];
      if (next) {
        var mid = (h.at + next.at) / 2;
        frames.push({ at: mid, p: [h.from[0] * 0.3 + base[who][0] * 0.7, h.from[1] * 0.3 + base[who][1] * 0.7] });
      }
    });
    var last = frames[frames.length - 1];
    frames.push({ at: duration, p: [last.p[0] * 0.4 + base[who][0] * 0.6, last.p[1] * 0.4 + base[who][1] * 0.6] });
    return frames;
  }
  var tracks = { near: keyframes('near'), far: keyframes('far') };

  function ease(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  function playerAt(who, time) {
    var frames = tracks[who];
    for (var i = 0; i < frames.length - 1; i++) {
      var a = frames[i];
      var b = frames[i + 1];
      if (time <= b.at) {
        var f = ease(Math.max(0, Math.min(1, (time - a.at) / Math.max(0.001, b.at - a.at))));
        return [a.p[0] + (b.p[0] - a.p[0]) * f, a.p[1] + (b.p[1] - a.p[1]) * f];
      }
    }
    return frames[frames.length - 1].p;
  }

  function el(name, attrs, parent) {
    var node = document.createElementNS(NS, name);
    for (var key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  }

  var trailsLayer = document.getElementById('c-trails');
  var marksLayer = document.getElementById('c-marks');
  var nearEl = document.getElementById('c-near');
  var farEl = document.getElementById('c-far');
  var shuttleEl = document.getElementById('c-shuttle');
  var shuttleBody = shuttleEl.querySelector('.sh-body');
  var shuttleShadow = shuttleEl.querySelector('.sh-shadow');
  var labelEl = document.getElementById('c-label');
  var labelText = labelEl.querySelector('text');
  var labelRect = labelEl.querySelector('rect');
  var landEl = document.getElementById('c-land');
  var statusEl = document.getElementById('demo-status');
  var playBtn = document.getElementById('demo-play');
  var scrub = document.getElementById('demo-scrub');
  var ticksEl = document.getElementById('demo-ticks');
  var shotsEl = document.getElementById('demo-shots');

  var colour = { near: 'var(--near)', far: 'var(--far)' };
  var courtEl = document.getElementById('court');
  var staticEl = document.getElementById('c-static');
  var wideQuery = window.matchMedia('(min-width: 861px)');
  var landscape = wideQuery.matches;
  function P(p) { return landscape ? [536 - p[1] * M, p[0] * M] : [p[0] * M, p[1] * M]; }
  var trailLines = hits.map(function (h) {
    return el('path', { stroke: colour[h.who], fill: 'none' }, trailsLayer);
  });
  var cometLayer = document.getElementById('c-comet');
  var cometDots = [];
  for (var c = 0; c < 9; c++) cometDots.push(el('circle', { r: 4.2 - c * 0.38 }, cometLayer));
  var pulseEl = document.getElementById('c-pulse');

  function curve(h) {
    var a = P(h.from);
    var b = P(h.to);
    var dx = b[0] - a[0];
    var dy = b[1] - a[1];
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var n = [-dy / len, dx / len];
    var want = landscape ? [0, -1] : [h.who === 'near' ? 1 : -1, 0];
    if (n[0] * want[0] + n[1] * want[1] < 0) n = [-n[0], -n[1]];
    var k = h.height * 70;
    return { a: a, b: b, c: [(a[0] + b[0]) / 2 + n[0] * k, (a[1] + b[1]) / 2 + n[1] * k] };
  }

  function along(q, f) {
    var p01 = [q.a[0] + (q.c[0] - q.a[0]) * f, q.a[1] + (q.c[1] - q.a[1]) * f];
    var p12 = [q.c[0] + (q.b[0] - q.c[0]) * f, q.c[1] + (q.b[1] - q.c[1]) * f];
    return { p01: p01, p: [p01[0] + (p12[0] - p01[0]) * f, p01[1] + (p12[1] - p01[1]) * f] };
  }

  function kick(node) {
    node.classList.remove('go');
    node.getBoundingClientRect();
    node.classList.add('go');
  }
  var markDots = hits.map(function (h) {
    return el('circle', { r: 5.5, fill: colour[h.who] }, marksLayer);
  });
  function layoutCourt() {
    landscape = wideQuery.matches;
    courtEl.setAttribute('viewBox', landscape ? '-30 -34 596 312' : '-34 -30 312 596');
    if (landscape) staticEl.setAttribute('transform', 'matrix(0 1 -1 0 536 0)'); else staticEl.removeAttribute('transform');
    hits.forEach(function (h, k) {
      var from = P(h.from);
      markDots[k].setAttribute('cx', from[0]);
      markDots[k].setAttribute('cy', from[1]);
    });
    var land = P(landing.point);
    landEl.setAttribute('transform', 'translate(' + land[0] + ' ' + land[1] + ')');
  }
  hits.forEach(function (h) {
    var tick = document.createElement('i');
    tick.className = h.who;
    tick.style.left = (h.at / duration * 100) + '%';
    ticksEl.appendChild(tick);
  });

  var time = 0;
  var running = false;
  var lastFrame = 0;
  var shownShot = -2;
  var shownEnd = null;
  var autoPlayed = false;

  function buildShots() {
    shotsEl.innerHTML = '';
    hits.forEach(function (h, i) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = h.who;
      var n = document.createElement('b');
      n.textContent = String(i + 1);
      var s = document.createElement('span');
      s.textContent = t('stroke.' + h.stroke);
      b.setAttribute('aria-label', (i + 1) + '. ' + t(h.who === 'near' ? 'demo.you' : 'demo.opponent') + ', ' + t('stroke.' + h.stroke));
      b.appendChild(n);
      b.appendChild(s);
      b.addEventListener('click', function () {
        stop();
        time = h.at + 0.02;
        render();
      });
      li.appendChild(b);
      shotsEl.appendChild(li);
    });
    shownShot = -2;
  }

  function setStatus(current, ended) {
    if (current === shownShot && ended === shownEnd) return;
    var fresh = current !== shownShot && current >= 0 && !ended && shownShot !== -2;
    shownShot = current;
    shownEnd = ended;
    statusEl.innerHTML = '';
    if (ended) {
      statusEl.textContent = t('demo.end');
    } else if (current < 0) {
      statusEl.textContent = t('demo.ready');
    } else {
      var h = hits[current];
      statusEl.appendChild(document.createTextNode(t('stroke.' + h.stroke)));
      var small = document.createElement('small');
      small.textContent = t('demo.shotOf', { n: current + 1, total: hits.length }) + ' · ' + t(h.who === 'near' ? 'demo.you' : 'demo.opponent');
      statusEl.appendChild(small);
    }
    SC.each('button', function (b, i) {
      b.classList.toggle('now', i === current && !ended);
      b.classList.toggle('past', i <= current);
    }, shotsEl);
    if (current >= 0) {
      var text = ended ? t('demo.endShort') : t('short.' + hits[current].stroke);
      labelText.textContent = text;
      var width = labelText.getComputedTextLength() + 18;
      labelRect.setAttribute('width', width);
      var anchor = P(ended ? landing.point : hits[current].from);
      var maxX = (landscape ? 566 : 278) - width - 4;
      var x = Math.max(-26, Math.min(maxX, anchor[0] - width / 2));
      var y = anchor[1] - 30;
      if (y < -14) y = anchor[1] + 30;
      labelRect.setAttribute('x', 0);
      labelText.setAttribute('x', 9);
      labelEl.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    }
    labelEl.style.opacity = current >= 0 ? 1 : 0;
    if (fresh && !SC.reducedMotion()) {
      var spot = P(hits[current].from);
      pulseEl.setAttribute('transform', 'translate(' + spot[0] + ' ' + spot[1] + ')');
      pulseEl.style.stroke = colour[hits[current].who];
      kick(pulseEl);
      kick(labelEl.querySelector('.c-pop'));
      kick((hits[current].who === 'near' ? nearEl : farEl).querySelector('.c-body'));
    }
  }

  function render() {
    var current = -1;
    for (var i = 0; i < hits.length; i++) if (time >= hits[i].at) current = i;
    var ended = time >= landing.at;
    var at = P(hits[0].from);
    var lift = 0;
    var f = 0;
    var q = null;
    if (current >= 0) {
      var h = hits[current];
      f = Math.max(0, Math.min(1, (time - h.at) / (h.until - h.at)));
      q = curve(h);
      at = along(q, f).p;
      lift = Math.sin(Math.PI * f) * h.height;
      if (current === hits.length - 1) lift = (1 - f) * 0.5;
    }
    cometDots.forEach(function (dot, j) {
      var back = f - (j + 1) * 0.035;
      if (!q || back < 0 || ended) {
        dot.style.opacity = 0;
        return;
      }
      var point = along(q, back).p;
      dot.setAttribute('cx', point[0]);
      dot.setAttribute('cy', point[1]);
      dot.style.opacity = (1 - j / 9) * 0.6;
    });
    hits.forEach(function (hit, k) {
      var line = trailLines[k];
      if (k <= current) {
        var path = curve(hit);
        if (k < current) {
          line.setAttribute('d', 'M' + path.a[0] + ' ' + path.a[1] + 'Q' + path.c[0] + ' ' + path.c[1] + ' ' + path.b[0] + ' ' + path.b[1]);
        } else {
          var cut = along(path, f);
          line.setAttribute('d', 'M' + path.a[0] + ' ' + path.a[1] + 'Q' + cut.p01[0] + ' ' + cut.p01[1] + ' ' + cut.p[0] + ' ' + cut.p[1]);
        }
      }
      line.style.opacity = k > current ? 0 : k === current ? 0.95 : Math.max(0.16, 0.5 - (current - k) * 0.09);
      markDots[k].style.opacity = k > current ? 0 : k === current ? 1 : 0.5;
    });
    var near = P(playerAt('near', time));
    var far = P(playerAt('far', time));
    nearEl.setAttribute('transform', 'translate(' + near[0] + ' ' + near[1] + ')');
    farEl.setAttribute('transform', 'translate(' + far[0] + ' ' + far[1] + ')');
    shuttleEl.setAttribute('transform', 'translate(' + at[0] + ' ' + at[1] + ')');
    shuttleBody.setAttribute('r', 4.5 + lift * 3);
    shuttleShadow.style.opacity = 0.25 + lift * 0.5;
    landEl.style.opacity = ended ? 1 : 0;
    setStatus(current, ended);
    var value = Math.round(time / duration * 1000);
    if (document.activeElement !== scrub || running) scrub.value = value;
    scrub.style.setProperty('--fill', (time / duration * 100) + '%');
    scrub.setAttribute('aria-valuetext', ended ? t('demo.end') : current < 0 ? t('demo.ready') : t('demo.shotOf', { n: current + 1, total: hits.length }) + ', ' + t('stroke.' + hits[current].stroke));
  }

  function frame(now) {
    if (!running) return;
    if (!lastFrame) lastFrame = now;
    time += Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (time >= duration) {
      time = duration;
      render();
      stop();
      return;
    }
    render();
    window.requestAnimationFrame(frame);
  }

  function start(fromStart) {
    if (fromStart || time >= duration - 0.05) time = 0;
    if (running) return;
    running = true;
    lastFrame = 0;
    playBtn.classList.add('is-playing');
    playBtn.setAttribute('aria-label', t('demo.pause'));
    window.requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    playBtn.classList.remove('is-playing');
    playBtn.setAttribute('aria-label', t('demo.play'));
  }

  playBtn.addEventListener('click', function () { if (running) stop(); else start(false); });
  scrub.addEventListener('input', function () {
    stop();
    time = scrub.value / 1000 * duration;
    render();
  });

  var zones = [
    ['fl', 5, { net: 3, lift: 2 }], ['fc', 4, { net: 2, lift: 1, block: 1 }], ['fr', 6, { net: 3, lift: 3 }],
    ['ml', 5, { block: 3, drive: 2 }], ['mc', 8, { block: 3, drive: 3, serve: 2 }], ['mr', 6, { drive: 3, block: 2, serve: 1 }],
    ['rl', 9, { clear: 5, drop: 3, smash: 1 }], ['rc', 7, { smash: 3, clear: 2, drop: 2 }], ['rr', 14, { clear: 6, smash: 5, drop: 3 }]
  ];
  var zoneTotal = zones.reduce(function (sum, z) { return sum + z[1]; }, 0);
  var zoneMax = zones.reduce(function (max, z) { return Math.max(max, z[1]); }, 0);
  var mapCourt = document.getElementById('map-court');
  var mapDetail = document.getElementById('map-detail');
  var selectedZone = 8;

  function buildMap() {
    mapCourt.innerHTML = '';
    zones.forEach(function (z, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = String(z[1]);
      b.style.setProperty('--heat', (0.12 + 0.88 * z[1] / zoneMax).toFixed(2));
      b.setAttribute('aria-label', t('map.zoneButton', { zone: t('zone.' + z[0]), n: z[1] }));
      b.setAttribute('aria-pressed', String(i === selectedZone));
      b.addEventListener('click', function () {
        selectedZone = i;
        buildMap();
        mapCourt.children[i].focus();
      });
      mapCourt.appendChild(b);
    });
    var z = zones[selectedZone];
    mapDetail.innerHTML = '';
    var name = document.createElement('p');
    name.className = 'zone';
    name.textContent = t('zone.' + z[0]);
    var count = document.createElement('p');
    count.className = 'count';
    count.textContent = t('map.total', { n: z[1], total: zoneTotal }) + ' · ' + t('map.share', { p: Math.round(z[1] / zoneTotal * 100) });
    var heading = document.createElement('h4');
    heading.textContent = t('map.most');
    var list = document.createElement('ul');
    list.className = 'bars';
    Object.keys(z[2]).forEach(function (stroke) {
      var li = document.createElement('li');
      var label = document.createElement('span');
      label.textContent = t('short.' + stroke);
      var bar = document.createElement('i');
      bar.style.setProperty('--w', (z[2][stroke] / z[1]).toFixed(2));
      var n = document.createElement('b');
      n.textContent = String(z[2][stroke]);
      li.appendChild(label);
      li.appendChild(bar);
      li.appendChild(n);
      list.appendChild(li);
    });
    mapDetail.appendChild(name);
    mapDetail.appendChild(count);
    mapDetail.appendChild(heading);
    mapDetail.appendChild(list);
  }

  var tabs = [document.getElementById('tab-replay'), document.getElementById('tab-map')];
  var panels = [document.getElementById('panel-replay'), document.getElementById('panel-map')];
  function selectTab(i, focus) {
    tabs.forEach(function (tab, k) {
      tab.setAttribute('aria-selected', String(k === i));
      tab.tabIndex = k === i ? 0 : -1;
      panels[k].hidden = k !== i;
    });
    if (i !== 0) stop();
    if (focus) tabs[i].focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(i, false); });
    tab.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        selectTab((i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length, true);
      }
    });
  });

  function drawCode(svg) {
    var seed = 20261204;
    function next() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    }
    function finder(x, y) {
      el('rect', { x: x, y: y, width: 7, height: 7, fill: '#000' }, svg);
      el('rect', { x: x + 1, y: y + 1, width: 5, height: 5, fill: '#fff' }, svg);
      el('rect', { x: x + 2, y: y + 2, width: 3, height: 3, fill: '#000' }, svg);
    }
    for (var y = 0; y < 21; y++) {
      for (var x = 0; x < 21; x++) {
        var corner = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
        if (!corner && next() > 0.52) el('rect', { x: x, y: y, width: 1, height: 1, fill: '#000' }, svg);
      }
    }
    finder(0, 0);
    finder(14, 0);
    finder(0, 14);
  }
  drawCode(document.getElementById('pair-qr'));
  drawCode(document.getElementById('pair-qr2'));

  var pair = document.getElementById('pair');
  var pairSteps = document.getElementById('pair-steps');
  var pairTimers = [];
  var stepOf = [0, 0, 1, 2, 3];
  var waits = [2300, 1500, 3000, 2700];

  function setPairStep(step) {
    pair.setAttribute('data-step', String(step));
    SC.each('li', function (li, i) { li.classList.toggle('on', i === stepOf[step]); }, pairSteps);
  }

  function clearPair() {
    pairTimers.forEach(function (id) { window.clearTimeout(id); });
    pairTimers = [];
  }

  function runPair() {
    clearPair();
    setPairStep(0);
    if (SC.reducedMotion()) {
      setPairStep(4);
      SC.each('li', function (li) { li.classList.add('on'); }, pairSteps);
      return;
    }
    var at = 0;
    waits.forEach(function (wait, i) {
      at += wait;
      pairTimers.push(window.setTimeout(function () { setPairStep(i + 1); }, at));
    });
  }

  document.getElementById('pair-replay').addEventListener('click', function () {
    if (SC.reducedMotion()) {
      var now = parseInt(pair.getAttribute('data-step'), 10);
      setPairStep((now + 1) % 5);
      return;
    }
    runPair();
  });

  SC.onScene(function (id, on, film) {
    if (id === 'demo') {
      if (on && film) {
        selectTab(0, false);
        start(true);
      } else if (on && !autoPlayed && !SC.reducedMotion()) {
        autoPlayed = true;
        start(true);
      } else if (!on) {
        stop();
      }
    }
    if (id === 'together') {
      if (on) runPair(); else clearPair();
    }
  });

  SC.onLanguage(function () {
    buildShots();
    buildMap();
    shownShot = -2;
    render();
    playBtn.setAttribute('aria-label', t(running ? 'demo.pause' : 'demo.play'));
    scrub.setAttribute('aria-label', t('demo.scrub'));
    nearEl.querySelector('text').textContent = t('demo.you').charAt(0);
    farEl.querySelector('text').textContent = t('demo.opponent').charAt(0);
  });

  buildShots();
  buildMap();
  scrub.setAttribute('aria-label', t('demo.scrub'));
  nearEl.querySelector('text').textContent = t('demo.you').charAt(0);
  farEl.querySelector('text').textContent = t('demo.opponent').charAt(0);
  playBtn.setAttribute('aria-label', t('demo.play'));
  setPairStep(0);
  layoutCourt();
  render();
  function relayout() {
    layoutCourt();
    shownShot = -2;
    render();
  }
  if (wideQuery.addEventListener) wideQuery.addEventListener('change', relayout); else wideQuery.addListener(relayout);
})();
