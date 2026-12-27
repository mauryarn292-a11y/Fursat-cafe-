import { useEffect, useRef } from "react";
import {
  ASSETS,
  FILM_REEL_KNOTS,
  clamp,
  higgsWrap,
  lerp,
  sampleKnots,
  seg,
  smooth,
} from "../lib/constants";

export interface ScrollFilmTelemetry {
  reelTime: number;
  filmTime: number;
  diveQ: number;
  revealProgress: number;
  navOpacity: number;
  vortexShift: number;
  section: "home" | "signatures";
}

interface ScrollFilmStageProps {
  entered: boolean;
  getNavHeight: () => number;
  getStreamCanvas: () => HTMLCanvasElement | null;
  onFrameUpdate: (data: ScrollFilmTelemetry) => void;
}

const VERT_SRC = `
attribute vec2 aPos;
attribute vec2 aUv;
varying vec2 v;
void main() {
  v = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Exact chroma key shader from Section 6 of the brief
const FRAG_SRC = `
precision mediump float;
uniform sampler2D tex;
varying vec2 v;
void main() {
  vec3 c = texture2D(tex, v).rgb;
  float m = max(c.r, c.b);
  float a = 1.0 - smoothstep(0.06, 0.32, c.g - m);
  c.g = min(c.g, min(m * 0.96, (c.r + c.b) * 0.5 + 0.05));
  gl_FragColor = vec4(c * a, a);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

export function ScrollFilmStage({
  entered,
  getNavHeight,
  getStreamCanvas,
  onFrameUpdate,
}: ScrollFilmStageProps) {
  const filmRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const headRef = useRef<HTMLDivElement | null>(null);
  const cremaRef = useRef<HTMLDivElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);

  const enteredRef = useRef(entered);
  const getNavHeightRef = useRef(getNavHeight);
  const getStreamCanvasRef = useRef(getStreamCanvas);
  const onFrameUpdateRef = useRef(onFrameUpdate);
  const triggerIntroRef = useRef<(() => void) | null>(null);

  getNavHeightRef.current = getNavHeight;
  getStreamCanvasRef.current = getStreamCanvas;
  onFrameUpdateRef.current = onFrameUpdate;

  useEffect(() => {
    if (entered && !enteredRef.current) {
      enteredRef.current = true;
      triggerIntroRef.current?.();
    }
  }, [entered]);

  useEffect(() => {
    const filmEl = filmRef.current;
    const canvas = canvasRef.current;
    if (!filmEl || !canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: false,
    });
    if (!gl) return;

    // Build shader program
    const program = gl.createProgram()!;
    gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(program);
    gl.useProgram(program);

    const aPos = gl.getAttribLocation(program, "aPos");
    const aUv = gl.getAttribLocation(program, "aUv");
    const uTex = gl.getUniformLocation(program, "tex");

    const posBuf = gl.createBuffer();
    const uvBuf = gl.createBuffer();
    const quadPos = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const quadUv = new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]);

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadPos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadUv, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(uTex, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let dpr = 1;
    let vw = 1;
    let vh = 1;

    const sizeCanvases = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.max(1, Math.round(vw * dpr));
      canvas.height = Math.max(1, Math.round(vh * dpr));
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);

      const streamCanvas = getStreamCanvasRef.current();
      if (streamCanvas) {
        const sh = Math.max(60, Math.round(getNavHeightRef.current() + 6));
        streamCanvas.width = Math.max(1, Math.round(vw * dpr));
        streamCanvas.height = Math.max(1, Math.round(sh * dpr));
        streamCanvas.style.width = `${vw}px`;
        streamCanvas.style.height = `${sh}px`;
      }
    };
    sizeCanvases();
    window.addEventListener("resize", sizeCanvases);

    // ── Start still (W=1920 via wrapper, keyed like film) ───────────────────
    const startStill = new Image();
    startStill.crossOrigin = "anonymous";
    let startStillReady = false;
    startStill.onload = () => {
      startStillReady = true;
      scheduleDraw();
    };
    startStill.src = higgsWrap(ASSETS.startStillRaw, 1920, 85);

    // ── Video frame cache (25 fps, 130 frames, JPEG blob + 14-entry LRU) ────
    const FPS = 25;
    const TOTAL_FRAMES = 130;
    const MAX_CAPTURE_W = 1600;
    const blobCache = new Map<number, Blob>();
    const lruMap = new Map<number, ImageBitmap>();
    const decodingSet = new Set<number>();

    const captureCanvas = document.createElement("canvas");
    const captureCtx = captureCanvas.getContext("2d");

    let videoEl: HTMLVideoElement | null = null;
    let videoSourceReady = false;
    let disposed = false;

    const getNearestCachedFrame = (targetIdx: number): { idx: number; bmp: ImageBitmap } | null => {
      const exact = lruMap.get(targetIdx);
      if (exact) {
        // Refresh LRU position
        lruMap.delete(targetIdx);
        lruMap.set(targetIdx, exact);
        return { idx: targetIdx, bmp: exact };
      }
      // Request decode of exact or nearest blob asynchronously
      const ensureDecode = (idx: number) => {
        if (lruMap.has(idx) || decodingSet.has(idx)) return;
        const blob = blobCache.get(idx);
        if (!blob) return;
        decodingSet.add(idx);
        createImageBitmap(blob)
          .then((bmp) => {
            decodingSet.delete(idx);
            if (disposed) {
              bmp.close();
              return;
            }
            if (lruMap.size >= 14) {
              const oldestKey = lruMap.keys().next().value;
              if (oldestKey !== undefined) {
                const oldBmp = lruMap.get(oldestKey);
                lruMap.delete(oldestKey);
                oldBmp?.close();
              }
            }
            lruMap.set(idx, bmp);
            scheduleDraw();
          })
          .catch(() => {
            decodingSet.delete(idx);
          });
      };

      if (blobCache.has(targetIdx)) {
        ensureDecode(targetIdx);
      } else {
        // Kick off decode for nearest blob
        let bestBlobIdx = -1;
        let bestBlobDist = Infinity;
        for (const k of blobCache.keys()) {
          const d = Math.abs(k - targetIdx);
          if (d < bestBlobDist) {
            bestBlobDist = d;
            bestBlobIdx = k;
          }
        }
        if (bestBlobIdx >= 0) ensureDecode(bestBlobIdx);
      }

      // Return nearest already-decoded bitmap
      let bestIdx = -1;
      let bestDist = Infinity;
      for (const k of lruMap.keys()) {
        const d = Math.abs(k - targetIdx);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = k;
        }
      }
      if (bestIdx >= 0) {
        return { idx: bestIdx, bmp: lruMap.get(bestIdx)! };
      }
      return null;
    };

    const captureFrame = (idx: number, source: HTMLVideoElement) => {
      if (disposed || blobCache.has(idx) || idx < 0 || idx >= TOTAL_FRAMES || !captureCtx) return;
      const vw0 = source.videoWidth;
      const vh0 = source.videoHeight;
      if (!vw0 || !vh0) return;
      const scale = vw0 > MAX_CAPTURE_W ? MAX_CAPTURE_W / vw0 : 1;
      const cw = Math.round(vw0 * scale);
      const ch = Math.round(vh0 * scale);
      if (captureCanvas.width !== cw || captureCanvas.height !== ch) {
        captureCanvas.width = cw;
        captureCanvas.height = ch;
      }
      captureCtx.drawImage(source, 0, 0, cw, ch);
      captureCanvas.toBlob(
        (blob) => {
          if (disposed || !blob) return;
          blobCache.set(idx, blob);
          if (idx <= 30 && lruMap.size < 14) {
            createImageBitmap(blob)
              .then((bmp) => {
                if (disposed) {
                  bmp.close();
                  return;
                }
                lruMap.set(idx, bmp);
                scheduleDraw();
              })
              .catch(() => undefined);
          }
          scheduleDraw();
        },
        "image/jpeg",
        0.9,
      );
    };

    const fillMissingBySeek = async (v: HTMLVideoElement) => {
      if (disposed) return;
      for (let i = 0; i < TOTAL_FRAMES; i++) {
        if (disposed) return;
        if (blobCache.has(i)) continue;
        await new Promise<void>((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            v.removeEventListener("seeked", onSeeked);
            resolve();
          };
          const onSeeked = () => {
            captureFrame(i, v);
            finish();
          };
          const timer = window.setTimeout(finish, 1500);
          v.addEventListener("seeked", onSeeked, { once: true });
          try {
            v.currentTime = Math.min(v.duration || 5.2, i / FPS + 0.004);
          } catch {
            finish();
          }
        });
      }
    };

    if (!reduced) {
      const v = document.createElement("video");
      v.crossOrigin = "anonymous";
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      v.style.position = "fixed";
      v.style.width = "2px";
      v.style.height = "2px";
      v.style.opacity = "0.001";
      v.style.pointerEvents = "none";
      v.style.left = "-4px";
      v.style.top = "-4px";
      v.src = ASSETS.filmMp4;
      document.body.appendChild(v);
      videoEl = v;

      let playStarted = false;
      const onLoadedData = () => {
        if (disposed) return;
        videoSourceReady = true;
        captureFrame(0, v);
        scheduleDraw();

        if (!playStarted) {
          playStarted = true;
          const anyV = v as HTMLVideoElement & {
            requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
          };
          if (typeof anyV.requestVideoFrameCallback === "function") {
            const onVfc = (_now: number, meta: { mediaTime: number }) => {
              if (disposed) return;
              const idx = Math.floor(meta.mediaTime * FPS);
              captureFrame(idx, v);
              if (!v.ended) {
                anyV.requestVideoFrameCallback?.(onVfc);
              }
            };
            anyV.requestVideoFrameCallback(onVfc);
          }
          v.play().catch(() => {
            // Autoplay blocked: fallback to direct seeking
            fillMissingBySeek(v);
          });
        }
      };

      const onEnded = () => {
        if (disposed) return;
        if (blobCache.size < TOTAL_FRAMES) {
          fillMissingBySeek(v);
        }
      };

      v.addEventListener("loadeddata", onLoadedData, { once: true });
      v.addEventListener("ended", onEnded, { once: true });
    }

    // ── Intro playback (0 -> 0.84 s real time once splash hits 1.16 s) ──────
    let introTime = reduced ? 0.84 : 0;
    let introPlaying = false;
    let introDone = reduced;
    let introStartMs = 0;

    const startIntro = () => {
      if (reduced || introPlaying || introDone) return;
      introPlaying = true;
      const waitStart = performance.now();
      const targetIdx = Math.round(0.84 * FPS);

      const waitLoop = () => {
        if (disposed) return;
        const elapsed = performance.now() - waitStart;
        if (blobCache.has(targetIdx) || videoSourceReady && elapsed > 1200 || elapsed > 4000) {
          introStartMs = performance.now();
          const playLoop = (now: number) => {
            if (disposed) return;
            const dt = (now - introStartMs) / 1000;
            introTime = Math.min(0.84, dt);
            scheduleDraw();
            if (introTime < 0.84) {
              requestAnimationFrame(playLoop);
            } else {
              introDone = true;
            }
          };
          requestAnimationFrame(playLoop);
        } else {
          requestAnimationFrame(waitLoop);
        }
      };
      requestAnimationFrame(waitLoop);
    };

    triggerIntroRef.current = startIntro;
    if (enteredRef.current) {
      startIntro();
    }

    // ── Compute cover UVs & vortexShift ─────────────────────────────────────
    let currentVortexShift = 0;
    const updateCoverUvs = (srcW: number, srcH: number, ft: number) => {
      const stageAspect = vw / Math.max(1, vh);
      const srcAspect = srcW / Math.max(1, srcH);
      const portrait = vw < vh * 0.9;

      let uSpan = 1;
      let vSpan = 1;
      let u0 = 0;
      let v0 = 0;

      if (stageAspect < srcAspect) {
        uSpan = stageAspect / srcAspect;
        const focusX = portrait ? lerp(0.345, 0.5, smooth(seg(ft, 1.1, 2.1))) : 0.5;
        u0 = clamp(focusX - uSpan * 0.5, 0, 1 - uSpan);
        const filmCenterOnScreen = (0.5 - u0) / uSpan;
        currentVortexShift = filmCenterOnScreen - 0.5;
      } else {
        vSpan = srcAspect / stageAspect;
        const focusY = portrait ? 0.62 : 0.5;
        v0 = clamp(focusY - vSpan * 0.5, 0, 1 - vSpan);
        currentVortexShift = 0;
      }

      const u1 = u0 + uSpan;
      const v1 = v0 + vSpan;
      quadUv[0] = u0;
      quadUv[1] = v1;
      quadUv[2] = u1;
      quadUv[3] = v1;
      quadUv[4] = u0;
      quadUv[5] = v0;
      quadUv[6] = u1;
      quadUv[7] = v0;

      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, quadUv);
    };

    // ── Upload and execute two-pass chroma key draw ─────────────────────────
    let lastUploadedSource: TexImageSource | null = null;
    const drawFrameSource = (source: TexImageSource, srcW: number, srcH: number, ft: number, q: number) => {
      if (!gl) return;
      updateCoverUvs(srcW, srcH, ft);

      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (source !== lastUploadedSource || source instanceof HTMLVideoElement) {
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
          lastUploadedSource = source;
        } catch {
          return;
        }
      }

      // Pass 1: clear transparent, draw quad, copy top band onto #streamCanvas
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const streamCanvas = getStreamCanvasRef.current();
      const streamA = q > 0 ? 0 : 1 - smooth(seg(ft, 1.6, 1.85));
      if (streamCanvas) {
        const sctx = streamCanvas.getContext("2d");
        if (sctx) {
          sctx.clearRect(0, 0, streamCanvas.width, streamCanvas.height);
          if (streamA > 0.004) {
            sctx.save();
            sctx.globalAlpha = streamA;
            sctx.drawImage(
              canvas,
              0,
              0,
              streamCanvas.width,
              streamCanvas.height,
              0,
              0,
              streamCanvas.width,
              streamCanvas.height,
            );
            sctx.restore();
          }
        }
      }

      // Pass 2: clear to linen (.949, .925, .894, 1) and draw quad again
      gl.clearColor(0.949, 0.925, 0.894, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    let rafPending = false;
    const renderFrame = () => {
      rafPending = false;
      if (disposed) return;

      const rect = filmEl.getBoundingClientRect();
      const sc = Math.max(0, -rect.top);
      const p = reduced ? 0 : clamp(sc / Math.max(1, 3 * vh), 0, 1);
      const q = reduced ? 0 : clamp((sc - 3 * vh) / Math.max(1, vh), 0, 1);

      const reelTime = q > 0 ? 6.94 + q * 0.36 : 3.94 + 3.0 * p;
      let ft = sampleKnots(reelTime, FILM_REEL_KNOTS);
      if (reelTime <= 3.96 && !introDone) {
        ft = introTime;
      }

      // Pick best image source for ft
      if (reduced) {
        if (startStillReady) {
          drawFrameSource(startStill, startStill.naturalWidth, startStill.naturalHeight, 0, 0);
        }
      } else {
        const wantedIdx = clamp(Math.round(ft * FPS), 0, TOTAL_FRAMES - 1);
        const cached = getNearestCachedFrame(wantedIdx);
        if (cached && ft > 0.02) {
          drawFrameSource(cached.bmp, cached.bmp.width, cached.bmp.height, ft, q);
        } else if (startStillReady) {
          drawFrameSource(startStill, startStill.naturalWidth, startStill.naturalHeight, ft, q);
        } else if (videoEl && videoSourceReady && videoEl.videoWidth > 0) {
          drawFrameSource(videoEl, videoEl.videoWidth, videoEl.videoHeight, ft, q);
        }
      }

      // Subtle dive zoom & soften on film canvas
      if (q > 0) {
        const scale = 1 + smooth(q) * 0.85;
        canvas.style.transform = `scale(${scale.toFixed(4)})`;
        canvas.style.filter = q > 0.08 ? `blur(${(smooth(seg(q, 0.08, 0.7)) * 6).toFixed(2)}px)` : "none";
      } else {
        canvas.style.transform = "none";
        canvas.style.filter = "none";
      }

      // Headline opacity: 1 - smooth(seg(t, 4.55, 4.90))
      if (headRef.current) {
        const headA = 1 - smooth(seg(reelTime, 4.55, 4.9));
        headRef.current.style.opacity = String(headA);
      }

      // Outline word "CREMA"
      if (cremaRef.current) {
        const cremaA = smooth(seg(reelTime, 4.57, 4.9)) * (1 - smooth(seg(reelTime, 5.8, 6.0)));
        const cremaScale = 1 + 0.07 * seg(reelTime, 4.57, 5.38);
        cremaRef.current.style.opacity = String(cremaA);
        cremaRef.current.style.transform = `scale(${cremaScale.toFixed(4)})`;
      }

      // Scroll cue fades quickly once scrolling starts
      if (cueRef.current) {
        cueRef.current.style.opacity = String(clamp(0.65 * (1 - seg(sc, 20, 220)), 0, 0.65));
      }

      // Reveal circle progress (0 -> 1 over q = 0.12 -> 0.92)
      const revealProgress = reduced ? 0 : smooth(seg(q, 0.12, 0.92));

      // Nav visibility: hides as swirl begins (5.85 -> 6.15), returns with circle reveal
      const sec1Nav = 1 - smooth(seg(reelTime, 5.85, 6.15));
      const sec2Nav = smooth(seg(revealProgress, 0.45, 0.95));
      const navOpacity = Math.max(sec1Nav, sec2Nav);

      const section: ScrollFilmTelemetry["section"] =
        revealProgress > 0.5 ? "signatures" : "home";

      onFrameUpdateRef.current({
        reelTime,
        filmTime: ft,
        diveQ: q,
        revealProgress,
        navOpacity,
        vortexShift: currentVortexShift,
        section,
      });
    };

    const scheduleDraw = () => {
      if (disposed || rafPending) return;
      rafPending = true;
      requestAnimationFrame(renderFrame);
    };

    window.addEventListener("scroll", scheduleDraw, { passive: true });
    window.addEventListener("resize", scheduleDraw, { passive: true });
    scheduleDraw();

    return () => {
      disposed = true;
      window.removeEventListener("scroll", scheduleDraw);
      window.removeEventListener("resize", scheduleDraw);
      window.removeEventListener("resize", sizeCanvases);
      if (videoEl) {
        videoEl.pause();
        videoEl.remove();
      }
      for (const bmp of lruMap.values()) {
        bmp.close();
      }
      lruMap.clear();
      blobCache.clear();
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(uvBuf);
      gl.deleteTexture(tex);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <section ref={filmRef} className="film" id="home" aria-label="Fursat Café spiral pour film">
      <div className="film-stage">
        <canvas ref={canvasRef} className="film-canvas" aria-hidden="true" />

        <div ref={cremaRef} className="crema-word" aria-hidden="true" style={{ opacity: 0 }}>
          BREWS
        </div>

        <div ref={headRef} className="hero-head">
          <h1>
            <span>FURSAT</span>
            <span>CAFÉ.</span>
          </h1>
          <div className="hero-spec">11 AM – 10 PM · KUTCHERY RD · RAEBARELI</div>
        </div>

        <div ref={cueRef} className="scroll-cue" aria-hidden="true">
          <span>Scroll to explore</span>
          <span>↓</span>
        </div>
      </div>
    </section>
  );
}
