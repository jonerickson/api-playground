import { landing, LEAD, LENGTH, type Race } from "./race";
import { isDark, onThemeChange, resolveColour } from "./theme";

export type Beam = {
  id: string;
  colour: string;
  state: "off" | "idle" | "waiting" | "arrived" | "different" | "limited" | "failed";
  /** Its position from the top of the detectors, counted from 0. */
  place: number;
};

export type PrismRenderer = { update: (beams: Beam[], sending: boolean, race: Race | null) => void; destroy: () => void };

const MAX_BEAMS = 24;
const LEVEL = { off: 0, idle: 0.3, waiting: 0.5, arrived: 1, different: 1, limited: 0.18, failed: 0.1 };
/** How long the light keeps moving after something happens, in milliseconds. */
const LINGER = 4500;
const PULSE = 520;

const VERTEX = `attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float ratio, time, light, incoming, radius;
/* how far a flash of white light is towards the prism, or below 0 for none */
uniform float flash;
uniform vec2 source, centre, tilt;
uniform vec3 white;
uniform int count;
uniform vec2 target[${MAX_BEAMS}];
uniform vec3 colour[${MAX_BEAMS}];
/* level, pulse position (below 0 for none), flicker, how much of its length is lit */
uniform vec4 beam[${MAX_BEAMS}];
/* where it leaves the prism, from 0 at the top to 1 */
uniform float place[${MAX_BEAMS}];

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float smoke(vec2 p) { return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.0) + 0.15 * noise(p * 4.3 + 3.0); }

/* Distance to a segment, and how far along it. */
vec2 along(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
  return vec2(length(p - a - ab * t), t);
}
float line(vec2 p, vec2 a, vec2 b, float w) { float d = along(p, a, b).x; return exp(-d * d / (w * w)); }

vec3 sum = vec3(0.0);
float weight = 0.0;
void add(vec3 c, float amount) { sum += c * amount; weight += amount; }

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  float haze = smoke(p * 0.011 + vec2(-time * 0.09, time * 0.03));

  vec2 top = centre + vec2(0.0, -radius);
  vec2 right = centre + vec2(0.866, 0.5) * radius;
  vec2 left = centre + vec2(-0.866, 0.5) * radius;
  vec2 entry = mix(top, left, 0.56);

  /* White light, coming in. */
  vec2 into = along(p, source, entry);
  add(white, incoming * (1.1 * exp(-into.x * into.x / 3.2) + 0.32 * exp(-into.x / 9.0) + 0.13 * exp(-into.x / 46.0) * haze * 2.0));
  if (flash >= 0.0) {
    vec2 q = p - mix(source, entry, flash); vec2 dir = normalize(entry - source);
    float ahead = dot(q, dir); float aside = length(q - dir * ahead);
    add(white, 2.2 * exp(-aside * aside / 18.0) * (ahead > 0.0 ? exp(-ahead / 4.0) : exp(ahead / 50.0)) + 0.6 * exp(-length(q) / 20.0));
  }
  /* A little of it bounces off the glass. */
  vec2 bounce = along(p, entry, entry + vec2(-0.72, -1.0) * radius * 1.5);
  add(white, incoming * 0.2 * (1.0 - bounce.y) * (exp(-bounce.x * bounce.x / 3.0) + 0.3 * exp(-bounce.x / 14.0) * haze));
  add(white, incoming * 0.9 * exp(-length(p - entry) / 7.0));

  /* One beam for each API. */
  for (int i = 0; i < ${MAX_BEAMS}; i++) {
    if (i >= count) break;
    vec2 leave = mix(top, right, mix(0.4, 0.7, place[i]));
    float level = beam[i].x;
    float flicker = 1.0 - beam[i].z * 0.8 * smoothstep(0.4, 0.55, noise(vec2(along(p, leave, target[i]).y * 26.0 - time * 5.0, float(i) * 9.0)));

    vec2 inside = along(p, entry, leave);
    add(mix(white, colour[i], 0.25 + 0.75 * inside.y), level * 0.42 * (exp(-inside.x * inside.x / 2.6) + 0.22 * exp(-inside.x / 8.0)));

    vec2 out_ = along(p, leave, target[i]);
    float w = mix(1.5, 2.6, out_.y);
    /* In a replay only the part behind the light is lit, and the rest waits faintly. */
    float reach = mix(0.1, 1.0, beam[i].w >= 1.0 ? 1.0 : 1.0 - smoothstep(beam[i].w - 0.01, beam[i].w, out_.y));
    /* The glow fades out sooner, or the end of it would show as an edge. */
    float glow = mix(0.1, 1.0, beam[i].w >= 1.0 ? 1.0 : 1.0 - smoothstep(beam[i].w - 0.45, beam[i].w, out_.y));
    float core = exp(-out_.x * out_.x / (w * w));
    float halo = 0.34 * exp(-out_.x / mix(5.0, 11.0, out_.y)) + 0.24 * exp(-out_.x / mix(16.0, 46.0, out_.y)) * haze * 2.0;
    add(colour[i], level * (1.15 * core * flicker * reach + halo * glow));
    /* The middle of a strong beam burns towards white. */
    add(white, reach * level * level * flicker * 0.4 * exp(-out_.x * out_.x / 1.1) * (1.0 - light));

    if (beam[i].y >= 0.0) {
      vec2 head = mix(leave, target[i], beam[i].y);
      vec2 q = p - head; vec2 dir = normalize(target[i] - leave);
      float ahead = dot(q, dir); float aside = length(q - dir * ahead);
      float comet = exp(-aside * aside / 14.0) * (ahead > 0.0 ? exp(-ahead / 4.0) : exp(ahead / 60.0));
      comet *= smoothstep(-2.0, 6.0, dot(p - leave, dir));
      add(mix(colour[i], white, 0.55 * (1.0 - light)), 1.8 * comet + 0.5 * exp(-length(q) / 16.0));
    }
    add(colour[i], level * (beam[i].w >= 1.0 ? 0.8 : 0.08) * exp(-length(p - target[i]) / 13.0));
  }

  /* An optical bench is drilled with a grid of holes. The light picks out the ones it passes. */
  vec2 cell = mod(p, 26.0) - 13.0;
  float hole = 1.0 - smoothstep(0.7, 1.5, length(cell));
  vec3 tint = weight > 0.001 ? sum / weight : white;
  add(mix(white, tint, clamp(weight * 8.0, 0.0, 1.0)), hole * (0.08 + 1.1 * min(weight, 0.6)));

  /* The glass: a near face, a far face that shifts as the pointer moves, and the edges between. */
  vec2 depth = vec2(15.0, -13.0) * radius / 110.0 + tilt * 9.0;
  float near = max(max(line(p, top, right, 1.1), line(p, right, left, 1.1)), line(p, left, top, 1.1));
  float far = max(max(line(p, top + depth, right + depth, 0.9), line(p, right + depth, left + depth, 0.9)), line(p, left + depth, top + depth, 0.9));
  float joins = max(max(line(p, top, top + depth, 0.9), line(p, right, right + depth, 0.9)), line(p, left, left + depth, 0.9));
  vec2 q = p - centre;
  float sd = max(max(dot(q, vec2(0.866, -0.5)), dot(q, vec2(-0.866, -0.5))), q.y) - radius * 0.5;
  float body = 1.0 - smoothstep(-1.0, 0.0, sd);
  float sheen = 0.5 + 0.5 * sin(dot(q, vec2(0.021, 0.034)) + tilt.x * 2.0 - tilt.y);
  add(white, 0.85 * near + 0.24 * far + 0.3 * joins + body * (0.035 + 0.05 * sheen + 0.2 * exp(sd / 9.0)));

  float grain = (hash(p + fract(time)) - 0.5) / 90.0;
  if (light > 0.5) {
    float alpha = clamp(1.0 - exp(-weight * 1.25) + grain, 0.0, 1.0);
    gl_FragColor = vec4(sum / max(weight, 0.0001) * alpha, alpha);
  } else {
    vec3 lit = clamp(1.0 - exp(-sum * 1.5) + grain * step(0.004, weight), 0.0, 1.0);
    gl_FragColor = vec4(lit, max(lit.r, max(lit.g, lit.b)));
  }
}`;

function build(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, text] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error("The prism could not be drawn:", gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}

/** Returns null where WebGL is missing. The page works the same without the light. */
export function createPrism(canvas: HTMLCanvasElement, stage: HTMLElement, still: boolean): PrismRenderer | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  const program = gl && build(gl);
  if (!gl || !program) return null;

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const at = gl.getAttribLocation(program, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);

  const found = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
    return found.get(name) ?? null;
  };

  let beams: Beam[] = [];
  let sending = false;
  let race: Race | null = null;
  let colours: number[] = [];
  let white: [number, number, number] = [1, 1, 1];
  let incoming = 0;
  let clock = 0;
  let previous = 0;
  let activeUntil = 0;
  let request = 0;
  let visible = true;
  const levels = new Map<string, number>();
  const pulses = new Map<string, number>();
  const places = new Map<string, number>();
  const pointer = { x: 0, y: 0 };
  const tilt = { x: 0, y: 0 };

  function paint() {
    colours = beams.flatMap(({ colour }) => resolveColour(colour, stage));
    white = resolveColour("var(--ink)", stage);
    wake();
  }

  function wake() {
    activeUntil = performance.now() + LINGER;
    if (!request && visible) {
      previous = performance.now();
      request = requestAnimationFrame(draw);
    }
  }

  function draw(now: number) {
    request = 0;
    const step = Math.min(Math.max(now - previous, 0), 50);
    previous = now;
    const ease = still ? 1 : 1 - Math.exp(-step / 110);
    // The haze slows to a stop instead of freezing.
    if (!still) clock += (step / 1000) * (sending ? 1 : Math.min(1, Math.max(0, activeUntil - now) / 2000));
    incoming += ((sending ? 1 : 0.62) - incoming) * ease;
    tilt.x += (pointer.x - tilt.x) * ease * 0.5;
    tilt.y += (pointer.y - tilt.y) * ease * 0.5;

    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl!.viewport(0, 0, width, height);
    }

    const rect = (selector: string) => stage.querySelector(selector)?.getBoundingClientRect();
    const sourceBox = rect("[data-beam-source]");
    const prismBox = rect("[data-prism]");
    if (!sourceBox || !prismBox || width === 0) return;
    // The glass keeps clear of the columns beside it, so that there is light to see on either side.
    const radius = Math.min(prismBox.width / 2.35, prismBox.height / 1.6, 170);
    const x = prismBox.left + prismBox.width / 2 - box.left;
    const y = prismBox.top + prismBox.height / 2 - box.top + radius * 0.2;
    const source = [sourceBox.right - box.left, sourceBox.top + sourceBox.height / 2 - box.top];

    const since = race ? now - race.start : -1;
    const targets: number[] = [];
    const settings: number[] = [];
    const exits: number[] = [];
    for (const [index, { id, state, place }] of beams.entries()) {
      const port = rect(`[data-beam-target="${id}"]`);
      targets.push(port ? port.left + port.width / 2 - box.left : x, port ? port.top + port.height / 2 - box.top : y);

      const level = (levels.get(id) ?? 0) + (LEVEL[state] - (levels.get(id) ?? 0)) * ease;
      levels.set(id, level);
      const goal = beams.length > 1 ? place / (beams.length - 1) : 0.5;
      const exit = (places.get(id) ?? goal) + (goal - (places.get(id) ?? goal)) * ease;
      places.set(id, exit);
      exits.push(exit);
      const started = pulses.get(id);
      let pulse = -1;
      if (!still && state === "waiting") pulse = (now / PULSE + index * 0.37) % 1;
      else if (!still && started !== undefined && now < started + PULSE) pulse = Math.max((now - started) / PULSE, -1);
      if (!race) {
        settings.push(level, pulse, state === "different" ? 1 : 0, 1);
        continue;
      }
      const ms = race.times[id as keyof Race["times"]];
      if (ms === undefined) {
        settings.push(Math.min(level, 0.1), -1, 0, 1);
        continue;
      }
      const lands = landing(race, ms);
      const reach = Math.min(Math.max((since - LEAD) / (lands - LEAD), 0), 1);
      // It flares as it lands.
      const flare = reach === 1 ? 1.4 * Math.exp((lands - since) / 220) : 0;
      settings.push(1 + flare, reach > 0 && reach < 1 ? reach : -1, 0, reach);
    }

    gl!.uniform2f(uniform("size"), height && width / ratio, height / ratio);
    gl!.uniform1f(uniform("ratio"), ratio);
    gl!.uniform1f(uniform("time"), clock);
    gl!.uniform1f(uniform("light"), isDark() ? 0 : 1);
    gl!.uniform1f(uniform("incoming"), incoming);
    gl!.uniform1f(uniform("radius"), radius);
    gl!.uniform1f(uniform("flash"), since >= 0 && since < LEAD ? since / LEAD : -1);
    gl!.uniform2f(uniform("source"), source[0], source[1]);
    gl!.uniform2f(uniform("centre"), x, y);
    gl!.uniform2f(uniform("tilt"), tilt.x, tilt.y);
    gl!.uniform3f(uniform("white"), ...white);
    gl!.uniform1i(uniform("count"), beams.length);
    if (beams.length > 0) {
      gl!.uniform2fv(uniform("target[0]"), targets);
      gl!.uniform3fv(uniform("colour[0]"), colours);
      gl!.uniform4fv(uniform("beam[0]"), settings);
      gl!.uniform1fv(uniform("place[0]"), exits);
    }
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    if (!still && visible && (sending || now < activeUntil)) request = requestAnimationFrame(draw);
  }

  function move(event: PointerEvent) {
    if (still) return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    wake();
  }

  const resize = new ResizeObserver(wake);
  for (const element of [stage, ...stage.querySelectorAll("[data-beam-source], [data-prism]")]) resize.observe(element);
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  sight.observe(canvas);
  const stopWatchingTheme = onThemeChange(paint);
  stage.addEventListener("pointermove", move);

  return {
    update(next, isSending, nextRace) {
      const now = performance.now();
      next = next.slice(0, MAX_BEAMS);
      next.forEach(({ id, state }, index) => {
        const before = beams.find((beam) => beam.id === id)?.state;
        const landed = (state: Beam["state"]) => state === "arrived" || state === "different";
        if (landed(state) && before && !landed(before)) pulses.set(id, now + index * 70);
      });
      beams = next;
      sending = isSending;
      race = nextRace;
      paint();
      if (race) activeUntil = race.start + LENGTH + LINGER;
    },
    destroy() {
      cancelAnimationFrame(request);
      visible = false;
      resize.disconnect();
      sight.disconnect();
      stopWatchingTheme();
      stage.removeEventListener("pointermove", move);
      // The context stays with the canvas, which React may mount again.
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
