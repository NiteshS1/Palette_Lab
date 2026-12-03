import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { rgb01 } from './color'

const MAX = 8

const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uT;
uniform vec3 uC[${MAX}];
uniform int uN;
uniform float uWarp;
uniform float uGrain;
uniform float uSoft;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  // Domain warp so the blend reads like paint rather than circles.
  p += uWarp * vec2(noise(p * 2.0 + uT * 0.12), noise(p * 2.0 - uT * 0.1 + 7.0)) - uWarp * 0.5;

  vec3 col = vec3(0.0);
  float wsum = 0.0;
  float n = float(uN);
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uN) break;
    float fi = float(i);
    vec2 c = vec2(
      ((fi + 0.5) / n + 0.09 * sin(uT * (0.21 + fi * 0.05) + fi * 1.7)) * aspect,
      0.5 + 0.36 * cos(uT * (0.17 + fi * 0.04) + fi * 2.3)
    );
    float d = distance(p, c);
    float w = 1.0 / pow(d + 0.04, uSoft);
    col += uC[i] * w;
    wsum += w;
  }
  col /= wsum;
  col += (hash(gl_FragCoord.xy + fract(uT)) - 0.5) * uGrain;
  gl_FragColor = vec4(col, 1.0);
}
`

export interface MeshOptions {
  speed: number
  warp: number
  grain: number
  /** Higher values give harder edges between colours */
  soft: number
}

export interface MeshHandle {
  /** Renders one frame at the given size and returns it as a PNG data URL. */
  snapshot: (w: number, h: number) => string
}

/** Full-bleed WebGL mesh gradient whose control points drift slowly. */
export const MeshGradient = forwardRef<MeshHandle, { colors: string[]; options?: Partial<MeshOptions>; className?: string }>(function MeshGradient({ colors, options, className = 'mesh' }, handle) {
  const ref = useRef<HTMLCanvasElement>(null)
  const target = useRef<number[]>([])
  const opts = useRef<MeshOptions>({ speed: 1, warp: 0.2, grain: 0.035, soft: 3 })
  const draw = useRef<(() => void) | null>(null)
  opts.current = { ...opts.current, ...options }

  useEffect(() => {
    target.current = colors.slice(0, MAX).flatMap(rgb01)
  }, [colors])

  useImperativeHandle(handle, () => ({
    snapshot: (w, h) => {
      const cv = ref.current!
      const [ow, oh] = [cv.width, cv.height]
      cv.width = w
      cv.height = h
      draw.current?.()
      const url = cv.toDataURL('image/png')
      cv.width = ow
      cv.height = oh
      draw.current?.()
      return url
    },
  }))

  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true })
    if (!gl) return

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'a')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const u = (n: string) => gl.getUniformLocation(prog, n)
    const uRes = u('uRes'), uT = u('uT'), uC = u('uC'), uN = u('uN'), uWarp = u('uWarp'), uGrain = u('uGrain'), uSoft = u('uSoft')

    let current = [...target.current]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let t = 20
    let last = performance.now()

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 1.5)
      canvas.width = Math.max(1, canvas.clientWidth * dpr)
      canvas.height = Math.max(1, canvas.clientHeight * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const render = () => {
      const o = opts.current
      const pad = new Float32Array(MAX * 3)
      pad.set(current.slice(0, MAX * 3))
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, canvas.width, canvas.height)
      gl.uniform1f(uT, t)
      gl.uniform3fv(uC, pad)
      gl.uniform1i(uN, current.length / 3)
      gl.uniform1f(uWarp, o.warp)
      gl.uniform1f(uGrain, o.grain)
      gl.uniform1f(uSoft, o.soft)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    draw.current = render

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!reduce) t += dt * opts.current.speed
      // A changed colour count swaps straight in; otherwise colours ease over.
      if (current.length !== target.current.length) current = [...target.current]
      for (let i = 0; i < current.length; i++) current[i] += (target.current[i] - current[i]) * Math.min(1, dt * 4)
      render()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      draw.current = null
    }
  }, [])

  return <canvas ref={ref} className={className} aria-hidden />
})
