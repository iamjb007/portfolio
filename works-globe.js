/*
  Works globe: a draggable 3D sphere of project tiles (plain WebGL, no libraries).
  Tiles come from every <article data-work="..."> on the page, so to add a work you
  only add an article. If WebGL is missing, the normal project cards stay visible.
*/
(() => {
  const section = document.getElementById("projects");
  const stage = document.getElementById("works-globe");
  if (!section || !stage) {
    return;
  }

  const TILE_W = 0.44;
  const TILE_H = 0.33;
  const REST_DISTANCE = 3.2;
  const OPEN_DISTANCE = 1.95;
  const REST_PITCH = 0.1;
  const CARD_DEPTH = 0.9;
  const SPIN = 0.07;
  // latitude in degrees, tiles in that row, longitude offset as a share of one step
  const ROWS = [[77, 4, 0], [52, 7, 0.5], [26, 10, 0], [0, 11, 0.5], [-26, 10, 0.25], [-52, 7, 0], [-77, 4, 0.5]];

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (selector) => stage.querySelector(selector);

  /* ---------- the works, read from the page ---------- */

  const KIND_LABEL = { project: "Project", research: "Research", publication: "Publication" };

  const works = [...document.querySelectorAll("[data-work]")].map((article) => {
    const kind = article.dataset.work;
    const link = article.querySelector("a[href]");
    const tag = article.querySelector(".card-footer span, .timeline-year");
    const title = article.querySelector("h3").textContent.trim();
    const home = article.closest("section").id;
    return {
      kind,
      title,
      shortTitle: title,
      text: article.querySelector("p:not(.timeline-year)").textContent.trim(),
      label: tag ? `${KIND_LABEL[kind]} · ${tag.textContent.trim()}` : KIND_LABEL[kind],
      href: link ? link.href : `#${home}`,
      linkText: link ? link.textContent.trim() : "Read more",
      external: Boolean(link),
      art: article.dataset.art,
      cover: article.dataset.cover
    };
  });

  const canvas = $("canvas");
  const gl = works.length && canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) {
    return;
  }
  section.classList.add("globe-on");
  stage.hidden = false;

  /* ---------- tile positions ---------- */

  const tiles = [];
  ROWS.forEach(([latDeg, count, offset]) => {
    const lat = latDeg * Math.PI / 180;
    for (let i = 0; i < count; i += 1) {
      const lon = ((i + offset) / count) * Math.PI * 2;
      const [sa, ca, so, co] = [Math.sin(lat), Math.cos(lat), Math.sin(lon), Math.cos(lon)];
      tiles.push({
        lat,
        lon,
        normal: [so * ca, sa, co * ca],
        east: [co, 0, -so],
        north: [-so * sa, ca, -co * sa],
        open: 0,
        openSpeed: 0,
        lift: 0,
        dim: 0,
        delay: Math.random() * 0.45
      });
    }
  });

  // Give each tile a work so that copies of the same work sit as far apart as possible
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const used = works.map(() => 0);
  [...tiles].sort((a, b) => Math.abs(a.lat) - Math.abs(b.lat)).forEach((tile) => {
    let best = 0;
    let bestScore = -Infinity;
    works.forEach((_, w) => {
      const gaps = tiles.filter((t) => t.work === w).map((t) => Math.acos(Math.min(1, dot3(t.normal, tile.normal))));
      const score = Math.min(3, ...gaps) - used[w] * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = w;
      }
    });
    tile.work = best;
    used[best] += 1;
  });

  /* ---------- WebGL ---------- */

  const VERTEX = `#version 300 es
    in vec2 aUv;
    uniform vec3 uN, uE, uT;
    uniform vec2 uCard;
    uniform vec4 uView;   // focal/aspect, focal, camera distance, vertical shift
    uniform float uRadius, uOpen, uGrow;
    out vec2 vP;
    void main() {
      vec2 p = (aUv - 0.5) * uGrow;
      vP = p * vec2(1.0, 0.75);
      vec3 s = normalize(uN + uE * p.x * ${TILE_W} + uT * p.y * ${TILE_H}) * uRadius;
      vec3 onGlobe = vec3(s.xy, uView.z - s.z);
      vec3 asCard = vec3(p * uCard, ${CARD_DEPTH});
      vec3 v = mix(onGlobe, asCard, uOpen);
      gl_Position = vec4(v.x * uView.x, v.y * uView.y + uView.w * v.z, 0.0, v.z);
    }`;

  const FRAGMENT = `#version 300 es
    precision highp float;
    in vec2 vP;
    uniform sampler2D uTex;
    uniform float uAlpha, uShade, uDim, uShadow, uCorner;
    out vec4 color;
    float rounded(vec2 p, vec2 half_, float r) {
      vec2 q = abs(p) - half_ + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }
    void main() {
      float d = rounded(vP, vec2(0.5, 0.375), uCorner);
      if (uShadow > 0.0) {
        float a = uShadow * pow(1.0 - smoothstep(-0.04, 0.16, d), 1.6);
        color = vec4(vec3(0.006, 0.01, 0.03) * a, a);
        return;
      }
      float edge = fwidth(d);
      float mask = clamp(-d / edge, 0.0, 1.0) * uAlpha;
      vec4 back = vec4(0.52, 0.60, 0.92, 1.0) * 0.17;
      if (!gl_FrontFacing) {
        color = back * mask;
        return;
      }
      vec3 image = texture(uTex, vec2(vP.x + 0.5, 0.5 - vP.y / 0.75)).rgb * uShade;
      color = mix(vec4(image, 1.0), vec4(image * 0.16, 0.2), uDim) * mask;
    }`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  const u = {};
  let indexCount = 0;
  let textures = [];

  function setupGl() {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(program, 0, "aUv");
    gl.linkProgram(program);
    gl.useProgram(program);
    ["uN", "uE", "uT", "uCard", "uView", "uRadius", "uOpen", "uGrow", "uAlpha", "uShade", "uDim", "uShadow", "uCorner"]
      .forEach((name) => { u[name] = gl.getUniformLocation(program, name); });

    // One tile is a small grid, so that it can bend with the sphere
    const [cols, rows] = [10, 8];
    const points = [];
    const index = [];
    for (let y = 0; y <= rows; y += 1) {
      for (let x = 0; x <= cols; x += 1) {
        points.push(x / cols, y / rows);
        if (x < cols && y < rows) {
          const a = y * (cols + 1) + x;
          index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
        }
      }
    }
    indexCount = index.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  function upload(texture, image) {
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) {
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
  }

  function loadTextures() {
    const width = window.innerWidth < 768 ? 896 : 1280;
    textures = works.map((work) => {
      const texture = gl.createTexture();
      upload(texture, window.paintWorkCover(work, width, (image) => upload(texture, image)));
      return texture;
    });
  }

  /* ---------- state ---------- */

  const view = { yaw: 0.35, pitch: REST_PITCH, distance: REST_DISTANCE, shift: 0 };
  const speed = { yaw: 0, pitch: 0, distance: 0, shift: 0 };
  const size = { w: 1, h: 1, focal: 1, cardW: 1, cardH: 1, restShift: 0, openShift: 0, cardTop: 0, cardLeft: 0 };
  let openTile = null;
  let openedAt = 0;
  let target = null;
  let hover = null;
  let filter = null;
  let drag = null;
  let fling = 0;
  let idle = 0;
  let introStart = null;
  let running = false;
  let ready = false;
  let last = 0;
  let clock = 0;

  // Critically damped spring: starts gently, settles without a bounce
  function settle(value, goal, velocity, time, dt) {
    if (reduced) {
      return [goal, 0];
    }
    const omega = 2 / time;
    const x = omega * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = value - goal;
    const temp = (velocity + omega * change) * dt;
    return [goal + (change + temp) * decay, (velocity - omega * temp) * decay];
  }

  function ease(key, goal, time, dt) {
    [view[key], speed[key]] = settle(view[key], goal, speed[key], time, dt);
  }

  function rotate(v) {
    const [sy, cy, sp, cp] = [Math.sin(view.yaw), Math.cos(view.yaw), Math.sin(view.pitch), Math.cos(view.pitch)];
    const x = v[0] * cy + v[2] * sy;
    const z = v[2] * cy - v[0] * sy;
    return [x, v[1] * cp - z * sp, v[1] * sp + z * cp];
  }

  /* ---------- dock, counter and labels ---------- */

  const dock = $(".works-dock");
  const toggle = $(".works-toggle");
  const filters = $(".works-filters");
  const detail = $(".works-detail");
  const chipLabel = $(".works-chip");
  const hint = $(".works-hint");
  const count = $(".works-count b");
  const titleEl = detail.querySelector("h3");
  const textEl = detail.querySelector("p");
  const linkEl = detail.querySelector("a");
  const restHint = hint.textContent;
  const pad = (n) => String(n).padStart(2, "0");

  $(".works-count span").textContent = pad(works.length);
  filters.querySelectorAll("button").forEach((button) => {
    const total = works.filter((work) => work.kind === button.dataset.filter).length;
    button.querySelector("sup").textContent = total;
    button.hidden = total === 0;
  });

  function layout() {
    const rect = stage.getBoundingClientRect();
    size.w = rect.width;
    size.h = rect.height;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size.w * ratio);
    canvas.height = Math.round(size.h * ratio);

    const pane = openTile ? detail : filters;
    dock.style.width = `${pane.offsetWidth + 64}px`;
    dock.style.height = `${Math.max(64, pane.offsetHeight)}px`;

    const wide = size.w > 960;
    const gap = wide ? 28 : 16;
    const restDock = 64 + 28;
    const restSpace = size.h - restDock;
    const radius = Math.min(restSpace * 0.47, size.w * (wide ? 0.3 : 0.45));
    const spread = Math.tan(Math.asin(1 / REST_DISTANCE));
    size.focal = radius / (spread * size.h / 2);
    size.restShift = 1 - (restSpace / 2 + 6) / (size.h / 2);

    const openSpace = size.h - Math.max(64, detail.offsetHeight) - 28 - gap;
    size.cardH = Math.min(openSpace - gap, (size.w - gap * 2) * 0.75, size.w * 0.62 * (wide ? 0.75 : 2));
    size.cardW = size.cardH / 0.75;
    size.cardTop = gap + (openSpace - gap - size.cardH) / 2;
    size.cardLeft = (size.w - size.cardW) / 2;
    size.openShift = 1 - (size.cardTop + size.cardH / 2) / (size.h / 2);
    chipLabel.style.left = `${size.cardLeft + 14}px`;
    chipLabel.style.top = `${size.cardTop + 14}px`;
  }

  function nearestTile(match) {
    let best = null;
    let bestZ = -Infinity;
    tiles.forEach((tile) => {
      const z = rotate(tile.normal)[2];
      if (match(tile) && z > bestZ) {
        best = tile;
        bestZ = z;
      }
    });
    return best;
  }

  function aim(tile) {
    const turn = Math.PI * 2;
    let yaw = -tile.lon;
    yaw += Math.round((view.yaw - yaw) / turn) * turn;
    target = { yaw, pitch: tile.lat };
    fling = 0;
  }

  function open(tile) {
    const work = works[tile.work];
    openTile = tile;
    openedAt = clock;
    aim(tile);
    titleEl.textContent = work.title;
    textEl.textContent = work.text;
    linkEl.textContent = `${work.linkText} ${work.external ? "↗" : "↓"}`;
    linkEl.href = work.href;
    if (work.external) {
      linkEl.target = "_blank";
      linkEl.rel = "noreferrer";
    } else {
      linkEl.removeAttribute("target");
    }
    chipLabel.textContent = work.label;
    count.textContent = pad(tile.work + 1);
    stage.classList.add("is-open");
    section.classList.add("work-open");
    toggle.setAttribute("aria-label", "Close this work");
    detail.inert = false;
    filters.inert = true;
    setHover(null);
    layout();
    // On small screens, make sure the whole card is on screen
    stage.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }

  function close() {
    if (!openTile) {
      return;
    }
    openTile = null;
    target = null;
    idle = 0;
    count.textContent = "00";
    stage.classList.remove("is-open");
    section.classList.remove("work-open");
    toggle.setAttribute("aria-label", "Open a work");
    if (detail.contains(document.activeElement)) {
      toggle.focus({ preventScroll: true });
    }
    detail.inert = true;
    filters.inert = false;
    layout();
  }

  function step(direction) {
    const list = works.map((_, i) => i).filter((i) => !filter || works[i].kind === filter);
    const at = openTile ? list.indexOf(openTile.work) : -1;
    const next = list[(at + direction + list.length) % list.length];
    open(nearestTile((tile) => tile.work === next && tile !== openTile) || openTile);
  }

  function openFront() {
    open(nearestTile((tile) => !filter || works[tile.work].kind === filter));
  }

  function setHover(tile) {
    if (hover === tile) {
      return;
    }
    hover = tile;
    hint.textContent = tile ? works[tile.work].title : restHint;
    canvas.style.cursor = tile ? "pointer" : "";
  }

  /* ---------- pointer and keyboard ---------- */

  // Which tile is under the pointer: cast a ray at the sphere, undo the rotation, compare
  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    if (openTile && px > size.cardLeft && px < size.cardLeft + size.cardW && py > size.cardTop && py < size.cardTop + size.cardH) {
      return openTile;
    }
    const x = (px / size.w * 2 - 1) * (size.w / size.h) / size.focal;
    const y = (1 - py / size.h * 2 - view.shift) / size.focal;
    const a = x * x + y * y + 1;
    const disc = view.distance * view.distance - a * (view.distance * view.distance - 1);
    if (disc < 0) {
      return null;
    }
    const t = (view.distance - Math.sqrt(disc)) / a;
    const hit = [x * t, y * t, view.distance - t];
    return tiles.find((tile) => {
      const facing = dot3(hit, rotate(tile.normal));
      return facing > 0.5
        && Math.abs(dot3(hit, rotate(tile.east)) / facing) < TILE_W / 2
        && Math.abs(dot3(hit, rotate(tile.north)) / facing) < TILE_H / 2;
    }) || null;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, startX: event.clientX, moved: false, time: event.timeStamp };
    fling = 0;
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!drag) {
      if (event.pointerType === "mouse") {
        const tile = pick(event);
        setHover(tile === openTile ? null : tile);
      }
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) {
      return;
    }
    if (!drag.moved) {
      drag.moved = true;
      setHover(null);
      stage.classList.add("is-dragging");
    }
    if (!openTile) {
      const perPixel = 2.2 / (size.focal * size.h / 2);
      target = null;
      view.yaw += dx * perPixel;
      view.pitch = Math.max(-1.15, Math.min(1.15, view.pitch + dy * perPixel));
      const elapsed = Math.max(8, event.timeStamp - drag.time) / 1000;
      fling = fling * 0.6 + (dx * perPixel / elapsed) * 0.4;
      idle = 0;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.time = event.timeStamp;
  });

  canvas.addEventListener("pointerup", (event) => {
    if (!drag) {
      return;
    }
    const { moved, startX, time } = drag;
    drag = null;
    stage.classList.remove("is-dragging");
    if (moved) {
      if (openTile && Math.abs(event.clientX - startX) > 50) {
        step(event.clientX < startX ? 1 : -1);
      }
      if (event.timeStamp - time > 80 || reduced) {
        fling = 0;
      }
      fling = Math.max(-5, Math.min(5, fling));
      return;
    }
    const tile = pick(event);
    if (!tile) {
      close();
    } else if (tile !== openTile) {
      open(tile);
    }
  });

  canvas.addEventListener("pointercancel", () => {
    drag = null;
    stage.classList.remove("is-dragging");
  });
  canvas.addEventListener("pointerleave", () => setHover(null));

  toggle.addEventListener("click", () => (openTile ? close() : openFront()));
  $(".works-prev").addEventListener("click", () => step(-1));
  $(".works-next").addEventListener("click", () => step(1));
  linkEl.addEventListener("click", () => {
    if (linkEl.getAttribute("href").startsWith("#")) {
      close();
    }
  });

  filters.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) {
      return;
    }
    filter = filter === button.dataset.filter ? null : button.dataset.filter;
    filters.querySelectorAll("button").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.filter === filter));
    });
    if (filter) {
      aim(nearestTile((tile) => works[tile.work].kind === filter && Math.abs(tile.lat) < 0.6));
      idle = 0;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      close();
    } else if (openTile && stage.contains(document.activeElement) && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    }
  });

  /* ---------- animation ---------- */

  const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-9 * x));

  function update(dt) {
    if (target) {
      ease("yaw", target.yaw, 0.42, dt);
      ease("pitch", target.pitch, 0.42, dt);
      idle += dt;
      if (!openTile && idle > 1.6) {
        target = null;
      }
    } else if (!drag) {
      idle += dt;
      speed.yaw = 0;
      fling *= Math.exp(-dt * 2.6);
      const cruise = reduced ? 0 : SPIN * Math.min(1, idle / 1.5) * (hover ? 0.15 : 1);
      view.yaw += (fling + cruise) * dt;
      ease("pitch", idle > 1.2 ? REST_PITCH : view.pitch, 1.6, dt);
    }
    ease("distance", openTile ? OPEN_DISTANCE : REST_DISTANCE, 0.55, dt);
    ease("shift", openTile ? size.openShift : size.restShift, 0.5, dt);

    const rise = reduced ? 1 : 1 - Math.exp(-dt * 10);
    tiles.forEach((tile) => {
      // Let the globe turn towards the tile first, then bring the card forward
      const goal = tile === openTile && (reduced || clock - openedAt > 0.22) ? 1 : 0;
      [tile.open, tile.openSpeed] = settle(tile.open, goal, tile.openSpeed, goal ? 0.42 : 0.34, dt);
      tile.lift += ((tile === hover ? 1 : 0) - tile.lift) * rise;
      tile.dim += ((filter && works[tile.work].kind !== filter ? 1 : 0) - tile.dim) * rise;
    });
  }

  function draw() {
    const intro = reduced ? 9 : clock - introStart;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(u.uView, size.focal * size.h / size.w, size.focal, view.distance, view.shift);
    const toWorld = (2 / size.h) * CARD_DEPTH / size.focal;
    gl.uniform2f(u.uCard, size.cardW * toWorld, size.cardH * toWorld);

    tiles.forEach((tile) => { tile.n = rotate(tile.normal); });
    const order = [...tiles].sort((a, b) => a.open - b.open > 0.002 ? 1 : b.open - a.open > 0.002 ? -1 : a.n[2] - b.n[2]);

    order.forEach((tile) => {
      const grown = outExpo(Math.max(0, intro - tile.delay) / 1.5);
      if (grown <= 0) {
        return;
      }
      const facing = tile.n[2];
      gl.uniform3fv(u.uN, tile.n);
      gl.uniform3fv(u.uE, rotate(tile.east));
      gl.uniform3fv(u.uT, rotate(tile.north));
      gl.uniform1f(u.uRadius, Math.max(0.02, grown) * (1 + tile.lift * 0.045));
      gl.uniform1f(u.uOpen, tile.open);
      gl.uniform1f(u.uCorner, 0.055 - tile.open * 0.027);
      if (tile.open > 0.01) {
        gl.uniform1f(u.uShadow, 0.6 * tile.open);
        gl.uniform1f(u.uGrow, 1.4);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      }
      gl.uniform1f(u.uShadow, 0);
      gl.uniform1f(u.uGrow, 1);
      gl.uniform1f(u.uAlpha, Math.min(1, grown * 1.1));
      const light = 0.5 + 0.5 * Math.min(1, Math.max(0, facing) / 0.75);
      const behind = openTile && tile !== openTile ? 1 - 0.22 * openTile.open : 1;
      gl.uniform1f(u.uShade, Math.max(tile.open, light * behind + tile.lift * 0.08));
      gl.uniform1f(u.uDim, tile.dim * (1 - tile.open));
      gl.bindTexture(gl.TEXTURE_2D, textures[tile.work]);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    });
  }

  function frame(now) {
    if (!running) {
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;
    update(dt);
    draw();
    window.requestAnimationFrame(frame);
  }

  function setRunning(on) {
    if (on && ready && !running) {
      running = true;
      last = performance.now();
      if (introStart === null) {
        introStart = clock;
        view.yaw -= reduced ? 0 : 0.9;
        fling = reduced ? 0 : 2.3;
        view.shift = size.restShift;
        stage.classList.add("is-live");
      }
      window.requestAnimationFrame(frame);
    } else if (!on) {
      running = false;
    }
  }

  /* ---------- start ---------- */

  let onScreen = false;
  detail.inert = true;
  layout();
  new ResizeObserver(layout).observe(stage);

  // Paint the covers a little before the section is reached, once the fonts are in
  const preload = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) {
      return;
    }
    preload.disconnect();
    const fonts = document.fonts ? document.fonts.load("800 48px Montserrat").catch(() => {}) : null;
    const patience = new Promise((resolve) => { window.setTimeout(resolve, 1500); });
    Promise.race([fonts, patience]).then(() => {
      setupGl();
      loadTextures();
      layout();
      ready = true;
      setRunning(onScreen);
    });
  }, { rootMargin: "900px" });
  preload.observe(stage);

  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    setRunning(onScreen);
  }, { threshold: 0.12 }).observe(stage);

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    ready = false;
    setRunning(false);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    setupGl();
    loadTextures();
    ready = true;
    setRunning(onScreen);
  });
})();
