// The same particles travel between the six forms.
(() => {
  const canvas = document.querySelector("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false });
  function fallback() {
    const poster = (index) => {
      canvas.style.backgroundImage = "url(assets/" + figures[index].poster + ".webp)";
      canvas.setAttribute("aria-label", figures[index].figure + " particle sculpture");
    };
    poster(active);
    canvas.addEventListener("chapter", (e) => poster(e.detail));
    canvas.style.cursor = "default";
    canvas.tabIndex = -1;

    document.querySelector("#play").hidden = true;
    document.querySelector(".hint").hidden = true;
  }
  if (!gl) return fallback();
  canvas.addEventListener("webglcontextlost", () => {
    visible = false;
    fallback();
  });
  const vertex = `
    attribute vec3 start, end, traits;
    uniform vec2 angle;
    uniform vec3 contact;
    uniform float px, time, transition, force, roll;
    varying vec4 color;
    mat2 rot(float t) {
      return mat2(cos(t),sin(t),-sin(t),cos(t));
    }
    void main() {
      float t = smoothstep(0.,1.,transition*1.35 - .35*traits.z);
      vec3 p = mix(start,end,t);
      p *= 1. + sin(t*3.14159)*.35*traits.y;
      p.xz = rot(angle.x)*p.xz;
      p.yz = rot(angle.y)*p.yz;
      p.xy = rot(roll)*p.xy;
      float z = p.z;
      float depth = smoothstep(-3.,3.,z);
      vec3 delta = p-contact;
      float halo = exp(-dot(delta,delta)*1.8)*force;
      // The brush twists and pulls just the surface under the ray.
      p.xy = contact.xy + rot(halo*.95)*delta.xy*(1.+.42*halo);
      p.z += 1.05*halo;
      z=p.z;
      depth=smoothstep(-3.,3.,z);
      vec2 uv = p.xy * .215 * (1. + .042*z);
      gl_Position = vec4(uv,0.,1.);
      float spark = pow(traits.x,7.);
      float glint = pow(.5+.5*cos(traits.z*37.-time*1.8),12.);
      float light = clamp(.33 + .23*z + .095*p.y + .27*halo + .12*glint,0.,1.);
      vec3 ink = mix(vec3(.85,.105,.024),vec3(1.,.34,.075),light);
      ink = mix(ink,vec3(1.,.95,.85),pow(light,3.)*.86 + .21*spark);
      float intensity = (.22 + .96*depth + glint*.26 + halo*.34) * (.32 + traits.x*.68);
      if(traits.y>.95) intensity *= .54;
      color = vec4(ink*intensity, intensity);
      gl_PointSize = max(1.,px*(1.+.87*depth + 1.56*spark + glint*.45));
    }`;
  const fragment = `
    precision mediump float;
    varying vec4 color;
    void main() {
      vec2 q = gl_PointCoord-.5;
      float a = 1.-smoothstep(.015,.25,dot(q,q));
      gl_FragColor = color*a;
    }`;
  const program = gl.createProgram();
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  compile(gl.VERTEX_SHADER, vertex);
  compile(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback();
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(
    ["angle", "contact", "px", "time", "transition", "force", "roll"].map((k) => [k, uniform(k)]),
  );
  const { sin, cos, PI, hypot } = Math;
  const tau = 2 * PI;
  const rows = 560,
    cols = 104,
    count = rows * cols;
  const shapes = figures.map(() => new Float32Array(count * 3));
  const traits = new Float32Array(count * 3);
  let seed = 121;
  function rand() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Network vertices and the pairs of vertices connected by each link.
  const nodes = [
    [0, 0, 0.5],
    [-2.65, 1.4, -0.5],
    [-0.65, 3, 0.2],
    [2.25, 2, 1.1],
    [3, -0.5, -0.4],
    [0.9, -2.75, 0.4],
    [-1.85, -2.3, -1],
    [-3.1, -0.7, 1.2],
    [1.2, 0.6, -2.4],
    [-1, -1, 2.4],
  ];
  const edges = [
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 1],
    [0, 1],
    [0, 3],
    [0, 4],
    [0, 5],
    [0, 6],
    [0, 7],
    [2, 8],
    [4, 8],
    [6, 8],
    [3, 9],
    [7, 9],
    [5, 9],
    [0, 9],
  ];
  function point(shape, k, x, y, z, air) {
    const spread = air * 0.72 + 0.012;
    shapes[shape][k] = x + (rand() - 0.5) * spread;
    shapes[shape][k + 1] = y + (rand() - 0.5) * spread;
    shapes[shape][k + 2] = z + (rand() - 0.5) * spread;
  }
  const tiles = [
    [-1.53, 1.58, 2.52, 2.16],
    [1.53, 1.58, 2.52, 2.16],
    [-2, -1.34, 1.5, 2.63],
    [0, -1.34, 1.5, 2.63],
    [2, -1.34, 1.5, 2.63],
  ];
  // Sweep a variable-radius tube along the knot, perpendicular to its tangent.
  for (let i = 0; i < rows; i++) {
    const t = (tau * i) / rows;
    const x = sin(t) + 2 * sin(2 * t),
      y = cos(t) - 2 * cos(2 * t),
      z = -1.32 * sin(3 * t);
    const dx = cos(t) + 4 * cos(2 * t),
      dy = -sin(t) + 4 * sin(2 * t),
      dz = -3.96 * cos(3 * t);
    const l = hypot(dx, dy),
      m = hypot(l, dz);
    for (let j = 0; j < cols; j++) {
      const k = (i * cols + j) * 3;
      const v = (tau * j) / cols;
      const grain = rand(),
        noise = rand();
      const air = noise > 0.95 ? rand() ** 3 * 1.6 : 0;
      const r = 0.885 + 0.034 * cos(6 * v + 3 * t) + (rand() - 0.5) * 0.032 + air;
      const a = r * cos(v + t * 2),
        b = r * sin(v + t * 2);
      const jitter = () => (rand() - 0.5) * (0.022 + air);
      shapes[0][k] = x + (a * dy) / l + (b * dx * dz) / l / m + jitter();
      shapes[0][k + 1] = y - (a * dx) / l + (b * dy * dz) / l / m + jitter();
      shapes[0][k + 2] = z - (b * l) / m + jitter();
      // DevOps: an unbroken release loop, with an overpass at the center.
      const ax = 3 * cos(t),
        ay = 3.35 * cos(2 * t),
        az = 1.1 * sin(t);
      const len = hypot(ax, ay),
        mag = hypot(len, az);
      const thick = 0.55 + 0.09 * cos(5 * v - 6 * t);
      const nx = thick * cos(v + 2 * t),
        ny = thick * sin(v + 2 * t);
      point(
        1,
        k,
        3 * sin(t) + (nx * ay) / len + (ny * ax * az) / len / mag,
        1.675 * sin(2 * t) - (nx * ax) / len + (ny * ay * az) / len / mag,
        -1.1 * cos(t) - (ny * len) / mag,
        air,
      );

      // Web design: three floating planes with a header, columns and type lines.
      const layer = i % 3,
        u = Math.floor(i / 3) / 186,
        w = j / (cols - 1);
      const edge = w < 0.02 || w > 0.98 || u < 0.01 || u > 0.99;
      let sx = u,
        sz = w;
      if (!edge && layer === 2) {
        if (w < 0.18) sz = 0.09 + 0.045 * w;
        else if (u < 0.36) {
          sx = 0.06 + u * 0.75;
          sz = 0.21 + w * 0.68;
        } else {
          sz = 0.21 + Math.floor(w * 9) * 0.081 + 0.018 * rand();
          sx = 0.4 + (u - 0.36) * 0.84;
        }
      }
      const xx = (sx - 0.5) * 5.35,
        zz = (sz - 0.5) * 3.65;
      point(
        2,
        k,
        xx * 0.91 + zz * 0.414,
        (layer - 1) * 1.72 + 0.61 * (zz * 0.91 - xx * 0.414),
        0.79 * (zz * 0.91 - xx * 0.414) - (layer - 1) * 0.66,
        air,
      );

      // Frontend: components of different sizes sharing a layout grid.

      const tile = i % 5,
        [cx, cy, width, height] = tiles[tile];
      const face = j % 6,
        fx = rand() - 0.5,
        fy = rand() - 0.5;
      const side = (face % 2) - 0.5;
      point(
        3,
        k,
        cx + width * (face < 2 ? side : fx),
        cy + height * (face >= 2 && face < 4 ? side : fy),
        1.05 * (face >= 4 ? side : face < 2 ? fx : fy) + 0.28 * sin(tile * 4),
        air,
      );

      // APIs & data: three cylindrical storage tiers with separate rims.
      const ring = j % 3;
      const h = Math.floor(j / 3) / 34 - 0.5;
      const radius = j < 65 ? 2.44 : 2.44 * Math.sqrt(rand());
      const level = (ring - 1) * 1.78 + (j < 65 ? h * 2.0 + 0.61 : 0.61);
      point(
        4,
        k,
        radius * cos(t),
        level * 0.91 + 0.45 * radius * sin(t),
        radius * sin(t) * 0.91 - level * 0.45,
        air,
      );

      // Infrastructure: spherical nodes joined by straight bundles of links.
      if (j < 68) {
        const id = i % nodes.length,
          [cx, cy, cz] = nodes[id];
        const radius = id === 0 ? 0.81 : 0.38 + (0.18 * (id % 3)) / 2;
        const lat = Math.acos(2 * rand() - 1),
          lon = tau * rand();
        point(
          5,
          k,
          cx + radius * cos(lon) * sin(lat),
          cy + radius * sin(lon) * sin(lat),
          cz + radius * cos(lat),
          air,
        );
      } else {
        const [left, right] = edges[i % edges.length],
          a = nodes[left],
          b = nodes[right],
          p = rand();
        const spread = () => 0.076 * (rand() - 0.5);
        point(
          5,
          k,
          a[0] + (b[0] - a[0]) * p + spread(),
          a[1] + (b[1] - a[1]) * p + spread(),
          a[2] + (b[2] - a[2]) * p + spread(),
          air,
        );
      }
      traits.set([grain, noise, i / rows], k);
    }
  }
  function bind(key, data) {
    const slot = gl.getAttribLocation(program, key);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
    return gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  }
  const from = bind("start", shapes[0]),
    to = bind("end", shapes[0]);
  bind("traits", traits);
  let source = shapes[0];
  const tilt = [0.36, 0.1, 0, -0.08, -0.06, 0.12];
  let base = tilt[0],
    hoverX = 0,
    hoverY = 0,
    hit = null;
  // Match the shader's camera transform and perspective. Sample the frontmost
  // patch beneath a narrow picking cone, skipping stray dust particles.
  function pick(angleX, angleY, roll) {
    const ca = cos(angleX),
      sa = sin(angleX),
      cb = cos(angleY),
      sb = sin(angleY),
      cr = cos(roll),
      sr = sin(roll);
    const data = shapes[index];
    let best = -Infinity,
      found = null;
    for (let k = 0; k < data.length; k += 21) {
      if (traits[k + 1] > 0.95) continue;
      const x = ca * data[k] - sa * data[k + 2],
        z = sa * data[k] + ca * data[k + 2];
      const y = cb * data[k + 1] - sb * z,
        depth = sb * data[k + 1] + cb * z;
      const scale = 0.215 * (1 + 0.042 * depth);
      const dx = (cr * x - sr * y) * scale - mx,
        dy = (sr * x + cr * y) * scale - my;
      const distance = dx * dx + dy * dy;
      const score = depth - 240 * distance;
      if (distance < 0.0064 && score > best) {
        best = score;
        found = [mx / scale, my / scale, depth];
      }
    }
    return found;
  }
  let index = 0,
    elapsed = 0,
    blend = 1,
    last = 0,
    frame = 0,
    visible = true;
  let yaw = 0,
    pitch = 0,
    grip = null,
    mx = 0,
    my = 0,
    force = 0,
    target = 0;
  let paused = motion.matches;
  const play = document.querySelector("#play");
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    const dt = Math.min(0.054, (now - last) / 1000);
    last = now;
    if (!paused && !grip) elapsed += dt;
    blend = paused ? 1 : Math.min(1, blend + dt * 1.65);
    const rate = Math.min(1, dt * 9);
    hoverX += (mx * target - hoverX) * rate;
    hoverY += (my * target - hoverY) * rate;
    const drift = index === 0 ? 1 : 0.53;
    const angleX = yaw - 0.24 + drift * 0.32 * sin(elapsed * 0.42) - hoverX * 0.32;
    const angleY = pitch + (index === 0 ? 0.22 : 0.11) + drift * 0.21 * sin(elapsed * 0.57) - hoverY * 0.3;
    base = paused ? tilt[index] : base + (tilt[index] - base) * rate;
    const roll = base + drift * 0.12 * sin(elapsed * 0.35);
    const patch = target && blend === 1 ? pick(angleX, angleY, roll) : null;
    if (patch) {
      if (!hit || force < 0.04 || Math.abs(hit[2] - patch[2]) > 1.3) {
        hit = patch;
        force = 0;
      } else for (let j = 0; j < 3; j++) hit[j] += (patch[j] - hit[j]) * Math.min(1, dt * 18);
    }
    force += ((patch ? 1 : 0) - force) * rate;
    gl.uniform2f(u.angle, angleX, angleY);
    gl.uniform1f(u.roll, roll);
    gl.uniform3fv(u.contact, hit || [0, 0, 0]);
    gl.uniform1f(u.force, force);
    gl.uniform1f(u.time, elapsed);
    gl.uniform1f(u.transition, blend);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
    if (!paused || blend < 1 || (!target && force > 0.002)) wake();
  }
  new ResizeObserver(() => {
    const size = Math.min(1850, Math.round(canvas.clientWidth * Math.max(1.6, devicePixelRatio)));
    canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.uniform1f(u.px, size / 690);
    wake();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(canvas);
  document.addEventListener("visibilitychange", wake);
  function change(next) {
    if (next === index) return;
    // On rapid clicks, resume from the current positions instead of snapping.
    if (blend === 1) source = shapes[index];
    else {
      const current = new Float32Array(count * 3);
      for (let i = 0; i < current.length; i += 3) {
        const s = Math.max(0, Math.min(1, blend * 1.35 - 0.35 * traits[i + 2]));
        const t = s * s * (3 - 2 * s);
        const scale = 1 + Math.sin(t * PI) * 0.35 * traits[i + 1];
        for (let j = i; j < i + 3; j++) current[j] = (source[j] * (1 - t) + shapes[index][j] * t) * scale;
      }
      source = current;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, from);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, source);
    index = next;
    // Restore the intended viewing angle when a new chapter comes into view.
    if (!grip) yaw = pitch = 0;
    force = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, to);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shapes[index]);
    blend = 0;
    wake();
  }
  canvas.addEventListener("chapter", (e) => change(e.detail));
  change(active);
  function setPaused(value) {
    paused = value;
    if (paused) target = force = hoverX = hoverY = 0;
    play.classList.toggle("paused", paused);
    play.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
    wake();
  }
  setPaused(paused);
  play.onclick = () => setPaused(!paused);
  motion.addEventListener("change", () => setPaused(motion.matches));
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    grip = { x: e.clientX, y: e.clientY, yaw, pitch };
    target = 0;
  };
  canvas.onpointermove = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (grip) {
      yaw = grip.yaw + ((e.clientX - grip.x) * 6) / rect.width;
      pitch = grip.pitch + ((grip.y - e.clientY) * 6) / rect.height;
    } else if (!motion.matches && !paused) {
      mx = ((e.clientX - rect.left) * 2) / rect.width - 1;
      my = 1 - ((e.clientY - rect.top) * 2) / rect.height;
      target = 1;
    }
    wake();
  };
  canvas.onlostpointercapture = () => {
    grip = null;
    wake();
  };
  canvas.onpointerleave = () => {
    target = 0;
    wake();
  };
  canvas.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    yaw += (e.key === "ArrowRight") * 0.15 - (e.key === "ArrowLeft") * 0.15;
    pitch += (e.key === "ArrowUp") * 0.15 - (e.key === "ArrowDown") * 0.15;
    wake();
  };
})();
