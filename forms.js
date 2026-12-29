// The same particles travel between three parametric surfaces.
(() => {
  const canvas = document.querySelector("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false });
  function fallback() {
    canvas.style.backgroundImage = "url(assets/knot.webp)";
    canvas.style.cursor = "default";
    canvas.tabIndex = -1;
    canvas.setAttribute("aria-label", "A trefoil knot made of glowing particles");
    document.querySelector(".buttons").hidden = true;
    document.querySelector(".hint").hidden = true;
  }
  if (!gl) return fallback();
  canvas.addEventListener("webglcontextlost", () => {
    visible = false;
    fallback();
  });
  const vertex = `
    attribute vec3 start, end, traits;
    uniform vec2 angle, pointer;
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
      vec2 uv = p.xy * .215 * (1. + .042*z);
      vec2 d = uv-pointer;
      float halo = exp(-dot(d,d)*28.)*force;
      uv += .85*d*halo;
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
    ["angle", "pointer", "px", "time", "transition", "force", "roll"].map((k) => [k, uniform(k)]),
  );
  const { sin, cos, PI, hypot } = Math;
  const tau = 2 * PI;
  const rows = 560,
    cols = 104,
    count = rows * cols;
  const names = ["Trefoil knot", "Flux ring", "Harmonic shell"];
  const shapes = names.map(() => new Float32Array(count * 3));
  const traits = new Float32Array(count * 3);
  let seed = 121;
  function rand() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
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
      const ring = 2.45 + cos(v + 3 * t) * (0.95 + 0.4 * sin(5 * t)) + air;
      shapes[1][k] = ring * cos(t);
      shapes[1][k + 1] = ring * sin(t);
      shapes[1][k + 2] = sin(v + 3 * t) + 1.25 * sin(4 * t);
      const lat = (v - PI) * 0.5;
      const radius = 2.82 + 0.44 * cos(6 * t + lat * 8) * cos(lat) + 0.17 * sin(10 * lat) + air;
      shapes[2][k] = radius * cos(t) * cos(lat);
      shapes[2][k + 1] = radius * sin(lat);
      shapes[2][k + 2] = radius * sin(t) * cos(lat);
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
    blend = motion.matches ? 1 : Math.min(1, blend + dt * 1.1);
    force += (target - force) * Math.min(1, dt * 10);
    const drift = 0.32 * sin(elapsed * 0.42);
    gl.uniform2f(u.angle, yaw - 0.24 + drift, pitch + 0.22 + 0.21 * sin(elapsed * 0.57));
    gl.uniform1f(u.roll, 0.36 + 0.12 * sin(elapsed * 0.35) + (motion.matches ? 0 : 0.001 * scrollY));
    gl.uniform2f(u.pointer, mx, my);
    gl.uniform1f(u.force, force);
    gl.uniform1f(u.time, elapsed);
    gl.uniform1f(u.transition, blend);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
    if (!paused || blend < 1 || Math.abs(target - force) > 0.002) wake();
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
  addEventListener(
    "scroll",
    () => {
      if (!paused) wake();
    },
    { passive: true },
  );
  function change(step) {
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
    index = (index + step + names.length) % names.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, to);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shapes[index]);
    document.querySelector("#num").textContent = "Fig. 0" + (index + 1);
    document.querySelector("#shape").textContent = names[index];
    blend = 0;
    wake();
  }
  document.querySelector("#prev").onclick = () => change(-1);
  document.querySelector("#next").onclick = () => change(1);
  function setPaused(value) {
    paused = value;
    if (paused) target = force = 0;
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
