/**
 * The snow renderer (owner 2026-12-07). It draws every flake of one layer
 * into one canvas, so the page composites one layer instead of one per flake.
 * At 156 flakes the per-flake CSS layers held the dashboard at 30-50fps on a
 * 100Hz screen; with a quarter of them it ran at full rate.
 *
 * `snowProgram` must stay self-contained: no imports and no reference to
 * anything outside its own body. `snowfall.tsx` runs it inside a Worker built
 * from `snowProgram.toString()` (so snow keeps falling while the page's main
 * thread is busy), or on the main thread where a canvas cannot move to a
 * worker. Messages it accepts:
 *
 * - `init`: { canvas, flakes, width, height, dpr, dark }
 * - `resize`: { width, height, dpr }
 * - `theme`: { dark }
 * - `rate`: { rate } (scroll tempo; negative plays the fall backwards)
 * - `visible`: { visible }
 */

export type SnowFlakeSpec = {
  left: number; // % of the width
  size: number; // px
  opacity: number;
  fall: number; // seconds per crossing
  delay: number; // seconds, negative: starts part-way down
  sway: number; // px, full swing
  star: boolean;
  phoneHidden: boolean;
};

export type SnowScope = {
  onmessage: ((event: { data: Record<string, unknown> }) => void) | null;
  requestAnimationFrame: (cb: (time: number) => void) => number;
  cancelAnimationFrame: (id: number) => void;
  makeCanvas: (width: number, height: number) => OffscreenCanvas | HTMLCanvasElement;
};

export function snowProgram(scope: SnowScope): void {
  type Flake = SnowFlakeSpec & { sprite: OffscreenCanvas | HTMLCanvasElement | null; half: number };
  type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

  const REM = 16;
  const SWINGS = 6; // side-to-side swings per crossing
  const PHONE_MAX = 768; // below this width, phone-hidden flakes stay hidden
  const TILT = (20 * Math.PI) / 180;

  let ctx: Ctx | null = null;
  let canvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  let flakes: Flake[] = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let dark = false;
  let rate = 1;
  let visible = true;
  let clock = 0; // seconds of snow time
  let last = -1;
  let frame = 0;

  // Gentle ease per swing: slows at each turn, never stops.
  const ease = (u: number) => u + (u * u * (3 - 2 * u) - u) * 0.6;

  // One small pre-drawn image per flake, so a frame is only drawImage calls.
  const buildSprite = (f: Flake) => {
    const pad = 6;
    const box = Math.ceil(f.size + pad * 2);
    const sprite = scope.makeCanvas(box * dpr, box * dpr);
    const c = sprite.getContext("2d") as Ctx | null;
    if (!c) return;
    c.scale(dpr, dpr);
    const mid = box / 2;
    if (f.star) {
      c.translate(mid, mid);
      const k = f.size / 24; // viewBox -12..12
      c.scale(k, k);
      c.strokeStyle = "#fff";
      c.lineWidth = 1.6;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.shadowColor = dark ? "rgba(255,255,255,0.5)" : "rgba(30,64,175,0.6)";
      c.shadowBlur = (dark ? 3 : 1.5) / k;
      for (let a = 0; a < 3; a += 1) {
        c.save();
        c.rotate((a * Math.PI) / 3);
        c.beginPath();
        c.moveTo(0, -11);
        c.lineTo(0, 11);
        c.moveTo(-3, -8);
        c.lineTo(0, -5);
        c.lineTo(3, -8);
        c.moveTo(-3, 8);
        c.lineTo(0, 5);
        c.lineTo(3, 8);
        c.stroke();
        c.restore();
      }
    } else {
      const r = f.size / 2;
      if (dark) {
        c.shadowColor = "rgba(255,255,255,0.45)";
        c.shadowBlur = 4;
      } else {
        c.shadowColor = "rgba(37,99,235,0.25)";
        c.shadowBlur = 3;
      }
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(mid, mid, r, 0, Math.PI * 2);
      c.fill();
      if (!dark) {
        // Thin crisp edge, so white shows on the pale light-mode ground.
        c.shadowBlur = 0;
        c.strokeStyle = "rgba(71,105,160,0.4)";
        c.lineWidth = 0.75;
        c.beginPath();
        c.arc(mid, mid, r + 0.375, 0, Math.PI * 2);
        c.stroke();
      }
    }
    f.sprite = sprite;
    f.half = box / 2;
  };

  const buildSprites = () => {
    for (const f of flakes) buildSprite(f);
  };

  const draw = () => {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const phone = width < PHONE_MAX;
    const top = -3.5 * REM;
    const travel = height + 5 * REM;
    for (const f of flakes) {
      if (!f.sprite || (phone && f.phoneHidden)) continue;
      let p = ((clock - f.delay) / f.fall) % 1;
      if (p < 0) p += 1;
      const seg = Math.floor(p * SWINGS);
      const e = ease(p * SWINGS - seg);
      const dir = seg % 2 === 0 ? 1 : -1; // even swings go left to right
      const swing = (e - 0.5) * dir; // -0.5..0.5
      const x = (f.left / 100) * width + f.sway * swing;
      const y = top + ((seg + e) / SWINGS) * travel;
      const alpha = dark ? f.opacity : Math.min(0.95, f.opacity * 1.6);
      ctx.globalAlpha = alpha;
      if (f.star) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(x + f.half, y + f.half);
        ctx.rotate(swing * 2 * TILT);
        ctx.drawImage(f.sprite, -f.half, -f.half, f.half * 2, f.half * 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.drawImage(f.sprite, x, y, f.half * 2, f.half * 2);
      }
    }
    ctx.globalAlpha = 1;
  };

  // Every redraw makes the browser re-blur each frosted panel the snow crosses,
  // which is the whole cost on a weak GPU. Snow drifts ~1px per 30fps frame,
  // so 30 redraws a second look the same as 100; only the fast scroll tempo
  // redraws every frame.
  const CALM_INTERVAL = 1000 / 30;
  let drawnAt = -1;

  const tick = (now: number) => {
    frame = 0;
    if (last >= 0) {
      // Cap the step, so a long pause does not jump every flake.
      const dt = Math.min(0.1, (now - last) / 1000);
      clock += dt * rate;
    }
    last = now;
    const calm = Math.abs(rate) <= 1.5;
    // 2ms slack, so a 30fps target on a 60Hz screen lands on every 2nd frame.
    if (!calm || drawnAt < 0 || now - drawnAt >= CALM_INTERVAL - 2) {
      drawnAt = now;
      draw();
    }
    schedule();
  };

  const schedule = () => {
    if (!frame && visible && ctx) frame = scope.requestAnimationFrame(tick);
  };

  const stop = () => {
    if (frame) scope.cancelAnimationFrame(frame);
    frame = 0;
    last = -1;
  };

  const size = (w: number, h: number, ratio: number) => {
    width = w;
    height = h;
    const ratioChanged = ratio !== dpr;
    dpr = ratio;
    if (canvas) {
      canvas.width = Math.max(1, Math.round(w * ratio));
      canvas.height = Math.max(1, Math.round(h * ratio));
    }
    if (ratioChanged) buildSprites();
  };

  scope.onmessage = (event) => {
    const d = event.data;
    switch (d.type) {
      case "init": {
        canvas = d.canvas as OffscreenCanvas | HTMLCanvasElement;
        ctx = canvas.getContext("2d") as Ctx | null;
        flakes = (d.flakes as SnowFlakeSpec[]).map((f) => Object.assign({ sprite: null, half: 0 }, f));
        dark = Boolean(d.dark);
        dpr = Number(d.dpr) || 1;
        size(Number(d.width), Number(d.height), dpr);
        buildSprites();
        schedule();
        break;
      }
      case "resize":
        size(Number(d.width), Number(d.height), Number(d.dpr) || 1);
        draw();
        break;
      case "theme":
        dark = Boolean(d.dark);
        buildSprites();
        draw();
        break;
      case "rate":
        rate = Number(d.rate);
        break;
      case "visible":
        visible = Boolean(d.visible);
        if (visible) schedule();
        else stop();
        break;
      case "stop":
        visible = false;
        stop();
        break;
    }
  };
}
