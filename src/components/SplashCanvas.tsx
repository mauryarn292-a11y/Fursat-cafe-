import { useEffect, useRef, useState } from "react";
import {
  ASSETS,
  SPLASH_RING_KNOTS,
  clamp,
  createSeededRng,
  higgsWrap,
  lerp,
  sampleKnots,
  seg,
  smooth,
} from "../lib/constants";

interface SplashCanvasProps {
  onEnter: () => void;
  onComplete: () => void;
}

interface Pt {
  x: number;
  y: number;
  nx: number;
  ny: number;
  w: number;
}

const LIQUID_LAYERS = [
  { scale: 1.0, shift: 0.0, fill: "#8A4F22", shadow: true },
  { scale: 0.86, shift: -0.03, fill: "#C98340", shadow: false },
  { scale: 0.5, shift: -0.1, fill: "#E3A764", shadow: false },
  { scale: 0.14, shift: -0.24, fill: "rgba(255,236,206,0.92)", shadow: false },
] as const;

export function SplashCanvas({ onEnter, onComplete }: SplashCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [removed, setRemoved] = useState(false);
  const onEnterRef = useRef(onEnter);
  const onCompleteRef = useRef(onComplete);
  onEnterRef.current = onEnter;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || window.scrollY > 20) {
      document.documentElement.classList.remove("splash-lock");
      document.documentElement.classList.add("in");
      onEnterRef.current();
      onCompleteRef.current();
      setRemoved(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onEnterRef.current();
      onCompleteRef.current();
      setRemoved(true);
      return;
    }

    document.documentElement.classList.add("splash-lock");

    // Offscreen canvas for dark screen + destination-out cutout
    const darkCanvas = document.createElement("canvas");
    const darkCtx = darkCanvas.getContext("2d");

    // Preload pour still (W=1280)
    const pourImg = new Image();
    pourImg.crossOrigin = "anonymous";
    let pourLoaded = false;
    pourImg.onload = () => {
      pourLoaded = true;
    };
    pourImg.src = higgsWrap(ASSETS.pourStillRaw, 1280, 85);

    // Seeded random geometry (seed 7)
    const rnd = createSeededRng(7);
    const tailDrops = Array.from({ length: 12 }, () => ({
      u: rnd() * 1.4,
      v: 0.3 + rnd() * 0.7,
      s: 0.05 + rnd() * 0.08,
      j: rnd() - 0.5,
    }));
    const ringDrops = Array.from({ length: 34 }, () => ({
      a: rnd() * Math.PI * 2,
      v: 0.25 + rnd() * 0.6,
      s: 0.06 + rnd() * 0.12,
      d: rnd() * 0.25,
    }));

    const PHI0 = -Math.PI / 2 - 0.7;
    const U0 = -1.2;
    const UEND = 3.05 * Math.PI + 0.4;

    let dpr = 1;
    let W = 1;
    let H = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      darkCanvas.width = canvas.width;
      darkCanvas.height = canvas.height;
    };
    resize();
    window.addEventListener("resize", resize);

    function drawBlob(
      target: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      angle: number,
    ) {
      if (size <= 0.4) return;
      target.save();
      target.translate(x, y);
      target.rotate(angle);
      target.fillStyle = "#C98340";
      target.beginPath();
      target.ellipse(0, 0, size * 1.35, size, 0, 0, Math.PI * 2);
      target.fill();
      target.fillStyle = "rgba(255,236,206,0.85)";
      target.beginPath();
      target.arc(-size * 0.3, -size * 0.32, size * 0.28, 0, Math.PI * 2);
      target.fill();
      target.restore();
    }

    function computeNormals(pts: Pt[], closed: boolean) {
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const p0 = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
        const p1 = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        pts[i].nx = -dy / len;
        pts[i].ny = dx / len;
      }
    }

    function drawGlossyBand(
      target: CanvasRenderingContext2D,
      pts: Pt[],
      closed: boolean,
      alpha: number,
    ) {
      if (pts.length < 3 || alpha <= 0.005) return;
      let maxW = 0;
      for (let i = 0; i < pts.length; i++) {
        if (pts[i].w > maxW) maxW = pts[i].w;
      }
      target.save();
      target.globalAlpha = alpha;
      for (const layer of LIQUID_LAYERS) {
        target.beginPath();
        const n = pts.length;
        // Outer edge forward
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const off = p.w * (0.5 * layer.scale + layer.shift);
          const ox = p.x + p.nx * off;
          const oy = p.y + p.ny * off;
          if (i === 0) target.moveTo(ox, oy);
          else target.lineTo(ox, oy);
        }
        if (closed) {
          target.closePath();
          // Inner edge backward as subpath for evenodd fill
          for (let i = n - 1; i >= 0; i--) {
            const p = pts[i];
            const off = p.w * (-0.5 * layer.scale + layer.shift);
            const ix = p.x + p.nx * off;
            const iy = p.y + p.ny * off;
            if (i === n - 1) target.moveTo(ix, iy);
            else target.lineTo(ix, iy);
          }
          target.closePath();
        } else {
          // Inner edge backward to close open band
          for (let i = n - 1; i >= 0; i--) {
            const p = pts[i];
            const off = p.w * (-0.5 * layer.scale + layer.shift);
            target.lineTo(p.x + p.nx * off, p.y + p.ny * off);
          }
          target.closePath();
        }

        target.fillStyle = layer.fill;
        if (layer.shadow) {
          target.shadowColor = "rgba(0,0,0,0.35)";
          target.shadowBlur = maxW * 0.35;
        } else {
          target.shadowColor = "transparent";
          target.shadowBlur = 0;
        }
        target.fill(closed ? "evenodd" : "nonzero");
      }
      target.restore();
    }

    let rafId = 0;
    let startMs = 0;
    let entered = false;
    let firstFrame = true;

    const frame = (nowMs: number) => {
      if (firstFrame) {
        firstFrame = false;
        startMs = nowMs;
        canvas.style.background = "transparent";
      }

      const t = Math.min((nowMs - startMs) / 1000, 2.05);

      if (!entered && t > 1.16) {
        entered = true;
        document.documentElement.classList.add("in");
        onEnterRef.current();
      }

      const cx = W * 0.5;
      const cy = H * 0.5;
      const diag = Math.hypot(W, H) * 0.5;
      const Rd = Math.min(Math.max(W * 0.06, Math.min(W, H) * 0.09), Math.min(W, H) * 0.11);

      const R =
        t < 1.16
          ? 1.5 * Rd
          : Math.max(1.5 * Rd, sampleKnots(t, SPLASH_RING_KNOTS) * diag);

      const ringW =
        t < 1.16
          ? 0
          : lerp(0.5 * Rd, diag * lerp(0.12, 0.19, seg(t, 1.24, 1.9)), seg(t, 1.16, 1.24));

      const S = R / (1.5 * Rd);
      const spR = (u: number) => Rd * (1.45 + 3.4 * Math.exp(-u / 1.5)) * S;
      const thick = 1 + 0.55 * seg(t, 1.0, 1.2);
      const spW = (u: number) =>
        Rd * (0.16 + 0.4 * smooth((u - 0.8 * Math.PI - 0.4) / (1.6 * Math.PI))) * thick * Math.pow(S, 0.55);

      // Clear main canvas
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // 1. Dark screen with vignette + cutout + fade
      const bgA = 1 - smooth(seg(t, 1.22, 1.55));
      if (bgA > 0.004 && darkCtx) {
        darkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        darkCtx.globalCompositeOperation = "source-over";
        darkCtx.clearRect(0, 0, W, H);
        darkCtx.fillStyle = "#1C130E";
        darkCtx.fillRect(0, 0, W, H);

        const vig = darkCtx.createRadialGradient(cx, cy, diag * 0.3, cx, cy, diag);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,0,0,0.35)");
        darkCtx.fillStyle = vig;
        darkCtx.fillRect(0, 0, W, H);

        if (t >= 1.16) {
          const cutR = Math.max(0, R - ringW * 0.3);
          if (cutR > 0.5) {
            darkCtx.globalCompositeOperation = "destination-out";
            darkCtx.fillStyle = "#000";
            darkCtx.beginPath();
            darkCtx.arc(cx, cy, cutR, 0, Math.PI * 2);
            darkCtx.fill();
          }
        }

        if (bgA < 0.999) {
          darkCtx.globalCompositeOperation = "destination-out";
          darkCtx.fillStyle = `rgba(0,0,0,${1 - bgA})`;
          darkCtx.fillRect(0, 0, W, H);
        }

        ctx.drawImage(darkCanvas, 0, 0, W, H);
      }

      // 2. Center amber coffee drop
      const dropA = smooth(seg(t, 0, 0.25)) * (1 - smooth(seg(t, 1.16, 1.26)));
      if (dropA > 0.005) {
        ctx.save();
        ctx.globalAlpha = dropA;
        if (t < 0.25) {
          ctx.filter = `blur(${(1 - t / 0.25) * 10}px)`;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, Rd, 0, Math.PI * 2);
        ctx.clip();

        ctx.fillStyle = "#D98A3E";
        ctx.fillRect(cx - Rd, cy - Rd, Rd * 2, Rd * 2);

        if (pourLoaded && pourImg.naturalWidth > 0) {
          const drawH = 2.5 * Rd;
          const drawW = drawH * (pourImg.naturalWidth / pourImg.naturalHeight);
          ctx.save();
          ctx.globalAlpha = dropA * 0.7;
          ctx.drawImage(pourImg, cx - 0.25 * drawW, cy - 0.5 * drawH, drawW, drawH);
          ctx.restore();
        }

        ctx.filter = "none";
        const shade = ctx.createRadialGradient(
          cx - 0.3 * Rd,
          cy - 0.35 * Rd,
          0.1 * Rd,
          cx,
          cy,
          Rd,
        );
        shade.addColorStop(0, "rgba(255,205,140,0.25)");
        shade.addColorStop(0.75, "rgba(214,138,62,0.35)");
        shade.addColorStop(1, "rgba(150,80,30,0.75)");
        ctx.fillStyle = shade;
        ctx.fillRect(cx - Rd, cy - Rd, Rd * 2, Rd * 2);

        ctx.restore();

        // Thin rim highlight arc
        ctx.save();
        ctx.globalAlpha = dropA * 0.8;
        ctx.strokeStyle = "rgba(255,226,180,0.7)";
        ctx.lineWidth = Math.max(1, 0.04 * Rd);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, Rd - ctx.lineWidth * 0.5, 0.95 * Math.PI, 1.6 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Spiral stream band
      const streamA = 1 - smooth(seg(t, 1.24, 1.5));
      if (t >= 0.42 && streamA > 0.005) {
        const head =
          t < 0.52
            ? lerp(U0, 0, seg(t, 0.42, 0.52))
            : UEND * Math.pow(seg(t, 0.52, 1.18), 1.1);
        const tailU = lerp(U0, 1.1 * Math.PI + 0.4, smooth(seg(t, 0.95, 1.35)));
        if (head > tailU + 0.02) {
          const span = head - tailU;
          const samples = Math.max(10, Math.ceil(span / 0.03));
          const tailMoving = tailU > U0 + 0.002;
          const pts: Pt[] = [];
          for (let i = 0; i <= samples; i++) {
            const u = tailU + (span * i) / samples;
            const phi = PHI0 - u;
            const r = spR(u);
            let taper = 0.75 + 0.25 * smooth((head - u) / 0.25);
            if (tailMoving) {
              taper *= smooth((u - tailU) / 0.5);
            }
            taper = Math.max(0.35, taper);
            pts.push({
              x: cx + Math.cos(phi) * r,
              y: cy + Math.sin(phi) * r,
              nx: 0,
              ny: 0,
              w: spW(u) * taper,
            });
          }
          computeNormals(pts, false);
          drawGlossyBand(ctx, pts, false, streamA);

          // Rounded blob capping head
          const headPt = pts[pts.length - 1];
          const prevPt = pts[pts.length - 2];
          const headAngle = Math.atan2(headPt.y - prevPt.y, headPt.x - prevPt.x);
          ctx.save();
          ctx.globalAlpha = streamA;
          drawBlob(ctx, headPt.x, headPt.y, headPt.w * 0.55, headAngle);
          ctx.restore();
        }
      }

      // 4. Tail drops (12)
      const tailK = seg(t, 0.95, 1.5);
      if (tailK > 0 && tailK < 1) {
        const dropAlpha = 1 - smooth(seg(t, 1.32, 1.52));
        ctx.save();
        ctx.globalAlpha = dropAlpha;
        for (const d of tailDrops) {
          const ang = PHI0 - d.u + 0.3 * d.j;
          const rad = spR(d.u) + Rd * d.v * 2.5 * tailK;
          const x = cx + Math.cos(ang) * rad;
          const y = cy + Math.sin(ang) * rad + 1.6 * Rd * tailK * tailK;
          const size = Rd * d.s * (1 - 0.6 * tailK);
          drawBlob(ctx, x, y, size, ang + Math.PI * 0.35);
        }
        ctx.restore();
      }

      // 5. Bursting closed ring (from 1.12 s)
      if (t >= 1.12) {
        const ringA = smooth(seg(t, 1.12, 1.16));
        const N = 140;
        const pts: Pt[] = [];
        const baseW = Math.max(0.5 * Rd, ringW);
        for (let i = 0; i < N; i++) {
          const phi = (i / N) * Math.PI * 2;
          const r =
            R *
            (1 +
              0.05 * Math.sin(3 * phi + 5 * t) +
              0.025 * Math.sin(5 * phi - 3.2 * t));
          const w = baseW * (1 + 0.22 * Math.sin(2 * phi + 1.3 + 2 * t));
          pts.push({
            x: cx + Math.cos(phi) * r,
            y: cy + Math.sin(phi) * r,
            nx: 0,
            ny: 0,
            w,
          });
        }
        computeNormals(pts, true);
        drawGlossyBand(ctx, pts, true, ringA);
      }

      // 6. Ring drops (34)
      if (t >= 1.2) {
        ctx.save();
        for (const d of ringDrops) {
          const k = clamp((t - 1.2 - 0.5 * d.d) / 0.7, 0, 1);
          if (k <= 0 || k >= 1) continue;
          const rad = R + ringW * 0.5 + diag * d.v * k * 0.6;
          const x = cx + Math.cos(d.a) * rad;
          const y = cy + Math.sin(d.a) * rad;
          const size = Rd * d.s * (1 - 0.5 * k) * Math.pow(S, 0.3);
          ctx.globalAlpha = 1 - smooth(seg(k, 0.72, 1));
          drawBlob(ctx, x, y, size, d.a);
        }
        ctx.restore();
      }

      if (t >= 2.05) {
        document.documentElement.classList.remove("splash-lock");
        onCompleteRef.current();
        setRemoved(true);
        return;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.documentElement.classList.remove("splash-lock");
    };
  }, []);

  if (removed) return null;
  return <canvas id="splash" ref={canvasRef} aria-hidden="true" />;
}
