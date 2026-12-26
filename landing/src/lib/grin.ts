// Drives the Blood WebAssembly art stages (`./grin.wasm`) and recorded TUI demo (`./demo.txt`).

export interface HeartState {
  disk: number;
  queue: number;
  alive: boolean;
  life: number;
  now: number;
  wait: number;
  beat: number;
  last: number;
}

export interface RaceState {
  view: number;
  start: number;
  shown: number;
}

export interface GrinBindings {
  calm: boolean;
  heart: HeartState;
  race: RaceState;
  getDay: () => number;
  getSvc: () => number;
  getRaceValues: () => number[];
  onHeartChange: (queue: number, disk: number) => void;
  onRaceProgress: (k: number) => void;
  onWasmFallback: () => void;
  onRateReady: (text: string) => void;
  onPressedChange: (text: string) => void;
  onRungChange: (on: boolean) => void;
}

export interface GrinController {
  redraw: () => void;
  chew: () => void;
  togglePause: () => boolean;
  destroy: () => void;
}

const rnd = (s: number) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const ease = (x: number) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
const blink = (ms: number, i: number) => {
  const p = (ms / 1000 + i * 1.7) % (4.1 + i * 0.6);
  return p < 0.22 ? Math.abs(p - 0.11) / 0.11 : 1;
};

export const WEEK: [string, number][] = [
  ['17', 0.55],
  ['18', 0.72],
  ['19', 0.34],
  ['20', 0.3],
  ['21', 0.81],
  ['22', 1],
  ['23', 0.46],
];

export const WHO = ['shop', 'pay', 'mail', 'auth'];
export const UPS: [string, number][] = [
  ['shop', 0],
  ['database', 0],
  ['certificate', 0],
  ['bank', 4],
];
export const HALF = 24;
export const STEPS: [string, number, number, number?][] = [
  ['shop', 0, 629],
  ['pay', 53, 552, 1],
  ['mail', 89, 402],
  ['auth', 209, 12],
];

const BEAT = 1.2;
const FULL = 60;

async function loadWasm(): Promise<Record<string, any>> {
  const res = await fetch('./grin.wasm');
  if (!res.ok) throw new Error(`grin.wasm: ${res.status}`);
  if (WebAssembly.instantiateStreaming) {
    try {
      const { instance } = await WebAssembly.instantiateStreaming(res.clone(), {});
      return instance.exports as Record<string, any>;
    } catch {
      // Fallback when server MIME type is not application/wasm.
    }
  }
  const buf = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(buf, {});
  return instance.exports as Record<string, any>;
}

interface DemoTake {
  cols: number;
  rows: number;
  rate: number;
  slowest: number;
  end: number;
  still: number;
  frames: [number, [number, [string, number][]][]][];
  keys: [number, string][];
}

async function loadDemo(): Promise<DemoTake[] | null> {
  try {
    const res = await fetch('./demo.txt');
    if (!res.ok) return null;
    const b64 = (await res.text()).trim();
    const bytes = Uint8Array.from(atob(b64), (x) => x.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return JSON.parse(await new Response(stream).text()) as DemoTake[];
  } catch {
    return null;
  }
}

export function startGrin(bindings: GrinBindings): GrinController {
  let destroyed = false;
  let rafId = 0;
  let scanTimer = 0;
  let skullTimer = 0;
  let held = 0;
  let bite = 0;
  let t0 = performance.now();
  let fed = 0;
  const observers: Array<ResizeObserver | IntersectionObserver> = [];
  const stages: Array<{
    every: number;
    last: number;
    seen: boolean;
    W: number;
    H: number;
    paint: (ms: number) => void;
  }> = [];

  const redraw = () => {
    const now = performance.now();
    for (const s of stages) s.paint(now);
  };

  const chew = () => {
    if (!bite && !bindings.calm && !held && performance.now() - t0 > 2600) {
      bite = performance.now();
    }
  };

  let loopFn: ((ms: number) => void) | null = null;
  const togglePause = () => {
    const n = performance.now();
    if (held) {
      const d = n - held;
      t0 += d;
      fed += d;
      if (bite) bite += d;
      held = 0;
      if (loopFn) rafId = requestAnimationFrame(loopFn);
    } else {
      held = n;
    }
    return Boolean(held);
  };

  let mx = window.innerWidth * 0.6;
  let my = window.innerHeight * 0.4;
  const onPointer = (m: PointerEvent) => {
    mx = m.clientX;
    my = m.clientY;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  const destroy = () => {
    destroyed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(scanTimer);
    clearTimeout(skullTimer);
    window.removeEventListener('pointermove', onPointer);
    for (const o of observers) o.disconnect();
  };

  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T | null;

  (async () => {
    let e: Record<string, any>;
    try {
      e = await loadWasm();
      if (destroyed) return;
      e.__wasm_call_ctors();
    } catch {
      if (!destroyed) {
        bindings.onWasmFallback();
        bindings.onRaceProgress(1);
      }
      return;
    }

    const H = bindings.heart;
    const R = bindings.race;
    const calm = bindings.calm;

    const live = (ms: number) => {
      const t = (ms / 1000) % 4096;
      const b = Math.floor((t - 0.22) / BEAT);
      if (H.alive && b !== H.beat) {
        if (H.beat >= 0 && b % 2 === 0) {
          H.disk += H.queue;
          H.queue = 0;
        } else {
          H.queue = 1 + Math.floor(rnd(b * 7 + 1)() * 4);
        }
        H.beat = b;
        if (H.disk > FULL) H.disk = 12;
        bindings.onHeartChange(H.queue, H.disk);
      }
      const d = Math.min(0.1, (ms - H.last) / 1000);
      H.last = ms;
      const near = (a: number, z: number, k: number) => a + (z - a) * (1 - Math.exp(-d * k));
      H.now = near(H.now, H.disk, 9);
      H.wait = near(H.wait, H.queue, H.alive ? 7 : 2.2);
      H.life = near(H.life, H.alive ? 1 : 0, H.alive ? 4 : 6);
    };

    let out = 0;
    let buf = 0;
    let room = 0;
    const par = e.blood_alloc(320, 16) >>> 0;
    const need = (n: number) => {
      if (n <= room) return;
      if (room) {
        e.blood_free(out, room * 4);
        e.blood_free(buf, room * 28);
      }
      room = n;
      out = e.blood_alloc(n * 4, 16) >>> 0;
      buf = e.blood_alloc(n * 28, 16) >>> 0;
    };
    const P = () => new Float32Array(e.memory.buffer, par, 80);

    const stage = (
      id: string,
      every: number,
      fine: number,
      draw: (ms: number, W: number, H2: number, b: DOMRect, k: number) => void,
    ) => {
      const c = $<HTMLCanvasElement>(id);
      if (!c) return null;
      const g = c.getContext('2d');
      if (!g) return null;
      const s = {
        every,
        last: -1e9,
        seen: false,
        W: 0,
        H: 0,
        paint(ms: number) {
          if (!this.W || destroyed) return;
          this.last = ms;
          need(this.W * this.H);
          const b = c.getBoundingClientRect();
          draw(ms, this.W, this.H, b, c.clientWidth / this.W);
          g.putImageData(
            new ImageData(new Uint8ClampedArray(e.memory.buffer, out, this.W * this.H * 4), this.W, this.H),
            0,
            0,
          );
        },
      };
      const ro = new ResizeObserver(() => {
        const w = Math.round(c.clientWidth / fine);
        const h = Math.round(c.clientHeight / fine);
        if ((w === s.W && h === s.H) || !w) return;
        s.W = c.width = w;
        s.H = c.height = h;
        s.paint(performance.now());
      });
      ro.observe(c);
      const io = new IntersectionObserver((x) => {
        s.seen = x[0].isIntersecting;
      });
      io.observe(c);
      observers.push(ro, io);
      stages.push(s);
      return s;
    };

    const N = 9;
    let rx = 0;
    let ry = 0;
    let lx = 0;
    let ly = 0;
    const pose = (ms: number): [number, number, number] => {
      if (calm) return [0.85, 1, 0];
      const s = (ms - t0) / 1000;
      if (bite) {
        const b = (ms - bite) / 1000;
        if (b < 0.1) return [0.85 * (1 - (b / 0.1) ** 2), 1, 0];
        if (b < 1.1) return [0, 1, 1 - (b - 0.1)];
        if (b < 1.6) return [0.85 * ease((b - 1.1) / 0.5), 1, 0];
        bite = 0;
        t0 = ms - 2700;
        fed = ms - 600;
      }
      if (s < 0.1) return [0, 0, 0];
      if (s < 0.8) return [0, ease((s - 0.1) / 0.7), 0];
      if (s < 2) return [0, 1, 0];
      if (s < 2.6) return [0.85 * ease((s - 2) / 0.6), 1, 0];
      if (s > 10) bite = ms;
      return [0.85 - 0.06 * Math.sin((s - 2.6) * 2) ** 2, 1, 0];
    };

    stage('jaw', 62, 1.35, (ms, W, H2, b) => {
      const [o, wake, hit] = pose(ms);
      const tx = Math.max(-1, Math.min(1, (mx - b.left - b.width / 2) / (window.innerWidth * 0.6)));
      const ty = Math.max(-1, Math.min(1, (my - b.top - b.height / 2) / (window.innerHeight * 0.7)));
      rx += (tx - rx) * 0.14;
      ry += (ty - ry) * 0.14;
      lx += (tx * 1.25 - lx) * 0.3;
      ly += (ty * 1.2 - ly) * 0.3;
      const f = P();
      f.fill(-1);
      if (!calm && o > 0.5) {
        for (let i = 0; i < N; i++) {
          const n = Math.floor(ms / 420) - i;
          const born = n * 420;
          const r = rnd(n * 31 + 5);
          if (born > fed && born > t0 + 2000) {
            f.set([(ms - born) / 2900, r() - 0.5, 0.2 + r() * 0.36, (ms - born) / 800 + r() * 6], i * 4);
          }
        }
      }
      e.grin_frame(
        out, W * H2 * 4, buf, W * H2 * 7, par, N * 4, W, H2, (ms / 1000) % 4096,
        rx * 0.52 + (calm ? 0.25 : Math.sin(ms / 2600) * 0.13),
        ry * 0.26 + 0.05, o, wake, hit,
        Math.max(-1, Math.min(1, lx)), Math.max(-1, Math.min(1, ly)),
        ease((o - 0.3) / 0.45) * (calm ? 1 : blink(ms, 0)),
        -1, 0, 0,
      );
    });

    const ROOM = 110000;
    const cloud = e.blood_alloc(ROOM * 32, 16) >>> 0;
    const cols = e.grin_heart_columns();
    let points = 0;
    let col = 0;
    let hy = 0;

    const heartStage = stage('heart', 80, 1.1, (ms, W, H2, b) => {
      if (calm) {
        H.now = H.disk;
        H.wait = H.queue;
        H.life = H.alive ? 1 : 0;
      } else {
        live(ms);
      }
      const t = Math.max(-1, Math.min(1, (mx - b.left - b.width / 2) / (window.innerWidth * 0.6)));
      hy += (t - hy) * 0.12;
      e.grin_heart(
        out, W * H2 * 4, buf, W * H2 * 7, cloud, points * 8, W, H2, (ms / 1000) % 4096,
        hy * 0.34 + (calm || !H.alive ? 0 : Math.sin(ms / 2300) * 0.1),
        (H.now / FULL) * 0.86 + 0.06, H.wait * 0.042, H.life,
      );
    });

    const scan = () => {
      if (destroyed) return;
      const end = performance.now() + 9;
      while (col < cols && performance.now() < end) {
        points = e.grin_heart_scan(cloud, ROOM * 8, points, col, col + 4);
        col += 4;
      }
      if (col < cols) {
        scanTimer = window.setTimeout(scan, 12);
      } else if (calm && heartStage) {
        heartStage.paint(performance.now());
      }
    };
    scan();

    stage('days', 95, 1, (ms, W, H2) => {
      const f = P();
      const day = bindings.getDay();
      WEEK.forEach((d, i) => {
        f.set([d[1] + (i === 6 ? 0.015 * Math.sin(ms / 500) : 0), i === day ? (calm ? 0.5 : ms / 900) : 0.35 - 0.1 * i], i * 2);
      });
      e.grin_days(out, W * H2 * 4, buf, W * H2 * 7, par, 14, W, H2, (ms / 1000) % 4096);
    });

    const CW = 8;
    const LH = 18;
    const INK = ['#f1ede8', '#8b8681', '#f1ede8', '#ff5d74'];
    const SHELL = 1700;
    const MOUTH = 1900;
    const AFTER = 1600;

    const takes = await loadDemo();
    if (destroyed) return;

    const put = (to: CanvasRenderingContext2D, left: number, x: number, y: number, text: string, style: number) => {
      const X = left + x * CW;
      const Y = 12 + y * LH;
      const on = style >= 4;
      const all = [...text];
      if (on) {
        to.fillStyle = INK[0];
        to.fillRect(X, Y, all.length * CW, LH);
      }
      to.fillStyle = on ? '#0f0e0e' : INK[style];
      to.font = (style === 2 || style === 3 ? '600 ' : '') + '13px ui-monospace,SFMono-Regular,Menlo,Consolas,"DejaVu Sans Mono",monospace';
      to.textBaseline = 'alphabetic';
      all.forEach((c, i) => {
        const n = c.charCodeAt(0);
        const cx = X + i * CW;
        if (c === ' ') return;
        if (c === '━') to.fillRect(cx, Y + 7, CW, 4);
        else if (n > 0x2580 && n < 0x2589) {
          const h = ((n - 0x2580) * (LH - 4)) / 8;
          to.fillRect(cx, Y + LH - 2 - h, CW - 1, h);
        } else if (n > 0x2800 && n < 0x2900) {
          for (let b = 0; b < 8; b++) {
            if ((n >> b) & 1) {
              const [u, v] = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]][b];
              to.fillRect(cx + 1 + u * 4, Y + 1 + v * 4.5, 2, 2);
            }
          }
        } else {
          to.fillText(c, cx, Y + 13);
        }
      });
      return x + all.length;
    };

    let mo = 0;
    let mb = 0;
    let mn = 0;
    const grins = (pen: CanvasRenderingContext2D, t: number, ms: number, cols2: number, rows2: number, left: number) => {
      const high = rows2 - 2;
      const wide = Math.min(cols2 - 2, Math.floor((high * 16) / 5));
      const w = wide * 2;
      const h = high * 4;
      const k = w * h;
      if (k !== mn) {
        if (mn) {
          e.blood_free(mo, mn * 4);
          e.blood_free(mb, mn * 28);
        }
        mn = k;
        mo = e.blood_alloc(k * 4, 16) >>> 0;
        mb = e.blood_alloc(k * 28, 16) >>> 0;
      }
      const at = 1.3;
      const after = t - at - 0.1;
      const shut = Math.max(0, Math.min(1, (t - at) / 0.1));
      const open = after >= 0 ? 0.85 * ease((after - 0.7) / 0.5) : 0.85 * ease((t - 0.35) / 0.4) * (1 - shut * shut);
      const yaw = 0.42 * Math.sin((t - 0.75) * 2);
      const f = P();
      f.fill(-1);
      for (let i = 0; i < 4; i++) f.set([(t - 0.35 * i) / 1.1, 0.3 - 0.2 * i, 0.3 + 0.08 * i, t + i], i * 4);
      e.grin_frame(mo, k * 4, mb, k * 7, par, 16, w, h, (ms / 1000) % 4096, yaw, 0.05, open, ease(t / 0.45), after >= 0 ? Math.max(0, 1 - after) : 0, yaw, 0, ease((open - 0.3) / 0.45));
      const a = new Uint8Array(e.memory.buffer, mo, k * 4);
      const X0 = left + Math.floor((cols2 - wide) / 2) * CW;
      const Y0 = 12 + LH;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (!a[i + 3] || a[i] < 110) continue;
          pen.fillStyle = a[i + 1] < 100 ? INK[3] : INK[0];
          pen.fillRect(X0 + x * 4, Math.round(Y0 + y * 4.5), 3, 3);
        }
      }
    };

    if (takes) {
      const rate = Math.round(Math.min(...takes.map((t) => t.rate)) / 100) * 100;
      const slowest = (Math.ceil(Math.max(...takes.map((t) => t.slowest)) / 10) / 100).toFixed(2);
      bindings.onRateReady(`${rate.toLocaleString('en')} logs a second. Every key answers within ${slowest} s.`);

      const paper = document.createElement('canvas');
      const pen = paper.getContext('2d', { willReadFrequently: true })!;
      const glass = $<HTMLCanvasElement>('glass');
      const top = glass?.getContext('2d');
      let ink = 0;
      let glow = 0;
      let have = 0;
      let begin = 0;
      let before = 0;
      let take: DemoTake | null = null;
      let at = 0;
      let lines: [string, number][][] = [];
      let was = '';
      let lastTold = '\u00a0';

      if (glass && top) {
        stage('tube', 50, 1, (ms, W, H2) => {
          const n = W * H2;
          const next = takes[W >= 84 * CW + 16 ? 0 : 1];
          if (ms - before > 1500 || next !== take) {
            begin = ms;
            take = next;
            at = 0;
            lines = [];
            was = '';
          }
          before = ms;
          if (n !== have) {
            if (have) {
              e.blood_free(ink, have * 4);
              e.blood_free(glow, have * 4);
            }
            have = n;
            ink = e.blood_alloc(n * 4, 16) >>> 0;
            glow = e.blood_alloc(n * 4, 16) >>> 0;
            new Uint8Array(e.memory.buffer, glow, n * 4).fill(0);
            paper.width = W;
            paper.height = H2;
            was = '';
          }
          const fine = Math.min(3, window.devicePixelRatio || 1);
          if (glass.width !== Math.round(W * fine) || glass.height !== Math.round(H2 * fine)) {
            glass.width = Math.round(W * fine);
            glass.height = Math.round(H2 * fine);
            was = '';
          }
          const all = SHELL + MOUTH + take.end + AFTER;
          let t = calm ? SHELL + MOUTH + take.still : ms - begin;
          if (t >= all) {
            begin = ms;
            t = 0;
            at = 0;
            lines = [];
          }
          const s = t - SHELL - MOUTH;
          const left = Math.floor((W - take.cols * CW) / 2);
          while (at < take.frames.length && take.frames[at][0] <= s) {
            for (const [y, runs] of take.frames[at][1]) lines[y] = runs;
            at++;
          }
          const shell = t < SHELL || s >= take.end;
          const typed = '$ devour tui'.slice(0, t < SHELL ? 2 + Math.max(0, Math.floor((t - 450) / 85)) : 2) + (t % 900 < 520 ? '_' : '');
          const mouth = !shell && s < 0;
          const key = mouth ? 'm' + ms : shell ? typed : 'r' + at;
          if (key !== was) {
            was = key;
            for (const [to, k] of [[pen, 1], [top, fine]] as [CanvasRenderingContext2D, number][]) {
              to.setTransform(k, 0, 0, k, 0, 0);
              to.clearRect(0, 0, W, H2);
              if (shell) put(to, left, 0, 0, typed, 0);
              else if (mouth) {
                if (to === pen) grins(pen, (t - SHELL) / 1000, ms, take.cols, take.rows, left);
                else {
                  to.imageSmoothingEnabled = false;
                  to.drawImage(paper, 0, 0);
                }
              } else {
                lines.forEach((runs, y) => {
                  let x = 0;
                  for (const [text, style] of runs) x = put(to, left, x, y, text, style);
                });
              }
            }
          }
          let told = '';
          if (!calm && !shell && !mouth) {
            for (const [when, name] of take.keys) {
              if (when <= s && s - when < 900) told += (told ? ' ' : '') + name;
            }
          }
          const nextTold = told || '\u00a0';
          if (nextTold !== lastTold) {
            lastTold = nextTold;
            bindings.onPressedChange(nextTold);
          }
          new Uint8Array(e.memory.buffer, ink, n * 4).set(pen.getImageData(0, 0, W, H2).data);
          e.grin_screen(out, n * 4, ink, n * 4, glow, n, W, H2, (ms / 1000) % 4096, calm ? 1 : 0);
        });
      }
    }

    stage('race', 45, 1.1, (ms, W, H2) => {
      const n = bindings.getRaceValues();
      const big = Math.max(...n);
      const low = Math.min(...n);
      const gate = 26;
      const long = W - gate - 28;
      const to = (x: number) => gate + Math.max(3, (x / big) * long);
      R.start ||= ms;
      const k = calm ? 1 : Math.min(1, (ms - R.start) / 2400);
      bindings.onRaceProgress(k);
      const f = P();
      n.forEach((x, i) => f.set([((i + 0.5) * H2) / n.length, Math.min(to(x), gate + k * long), to(x), x === low ? 1 : 0], i * 4));
      e.grin_race(out, W * H2 * 4, par, n.length * 4, W, H2, (ms / 1000) % 4096, gate + k * long >= to(low) ? to(low) : -1);
    });

    const GATE = 26;
    const lane = (at: number, W: number, H2: number, head: number, to: number, won: number, line: number, t: number) => {
      P().set([H2 / 2, head, to, won]);
      e.grin_race(at, W * H2 * 4, par, 4, W, H2, t % 4096, line);
    };
    const redden = (d: Uint8Array, i: number) => {
      if (d[i + 3]) {
        d[i] = 227;
        d[i + 1] = 33;
        d[i + 2] = 63;
      }
    };
    const clear = (W: number, H2: number) => new Uint8Array(e.memory.buffer, out, W * H2 * 4).fill(0);

    stage('beats', 45, 1.1, (ms, W, H2) => {
      clear(W, H2);
      const h = Math.floor(H2 / UPS.length);
      const end = W - 34;
      UPS.forEach(([, bad], r) => lane(out + r * h * W * 4, W, h, end, end, bad ? 0 : 1, bad ? GATE + (end - GATE) * (1 - bad / HALF) : -1, ms / 1000 + r * 37));
    });

    stage('month', 45, 1.1, (ms, W, H2) => {
      lane(out, W, H2, W - 34, W - 34, 1, -1, ms / 1000);
      const d = new Uint8Array(e.memory.buffer, out, W * H2 * 4);
      const a = Math.round(W * 0.67);
      const z = Math.round(W * 0.71);
      for (let y = 0; y < H2; y++) for (let x = a; x < z; x++) redden(d, (y * W + x) * 4);
    });

    stage('fall', 45, 1.1, (ms, W, H2) => {
      clear(W, H2);
      const h = Math.floor(H2 / STEPS.length);
      const now = calm ? 700 : Math.min(700, (((ms / 1000) % 5) / 2.6) * 640);
      const to = (v: number) => Math.round((v / 650) * (W - 30));
      STEPS.forEach(([, at, long, bad], r) => {
        if (now < at) return;
        const x0 = to(at);
        const end = GATE + Math.max(4, to(at + long) - x0);
        const head = Math.min(end, GATE + to(now) - x0);
        lane(buf, W, h, head, end, bad ? 1 : 0, -1, ms / 1000 + r * 37);
        const from = new Uint8Array(e.memory.buffer, buf, W * h * 4);
        const d = new Uint8Array(e.memory.buffer, out, W * H2 * 4);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            const X = x - GATE + x0;
            if (!from[i + 3] || X < 0 || X >= W) continue;
            const k = ((y + r * h) * W + X) * 4;
            d.set(from.subarray(i, i + 4), k);
            if (bad) redden(d, k);
          }
        }
      });
    });

    let lastRung = false;
    stage('bell', 120, 1.4, (ms, W, H2, b) => {
      const c = (ms / 1000) % 7.5;
      const ring = calm || c < 3 ? 0 : Math.min(1, (c - 3) * 5) * Math.exp(-(c - 3) * 0.5) * Math.min(1, (7.5 - c) * 1.5);
      const x = Math.max(-1, Math.min(1, (mx - b.left - b.width / 2) / 400));
      const y = Math.max(-1, Math.min(1, (my - b.top - b.height * 0.6) / 400));
      const on = ring > 0.25;
      if (on !== lastRung) {
        lastRung = on;
        bindings.onRungChange(on);
      }
      e.grin_bell(out, W * H2 * 4, buf, W * H2 * 7, W, H2, (ms / 1000) % 4096, ring, x, y);
    });

    {
      const JAWS = 5;
      const YAW = -0.6;
      const small = e.blood_alloc(34 * 34 * 4, 16) >>> 0;
      e.grin_skull_small(small, 34 * 34);
      let at = 0;
      let sRoom = 0;
      let w = 0;
      let h = 0;
      let jaw = 0;
      let row = 0;
      const skullStage = stage('skull', 80, 1.4, (ms, W, H2) => {
        if (W !== w || H2 !== h) {
          clearTimeout(skullTimer);
          if (sRoom) e.blood_free(at, sRoom);
          sRoom = W * H2 * 8 * JAWS;
          at = e.blood_alloc(sRoom, 16) >>> 0;
          w = W;
          h = H2;
          jaw = row = 0;
          make();
        }
        const t = ms / 1000;
        const biteIdx = calm ? 2 : Math.round((JAWS - 1) * Math.abs(Math.sin(t * 2.6)) ** 0.7);
        if (!jaw) {
          clear(W, H2);
          return;
        }
        e.grin_skull(out, W * H2 * 4, at + Math.min(biteIdx, jaw - 1) * W * H2 * 8, W * H2 * 2, small, 34 * 34, W, H2, t % 4096, YAW);
      });
      const make = () => {
        if (destroyed || jaw === JAWS) return;
        const end = performance.now() + 7;
        while (jaw < JAWS && performance.now() < end) {
          e.grin_skull_shape(at + jaw * w * h * 8, w * h * 2, w, h, 0.08 + 0.07 * jaw, YAW, row, row + 3);
          row += 3;
          if (row >= h) {
            row = 0;
            jaw++;
            if (calm && jaw === 3 && skullStage) skullStage.paint(performance.now());
          }
        }
        skullTimer = window.setTimeout(make, 14);
      };
    }

    stage('keyhole', 150, 1.4, (ms, W, H2, b) => {
      const t = ms / 1000;
      const x = Math.max(-1, Math.min(1, (mx - b.left - b.width / 2) / 420));
      const y = Math.max(-1, Math.min(1, (my - b.top - b.height * 0.42) / 420));
      const c = t % 19;
      const near = calm ? 1 : c < 16 ? 1 : c < 16.5 ? 1 - (c - 16) * 2 : c < 18 ? 0 : c - 18;
      e.grin_keyhole(out, W * H2 * 4, W, H2, t % 4096, x, y, calm ? 1 : blink(ms, 2), near);
    });

    stage('sewn', 200, 1.4, (ms, W, H2, b) => {
      const t = ms / 1000;
      const x = Math.max(-1, Math.min(1, (mx - b.left - b.width / 2) / 400)) * 0.7 + (calm ? 0 : 0.3 * Math.sin(t * 1.9));
      const y = Math.max(-1, Math.min(1, (b.top + b.height / 2 - my) / 400));
      e.grin_sewn(out, W * H2 * 4, W, H2, t % 4096, x, y, calm ? 0 : Math.max(0, Math.sin(t * 0.8)) ** 6);
    });

    stage('eyes', 78, 1, (ms, W, H2, b, k) => {
      const f = P();
      const n = 5;
      const slot = W / n;
      const r = Math.min(slot * 0.335, H2 * 0.4);
      const svc = bindings.getSvc();
      let c = 0;
      f.fill(0);
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * slot;
        const y = H2 * 0.55;
        const dx = (mx - b.left) / k - x;
        const dy = (my - b.top) / k - y;
        const far = Math.hypot(dx, dy) + 60;
        const on = svc < 0 || svc === i - 1;
        const s = i ? WHO[i - 1] : 'all';
        const sore = s === 'pay' ? 1 : 0;
        const lid = (s === 'mail' ? 0.66 : 1) * (on ? 1 : 0.2) * (calm ? 1 : blink(ms, i));
        f.set([x, y, r, dx / far, dy / far, lid, svc === i - 1 ? 0.95 : sore ? 0.12 : 0.45, sore], c++ * 8);
      }
      e.grin_eyes(out, W * H2 * 4, par, c * 8, W, H2, (ms / 1000) % 4096);
    });

    loopFn = (ms: number) => {
      if (destroyed || held) return;
      let busy = false;
      for (const s of stages) {
        if (s.seen && !busy && ms - s.last > s.every) {
          s.paint(ms);
          busy = true;
        }
      }
      rafId = requestAnimationFrame(loopFn!);
    };

    if (!calm) {
      rafId = requestAnimationFrame(loopFn);
    }
  })();

  return { redraw, chew, togglePause, destroy };
}
