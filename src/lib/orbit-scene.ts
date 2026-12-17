// Self-contained so this same small renderer can run inside the opaque iframe.
export function startOrbit(
  canvas: HTMLCanvasElement,
  hero = false,
  still = false,
) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const ctx = context;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let rotation = Number(canvas.dataset.rotation ?? 0.3),
    tilt = Number(canvas.dataset.tilt ?? -0.35),
    dragging = false,
    lastX = 0,
    lastY = 0;
  let visible = true,
    frame = 0,
    lastTime = 0,
    width = 1,
    height = 1;
  const curves: number[][][] = [];
  for (let j = 0; j < 8; j++) {
    const curve: number[][] = [];
    for (let i = 0; i <= 140; i++) {
      const t = (i / 140) * Math.PI * 2;
      const r = 1.2 + 0.12 * Math.cos(t * 3 + j * 0.3);
      curve.push([
        r * Math.cos(t),
        0.65 * Math.sin(t * 2 + j * 0.12) + (j - 4) * 0.04,
        r * Math.sin(t),
      ]);
    }
    curves.push(curve);
  }
  // Geometry is built once; per-frame projection reuses four trig values.
  const sphereLines: number[][][] = [];
  for (let k = -4; k <= 4; k++) {
    const latitude = ((k / 5) * Math.PI) / 2;
    sphereLines.push(
      Array.from({ length: 65 }, (_, i) => {
        const a = (i / 64) * Math.PI * 2;
        return [
          0.74 * Math.cos(latitude) * Math.cos(a),
          0.74 * Math.sin(latitude),
          0.74 * Math.cos(latitude) * Math.sin(a),
        ];
      }),
    );
  }
  for (let k = 0; k < 6; k++) {
    const longitude = (k / 6) * Math.PI;
    sphereLines.push(
      Array.from({ length: 65 }, (_, i) => {
        const a = (i / 64) * Math.PI * 2;
        return [
          0.74 * Math.cos(a) * Math.cos(longitude),
          0.74 * Math.sin(a),
          0.74 * Math.cos(a) * Math.sin(longitude),
        ];
      }),
    );
  }
  const orbitRings = hero
    ? [0.42, -0.68].map((inclination, ring) =>
        Array.from({ length: 97 }, (_, i) => {
          const angle = (i / 96) * Math.PI * 2;
          const radius = 1.35 + ring * 0.15;
          return [
            radius * Math.cos(angle),
            radius * Math.sin(angle) * Math.sin(inclination),
            radius * Math.sin(angle) * Math.cos(inclination),
          ];
        }),
      )
    : [];
  let cosRotation = 1,
    sinRotation = 0,
    cosTilt = 1,
    sinTilt = 0;
  function project(point: number[]) {
    const [x, y, z] = point;
    const rx = x * cosRotation - z * sinRotation;
    const rz = x * sinRotation + z * cosRotation;
    const ry = y * cosTilt - rz * sinTilt;
    const depth = y * sinTilt + rz * cosTilt;
    const scale =
      (Math.min(width, height) * (hero ? 0.32 : 0.29)) / (1 + depth * 0.12);
    return [width / 2 + rx * scale, height / 2 + ry * scale];
  }
  function path(
    points: number[][],
    color: string | CanvasGradient,
    lineWidth: number,
  ) {
    ctx.beginPath();
    points.forEach((point, i) => {
      const p = project(point);
      if (i) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  function draw() {
    cosRotation = Math.cos(rotation);
    sinRotation = Math.sin(rotation);
    cosTilt = Math.cos(tilt);
    sinTilt = Math.sin(tilt);
    ctx.clearRect(0, 0, width, height);
    if (hero) {
      for (let i = 0; i < 24; i++) {
        const x = (((i * 137 + 43) % 997) / 997) * width;
        const y = (((i * 89 + 61) % 661) / 661) * height;
        ctx.fillStyle =
          i % 7 === 0 ? "rgba(56,189,248,.35)" : "rgba(210,176,148,.18)";
        ctx.fillRect(x, y, i % 7 === 0 ? 1.4 : 0.7, 0.8);
      }
      // A quiet perspective floor, painted in the canvas rather than animated CSS.
      for (let i = -3; i <= 3; i++) {
        path(
          [
            [i * 0.45, 1.05, -1.7],
            [i * 0.45, 1.05, 1.7],
          ],
          "rgba(163,130,111,.07)",
          0.7,
        );
        path(
          [
            [-1.7, 1.05, i * 0.45],
            [1.7, 1.05, i * 0.45],
          ],
          "rgba(163,130,111,.07)",
          0.7,
        );
      }
    }
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      4,
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.48,
    );
    glow.addColorStop(0, "rgba(194,89,52,.1)");
    glow.addColorStop(1, "rgba(11,11,14,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    sphereLines.forEach((line) => path(line, "rgba(185,187,203,.13)", 0.55));
    const sphere = project([0, 0, 0]);
    const radius = Math.min(width, height) * (hero ? 0.237 : 0.218);
    const glass = ctx.createRadialGradient(
      sphere[0] - radius / 3,
      sphere[1] - radius / 2,
      1,
      sphere[0],
      sphere[1],
      radius,
    );
    glass.addColorStop(
      0,
      hero ? "rgba(224,225,240,.25)" : "rgba(210,212,230,.13)",
    );
    glass.addColorStop(0.8, "rgba(147,150,177,.04)");
    glass.addColorStop(1, "rgba(220,222,240,.14)");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(sphere[0], sphere[1], radius, 0, Math.PI * 2);
    ctx.fill();
    if (hero) {
      ctx.strokeStyle = "rgba(227,210,202,.22)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(
        sphere[0] - radius * 0.23,
        sphere[1] - radius * 0.35,
        radius * 0.45,
        radius * 0.12,
        -0.65,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = "rgba(230,222,218,.16)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (hero) {
      const atmosphere = ctx.createRadialGradient(
        sphere[0],
        sphere[1],
        radius * 0.94,
        sphere[0],
        sphere[1],
        radius * 1.15,
      );
      atmosphere.addColorStop(0, "rgba(166,186,219,0)");
      atmosphere.addColorStop(0.5, "rgba(166,186,219,.08)");
      atmosphere.addColorStop(1, "rgba(166,186,219,0)");
      ctx.fillStyle = atmosphere;
      ctx.beginPath();
      ctx.arc(sphere[0], sphere[1], radius * 1.15, 0, Math.PI * 2);
      ctx.fill();
      orbitRings.forEach((ring, i) => {
        path(ring, i ? "rgba(217,160,91,.22)" : "rgba(196,171,157,.23)", 0.65);
        const phase = (((rotation * (i ? -12 : 16)) % 96) + 96) % 96;
        const first = Math.floor(phase),
          fraction = phase - first;
        const point = ring[first].map(
          (value, axis) =>
            value + (ring[(first + 1) % 96][axis] - value) * fraction,
        );
        const position = project(point);
        const halo = ctx.createRadialGradient(
          position[0],
          position[1],
          0,
          position[0],
          position[1],
          13,
        );
        halo.addColorStop(
          0,
          i ? "rgba(217,160,91,.45)" : "rgba(56,189,248,.35)",
        );
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(position[0] - 13, position[1] - 13, 26, 26);
        ctx.fillStyle = i ? "#e6bc87" : "#88d7f5";
        ctx.beginPath();
        ctx.arc(position[0], position[1], 2, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    curves.forEach((curve, i) => {
      path(
        curve,
        i % 3 === 0 ? "rgba(217,160,91,.13)" : "rgba(224,109,59,.12)",
        6,
      );
      path(
        curve,
        i % 3 === 0
          ? "rgba(217,160,91,.7)"
          : `rgba(224,109,59,${0.25 + i * 0.065})`,
        0.8,
      );
    });
    [0, 42, 86, 118].forEach((index, i) => {
      const position = hero
        ? (((index + rotation * 22) % 140) + 140) % 140
        : index;
      const first = Math.floor(position);
      const fraction = position - first;
      const point = curves[i * 2][first].map(
        (value, axis) =>
          value + (curves[i * 2][(first + 1) % 140][axis] - value) * fraction,
      );
      const p = project(point);
      if (hero) {
        const halo = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 9);
        halo.addColorStop(
          0,
          i % 2 ? "rgba(56,189,248,.45)" : "rgba(235,150,90,.5)",
        );
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(p[0] - 9, p[1] - 9, 18, 18);
      }
      ctx.fillStyle = i % 2 ? "#38bdf8" : "#e18e5b";
      ctx.beginPath();
      ctx.arc(p[0], p[1], 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  function tick(time: number) {
    if (still || !visible || document.hidden || reduced.matches) {
      frame = 0;
      return;
    }
    if (time - lastTime >= 32) {
      if (!dragging) rotation += Math.min(time - lastTime, 50) * 0.00012;
      draw();
      lastTime = time;
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (!still && !frame && visible && !document.hidden && !reduced.matches)
      frame = requestAnimationFrame(tick);
    draw();
  }
  function resize() {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    schedule();
  }
  function down(event: PointerEvent) {
    if (event.button !== 0) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    canvas.dataset.dragging = "true";
  }
  function move(event: PointerEvent) {
    if (!dragging) return;
    rotation += (event.clientX - lastX) * 0.008;
    tilt = Math.max(
      -1.3,
      Math.min(1.3, tilt + (event.clientY - lastY) * 0.008),
    );
    lastX = event.clientX;
    lastY = event.clientY;
    draw();
  }
  function up() {
    dragging = false;
    canvas.dataset.dragging = "false";
  }
  function key(event: KeyboardEvent) {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    rotation +=
      event.key === "ArrowLeft" ? -0.15 : event.key === "ArrowRight" ? 0.15 : 0;
    tilt +=
      event.key === "ArrowUp" ? -0.1 : event.key === "ArrowDown" ? 0.1 : 0;
    draw();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    schedule();
  });
  observer.observe(canvas);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("keydown", key);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
  resize();
  return () => {
    canvas.dataset.rotation = String(rotation);
    canvas.dataset.tilt = String(tilt);
    cancelAnimationFrame(frame);
    observer.disconnect();
    resizeObserver.disconnect();
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("keydown", key);
    document.removeEventListener("visibilitychange", schedule);
    reduced.removeEventListener("change", schedule);
  };
}
