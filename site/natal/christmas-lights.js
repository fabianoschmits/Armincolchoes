/*!
 * christmas-lights.js — realistic icicle lights and garlands for any element. No dependencies.
 * MIT License — Copyright (c) 2026 czachrisson — https://github.com/ZachrissonDev/christmas-lights
 *
 *   <script src="christmas-lights.js"></script>
 *   <div class="christmas-lights cl-cascade"> ... </div>
 *
 * See README.md for every class, attribute and the JavaScript API.
 */
(function () {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.ChristmasLights) return;

  var SELECTOR = '.christmas-lights';
  var PREFIX = 'cl-';
  var TAU = Math.PI * 2;

  var PALETTES = {
    'multicolor': ['#ff2d2d', '#22e04a', '#2f7bff', '#ffc21a', '#ff3fd0'],
    'warm': ['#ffb347', '#ffd27a', '#ff9d2e'],
    'cool': ['#ffffff', '#9fd8ff', '#4aa8ff'],
    'white': ['#fff6e0'],
    'gold': ['#ffc21a', '#fff0b3'],
    'rgb': ['#ff0000', '#00ff00', '#0050ff'],
    'red-green': ['#ff2d2d', '#22e04a'],
    'red-white': ['#ff2d2d', '#fff6e0'],
    'blue-white': ['#2f7bff', '#ffffff'],
    'red-green-gold': ['#ff2d2d', '#22e04a', '#ffc21a']
  };

  var ANIMATIONS = ['steady', 'twinkle', 'cascade', 'sequence', 'wave', 'breathe'];
  var SIDES = ['top', 'bottom', 'left', 'right'];
  var ATTRIBUTES = ['class', 'data-colors', 'data-length', 'data-spacing', 'data-bulb-spacing',
    'data-size', 'data-speed', 'data-wind-strength', 'data-margin', 'data-z-index', 'data-offset', 'data-droop',
    'data-swags', 'data-thickness', 'data-foliage', 'data-baubles', 'data-finish',
    'data-bauble-size', 'data-bauble-spacing', 'data-garland-colors', 'data-style',
    'data-garland-light-spacing', 'data-garland-light-size', 'data-garland-animation'];

  var BAUBLE_COLORS = {
    'red': '#c0121f', 'wine': '#7d0c1a', 'gold': '#d4a321', 'silver': '#bcc4cf',
    'blue': '#1f55c0', 'green': '#1d8040', 'white': '#e9edf3', 'purple': '#6f2c96',
    'pink': '#d65290', 'orange': '#dd6a18', 'copper': '#b36b3c'
  };

  var BAUBLE_SETS = {
    'red': ['red', 'wine', 'red'],
    'gold': ['gold'],
    'silver': ['silver'],
    'gold-silver': ['gold', 'silver'],
    'red-gold': ['red', 'gold'],
    'red-silver': ['red', 'silver'],
    'blue-silver': ['blue', 'silver'],
    'multicolor': ['red', 'gold', 'blue', 'silver', 'green', 'purple']
  };

  var instances = new Map();
  var spriteCache = {};
  var reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var rafId = 0;
  var lastFrame = 0;
  var scanPending = false;
  var visibilityObserver = null;

  /* ---------- utilities ---------- */

  // Seeded random: the design does not "jump" when the element is resized.
  function seededRandom(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function mod(a, n) { return ((a % n) + n) % n; }

  var colorProbe = null;
  function toRgb(color) {
    if (!colorProbe) {
      var c = document.createElement('canvas');
      c.width = c.height = 1;
      colorProbe = c.getContext('2d', { willReadFrequently: true });
    }
    colorProbe.clearRect(0, 0, 1, 1);
    colorProbe.fillStyle = color;
    colorProbe.fillRect(0, 0, 1, 1);
    var d = colorProbe.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  }

  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function lighten(c, k) {
    return [0, 1, 2].map(function (i) { return Math.round(c[i] + (255 - c[i]) * k); });
  }

  // "red, #0f0, rgb(0,0,255)" -> list of valid colors (or null)
  function parseColors(text, names) {
    if (!text) return null;
    // split on commas without breaking rgb(255, 0, 0)
    var list = text.split(/,(?![^(]*\))/)
      .map(function (s) {
        s = s.trim();
        return (names && names[s.toLowerCase()]) || s;
      })
      .filter(function (s) { return s && window.CSS && CSS.supports('color', s); });
    return list.length ? list : null;
  }

  function readColors(el) {
    var custom = parseColors(el.getAttribute('data-colors'));
    if (custom) return custom;
    for (var name in PALETTES) {
      if (el.classList.contains(PREFIX + name)) return PALETTES[name];
    }
    return PALETTES.multicolor;
  }

  function readNumber(el, attr, fallback, min) {
    var v = parseFloat(el.getAttribute(attr));
    return isFinite(v) ? Math.max(v, min) : fallback;
  }

  /* ---------- configuration ---------- */

  function readBaubles(el, has) {
    if (has('no-baubles')) return null;
    var set = Object.keys(BAUBLE_SETS).filter(function (n) { return has('baubles-' + n); })[0];
    var names = set ? BAUBLE_SETS[set] : ['red', 'gold', 'silver'];
    return parseColors(el.getAttribute('data-baubles'), BAUBLE_COLORS) ||
      names.map(function (n) { return BAUBLE_COLORS[n]; });
  }

  function readGarland(el, has, strandColors) {
    if (!has('garland')) return null;
    var thickness = readNumber(el, 'data-thickness',
      has('thin-garland') ? 24 : has('thick-garland') ? 54 : 36, 12);
    var text = (el.getAttribute('data-garland-colors') || '').trim();
    var lights = has('no-garland-lights') ? null
      : text === 'strands' ? strandColors
      : PALETTES[text] || parseColors(text) || PALETTES.warm;
    var animation = el.getAttribute('data-garland-animation');
    return {
      thickness: thickness,
      foliage: (parseColors(el.getAttribute('data-foliage')) || ['#2c7a34'])[0],
      snowy: has('snowy'),
      baubles: readBaubles(el, has),
      finish: el.getAttribute('data-finish') || 'mixed',
      baubleSize: readNumber(el, 'data-bauble-size', thickness * 0.25, 2),
      baubleSpacing: readNumber(el, 'data-bauble-spacing', thickness * 1.25, 8),
      lights: lights,
      lightSpacing: readNumber(el, 'data-garland-light-spacing', 17, 6),
      lightSize: readNumber(el, 'data-garland-light-size', 2.2, 1),
      animation: ANIMATIONS.indexOf(animation) >= 0 ? animation : 'twinkle'
    };
  }

  function readConfig(el) {
    var has = function (n) { return el.classList.contains(PREFIX + n); };
    var colors = readColors(el);
    var size = readNumber(el, 'data-size', has('small') ? 2 : has('large') ? 4.5 : 3, 1);
    var light = el.getAttribute('data-style') === 'light';   // for light backgrounds
    return {
      side: SIDES.filter(has)[0] || 'top',
      outside: has('outside'),
      animation: ANIMATIONS.filter(has)[0] || 'twinkle',
      colors: colors,
      garland: readGarland(el, has, colors),
      noStrands: has('no-strands'),
      frame: has('frame'),
      offset: readNumber(el, 'data-offset', 0, -500),
      droop: readNumber(el, 'data-droop', has('swags') ? 36 : 0, 0),
      swags: Math.round(readNumber(el, 'data-swags', 0, 0)),   // 0 = automatic
      colorPerStrand: has('color-per-strand'),
      dropIn: has('drop-in'),
      wind: has('wind'),
      windStrength: readNumber(el, 'data-wind-strength', 1, 0),
      reverse: has('reverse'),
      off: has('off'),
      alwaysAnimate: has('always-animate'),
      noSparkle: has('no-sparkle'),
      wire: has('green-wire') ? 'rgba(40,120,70,0.9)'
        : has('no-wire') ? null : light ? 'rgba(95,105,125,0.6)' : 'rgba(215,225,245,0.42)',
      light: light,
      length: readNumber(el, 'data-length', has('short') ? 45 : has('long') ? 150 : 80, 10),
      spacing: readNumber(el, 'data-spacing', has('dense') ? 14 : has('sparse') ? 38 : 22, 6),
      bulbSpacing: readNumber(el, 'data-bulb-spacing', Math.max(9, size * 4.6), 5),
      size: size,
      speed: readNumber(el, 'data-speed', has('slow') ? 0.5 : has('fast') ? 2 : 1, 0),
      margin: readNumber(el, 'data-margin', -1, 0),
      zIndex: el.getAttribute('data-z-index') || '1'
    };
  }

  /* ---------- sprites (painted once, reused every frame) ---------- */

  function createSpriteCanvas(side, dpr) {
    var c = document.createElement('canvas');
    c.width = c.height = Math.ceil(side * dpr);
    var g = c.getContext('2d');
    g.scale(dpr, dpr);
    return { c: c, g: g };
  }

  function fillCircle(g, x, y, r) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  // light: softer halos, pale unlit glass and colored sparkles, so nothing looks dirty on white
  function getSprite(color, r, dpr, light) {
    var key = color + '|' + r + '|' + dpr + '|' + (light ? 'light' : 'dark');
    if (spriteCache[key]) return spriteCache[key];

    var rgb = toRgb(color);

    // light halo
    var haloSide = r * 11;
    var halo = createSpriteCanvas(haloSide, dpr);
    var gh = halo.g.createRadialGradient(haloSide / 2, haloSide / 2, 0, haloSide / 2, haloSide / 2, haloSide / 2);
    gh.addColorStop(0, rgba(rgb, light ? 0.6 : 0.85));
    gh.addColorStop(0.22, rgba(rgb, light ? 0.26 : 0.42));
    gh.addColorStop(0.55, rgba(rgb, light ? 0.05 : 0.1));
    gh.addColorStop(1, rgba(rgb, 0));
    halo.g.fillStyle = gh;
    halo.g.fillRect(0, 0, haloSide, haloSide);

    // lit bulb: almost white center
    var bulbSide = r * 3;
    var lit = createSpriteCanvas(bulbSide, dpr);
    var gb = lit.g.createRadialGradient(bulbSide / 2, bulbSide / 2, 0, bulbSide / 2, bulbSide / 2, r * 1.25);
    gb.addColorStop(0, light ? rgba(lighten(rgb, 0.65), 1) : '#fff');
    gb.addColorStop(0.35, rgba(lighten(rgb, light ? 0.08 : 0.65), 1));
    gb.addColorStop(0.75, rgba(rgb, 1));
    gb.addColorStop(1, rgba(rgb, 0));
    lit.g.fillStyle = gb;
    fillCircle(lit.g, bulbSide / 2, bulbSide / 2, r * 1.25);

    // unlit bulb: tinted glass with a reflection
    var glass = createSpriteCanvas(bulbSide, dpr);
    glass.g.fillStyle = light ? rgba(lighten(rgb, 0.12), 0.95)
      : rgba(rgb.map(function (v) { return Math.round(v * 0.5); }), 0.95);
    fillCircle(glass.g, bulbSide / 2, bulbSide / 2, r);
    glass.g.fillStyle = light ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.35)';
    fillCircle(glass.g, bulbSide / 2 - r * 0.3, bulbSide / 2 - r * 0.3, r * 0.28);

    // star-shaped sparkle
    var flareSide = r * 12;
    var flare = createSpriteCanvas(flareSide, dpr);
    var d = flare.g;
    d.translate(flareSide / 2, flareSide / 2);
    [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, 0.5], [-Math.PI / 4, 0.5]].forEach(function (ray) {
      var len = (flareSide / 2) * ray[1];
      var gr = d.createLinearGradient(-len, 0, len, 0);
      gr.addColorStop(0, rgba(rgb, 0));
      gr.addColorStop(0.5, rgba(light ? rgb : lighten(rgb, 0.75), 0.95));
      gr.addColorStop(1, rgba(rgb, 0));
      d.save();
      d.rotate(ray[0]);
      d.fillStyle = gr;
      d.beginPath();
      d.moveTo(-len, 0);
      d.lineTo(0, -r * 0.22);
      d.lineTo(len, 0);
      d.lineTo(0, r * 0.22);
      d.fill();
      d.restore();
    });

    return (spriteCache[key] = {
      halo: halo.c, haloSide: haloSide,
      lit: lit.c, glass: glass.c, bulbSide: bulbSide,
      flare: flare.c, flareSide: flareSide
    });
  }

  /* ---------- garland (painted once into its own layer) ---------- */

  function shade(rgb, k) {
    var c = k < 0 ? rgb.map(function (v) { return Math.round(v * (1 + k)); }) : lighten(rgb, k);
    return rgba(c, 1);
  }

  // pine sprig: a stem with needles on both sides
  function drawSprig(g, x, y, angle, len, needle, color, rnd) {
    var cos = Math.cos(angle), sin = Math.sin(angle);
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + cos * len, y + sin * len);
    for (var d = 1; d < len; d += 1.5) {
      var px = x + cos * d, py = y + sin * d;
      for (var side = -1; side <= 1; side += 2) {
        var a = angle + side * (0.45 + rnd() * 0.55);
        var l = needle * (0.7 + rnd() * 0.6) * (1 - 0.3 * d / len);
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      }
    }
    g.stroke();
  }

  function drawBauble(g, x, y, r, rgb, finish, rnd, light) {
    // shadow on the branches
    g.fillStyle = light ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.38)';
    fillCircle(g, x + r * 0.18, y + r * 0.24, r * 1.02);

    var glossy = finish === 'glossy';
    var gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.08);
    gr.addColorStop(0, shade(rgb, glossy ? 0.8 : 0.35));
    gr.addColorStop(glossy ? 0.2 : 0.3, shade(rgb, glossy ? 0.3 : 0.1));
    gr.addColorStop(0.58, shade(rgb, 0));
    gr.addColorStop(0.9, shade(rgb, light ? -0.22 : -0.45));
    gr.addColorStop(1, shade(rgb, light ? -0.3 : -0.6));
    g.fillStyle = gr;
    fillCircle(g, x, y, r);

    if (finish === 'glitter') {
      for (var i = 0; i < r * r * 1.1; i++) {
        var a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.93;
        g.fillStyle = rnd() < 0.55 ? shade(rgb, 0.35 + rnd() * 0.5) : shade(rgb, light ? -0.2 : -0.4);
        g.fillRect(x + Math.cos(a) * d - 0.5, y + Math.sin(a) * d - 0.5, 1, 1);
      }
    } else {
      // reflection
      g.fillStyle = 'rgba(255,255,255,' + (glossy ? 0.85 : 0.22) + ')';
      g.beginPath();
      g.ellipse(x - r * 0.36, y - r * 0.42, r * 0.22, r * 0.13, -0.7, 0, TAU);
      g.fill();
      if (glossy) {
        g.strokeStyle = 'rgba(255,255,255,0.28)';
        g.lineWidth = Math.max(0.6, r * 0.09);
        g.beginPath();
        g.arc(x, y, r * 0.76, 0.35, 1.7);
        g.stroke();
      }
    }

    // golden cap and hook
    g.fillStyle = '#c9a54a';
    g.fillRect(x - r * 0.22, y - r * 1.18, r * 0.44, r * 0.28);
    g.fillStyle = '#f3dc8e';
    g.fillRect(x - r * 0.12, y - r * 1.18, r * 0.12, r * 0.28);
    g.strokeStyle = '#d8c27a';
    g.lineWidth = Math.max(0.6, r * 0.08);
    g.beginPath();
    g.arc(x, y - r * 1.28, r * 0.14, 0, TAU);
    g.stroke();
  }

  // geo: { cw, ch, dpr, length, point(u, v), axis(u), closed }
  function createGarland(cfg, geo, seed) {
    var G = cfg.garland;
    var rnd = seededRandom(seed);
    var layer = document.createElement('canvas');
    layer.width = Math.round(geo.cw * geo.dpr);
    layer.height = Math.round(geo.ch * geo.dpr);
    var g = layer.getContext('2d');
    g.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
    g.lineCap = 'round';

    var thickness = G.thickness;
    var start = geo.closed ? 0 : thickness * 0.45;   // a frame has no ends
    var span = Math.max(0, geo.length - start * 2);
    var rgb = toRgb(G.foliage);

    // brightness: negative darkens, positive lightens; every sprig varies a bit
    function foliage(step, brightness, minLength, scatter, color) {
      var total = Math.ceil(span / step);
      for (var i = 0; i <= total; i++) {
        var u = start + (span * i) / Math.max(1, total) + (rnd() - 0.5) * step;
        var v = geo.axis(u) + (rnd() - 0.5) * thickness * scatter;
        var p = geo.point(u, v);
        var q = geo.point(u + 2, v + geo.axis(u + 2) - geo.axis(u));
        var angle = Math.atan2(q[1] - p[1], q[0] - p[0]) +
          (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 2.1;
        var len = thickness * (minLength + rnd() * 0.28);
        var tone = cfg.light ? brightness * 0.35 + 0.09 : brightness;
        drawSprig(g,
          p[0] - Math.cos(angle) * len * 0.42, p[1] - Math.sin(angle) * len * 0.42,
          angle, len, thickness * 0.23,
          color || shade(rgb, Math.max(-0.75, tone + (rnd() - 0.5) * (cfg.light ? 0.16 : 0.24))), rnd);
      }
    }

    g.lineWidth = Math.max(0.9, thickness * 0.03);
    foliage(thickness * 0.085, -0.66, 0.45, 0.42);
    foliage(thickness * 0.1, -0.46, 0.46, 0.4);
    g.lineWidth = Math.max(0.7, thickness * 0.019);
    foliage(thickness * 0.11, -0.24, 0.42, 0.4);
    foliage(thickness * 0.17, -0.04, 0.36, 0.38);
    foliage(thickness * 0.55, 0.2, 0.3, 0.36);
    if (G.snowy) foliage(thickness * 0.3, 0, 0.2, 0.55, 'rgba(240,248,255,0.82)');

    var baubles = [];
    if (G.baubles) {
      var count = Math.max(1, Math.round(span / G.baubleSpacing));
      var step = span / count;
      var finishes = ['glossy', 'matte', 'glossy', 'glitter'];
      var turn = 0;
      var addBauble = function (u, dv, radius) {
        var p = geo.point(u, geo.axis(u) + dv);
        baubles.push({
          x: p[0], y: p[1], r: radius,
          rgb: toRgb(G.baubles[turn++ % G.baubles.length]),
          finish: G.finish === 'mixed' ? finishes[Math.floor(rnd() * finishes.length)] : G.finish
        });
      };
      for (var b = 0; b < count; b++) {
        var u = start + step * (b + 0.5) + (rnd() - 0.5) * step * 0.45;
        var dv = (geo.closed ? (rnd() - 0.5) * 0.45 : rnd() * 0.5 - 0.15) * thickness;
        var radius = G.baubleSize * (0.75 + rnd() * 0.5);
        addBauble(u, dv, radius);
        if (rnd() < 0.4) {   // a small one to make a cluster
          addBauble(u + (rnd() < 0.5 ? -1 : 1) * radius * 1.5, (rnd() - 0.5) * thickness * 0.35, radius * 0.65);
        }
      }
      baubles.forEach(function (o) { drawBauble(g, o.x, o.y, o.r, o.rgb, o.finish, rnd, cfg.light); });
    }

    var lights = [];
    if (G.lights) {
      var n = G.lights.length;
      var sprites = G.lights.map(function (c) { return getSprite(c, G.lightSize, geo.dpr, cfg.light); });
      var total = Math.max(1, Math.round(span / G.lightSpacing));
      for (var i = 0; i < total; i++) {
        var lu = start + (span * (i + 0.5)) / total + (rnd() - 0.5) * G.lightSpacing * 0.5;
        var pos = null;
        // look for a spot that does not cover a bauble
        for (var attempt = 0; attempt < 6 && !pos; attempt++) {
          var c = geo.point(lu, geo.axis(lu) + (rnd() - 0.5) * thickness * 0.75);
          var free = baubles.every(function (o) {
            return Math.hypot(o.x - c[0], o.y - c[1]) > o.r + G.lightSize;
          });
          if (free) pos = c;
        }
        if (!pos) continue;
        var ci = n > 3 ? Math.floor(rnd() * n) : i % n;
        lights.push({
          x: pos[0], y: pos[1], u: lu,
          bulb: {
            v: 0, colorIndex: ci, order: i, sprite: sprites[ci],
            phase: rnd() * TAU, rate: 1.2 + rnd() * 2.8,
            sparkle: !cfg.noSparkle && rnd() < 0.25, tilt: rnd() * 0.5
          }
        });
      }
    }

    return { layer: layer, lights: lights };
  }

  /* ---------- layout ---------- */

  // walks a rounded rectangle: u moves along the outline, v points inward
  function roundedOutline(x0, y0, w, h, R) {
    var rx = w - 2 * R, ry = h - 2 * R, arc = (R * Math.PI) / 2;
    var line = function (x, y, dx, dy, len) {
      return { len: len, point: function (s, v) { return [x + dx * s - dy * v, y + dy * s + dx * v]; } };
    };
    var corner = function (cx, cy, from) {
      return {
        len: arc,
        point: function (s, v) {
          var a = from + s / R;
          return [cx + Math.cos(a) * (R - v), cy + Math.sin(a) * (R - v)];
        }
      };
    };
    var parts = [
      line(x0 + R, y0, 1, 0, rx), corner(x0 + w - R, y0 + R, -Math.PI / 2),
      line(x0 + w, y0 + R, 0, 1, ry), corner(x0 + w - R, y0 + h - R, 0),
      line(x0 + w - R, y0 + h, -1, 0, rx), corner(x0 + R, y0 + h - R, Math.PI / 2),
      line(x0, y0 + h - R, 0, -1, ry), corner(x0 + R, y0 + R, Math.PI)
    ];
    var total = 2 * rx + 2 * ry + 4 * arc;
    return {
      total: total,
      point: function (u, v) {
        var s = mod(u, total);
        for (var i = 0; i < parts.length - 1 && s > parts[i].len; i++) s -= parts[i].len;
        return parts[i].point(s, v);
      }
    };
  }

  function cornerRadius(value, W, H) {
    var n = parseFloat(value) || 0;
    return String(value).indexOf('%') >= 0 ? (n / 100) * Math.min(W, H) : n;
  }

  function build(inst) {
    var el = inst.el;
    var cfg = inst.cfg;
    var W = el.offsetWidth;
    var H = el.offsetHeight;
    var canvas = inst.canvas;

    inst.ready = false;
    inst.garland = null;

    if (!W || !H) {
      inst.strands = [];
      canvas.width = canvas.height = 0;
      return;
    }

    var isFrame = cfg.frame && !!cfg.garland;      // garland all around the element
    var horizontal = isFrame || cfg.side === 'top' || cfg.side === 'bottom';
    var edge = horizontal ? W : H;                 // length of the edge that holds the wire
    var droop = isFrame ? 0 : cfg.droop;
    var r = cfg.size;
    var G = cfg.garland;
    var base = Math.max(7, r * 2.5);               // distance from the wire to the edge
    var lead = 0;                                  // strands start below the garland
    var garlandDepth = 0;
    if (G) {
      var maxRadius = G.baubles ? G.baubleSize * 1.25 : 0;
      base = Math.ceil(Math.max(base, G.thickness * 0.65, maxRadius * 1.4 + G.thickness * 0.15) + 2);
      lead = G.thickness * 0.32;
      garlandDepth = Math.max(G.thickness * 0.75, G.thickness * 0.36 + maxRadius * 1.4);
    }
    var strandDepth = cfg.noStrands ? 0 : lead + cfg.length * 1.12 + r * 6;
    var depth = Math.ceil(base + droop + Math.max(strandDepth, garlandDepth, r * 5));
    if (!cfg.outside) depth = Math.min(depth, horizontal ? H : W);
    var maxLength = Math.max(0, depth - base - droop - lead - r * 6);

    // The wire sticks to one end of the canvas; strands grow toward the other.
    var fromStart = (cfg.side === 'top' || cfg.side === 'left') !== cfg.outside;

    var cw = horizontal ? W : depth;
    var ch = horizontal ? depth : H;
    var x = 0, y = 0;
    if (cfg.side === 'top') y = cfg.outside ? -depth : 0;
    if (cfg.side === 'bottom') y = cfg.outside ? H : H - depth;
    if (cfg.side === 'left') x = cfg.outside ? -depth : 0;
    if (cfg.side === 'right') x = cfg.outside ? W : W - depth;
    // data-offset: pushes everything out of the element (to straddle the edge with a garland)
    if (cfg.side === 'top') y -= cfg.offset;
    if (cfg.side === 'bottom') y += cfg.offset;
    if (cfg.side === 'left') x -= cfg.offset;
    if (cfg.side === 'right') x += cfg.offset;

    // in frame mode the canvas surrounds the element, with extra room on all four sides
    var pad = 0;
    if (isFrame) {
      pad = Math.ceil(Math.max(0, cfg.offset) + Math.max(garlandDepth, G.lightSize * 6) + 2);
      x = y = -pad;
      cw = W + pad * 2;
      ch = H + pad * 2;
      maxLength = Math.max(0, H + cfg.offset - lead - r * 6);
    }

    var dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 650 ? 1.5 : 2);
    var s = canvas.style;
    s.left = (x - el.clientLeft) + 'px';
    s.top = (y - el.clientTop) + 'px';
    s.width = cw + 'px';
    s.height = ch + 'px';
    s.zIndex = cfg.zIndex;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);

    // matrix: (u along the edge, v down the strand) -> canvas
    if (isFrame) {
      // strands (if any) hang from the top side of the frame
      inst.matrix = [dpr, 0, 0, dpr, pad * dpr, (pad - cfg.offset - base) * dpr];
    } else if (horizontal) {
      inst.matrix = fromStart ? [dpr, 0, 0, dpr, 0, 0] : [dpr, 0, 0, -dpr, 0, ch * dpr];
    } else {
      inst.matrix = fromStart ? [0, dpr, dpr, 0, 0, 0] : [0, dpr, -dpr, 0, cw * dpr, 0];
    }

    // automatic side margin that respects rounded corners
    var margin = cfg.margin;
    if (margin < 0) {
      var cs = getComputedStyle(el);
      var radiusValue = { top: cs.borderTopLeftRadius, bottom: cs.borderBottomLeftRadius,
        left: cs.borderTopLeftRadius, right: cs.borderTopRightRadius }[cfg.side];
      margin = Math.max(r * 3, (parseFloat(radiusValue) || 0) * 0.75);
    }

    // swags: how far the wire hangs at position u
    var swags = cfg.swags || Math.max(1, Math.round(edge / 340));
    var swagLength = edge / swags;
    var sag = function (u) {
      if (!droop) return 0;
      var p = u >= edge ? 1 : mod(u, swagLength) / swagLength;
      return droop * 4 * p * (1 - p);
    };

    var usable = Math.max(0, edge - margin * 2);
    var count = cfg.noStrands ? 0 : Math.max(2, Math.floor(usable / cfg.spacing) + 1);
    var gap = usable / Math.max(1, count - 1);

    var rnd = seededRandom(inst.seed);
    var pattern = [1, 0.5, 0.78, 0.36, 0.9, 0.62, 0.44, 0.7];   // icicle length rhythm
    var n = cfg.colors.length;
    var sprites = cfg.colors.map(function (c) { return getSprite(c, r, dpr, cfg.light); });
    var strands = [];

    for (var i = 0; i < count; i++) {
      var u = margin + i * gap;
      var length = Math.min(maxLength, cfg.length * pattern[i % pattern.length] * (0.82 + rnd() * 0.3));
      var bulbCount = Math.max(1, Math.round(length / cfg.bulbSpacing));
      var strand = {
        u: u, length: length, phase: rnd() * TAU, rate: 0.7 + rnd() * 0.6,
        delay: rnd(), bulbs: [],
        wireV: base + sag(u), v0: base + sag(u) + lead
      };
      for (var k = 0; k < bulbCount; k++) {
        var v = strand.v0 + (bulbCount === 1 ? length : (length * (k + 1)) / bulbCount);
        var ci = cfg.colorPerStrand ? i % n
          : n > 3 ? Math.floor(rnd() * n)
          : (i + k) % n;
        var side = (k % 2 ? 1 : -1) * (r * 0.9);
        if (k === bulbCount - 1) side = 0;    // the last bulb hangs straight
        strand.bulbs.push({
          du: (rnd() - 0.5) * 3.2,
          side: side,
          v: v,
          colorIndex: ci,
          order: i + k,
          sprite: sprites[ci],
          phase: rnd() * TAU,
          rate: 1.2 + rnd() * 2.8,
          sparkle: !cfg.noSparkle && rnd() < 0.28,
          tilt: rnd() * 0.5
        });
      }
      strands.push(strand);
    }

    inst.strands = strands;
    inst.base = base;
    inst.sag = sag;
    inst.dpr = dpr;
    inst.colorCount = n;

    if (isFrame) {
      var style = getComputedStyle(el);
      var outerW = W + cfg.offset * 2, outerH = H + cfg.offset * 2;
      var radius = cornerRadius(style.borderTopLeftRadius, W, H) + cfg.offset;
      radius = Math.max(1, Math.min(radius, outerW / 2, outerH / 2));
      var outline = roundedOutline(pad - cfg.offset, pad - cfg.offset, outerW, outerH, radius);
      inst.garland = createGarland(cfg, {
        cw: cw, ch: ch, dpr: dpr, length: outline.total, closed: true,
        axis: function () { return 0; },
        point: outline.point
      }, inst.seed + 1);
    } else if (G) {
      inst.garland = createGarland(cfg, {
        cw: cw, ch: ch, dpr: dpr, length: edge,
        axis: function (u) { return base + sag(u); },
        // (u, v) -> canvas CSS pixels, like the matrix but without flipping the drawings
        point: function (u, v) {
          if (horizontal) return [u, fromStart ? v : ch - v];
          return [fromStart ? v : cw - v, u];
        }
      }, inst.seed + 1);
    }
    inst.ready = true;
  }

  /* ---------- animation ---------- */

  function intensity(cfg, animation, colorCount, strand, bulb, t) {
    var direction = cfg.reverse ? -1 : 1;
    switch (animation) {
      case 'steady':
        return 1;
      case 'cascade': {
        // a "drop" of light runs down each strand
        var tail = Math.max(40, strand.length * 0.85);
        var cycle = cfg.length + tail + 25;
        var head = mod(t * 75 * strand.rate + strand.delay * cycle, cycle);
        var v = cfg.reverse ? cfg.length - (bulb.v - strand.v0) : bulb.v - strand.v0;
        var d = head - v;
        return d >= 0 && d < tail ? 0.25 + 0.75 * (1 - d / tail) : 0.25;
      }
      case 'sequence': {
        var groups = Math.max(2, colorCount);
        var group = colorCount > 1 ? bulb.colorIndex : bulb.order % groups;
        var phase = mod(t * 1.6 * direction - group, groups);
        if (phase < 1) return clamp01(0.1 + phase * 8);
        return Math.max(0.1, 1 - (phase - 1) * 6);
      }
      case 'wave': {
        var w = 0.5 + 0.5 * Math.sin(strand.u * 0.028 - t * 3.2 * direction + bulb.v * 0.012);
        return 0.1 + 0.9 * w * w;
      }
      case 'breathe': {
        var offset = (bulb.colorIndex / colorCount) * TAU;
        return 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(t * 1.8 * direction + offset));
      }
      default: // twinkle
        return 0.2 + 0.8 * clamp01((Math.sin(t * bulb.rate + bulb.phase) + 0.65) * 1.1);
    }
  }

  function isStill(inst) {
    var cfg = inst.cfg;
    if (reducedMotion && reducedMotion.matches && !cfg.alwaysAnimate) return true;
    if (cfg.speed === 0) return true;
    if (!cfg.noStrands && (cfg.wind || cfg.dropIn)) return false;
    if (cfg.off) return true;
    var G = cfg.garland;
    return (cfg.noStrands || cfg.animation === 'steady') &&
      (!G || !G.lights || G.animation === 'steady');
  }

  function paint(inst, now) {
    var ctx = inst.ctx;
    var cfg = inst.cfg;
    var strands = inst.strands;
    if (!inst.ready) return;

    var still = isStill(inst);
    if (inst.startTime === null) inst.startTime = now;
    var seconds = still ? 0 : (now - inst.startTime) / 1000;
    var t = seconds * cfg.speed;
    var r = cfg.size;
    var base = inst.base;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, inst.canvas.width, inst.canvas.height);
    ctx.setTransform.apply(ctx, inst.matrix);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var visible = [];

    // main wire, sagging a little between strands (a garland takes its place)
    if (cfg.wire) ctx.lineWidth = Math.max(0.7, r * 0.32);
    if (cfg.wire && strands.length && !cfg.garland) {
      var first = strands[0], last = strands[strands.length - 1];
      ctx.strokeStyle = cfg.wire;
      ctx.lineWidth = Math.max(1, r * 0.55);
      ctx.beginPath();
      ctx.moveTo(first.u - r * 2.5, first.wireV - 2);
      ctx.lineTo(first.u, first.wireV);
      for (var j = 1; j < strands.length; j++) {
        var middle = (strands[j - 1].u + strands[j].u) / 2;
        ctx.quadraticCurveTo(middle, base + inst.sag(middle) + 4, strands[j].u, strands[j].wireV);
      }
      ctx.lineTo(last.u + r * 2.5, last.wireV - 2);
      ctx.stroke();
      ctx.lineWidth = Math.max(0.7, r * 0.32);
    }

    for (var i = 0; i < strands.length; i++) {
      var strand = strands[i];

      // drop-in effect on appear
      var reach = Infinity;
      if (cfg.dropIn && !still) {
        var progress = clamp01((seconds * Math.max(cfg.speed, 0.1) - strand.delay * 0.9) / 1.1);
        if (progress < 1) reach = strand.v0 + (strand.length + 1) * (progress * progress * (3 - 2 * progress));
      }

      var sway = cfg.wind && !still ? Math.sin(t * 1.4 * strand.rate + strand.phase) * 5 * cfg.windStrength : 0;
      var prevU = strand.u, prevV = strand.v0;
      var points = [];

      for (var k = 0; k < strand.bulbs.length; k++) {
        var bulb = strand.bulbs[k];
        if (bulb.v > reach) break;
        var depth = (bulb.v - strand.v0) / Math.max(1, cfg.length);
        var nextU = strand.u + bulb.du + sway * depth * depth * 1.6;
        points.push([prevU, prevV, nextU, bulb.v, bulb]);
        prevU = nextU;
        prevV = bulb.v;
      }

      if (cfg.wire && points.length) {
        ctx.strokeStyle = cfg.wire;
        ctx.beginPath();
        ctx.moveTo(strand.u, strand.wireV);
        ctx.lineTo(strand.u, strand.v0);
        for (var p = 0; p < points.length; p++) {
          var q = points[p];
          ctx.quadraticCurveTo(q[0] + (p % 2 ? 1.6 : -1.6), (q[1] + q[3]) / 2, q[2], q[3]);
          if (q[4].side) {
            ctx.lineTo(q[2] + q[4].side, q[3] + r * 0.5);
            ctx.moveTo(q[2], q[3]);
          }
        }
        ctx.stroke();
      }

      for (var m = 0; m < points.length; m++) {
        var item = points[m][4];
        visible.push({
          x: points[m][2] + item.side,
          y: item.v + (item.side ? r * 0.8 : 0),
          bulb: item,
          level: cfg.off ? 0 : still ? 1
            : intensity(cfg, cfg.animation, inst.colorCount, strand, item, t)
        });
      }
    }

    paintBulbs(ctx, visible);

    // the garland goes over the wire, and its own lights over the garland
    var garland = inst.garland;
    if (garland) {
      var G = cfg.garland;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(garland.layer, 0, 0);
      ctx.setTransform(inst.dpr, 0, 0, inst.dpr, 0, 0);
      var animation = G.animation === 'cascade' ? 'wave' : G.animation;
      paintBulbs(ctx, garland.lights.map(function (light) {
        return {
          x: light.x, y: light.y, bulb: light.bulb,
          level: cfg.off ? 0 : still ? 1
            : intensity(cfg, animation, G.lights.length, light, light.bulb, t)
        };
      }));
    }
  }

  function paintBulbs(ctx, list) {
    // 1) glass  2) additive halos  3) core and sparkles
    var n;
    for (n = 0; n < list.length; n++) stamp(ctx, list[n], 'glass', 'bulbSide', 1);

    ctx.globalCompositeOperation = 'lighter';
    for (n = 0; n < list.length; n++) {
      if (list[n].level > 0.12) stamp(ctx, list[n], 'halo', 'haloSide', list[n].level * 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
    for (n = 0; n < list.length; n++) stamp(ctx, list[n], 'lit', 'bulbSide', list[n].level);

    ctx.globalCompositeOperation = 'lighter';
    for (n = 0; n < list.length; n++) {
      var light = list[n];
      if (light.bulb.sparkle && light.level > 0.75) {
        var size = light.bulb.sprite.flareSide;
        ctx.save();
        ctx.translate(light.x, light.y);
        ctx.rotate(light.bulb.tilt);
        ctx.globalAlpha = (light.level - 0.75) * 4;
        ctx.drawImage(light.bulb.sprite.flare, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function stamp(ctx, light, layer, measure, alpha) {
    var side = light.bulb.sprite[measure];
    ctx.globalAlpha = alpha;
    ctx.drawImage(light.bulb.sprite[layer], light.x - side / 2, light.y - side / 2, side, side);
  }

  // a single requestAnimationFrame for every instance (~15 fps, Armin perf patch)
  function loop(now) {
    rafId = 0;
    var active = false;
    var due = now - lastFrame >= 66;
    instances.forEach(function (inst) {
      if (!inst.visible || isStill(inst)) return;
      active = true;
      if (due) paint(inst, now);
    });
    if (due) lastFrame = now;
    if (active) rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function redraw(inst) {
    build(inst);
    paint(inst, performance.now());
    start();
  }

  /* ---------- lifecycle ---------- */

  var seedCounter = 1;

  function mount(el) {
    var canvas = document.createElement('canvas');
    canvas.className = 'cl-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;display:block;pointer-events:none;margin:0;padding:0;' +
      'border:0;max-width:none;max-height:none;background:none;';

    var inst = {
      el: el, canvas: canvas, ctx: canvas.getContext('2d'),
      cfg: readConfig(el), seed: 1000 + 7919 * seedCounter++,
      visible: !('IntersectionObserver' in window), startTime: null, strands: [],
      ready: false, garland: null,
      positionSet: false, resizeObserver: null
    };
    inst.signature = JSON.stringify(inst.cfg);

    if (getComputedStyle(el).position === 'static') {
      el.style.position = 'relative';
      inst.positionSet = true;
    }
    el.appendChild(canvas);
    instances.set(el, inst);

    if (window.ResizeObserver) {
      var lastSize = '';
      inst.resizeObserver = new ResizeObserver(function () {
        var size = el.offsetWidth + 'x' + el.offsetHeight;
        if (size === lastSize) return;
        lastSize = size;
        redraw(inst);
      });
      inst.resizeObserver.observe(el);
    }
    if (visibilityObserver) visibilityObserver.observe(canvas);

    redraw(inst);
  }

  function unmount(el) {
    var inst = instances.get(el);
    if (!inst) return;
    if (inst.resizeObserver) inst.resizeObserver.disconnect();
    if (visibilityObserver) visibilityObserver.unobserve(inst.canvas);
    if (inst.canvas.parentNode) inst.canvas.parentNode.removeChild(inst.canvas);
    if (inst.positionSet) el.style.position = '';
    instances.delete(el);
  }

  // picks up new, removed or re-classed elements (handy in single page apps)
  function scan() {
    scanPending = false;
    instances.forEach(function (inst, el) {
      if (!el.isConnected || !el.matches(SELECTOR)) unmount(el);
    });
    var list = document.querySelectorAll(SELECTOR);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var inst = instances.get(el);
      if (!inst) {
        mount(el);
        continue;
      }
      if (inst.canvas.parentNode !== el) el.appendChild(inst.canvas);
      // a framework may have rewritten the style attribute
      if (inst.positionSet && !el.style.position) el.style.position = 'relative';
      var cfg = readConfig(el);
      var signature = JSON.stringify(cfg);
      if (signature !== inst.signature) {
        if (cfg.dropIn && !inst.cfg.dropIn) inst.startTime = null;
        inst.cfg = cfg;
        inst.signature = signature;
        redraw(inst);
      }
    }
  }

  function scheduleScan() {
    if (scanPending) return;
    scanPending = true;
    requestAnimationFrame(scan);
  }

  function boot() {
    if ('IntersectionObserver' in window) {
      visibilityObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          instances.forEach(function (inst) {
            if (inst.canvas === entry.target) inst.visible = entry.isIntersecting;
          });
        });
        start();
      });
    }
    new MutationObserver(scheduleScan).observe(document.documentElement, {
      childList: true, subtree: true, attributes: true, attributeFilter: ATTRIBUTES
    });
    if (reducedMotion && reducedMotion.addEventListener) {
      reducedMotion.addEventListener('change', function () {
        instances.forEach(redraw);
      });
    }
    scan();
  }

  /* ---------- public API (optional) ---------- */

  function toElements(target) {
    if (typeof target === 'string') return Array.from(document.querySelectorAll(target));
    return target ? [target] : [];
  }

  window.ChristmasLights = {
    palettes: PALETTES,

    // ChristmasLights.init('#login', { classes: 'cl-cascade', colors: ['red', 'white'], length: 100 })
    // camelCase keys map to data attributes: baubleSize -> data-bauble-size
    init: function (target, options) {
      options = options || {};
      toElements(target).forEach(function (el) {
        Object.keys(options).forEach(function (key) {
          if (key === 'classes') {
            options.classes.split(/\s+/).filter(Boolean).forEach(function (c) { el.classList.add(c); });
          } else {
            var value = options[key];
            var name = key.replace(/[A-Z]/g, function (l) { return '-' + l.toLowerCase(); });
            el.setAttribute('data-' + name, Array.isArray(value) ? value.join(',') : value);
          }
        });
        el.classList.add('christmas-lights');
      });
      scan();
    },

    // without a target, removes every instance
    destroy: function (target) {
      toElements(target || SELECTOR).forEach(function (el) {
        el.classList.remove('christmas-lights');
        unmount(el);
      });
    },

    refresh: function () {
      scan();
      instances.forEach(redraw);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
