import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

type GL = WebGL2RenderingContext;

interface Program {
  program: WebGLProgram;
  u: (name: string) => WebGLUniformLocation | null;
}

interface PhotoTex {
  tex: WebGLTexture;
  w: number;
  h: number;
  ready: boolean;
  img: HTMLImageElement;
}

function getGL(canvas: HTMLCanvasElement): GL | null {
  return canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function compile(gl: GL, vsSrc: string, fsSrc: string): Program | null {
  const build = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error(gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = build(gl.VERTEX_SHADER, vsSrc);
  const fs = build(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    console.error(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    u: (name) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
      return cache.get(name) ?? null;
    },
  };
}

function loadPhoto(gl: GL, src: string, onReady: () => void): PhotoTex {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([28, 26, 23, 255]),
  );

  const photo: PhotoTex = { tex, w: 1, h: 1, ready: false, img: new Image() };
  photo.img.decoding = 'async';
  photo.img.onload = async () => {
    await photo.img.decode().catch(() => {});
    if (gl.isContextLost() || !photo.img.onload) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo.img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    photo.w = photo.img.naturalWidth || 1;
    photo.h = photo.img.naturalHeight || 1;
    photo.ready = true;
    onReady();
  };
  photo.img.src = src;
  return photo;
}

function fitCanvas(canvas: HTMLCanvasElement, maxDpr = 2): void {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
}`;

/* Subtle seamless wave transition driven by scroll progress (uP: 0 -> 1).
   A whisper-soft organic wave rises silently across the frame, gently refracting pixels
   right along the dissolving frontier so the archival photo shimmers into today's city. */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform vec2 uBox;
uniform vec2 uFromSize;
uniform vec2 uToSize;
uniform float uP;
out vec4 outColor;

const float PI = 3.14159265;

vec2 cover(vec2 uv, vec2 box, vec2 img) {
  float rb = box.x / box.y;
  float ri = img.x / img.y;
  vec2 s = rb > ri ? vec2(1.0, ri / rb) : vec2(rb / ri, 1.0);
  return (uv - 0.5) * s + 0.5;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  return noise(p) * 0.52 + noise(p * 2.07 + 4.3) * 0.30 + noise(p * 4.15 + 1.9) * 0.18;
}

void main() {
  vec2 uv = vUv;
  float p = clamp(uP, 0.0, 1.0);
  float aspect = uBox.x / max(1.0, uBox.y);
  vec2 sq = uv * vec2(aspect, 1.0);

  // Subtle multi-layered wave undulation
  float organic = (fbm(sq * 1.9 + vec2(p * 0.35, -p * 0.55)) - 0.5) * 0.15;
  float ripple = sin(uv.x * 4.2 + p * 3.6) * 0.032 + sin(uv.x * 8.4 - p * 2.2) * 0.014;
  float waveCoord = uv.y + organic + ripple;

  // Wave sweeps smoothly from bottom to top as user scrolls down
  float front = mix(1.30, -0.30, p);
  float mask = smoothstep(front - 0.24, front + 0.24, waveCoord);

  // Whisper-subtle shimmer refraction strictly along the moving frontier
  float band = exp(-pow((waveCoord - front) / 0.16, 2.0)) * sin(p * PI);
  vec2 refractDir = vec2(
    cos((organic + ripple) * 8.0),
    sin((organic + ripple) * 8.0)
  );
  vec2 shift = refractDir * 0.018 * band;

  // Very gentle depth drift as eras morph
  vec2 uvA = (uv - 0.5) / (1.0 + 0.025 * p) + 0.5 + shift;
  vec2 uvB = (uv - 0.5) / (1.0 + 0.025 * (1.0 - p)) + 0.5 - shift;

  vec4 fromCol = texture(uFrom, cover(uvA, uBox, uFromSize));
  vec4 toCol = texture(uTo, cover(uvB, uBox, uToSize));

  vec4 blended = mix(fromCol, toCol, mask);
  blended.rgb += vec3(0.035, 0.028, 0.020) * band;
  outColor = blended;
}`;

const PAST_SRC = `${import.meta.env.BASE_URL}images/hero-past.jpg`;
const PRESENT_SRC = `${import.meta.env.BASE_URL}images/hero-present.jpg`;

export function ScrollWaveHero() {
  const navigate = useNavigate();
  const runwayRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const [plainFallback, setPlainFallback] = useState(false);
  const [era, setEra] = useState<'past' | 'present'>('past');
  const [fallbackOpacity, setFallbackOpacity] = useState(0);
  const [restored, setRestored] = useState(0);

  useEffect(() => {
    const runway = runwayRef.current;
    const canvas = canvasRef.current;
    if (!runway || !canvas) return;

    const reduced = prefersReducedMotion();
    const gl = reduced ? null : getGL(canvas);

    // Cache runway geometry on mount & resize (never inside rAF — smooth-motion-director)
    let runwayTop = 0;
    let scrollable = 1;
    const measureRunway = () => {
      const rect = runway.getBoundingClientRect();
      runwayTop = rect.top + window.scrollY;
      scrollable = Math.max(1, runway.offsetHeight - window.innerHeight);
    };
    measureRunway();

    const computeTarget = () => {
      const scrolled = window.scrollY - runwayTop;
      return Math.max(0, Math.min(1, scrolled / scrollable));
    };

    let targetP = computeTarget();
    let currentP = targetP;
    let lastEra: 'past' | 'present' = currentP >= 0.5 ? 'present' : 'past';
    setEra(lastEra);

    const updateBar = (p: number) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.04, p)})`;
      }
      const nextEra: 'past' | 'present' = p >= 0.5 ? 'present' : 'past';
      if (nextEra !== lastEra) {
        lastEra = nextEra;
        setEra(nextEra);
      }
    };
    updateBar(currentP);

    // Reduced-motion or non-WebGL2 clean CSS crossfade fallback
    if (!gl) {
      setPlainFallback(true);
      setFallbackOpacity(targetP);
      const onScrollFallback = () => {
        const p = computeTarget();
        updateBar(p);
        setFallbackOpacity(p);
      };
      const onResizeFallback = () => {
        measureRunway();
        onScrollFallback();
      };
      window.addEventListener('scroll', onScrollFallback, { passive: true });
      window.addEventListener('resize', onResizeFallback, { passive: true });
      return () => {
        window.removeEventListener('scroll', onScrollFallback);
        window.removeEventListener('resize', onResizeFallback);
      };
    }

    const program = compile(gl, VERTEX, FRAGMENT);
    if (!program) {
      setPlainFallback(true);
      return;
    }

    setPlainFallback(false);
    const onLost = (e: Event) => e.preventDefault();
    const onRestored = () => setRestored((n) => n + 1);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program.program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.useProgram(program.program);
    gl.uniform1i(program.u('uFrom'), 0);
    gl.uniform1i(program.u('uTo'), 1);

    let onScreen = true;
    let rafId = 0;
    let lastNow = 0;

    const draw = () => {
      if (gl.isContextLost()) return;
      fitCanvas(canvas);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program.program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, photoPast.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, photoPresent.tex);
      gl.uniform2f(program.u('uBox'), canvas.width, canvas.height);
      gl.uniform2f(program.u('uFromSize'), photoPast.w, photoPast.h);
      gl.uniform2f(program.u('uToSize'), photoPresent.w, photoPresent.h);
      gl.uniform1f(program.u('uP'), currentP);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const photoPast = loadPhoto(gl, PAST_SRC, draw);
    const photoPresent = loadPhoto(gl, PRESENT_SRC, draw);

    const tick = (now: number) => {
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 1 / 60;
      lastNow = now;
      const diff = targetP - currentP;
      if (Math.abs(diff) < 0.0005) {
        currentP = targetP;
        draw();
        updateBar(currentP);
        rafId = 0;
        lastNow = 0;
        return;
      }
      currentP += diff * Math.min(1, dt * 8.5);
      draw();
      updateBar(currentP);
      if (onScreen && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        lastNow = 0;
      }
    };

    const wake = () => {
      if (!rafId && onScreen && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      targetP = computeTarget();
      wake();
    };

    const onResize = () => {
      measureRunway();
      fitCanvas(canvas);
      targetP = computeTarget();
      draw();
      wake();
    };

    const onVisibility = () => {
      if (!document.hidden) wake();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) {
          draw();
          wake();
        }
      },
      { threshold: 0.01 },
    );
    io.observe(runway);

    const ro = new ResizeObserver(onResize);
    ro.observe(canvas);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    draw();

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      photoPast.img.onload = null;
      photoPresent.img.onload = null;
      gl.deleteTexture(photoPast.tex);
      gl.deleteTexture(photoPresent.tex);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program.program);
    };
  }, [restored]);

  const handleScrollToEra = () => {
    const runway = runwayRef.current;
    if (!runway) return;
    const targetY = era === 'past' ? runway.offsetHeight - window.innerHeight : 0;
    window.scrollTo({
      top: Math.max(0, targetY),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    <section
      ref={runwayRef}
      className="hero-runway"
      aria-label="Переход Челябинска от исторического архива к современности"
    >
      <div className="hero-sticky">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`hero-canvas ${plainFallback ? 'hero-hidden' : ''}`}
        />

        {plainFallback && (
          <div className="hero-fallback-stack" aria-hidden="true">
            <img
              src={PAST_SRC}
              alt=""
              width={800}
              height={533}
              fetchPriority="high"
              className="hero-fallback-img"
            />
            <img
              src={PRESENT_SRC}
              alt=""
              width={1024}
              height={704}
              className="hero-fallback-img"
              style={{ opacity: fallbackOpacity }}
            />
          </div>
        )}

        {/* Editorial darkening scrim so left typography holds >11:1 contrast */}
        <div className="hero-scrim" aria-hidden="true" />

        <div className="hero-inner">
          <div className="hero-copy">
            <h1 className="hero-title">Челябинск сквозь время</h1>

            <p className="hero-subtitle">
              Два слоя одного города: историческая память улиц и живая культурная карта сегодня.
              Листайте вниз — архивный кадр мягко перельётся в современный вечерний город.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="hero-btn-primary"
                onClick={() => navigate('/map')}
              >
                Открыть карту
              </button>
              <button
                type="button"
                className="hero-btn-secondary"
                onClick={() => navigate('/about')}
              >
                О проекте
              </button>
            </div>
          </div>

          <div className="hero-scroll-bar">
            <div className="hero-progress-wrap">
              <span className={`hero-epoch-label ${era === 'past' ? 'is-active' : ''}`}>
                Прошлое
              </span>
              <span className="hero-progress-track" aria-hidden="true">
                <span ref={progressBarRef} className="hero-progress-fill" />
              </span>
              <span className={`hero-epoch-label ${era === 'present' ? 'is-active' : ''}`}>
                Настоящее
              </span>
            </div>

            <button
              type="button"
              className="hero-scroll-hint"
              onClick={handleScrollToEra}
            >
              <span>{era === 'past' ? 'Листайте вниз' : 'Вернуться к архиву'}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className={`hero-scroll-arrow ${era === 'present' ? 'is-up' : ''}`}
              >
                <path
                  d="M8 3v10M4 9l4 4 4-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
