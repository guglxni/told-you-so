import { useEffect, useRef } from "react";

// Late sun through a window and a plant, falling across the table. Our own shader, no library.
const VERT = "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }";
const FRAG = `precision mediump float;
uniform vec2 size; uniform float t;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float bar(float x, float at, float half_, float soft) { return smoothstep(half_ + soft, half_ - soft, abs(x - at)); }
// One long leaf: a lens shape from its stem, leaning by "a".
float leaf(vec2 p, vec2 stem, float a, float len, float soft) {
  p -= stem; float c = cos(a), s = sin(a); p = mat2(c, -s, s, c) * p; float u = clamp(p.x / len, 0., 1.);
  float w = len * .13 * sin(3.1416 * pow(u, .75)); return smoothstep(soft, -soft, abs(p.y) - w) * step(0., p.x) * step(p.x, len); }
void main() {
  vec2 uv = gl_FragCoord.xy / size; float wide = size.x / size.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  vec2 q = vec2(p.x - wide * .7 + (p.y - .5) * .62, p.y - .52 + (p.x - wide * .5) * .12); // the slant of the sun
  float soft = .022 + .03 * uv.x;
  float light = smoothstep(.5 + soft, .5 - soft, abs(q.x)) * smoothstep(.46 + soft, .46 - soft, abs(q.y));
  light *= 1. - bar(q.x, -.17, .02, soft) - bar(q.x, .17, .02, soft);
  light *= 1. - bar(q.y, .1, .02, soft);
  float shade = 0., sway = sin(t * .35) * .05 + noise(vec2(t * .25, 2.)) * .07;
  for (int i = 0; i < 7; i++) { float n = float(i);
    shade = max(shade, leaf(q, vec2(-.62, .5), -1.28 + n * .2 + sway * (1. + n * .12), .74 - .05 * abs(n - 3.), .016)); }
  light = clamp(light, 0., 1.) * (1. - shade * .7);
  vec3 table = mix(vec3(.796, .831, .894), vec3(.835, .863, .910), uv.y);
  vec3 lit = vec3(.965, .941, .886);
  vec3 c = mix(table, lit, light * .72) + (hash(gl_FragCoord.xy) - .5) * .012;
  gl_FragColor = vec4(c, 1.);
}`;

/** Decoration only. Without WebGL the table keeps its flat colour, and it stops while nobody can see it. */
export function Light() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(kind)!; gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    const size = gl.getUniformLocation(program, "size"), time = gl.getUniformLocation(program, "t");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = -1e9, seen = true;
    const draw = (ms: number) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height); gl.uniform1f(time, ms / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3); canvas.classList.add("on");
    };
    const loop = (ms: number) => { frame = requestAnimationFrame(loop); if (ms - last > 40) { last = ms; draw(ms); } }; // 25 a second is plenty for a shadow
    const run = () => { cancelAnimationFrame(frame); if (seen && !calm.matches) frame = requestAnimationFrame(loop); };
    const fit = new ResizeObserver(() => { canvas.width = Math.ceil(canvas.clientWidth * .6); canvas.height = Math.ceil(canvas.clientHeight * .6); draw(performance.now()); });
    const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
    fit.observe(canvas); look.observe(canvas); calm.addEventListener("change", run);
    return () => { cancelAnimationFrame(frame); fit.disconnect(); look.disconnect(); calm.removeEventListener("change", run); };
  }, []);
  return <canvas ref={ref} className="light" aria-hidden="true" />;
}
