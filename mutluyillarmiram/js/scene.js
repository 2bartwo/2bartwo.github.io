(function asciiNight() {
  const canvas = document.getElementById("scene");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });

  // World units: the window is 540 x 960, one scene character is 9 x 15.
  const W = 540;
  const H = 960;
  const CW = 9;
  const CH = 15;
  const TAU = Math.PI * 2;
  const BG = "#07070f";
  const LINE = "bugün ay çok güzel değil mi";
  const MONO = '"IBM Plex Mono", monospace';

  const moon = { x: 300, y: 190, r: 72 };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // GSAP tweens these.
  const state = {
    reveal: 0,
    write: 0,
    textAlpha: 1,
    pull: 0,
    city: 0,
    tree: 0,
    gift: 0,
    hint: 1,
    writer: 0,
    focus: 0,
    dim: 0, // the closing: moon and stars fade back
    end: 0, // the closing line being written
  };

  const view = {};
  const END_LINE = "en büyük tek manzaram sensin";
  let intro;
  let outro;
  let layoutListener = null;
  let placement = null;

  function hash(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  /* ---------- glyph atlas: every character is drawn once, then stamped ---------- */

  const atlas = new Map();

  function sprite(glyph, color) {
    const key = glyph + color;
    let cached = atlas.get(key);
    if (cached) return cached;
    cached = document.createElement("canvas");
    cached.width = 30;
    cached.height = 40;
    const c = cached.getContext("2d");
    c.font = `600 32px ${MONO}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(glyph, 15, 21);
    atlas.set(key, cached);
    return cached;
  }

  // size = font size in the current coordinate space
  function stamp(target, glyph, color, x, y, size, alpha = 1) {
    if (alpha <= 0.01 || glyph === " ") return;
    target.globalAlpha = alpha > 1 ? 1 : alpha;
    const k = size / 32;
    target.drawImage(sprite(glyph, color), x - 15 * k, y - 20 * k, 30 * k, 40 * k);
  }

  function glowSprite(rgb) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, `rgba(${rgb},0.55)`);
    grad.addColorStop(0.35, `rgba(${rgb},0.2)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  }

  const glows = {
    moon: glowSprite("188,170,255"),
    warm: glowSprite("255,178,80"),
    gold: glowSprite("255,214,110"),
    red: glowSprite("255,100,110"),
    blue: glowSprite("120,180,255"),
  };

  function glow(name, x, y, radius, alpha) {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = clamp(alpha);
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(glows[name], x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalCompositeOperation = "source-over";
  }

  /* ---------- the rotating moon ---------- */

  const TEX_W = 256;
  const TEX_H = 128;
  const texture = new Float32Array(TEX_W * TEX_H);

  (function paintMoon() {
    const h3 = (x, y, z) => {
      const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
      return n - Math.floor(n);
    };
    const noise3 = (x, y, z) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const iz = Math.floor(z);
      const fx = smooth(x - ix);
      const fy = smooth(y - iy);
      const fz = smooth(z - iz);
      const plane = (k) =>
        lerp(
          lerp(h3(ix, iy, k), h3(ix + 1, iy, k), fx),
          lerp(h3(ix, iy + 1, k), h3(ix + 1, iy + 1, k), fx),
          fy
        );
      return lerp(plane(iz), plane(iz + 1), fz);
    };

    const craters = [];
    for (let i = 0; i < 46; i++) {
      const lat = Math.asin(hash(i, 3) * 1.7 - 0.85);
      const lon = hash(i, 8) * TAU;
      craters.push({
        x: Math.cos(lat) * Math.sin(lon),
        y: Math.sin(lat),
        z: Math.cos(lat) * Math.cos(lon),
        r: i < 5 ? 0.2 + hash(i, 1) * 0.08 : 0.05 + hash(i, 1) * 0.08,
      });
    }
    craters.push({ x: -0.25, y: 0.62, z: 0.744, r: 0.13, rays: true });

    for (let v = 0; v < TEX_H; v++) {
      const lat = ((v + 0.5) / TEX_H - 0.5) * Math.PI;
      for (let u = 0; u < TEX_W; u++) {
        const lon = ((u + 0.5) / TEX_W) * TAU;
        const x = Math.cos(lat) * Math.sin(lon);
        const y = Math.sin(lat);
        const z = Math.cos(lat) * Math.cos(lon);
        const sea =
          noise3(x * 2.1 + 3, y * 2.1 + 7, z * 2.1 + 1) * 0.68 +
          noise3(x * 4.6 + 9, y * 4.6 + 2, z * 4.6 + 5) * 0.32;
        let a = 0.93 - smooth(clamp((sea - 0.47) / 0.16)) * 0.46;
        a += (noise3(x * 13, y * 13, z * 13) - 0.5) * 0.16;
        for (const c of craters) {
          const d = Math.acos(clamp(x * c.x + y * c.y + z * c.z, -1, 1)) / c.r;
          if (d < 0.78) a -= 0.14 * (1 - d * 0.5);
          else if (d < 1.12) a += 0.17;
          else if (c.rays && d < 4.2) {
            const ray = noise3((x - c.x) * 22, (y - c.y) * 5, (z - c.z) * 22);
            if (ray > 0.62) a += 0.16 * (1 - d / 4.2);
          }
        }
        texture[v * TEX_W + u] = clamp(a, 0.1, 1.1);
      }
    }
  })();

  const MOON_COLS = 42;
  const moonCellW = (moon.r * 2) / MOON_COLS;
  const moonCellH = moonCellW * 1.45;
  const moonCells = [];

  (function meshMoon() {
    const rows = Math.ceil((moon.r * 2) / moonCellH);
    const light = [-0.46, -0.5, 0.73];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < MOON_COLS; i++) {
        const x = -moon.r + (i + 0.5) * moonCellW;
        const y = -moon.r + (j + 0.5) * moonCellH;
        const nx = x / moon.r;
        const ny = y / moon.r;
        const rr = nx * nx + ny * ny;
        if (rr >= 0.985) continue;
        const nz = Math.sqrt(1 - rr);
        const diffuse = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]);
        moonCells.push({
          x,
          y,
          lat: Math.asin(ny),
          lon: Math.atan2(nx, nz),
          shade: 0.3 + 0.78 * Math.pow(diffuse, 0.7),
          seed: hash(i + 3, j + 11),
        });
      }
    }
  })();

  const moonRamp = ".:-=+*#%@";
  const moonColors = (function ramp() {
    const stops = [[72, 62, 96], [128, 112, 140], [182, 162, 160], [224, 206, 176], [255, 244, 214]];
    return Array.from({ length: 24 }, (_, i) => {
      const t = (i / 23) * (stops.length - 1);
      const k = Math.min(stops.length - 2, Math.floor(t));
      const f = t - k;
      return `rgb(${stops[k].map((v, n) => Math.round(lerp(v, stops[k + 1][n], f))).join(",")})`;
    });
  })();

  function drawMoon(time) {
    const spin = reduceMotion ? 0.6 : (time * TAU) / 48;
    const faded = 1 - 0.58 * state.dim;
    glow("moon", moon.x, moon.y, moon.r * 2.1, faded * 0.55 * state.reveal * (0.94 + 0.06 * Math.sin(time * 0.8)));

    ctx.globalAlpha = state.reveal * faded;
    const body = ctx.createRadialGradient(moon.x - 26, moon.y - 28, 4, moon.x, moon.y, moon.r);
    body.addColorStop(0, "#4a4058");
    body.addColorStop(0.75, "#2a2440");
    body.addColorStop(1, "#171430");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(moon.x, moon.y, moon.r, 0, TAU);
    ctx.fill();

    for (const cell of moonCells) {
      const appear = clamp((state.reveal * 1.25 - cell.seed) * 4);
      if (!appear) continue;
      let u = (((cell.lon + spin) / TAU) % 1) * TEX_W;
      if (u < 0) u += TEX_W;
      const v = clamp((cell.lat / Math.PI + 0.5) * TEX_H - 0.5, 0, TEX_H - 1.001);
      const u0 = Math.floor(u) % TEX_W;
      const u1 = (u0 + 1) % TEX_W;
      const v0 = Math.floor(v);
      const fu = u - Math.floor(u);
      const fv = v - v0;
      const albedo = lerp(
        lerp(texture[v0 * TEX_W + u0], texture[v0 * TEX_W + u1], fu),
        lerp(texture[(v0 + 1) * TEX_W + u0], texture[(v0 + 1) * TEX_W + u1], fu),
        fv
      );
      const b = clamp(albedo * cell.shade);
      stamp(
        ctx,
        moonRamp[Math.round(b * (moonRamp.length - 1))],
        moonColors[Math.round(b * 23)],
        moon.x + cell.x,
        moon.y + cell.y,
        moonCellH * 1.12,
        appear * faded
      );
    }
  }

  /* ---------- static layers, painted once per screen size ---------- */

  let cityLayer;
  let roomLayer;
  let wallPattern;
  const lamps = [];
  const towerDots = [];

  const cellAt = (col, row) => [col * CW + CW / 2, row * CH + CH / 2];

  function makeLayer(width, height, scale, paint) {
    const layer = document.createElement("canvas");
    layer.width = Math.ceil(width * scale);
    layer.height = Math.ceil(height * scale);
    const g = layer.getContext("2d");
    g.scale(scale, scale);
    paint(g);
    return layer;
  }

  const buildings = [
    [18, 66, 634], [66, 156, 652], [156, 210, 612], [210, 262, 640],
    [262, 336, 622], [336, 384, 646], [384, 424, 618], [478, 522, 604],
    [424, 478, 648],
  ];

  function paintCity(g) {
    lamps.length = 0;
    towerDots.length = 0;
    const text = (glyph, color, col, row) => stamp(g, glyph, color, ...cellAt(col, row), 14);

    for (let row = 23; row < 46; row++) {
      for (let col = 2; col < 58; col++) {
        const wx = col * CW + CW / 2;
        const wy = row * CH + CH / 2;
        let cell = null;

        const dx = wx - 100;
        if (wy >= 355 && wy < 385 && Math.abs(dx) < 5) cell = ["|", "#ffd36e"];
        else if (wy >= 385 && wy <= 660) {
          const half = 4 + 50 * Math.pow((wy - 385) / 275, 2.3);
          const ax = Math.abs(dx);
          if ((Math.abs(wy - 500) < 8 || Math.abs(wy - 582) < 8) && ax < half + 8) cell = ["=", "#ffd36e"];
          else if (ax <= half + 5 && !(wy > 608 && Math.hypot(dx, (wy - 662) / 1.15) < 34)) {
            if (ax > half - 5) cell = [half < 12 ? "|" : dx < 0 ? "/" : "\\", "#ffcb5c"];
            else if ((col + row) % 2 === 0) cell = ["x", "#a9762f"];
          }
          if (cell) towerDots.push([wx, wy]);
        }

        if (!cell) {
          const ddx = wx - 450;
          const ddy = wy - 606;
          const dome = Math.hypot(ddx, ddy);
          if (ddy <= 0 && dome < 34) {
            cell = dome > 25 ? [ddx < -10 ? "(" : ddx > 10 ? ")" : "_", "#b9b4d6"] : [":", "#6c6890"];
          } else if (Math.abs(ddx) < 5 && wy > 548 && wy <= 574) cell = ["+", "#b9b4d6"];
          else if (Math.abs(ddx) < 30 && wy > 606 && wy < 648) cell = ["H", "#6c6890"];
        }

        if (!cell) {
          for (const [x0, x1, top] of buildings) {
            if (wx < x0 || wx >= x1 || wy < top || wy >= 690) continue;
            if (wy < top + CH) cell = ["_", "#6a6796"];
            else if (wx < x0 + CW || wx >= x1 - CW) cell = ["|", "#4b4872"];
            else if (col % 2 === 0) {
              if (hash(col, row) > 0.5) {
                cell = ["#", hash(row, col) > 0.5 ? "#ffc466" : "#c98544"];
                if (hash(col + 7, row) > 0.62) lamps.push([wx, wy, hash(col, row + 5) * TAU]);
              } else cell = [".", "#35335a"];
            }
            break;
          }
        }
        if (cell) text(cell[0], cell[1], col, row);
      }
    }
  }

  function paintRoom(g) {
    const text = (glyph, color, col, row, alpha) => stamp(g, glyph, color, ...cellAt(col, row), 14, alpha);
    const art = (lines, col, row, color) =>
      lines.forEach((line, j) => [...line].forEach((ch, i) => text(ch, color(ch, j), col + i, row + j)));

    for (let row = 0; row < 46; row++) {
      for (const col of [0, 1, 58, 59]) {
        text(row < 2 ? "+" : "|", col === 0 || col === 59 ? "#6f4434" : "#a4694c", col, row);
      }
    }
    for (let col = 2; col < 58; col++) {
      text("=", "#8a5640", col, 0);
      text("-", "#8a5640", col, 1);
    }

    g.globalAlpha = 1;
    g.fillStyle = BG;
    g.fillRect(0, 690, W, 270);
    for (let col = 0; col < 60; col++) {
      text("=", "#b4764f", col, 46);
      for (let row = 47; row < 51; row++) if (hash(col, row) > 0.8) text("-", "#5c3a2c", col, row);
      text("_", "#8a5640", col, 51);
      for (let row = 52; row < 64; row++) {
        if (hash(col * 3, row) > 0.955) text("~", "#3a2a34", col, row);
      }
    }

    art(["  )  ", "  |  ", " |=| ", " | | ", " | | ", " | | ", "====="], 5, 44, (ch) =>
      ch === ")" ? "#ffd978" : ch === "=" ? "#b98d52" : "#efe4cc"
    );
    art(["", "", "[___]) [___])", "\\___/  \\___/"], 11, 46, () => "#e4dccf");
  }

  function paintWallTile(g) {
    g.fillStyle = BG;
    g.fillRect(0, 0, CW * 8, CH * 6);
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 8; col++) {
        const course = Math.floor(row / 3);
        if (row % 3 === 0) stamp(g, "_", "#2a1c29", ...cellAt(col, row), 14);
        else if ((col + course * 4) % 8 === 0) stamp(g, "|", "#2a1c29", ...cellAt(col, row), 14);
      }
    }
  }

  /* ---------- tree and gift ---------- */

  const treeCells = [];
  const ornaments = [];

  (function growPlan() {
    const height = 23;
    const centre = 31;
    const apex = 46 - height + 1;
    for (let i = 0; i < height; i++) {
      const half = Math.min(13, Math.round(Math.floor(i / 6) * 2.6 + (i % 6) * 1.35 + 0.4));
      for (let dx = -half; dx <= half; dx++) {
        const c = centre + dx;
        const r = apex + i;
        const n = hash(c + 5, r + 9);
        let glyph;
        let color;
        if (half === 0) [glyph, color] = ["^", "#7fdc8f"];
        else if (dx === -half) [glyph, color] = ["/", "#6fce82"];
        else if (dx === half) [glyph, color] = ["\\", "#4ea866"];
        else if ((i % 6 === 5 || i === height - 1) && Math.abs(dx) > half - 3) [glyph, color] = ["_", "#4ea866"];
        else if (n > 0.88) {
          const pick = Math.floor(hash(c, r) * 4);
          ornaments.push({
            at: cellAt(c, r),
            glyph: hash(r, c) > 0.5 ? "@" : "o",
            color: ["#ff5d62", "#ffcf5c", "#6fb4ff", "#ff9bc2"][pick],
            light: ["red", "gold", "blue", "red"][pick],
            order: (height - i) / height,
            phase: n * 90,
          });
          continue;
        } else if ((i * 2 + dx + 40) % 11 === 0) [glyph, color] = ["~", "#d9b25a"];
        else {
          glyph = n > 0.62 ? "*" : n > 0.34 ? "^" : n > 0.14 ? "'" : ":";
          color = n > 0.55 ? "#3f9a5a" : n > 0.25 ? "#2f7c48" : "#245f3a";
        }
        const [x, y] = cellAt(c, r);
        treeCells.push({ x, y, glyph, color, order: (height - i) / height + hash(c, r + 2) * 0.05 });
      }
    }
  })();

  const potArt = ["   | |   ", "\\=======/", " |#####| ", " \\_____/ "];
  const giftArt = ["  __ __  ", " (__V__) ", "[===#===]", " |::#::| ", " |__#__| "];
  const gift = { col: 46, row: 46 };

  function drawTreeAndGift(time) {
    const hide = 1 - state.focus;
    if (hide <= 0) return;
    const front = state.tree * 1.12;

    if (state.city > 0) {
      potArt.forEach((line, j) => {
        [...line].forEach((ch, i) => {
          const color = ch === "=" ? "#e08a5a" : ch === "#" ? "#9c4a34" : "#c2663f";
          stamp(ctx, ch, color, ...cellAt(27 + i, 47 + j), 14, state.city * hide);
        });
      });
    }

    for (const cell of treeCells) {
      const a = clamp((front - cell.order) / 0.12);
      if (!a) continue;
      const sway = reduceMotion ? 0 : Math.sin(time * 1.1 + cell.y * 0.02) * cell.order * 1.6;
      stamp(ctx, cell.glyph, cell.color, cell.x + sway, cell.y + (1 - a) * 9, 14, a * hide);
    }
    for (const ball of ornaments) {
      const a = clamp((front - ball.order - 0.08) / 0.1);
      if (!a) continue;
      const sway = reduceMotion ? 0 : Math.sin(time * 1.1 + ball.at[1] * 0.02) * ball.order * 1.6;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + ball.phase);
      glow(ball.light, ball.at[0] + sway, ball.at[1], 14 + pulse * 6, a * hide * pulse * 0.8);
      stamp(ctx, ball.glyph, ball.color, ball.at[0] + sway, ball.at[1], 14 + (1 - a) * 8, a * hide);
    }

    const crown = clamp((state.tree - 0.92) / 0.08) * hide;
    if (crown) {
      const [x, y] = cellAt(31, 23);
      glow("gold", x, y - 6, 42 + Math.sin(time * 3) * 6, crown);
      stamp(ctx, "*", "#fff3b0", x, y - 4, 24, crown);
    }

    const g = state.gift * hide;
    if (g <= 0) return;
    const drop = (1 - state.gift) * -34;
    glow("gold", 455, 728, 80, g * (0.45 + 0.25 * Math.sin(time * 3)));
    ctx.globalAlpha = g;
    ctx.fillStyle = BG;
    ctx.fillRect(423, 720 + drop, 63, 45);
    giftArt.forEach((line, j) => {
      [...line].forEach((ch, i) => {
        const gold = j < 2 || ch === "#";
        stamp(ctx, ch, gold ? "#ffcf5c" : ch === ":" ? "#a92d3a" : "#f0545a", ...shift(cellAt(gift.col + i, gift.row + j), 0, drop), 14, g);
      });
    });
    const bob = reduceMotion ? 0 : Math.sin(time * 4) * 3;
    const hint = g * state.hint;
    if (hint <= 0) return;
    ctx.globalAlpha = hint;
    ctx.fillStyle = BG;
    ctx.fillRect(420, 645 + bob, 70, 30);
    [..."[ aç ]"].forEach((ch, i) => stamp(ctx, ch, "#fff2b8", ...shift(cellAt(48 + i, 43), 0, bob), 14, hint));
    stamp(ctx, "v", "#ffcf5c", ...shift(cellAt(50, 44), 0, bob), 14, hint);
  }

  function shift([x, y], dx, dy) {
    return [x + dx, y + dy];
  }

  /* ---------- sky: stars, the name, shooting stars, snow ---------- */

  const stars = [];
  for (let i = 0; i < 260; i++) {
    const x = -500 + hash(i, 2) * 1540;
    const y = -200 + hash(i, 9) * 800;
    if (Math.hypot(x - moon.x, y - moon.y) < moon.r + 26) continue;
    stars.push({ x, y, bright: hash(i, 4), phase: hash(i, 7) * TAU, speed: 0.6 + hash(i, 5) * 1.8 });
  }

  const nameStars = [];
  const nameLinks = [];

  (function writeName() {
    const top = 48;
    const tall = 58;
    const letters = [
      { w: 70, strokes: [[[0, 1], [0, 0], [0.5, 0.62], [1, 0], [1, 1]]] },
      { w: 18, strokes: [[[0.5, 0.22], [0.5, 1]]], dot: [0.5, -0.06] },
      { w: 58, strokes: [[[0, 1], [0, 0], [0.75, 0], [1, 0.25], [0.75, 0.5], [0, 0.5]], [[0.4, 0.5], [1, 1]]] },
      { w: 66, strokes: [[[0, 1], [0.5, 0], [1, 1]], [[0.23, 0.64], [0.77, 0.64]]] },
    ];
    const gap = 30;
    const total = letters.reduce((sum, l) => sum + l.w, 0) + gap * (letters.length - 1);
    let left = (W - total) / 2;
    const seen = [];
    const add = (x, y, major) => {
      if (seen.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 8)) return;
      seen.push([x, y]);
      const i = nameStars.length;
      nameStars.push({
        x,
        y,
        major,
        phase: hash(i, 55) * TAU,
      });
    };
    for (const letter of letters) {
      for (const stroke of letter.strokes) {
        const points = stroke.map(([px, py]) => [left + px * letter.w, top + py * tall]);
        points.forEach(([x, y]) => add(x, y, true));
        for (let k = 0; k < points.length - 1; k++) {
          const [ax, ay] = points[k];
          const [bx, by] = points[k + 1];
          nameLinks.push([ax, ay, bx, by]);
          const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 15);
          for (let n = 1; n < steps; n++) add(lerp(ax, bx, n / steps), lerp(ay, by, n / steps), false);
        }
      }
      if (letter.dot) add(left + letter.dot[0] * letter.w, top + letter.dot[1] * tall, true);
      left += letter.w + gap;
    }
  })();

  // Every so often a shooting star sweeps across the sky and leaves "MİRA"
  // behind it. The letters stay a few seconds, then fall away.
  const SWEEP = 2.2;
  const nameLeft = Math.min(...nameStars.map((s) => s.x));
  const nameRight = Math.max(...nameStars.map((s) => s.x));
  const sweepFrom = nameLeft - 90;
  const sweepTo = nameRight + 90;
  let nameBorn = -1;
  let nextName = 0;
  let nameShown = 0;

  const passedAt = (x) => (SWEEP * (x - sweepFrom)) / (sweepTo - sweepFrom);
  const fallenBy = (x, age) => clamp((age - 5.4 - (x - nameLeft) / 500) / 1.5);
  const sweepPoint = (p) => [lerp(sweepFrom, sweepTo, p), 74 + Math.sin(p * Math.PI * 5) * 24 - p * 10];

  function drawName(time) {
    nameShown = 0;
    if (!state.writer) return;
    const hide = 1 - state.focus;
    if (hide <= 0) return;
    if (time >= nextName && state.focus === 0) {
      nameBorn = time;
      nextName = time + 15;
    }
    const age = time - nameBorn;
    if (nameBorn < 0 || age > 8.2) return;
    nameShown = clamp(age / SWEEP) * (1 - clamp((age - 5.6) / 1.8)) * hide;

    for (const [ax, ay, bx, by] of nameLinks) {
      const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 5);
      for (let n = 1; n < steps; n++) {
        const x = lerp(ax, bx, n / steps);
        const fall = fallenBy(x, age);
        const a = clamp((age - passedAt(x) - 0.2) / 0.5) * (1 - fall) * hide;
        stamp(ctx, "·", "#b9a8ff", x, lerp(ay, by, n / steps) + fall * fall * 16, 10, 0.55 * a);
      }
    }
    for (const star of nameStars) {
      const since = age - passedAt(star.x);
      if (since <= 0) continue;
      const fall = fallenBy(star.x, age);
      const a = clamp(since / 0.2) * (1 - fall) * hide;
      if (a <= 0) continue;
      const flash = 1 - clamp(since / 0.6);
      const y = star.y + fall * fall * (14 + (star.phase % 1) * 30);
      const pulse = 0.75 + 0.25 * Math.sin(time * 2 + star.phase);
      if (star.major) glow("gold", star.x, y, 13 + flash * 12, pulse * 0.85 * a);
      stamp(ctx, star.major ? "*" : "+", star.major ? "#fff6cf" : "#ffe39a", star.x, y, (star.major ? 17 : 11) + flash * 8, Math.max(pulse, flash) * a);
    }

    const p = age / SWEEP;
    if (reduceMotion || p > 1.25) return;
    for (let i = 26; i >= 0; i--) {
      const at = p - i * 0.009;
      if (at < 0 || at > 1) continue;
      const [x, y] = sweepPoint(at);
      const tail = 1 - i / 27;
      if (i === 0) glow("moon", x, y, 22, 1);
      stamp(ctx, i === 0 ? "*" : i < 9 ? "=" : "-", i < 6 ? "#ffffff" : "#b9a8ff", x, y, i === 0 ? 20 : 11, tail * tail);
    }
  }

  function drawStars(time) {
    const cam = view.cam;
    const zoom = Math.pow(cam.z, 0.5);
    useWorld(cam, zoom);
    for (const star of stars) {
      const outside = star.x < 18 || star.x > W - 18 || star.y < 30;
      const wallCover = outside ? 1 - state.city : 1;
      const twinkle = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
      const glyph = star.bright > 0.9 ? "*" : star.bright > 0.72 ? "+" : star.bright > 0.4 ? "·" : ".";
      const color = star.bright > 0.8 ? "#f1ecff" : star.bright > 0.5 ? "#b4b6e8" : "#7c7eb4";
      // the sky dims a little behind the name while it is up
      const behind = star.x > 90 && star.x < 450 && star.y > 30 && star.y < 122 ? 1 - 0.8 * nameShown : 1;
      stamp(ctx, glyph, color, star.x, star.y, 13, twinkle * wallCover * behind * (1 - 0.4 * state.dim));
    }
  }

  let meteors = [];
  let nextMeteor = 2.2;
  let showerUntil = 0;

  function spawnMeteor(time) {
    const fromRight = Math.random() > 0.25;
    meteors.push({
      born: time,
      life: 0.9 + Math.random() * 0.5,
      x: view.vw * (fromRight ? 0.55 + Math.random() * 0.45 : Math.random() * 0.45),
      y: view.vh * (0.02 + Math.random() * (time < showerUntil ? 0.6 : 0.22)),
      vx: (fromRight ? -1 : 1) * view.vw * (0.55 + Math.random() * 0.25),
      vy: view.vh * (0.16 + Math.random() * 0.1),
    });
  }

  function drawMeteors(time) {
    if (reduceMotion) return;
    if (time > nextMeteor) {
      spawnMeteor(time);
      nextMeteor = time + (time < showerUntil ? 0.08 + Math.random() * 0.14 : 2.2 + Math.random() * 3.8);
    }
    meteors = meteors.filter((m) => time - m.born < m.life);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    for (const m of meteors) {
      const p = (time - m.born) / m.life;
      const fade = Math.sin(Math.PI * p);
      const length = Math.hypot(m.vx, m.vy);
      const ux = m.vx / length;
      const uy = m.vy / length;
      const x = m.x + m.vx * p * m.life;
      const y = m.y + m.vy * p * m.life;
      glow("moon", x, y, 16, fade);
      for (let i = 0; i < 22; i++) {
        const tail = 1 - i / 22;
        stamp(ctx, i === 0 ? "*" : i < 8 ? "=" : "-", i < 5 ? "#ffffff" : "#b9a8ff", x - ux * i * 6, y - uy * i * 6, i === 0 ? 17 : 11, fade * tail * tail);
      }
    }
  }

  const flakes = Array.from({ length: 70 }, (_, i) => ({
    x: hash(i, 61) * 500 + 20,
    y: hash(i, 67) * 660,
    speed: 12 + hash(i, 71) * 24,
    sway: 6 + hash(i, 73) * 14,
    phase: hash(i, 79) * TAU,
    glyph: hash(i, 83) > 0.82 ? "*" : "·",
  }));

  function drawSnow(time) {
    if (reduceMotion || state.city <= 0) return;
    for (const flake of flakes) {
      const y = 36 + ((flake.y + time * flake.speed) % 640);
      const x = flake.x + Math.sin(time * 0.7 + flake.phase) * flake.sway;
      stamp(ctx, flake.glyph, "#dfe6ff", x, y, flake.glyph === "*" ? 12 : 11, 0.6 * state.city * clamp((676 - y) / 40));
    }
  }

  /* ---------- small signs of life ---------- */

  function drawLife(time) {
    const a = state.city;
    if (a <= 0) return;

    if (!reduceMotion) {
      for (const [x, y, phase] of lamps) {
        const off = clamp(Math.sin(time * 0.5 + phase) * 3 - 1.8);
        if (!off) continue;
        ctx.globalAlpha = off * a;
        ctx.fillStyle = "#15132a";
        ctx.fillRect(x - 4.5, y - 7.5, 9, 15);
      }
      for (let i = 0; i < 10; i++) {
        const beat = time * 2.4 + i * 0.37;
        const dot = towerDots[Math.floor(hash(Math.floor(beat), i) * towerDots.length)];
        const flash = Math.sin(Math.PI * (beat % 1));
        if (!dot) continue;
        glow("gold", dot[0], dot[1], 12, flash * a);
        stamp(ctx, "+", "#ffffff", dot[0], dot[1], 13, flash * flash * a);
      }
    }

    const flicker = reduceMotion ? 1 : 0.85 + 0.1 * Math.sin(time * 11) + 0.05 * Math.sin(time * 27);
    const [fx, fy] = cellAt(7, 43);
    glow("warm", fx, fy + 6, 90 * flicker, 0.9 * a);
    stamp(ctx, flicker > 0.9 ? "(" : ")", "#ffb347", fx + Math.sin(time * 7) * 1.2, fy, 18 * flicker, a);
    stamp(ctx, "'", "#fff6d0", fx + Math.sin(time * 9), fy + 3, 14, a);

    if (reduceMotion) return;
    for (const base of [cellAt(13, 46), cellAt(20, 46)]) {
      for (let i = 0; i < 5; i++) {
        const p = (time * 0.28 + i / 5) % 1;
        const x = base[0] + Math.sin(time * 1.4 + p * 6 + i) * 5 * p;
        stamp(ctx, i % 2 ? "(" : ")", "#b9b6d8", x, base[1] - p * 46, 13, Math.sin(Math.PI * p) * 0.6 * a);
      }
    }
  }

  /* ---------- the handwritten line ---------- */

  function handwrite(sentence, parts) {
    const { vw, vh } = view;
    const lines = vw / vh > 0.9 ? [sentence] : parts;
    const off = document.createElement("canvas");
    const o = off.getContext("2d", { willReadFrequently: true });
    o.font = '600 100px "Caveat", cursive';
    const widest = Math.max(...lines.map((l) => o.measureText(l).width));
    const size = Math.min((Math.min(vw * 0.88, 920) / widest) * 100, vh * (lines.length > 1 ? 0.105 : 0.13));
    const lineHeight = size * 0.9;
    const height = Math.ceil(lineHeight * lines.length + size * 0.36);
    const top = Math.min(view.moonBottom + vh * 0.035, vh - height - 108);

    off.width = Math.ceil(vw);
    off.height = height;
    o.font = `600 ${size}px "Caveat", cursive`;
    o.textAlign = "center";
    o.fillStyle = o.strokeStyle = "#fff";
    o.lineWidth = size * 0.004;
    const widths = lines.map((l) => o.measureText(l).width);
    lines.forEach((l, i) => {
      const y = size * 0.86 + i * lineHeight;
      o.fillText(l, off.width / 2, y);
      o.strokeText(l, off.width / 2, y);
    });
    const pixels = o.getImageData(0, 0, off.width, off.height).data;

    const cw = Math.max(3.3, Math.min(4.6, size / 24));
    const ch = cw * 1.5;
    const cells = [];
    for (let y = 0; y + ch <= height; y += ch) {
      const line = clamp(Math.floor((y + ch / 2 - size * 0.2) / lineHeight), 0, lines.length - 1);
      for (let x = 0; x + cw <= off.width; x += cw) {
        let sum = 0;
        let count = 0;
        for (let py = Math.floor(y); py < y + ch; py++) {
          for (let px = Math.floor(x); px < x + cw; px++) {
            sum += pixels[(py * off.width + px) * 4 + 3] || 0;
            count++;
          }
        }
        const cover = sum / (count * 255);
        if (cover < 0.16) continue;
        const along = (x - (off.width - widths[line]) / 2) / widths[line];
        cells.push({
          x: x + cw / 2,
          y: top + y + ch / 2,
          glyph: cover > 0.66 ? "@" : cover > 0.45 ? "#" : cover > 0.3 ? "+" : ":",
          order: line + clamp(along),
        });
      }
    }
    return { cells, count: lines.length, size: ch * 1.14, bottom: top + height };
  }

  function writeOut(text, progress, alpha) {
    if (alpha <= 0 || progress <= 0) return;
    const front = progress * (text.count + 0.12);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    for (const cell of text.cells) {
      const a = clamp((front - cell.order) / 0.12);
      if (!a) continue;
      stamp(ctx, cell.glyph, a < 0.7 ? "#ffcf5c" : "#fff4da", cell.x, cell.y - (1 - a) * 3, text.size, a * alpha);
    }
  }

  const heartArt = [" @@   @@ ", "@@@@ @@@@", "@@@@@@@@@", " @@@@@@@ ", "   @@@   ", "    @    "];

  function drawText(time) {
    writeOut(intro, state.write, state.textAlpha);
    writeOut(outro, state.end, 1);

    // a small beating heart under the last line
    const a = clamp((state.end - 0.9) / 0.1);
    if (!a) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const beat = reduceMotion ? 1 : 1 + 0.14 * Math.pow(Math.max(0, Math.sin(time * 4.2)), 6);
    const size = 11 * beat;
    const cx = view.vw / 2;
    const cy = Math.min(outro.bottom + 34, view.vh - 44);
    glow("red", cx, cy, 58 * beat, 0.6 * a);
    heartArt.forEach((line, j) => {
      [...line].forEach((ch, i) => stamp(ctx, ch, "#ff5d68", cx + (i - 4) * size * 0.62, cy + (j - 2.5) * size, size, a));
    });
  }

  /* ---------- the closing: letters turn into stars, hearts, fireworks ---------- */

  let flyers = []; // characters leaving the letter
  let sparks = []; // hearts and fireworks
  let launches = []; // fireworks waiting for their moment
  let nextFirework = Infinity;

  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const palettes = [
    ["#fff6cf", "#ffcf5c", "gold"],
    ["#ffb3c1", "#ff5d68", "red"],
    ["#cfe0ff", "#6fb4ff", "blue"],
    ["#e8ddff", "#b9a8ff", "moon"],
  ];

  function scatter(chars) {
    if (reduceMotion) return;
    flyers = chars.map((c, i) => ({
      ...c,
      born: time + Math.random() * 0.9,
      tx: view.vw * (0.04 + Math.random() * 0.92),
      ty: view.vh * (0.03 + Math.random() * 0.6),
      swirl: (Math.random() - 0.5) * view.vw * 0.5,
      hold: 1.5 + Math.random() * 3,
      phase: i,
    }));
  }

  function burst(x, y, palette, count, speed, shape) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU;
      let vx;
      let vy;
      if (shape === "heart") {
        vx = (16 * Math.pow(Math.sin(angle), 3) * speed) / 16;
        vy = (-(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) * speed) / 16;
      } else {
        const force = speed * (0.45 + Math.random() * 0.55);
        const spread = angle + Math.random() * 0.2;
        vx = Math.cos(spread) * force;
        vy = Math.sin(spread) * force;
      }
      sparks.push({
        born: time,
        life: shape === "heart" ? 3 : 1.4 + Math.random() * 0.8,
        x,
        y,
        vx,
        vy,
        fall: shape === "heart" ? 12 : 46,
        glyph: shape === "heart" ? (i % 3 ? "*" : "♥") : i % 4 === 0 ? "*" : i % 2 ? "+" : "·",
        color: palette[i % 2],
      });
    }
  }

  function launch(at, x, y, palette, shape) {
    launches.push({ at: time + at, x: view.vw * x, y: view.vh * y, palette: palettes[palette], shape });
  }

  // hearts popping out of the one that was tapped
  function heartBurst(x, y) {
    if (reduceMotion) return;
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * TAU;
      const force = 120 + Math.random() * view.vw * 0.9;
      sparks.push({
        born: time,
        life: 1.6 + Math.random() * 1.2,
        x,
        y,
        vx: Math.cos(angle) * force,
        vy: Math.sin(angle) * force - 120,
        fall: 70,
        glyph: "♥",
        color: i % 3 ? "#ff5d68" : "#ff9bc2",
      });
    }
  }

  function fireworks() {
    if (reduceMotion) return;
    launch(0, 0.22, 0.2, 0);
    launch(0.45, 0.78, 0.15, 3);
    launch(0.9, 0.72, 0.36, 2);
    launch(1.3, 0.26, 0.34, 1);
    launch(2.1, 0.5, 0.25, 1, "heart");
    launch(3.4, 0.16, 0.14, 2);
    launch(3.7, 0.84, 0.26, 0);
    nextFirework = time + 6.5;
  }

  const RISE = 0.75;

  function drawCelebration() {
    if (time > nextFirework) {
      launch(0, 0.14 + Math.random() * 0.72, 0.08 + Math.random() * 0.26, Math.floor(Math.random() * 4), Math.random() > 0.75 ? "heart" : undefined);
      nextFirework = time + 1.8 + Math.random() * 2.4;
    }
    if (!flyers.length && !sparks.length && !launches.length) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const unit = Math.min(view.vw, view.vh);

    launches = launches.filter((l) => {
      const p = (time - l.at + RISE) / RISE;
      if (p >= 1) {
        const heart = l.shape === "heart";
        burst(l.x, l.y, l.palette, heart ? 72 : 54, unit * (heart ? 0.62 : 0.55), l.shape);
        return false;
      }
      if (p > 0) {
        const y = lerp(view.vh * 0.95, l.y, 1 - Math.pow(1 - p, 2));
        for (let i = 0; i < 8; i++) stamp(ctx, i ? "|" : "*", l.palette[i ? 1 : 0], l.x, y + i * 9, i ? 11 : 16, (1 - i / 8) * 0.9);
      }
      return true;
    });

    sparks = sparks.filter((k) => {
      const age = time - k.born;
      if (age >= k.life) return false;
      const drag = (1 - Math.exp(-2.4 * age)) / 2.4;
      const x = k.x + k.vx * drag;
      const y = k.y + k.vy * drag + (k.fall * age * age) / 2;
      const a = 1 - Math.pow(age / k.life, 2);
      const twinkle = age < k.life * 0.55 ? 1 : 0.55 + 0.45 * Math.sin(age * 26 + k.x + k.vx);
      stamp(ctx, k.glyph, k.color, x, y, k.glyph === "♥" ? 18 : 15, a * twinkle);
      return true;
    });

    flyers = flyers.filter((f) => {
      const age = time - f.born;
      const p = clamp(age / 2.4);
      const e = ease(p);
      const arc = Math.sin(Math.PI * p);
      const x = lerp(f.x, f.tx, e) + arc * f.swirl;
      const y = lerp(f.y, f.ty, e) - arc * 70;
      const over = age - 2.4 - f.hold;
      const a = over < 0 ? 1 : 1 - over / 2;
      if (a <= 0) return false;
      const star = p > 0.55;
      const twinkle = p < 1 ? 1 : 0.6 + 0.4 * Math.sin(age * 4 + f.phase);
      stamp(ctx, star ? (f.phase % 3 ? "*" : "+") : f.glyph, star ? (f.phase % 4 ? "#ffe39a" : "#ffffff") : "#fff4da", x, y, f.size * (star ? 1.15 : 1), a * twinkle);
      return true;
    });
  }

  /* ---------- camera, layout, frame ---------- */

  const full = { x: W / 2, y: H / 2, z: 1 };

  function between(from, to, t) {
    if (t <= 0) return { ...from };
    if (t >= 1) return { ...to };
    const z = Math.exp(lerp(Math.log(from.z), Math.log(to.z), t));
    const k = Math.abs(to.z - from.z) < 0.001 ? t : (1 / z - 1 / from.z) / (1 / to.z - 1 / from.z);
    return { z, x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) };
  }

  function camera(time) {
    const cam = state.focus > 0
      ? between(full, { x: W / 2, y: 700, z: 1.5 }, state.focus)
      : between(view.close, full, state.pull);
    if (!reduceMotion) {
      // a slow drift, so the frame never sits perfectly still
      cam.x += (Math.sin(time * 0.31) * 2.4) / cam.z;
      cam.y += (Math.cos(time * 0.23) * 3) / cam.z;
    }
    return cam;
  }

  function useWorld(cam, zoom = cam.z) {
    const k = view.s * zoom * view.dpr;
    ctx.setTransform(k, 0, 0, k, (view.vw / 2) * view.dpr - cam.x * k, (view.vh / 2) * view.dpr - cam.y * k);
  }

  function draw(time) {
    const cam = (view.cam = camera(time));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawStars(time);
    useWorld(cam);
    drawName(time);
    drawMoon(time);

    if (state.city > 0) {
      const rise = (1 - state.city) * 90;
      ctx.globalAlpha = state.city;
      ctx.drawImage(cityLayer, 0, rise, W, H);
      drawSnow(time);
      ctx.globalAlpha = state.city;
      ctx.fillStyle = wallPattern;
      ctx.fillRect(-1600, -1200, 1600, 3400);
      ctx.fillRect(W, -1200, 1600, 3400);
      ctx.fillRect(0, -1200, W, 1200);
      ctx.fillRect(0, H, W, 1200);
      ctx.drawImage(roomLayer, 0, 0, W, H);
      drawLife(time);
    }
    drawTreeAndGift(time);
    drawMeteors(time);

    if (state.focus > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = state.focus * 0.74;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    drawCelebration();
    drawText(time);
    ctx.globalAlpha = 1;
  }

  function layout() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const s = Math.min(vw / W, vh / H);
    const moonSize = Math.min(vw * 0.74, vh * 0.46);
    const z = Math.max(1.6, moonSize / (moon.r * 2 * s));
    const moonAtY = vh * (vw / vh > 0.9 ? 0.34 : 0.29);

    Object.assign(view, {
      vw, vh, dpr, s,
      close: { x: moon.x, y: moon.y + (vh / 2 - moonAtY) / (s * z), z },
      moonBottom: moonAtY + moonSize / 2,
    });
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    // match innerHeight exactly; 100vh is taller on phones with a browser toolbar
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;

    const scale = Math.min(3, s * dpr * 1.3);
    cityLayer = makeLayer(W, H, scale, paintCity);
    roomLayer = makeLayer(W, H, scale, paintRoom);
    wallPattern = ctx.createPattern(makeLayer(CW * 8, CH * 6, scale, paintWallTile), "repeat");
    wallPattern.setTransform(new DOMMatrix().scale(1 / scale));
    intro = handwrite(LINE, ["bugün ay", "çok güzel", "değil mi"]);
    outro = handwrite(END_LINE, ["en büyük", "tek manzaram", "sensin"]);

    const toScreen = (x, y) => [vw / 2 + (x - W / 2) * s, vh / 2 + (y - H / 2) * s];
    const [left, top] = toScreen(405, 640);
    placement = {
      heartTop: Math.min(intro.bottom + 4, vh - 92),
      gift: { left, top, width: 105 * s, height: 140 * s },
    };
    if (layoutListener) layoutListener(placement);
  }

  let time = 0;
  let previous = 0;

  function tick(now) {
    time += Math.min(0.05, (now - (previous || now)) / 1000);
    previous = now;
    draw(time);
    requestAnimationFrame(tick);
  }

  window.NightScene = {
    state,
    onLayout(listener) {
      layoutListener = listener;
      // cached fonts can let layout run before the later scripts have loaded
      if (placement) listener(placement);
    },
    shootingStar() {
      if (!reduceMotion) spawnMeteor(time);
    },
    shower(seconds) {
      showerUntil = time + seconds;
      nextMeteor = time;
    },
    scatter,
    heartBurst,
    fireworks,
    ready: Promise.all([
      document.fonts.load('600 80px "Caveat"', LINE + END_LINE),
      document.fonts.load('600 32px "IBM Plex Mono"', "aç@#·"),
    ]).catch(() => {}).then(() => {
      layout();
      let pending;
      window.addEventListener("resize", () => {
        clearTimeout(pending);
        pending = setTimeout(layout, 120);
      });
      requestAnimationFrame(tick);
    }),
  };
})();
