import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { SPOKE_BARS, eout, lerp, seg, smooth } from "../lib/constants";

export interface SpokeTagsHandle {
  update: (reelTime: number, vortexShift: number) => void;
}

function createBarTexture(text: string, w: number, len: number): THREE.CanvasTexture {
  const W = 2048;
  const H = Math.max(24, Math.round((W * w) / Math.max(1, len)));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  // Horizontal dark bar gradient
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "rgba(62,43,31,0)");
  grad.addColorStop(0.03, "rgba(62,43,31,0.96)");
  grad.addColorStop(0.97, "rgba(58,40,29,0.96)");
  grad.addColorStop(1, "rgba(58,40,29,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Top sheen strip
  const sheenH = Math.max(2, H * 0.04);
  ctx.fillStyle = "rgba(255,240,220,0.10)";
  ctx.fillRect(0, 0, W, sheenH);

  // Anton 400 text centered, squeezed horizontally to fit 90% of width
  if (text) {
    const fontPx = Math.round(H * 0.72);
    const tracking = Math.round(H * 0.03);
    ctx.save();
    ctx.font = `400 ${fontPx}px Anton, Impact, sans-serif`;
    ctx.fillStyle = "#EEDFCB";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    // Measure manually with letter spacing
    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW =
      widths.reduce((acc, cw) => acc + cw, 0) + Math.max(0, chars.length - 1) * tracking;
    const maxW = W * 0.9;
    const scaleX = totalW > maxW ? maxW / totalW : 1;

    ctx.translate(W * 0.5, H * 0.54);
    ctx.scale(scaleX, 1);
    let cursor = -totalW * 0.5;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cursor, 0);
      cursor += widths[i] + tracking;
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const _A = new THREE.Vector3();
const _B = new THREE.Vector3();
const _L = new THREE.Vector3();
const _R = new THREE.Vector3();
const _D = new THREE.Vector3();
const _N = new THREE.Vector3();
const _Wv = new THREE.Vector3();
const _projA = new THREE.Vector3();
const _projB = new THREE.Vector3();

export const SpokeTagsCanvas = forwardRef<SpokeTagsHandle>(function SpokeTagsCanvas(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<{
    reelTime: number;
    vortexShift: number;
    ready: boolean;
    renderFn: (() => void) | null;
  }>({
    reelTime: 3.94,
    vortexShift: 0,
    ready: false,
    renderFn: null,
  });

  useImperativeHandle(ref, () => ({
    update(reelTime: number, vortexShift: number) {
      stateRef.current.reelTime = reelTime;
      stateRef.current.vortexShift = vortexShift;
      if (stateRef.current.renderFn) {
        stateRef.current.renderFn();
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 1, 20000);
    camera.position.set(0, 0, 0);
    camera.lookAt(0, 0, -1);

    let portrait = false;
    let ribSq = 1;
    let vw = 1;
    let vh = 1;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      portrait = vw < vh * 0.9;
      ribSq = portrait ? 0.62 : 1;
      camera.fov = portrait ? 50 : 34;
      camera.aspect = vw / Math.max(1, vh);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(vw, vh, false);
    };
    resize();
    window.addEventListener("resize", resize);

    const barMeshes: {
      def: (typeof SPOKE_BARS)[number];
      geo: THREE.BufferGeometry;
      mat: THREE.MeshBasicMaterial;
      tex: THREE.CanvasTexture | null;
      mesh: THREE.Mesh;
      posAttr: THREE.BufferAttribute;
    }[] = [];

    const buildBars = () => {
      if (disposed || barMeshes.length > 0) return;
      for (const def of SPOKE_BARS) {
        const len = Math.hypot(def.rn - def.rf, def.dn);
        const tex = createBarTexture(def.text, def.w, len);

        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(12); // 4 vertices × 3
        const uvs = new Float32Array([0, 1, 0, 0, 1, 1, 1, 0]);
        const indices = [0, 1, 2, 1, 3, 2];
        const posAttr = new THREE.BufferAttribute(positions, 3);
        geo.setAttribute("position", posAttr);
        geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
        geo.setIndex(indices);

        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        });

        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        scene.add(mesh);
        barMeshes.push({ def, geo, mat, tex, mesh, posAttr });
      }
      stateRef.current.ready = true;
      renderNow();
    };

    const renderNow = () => {
      if (disposed) return;
      const t = stateRef.current.reelTime;
      const vortexShift = stateRef.current.vortexShift;

      if (t <= 6.3 || t >= 7.3) {
        canvas.style.opacity = "0";
        return;
      }

      const opacity = smooth(seg(t, 6.3, 6.42)) * (1 - smooth(seg(t, 6.94, 7.25)));
      canvas.style.opacity = String(opacity);
      if (opacity <= 0.002 || !stateRef.current.ready) return;

      // Apply vortex horizontal shift to match portrait crop focus
      canvas.style.transform =
        Math.abs(vortexShift) > 0.0001 ? `translateX(${vortexShift * 100}%)` : "none";

      // Depth of inner ends
      let Z = 2600;
      if (t <= 6.62) {
        Z = lerp(2600, 1150, eout(seg(t, 6.32, 6.62)));
      } else if (t <= 6.94) {
        Z = lerp(1150, 700, seg(t, 6.62, 6.94));
      } else {
        Z = lerp(700, 380, seg(t, 6.94, 7.3));
      }

      const spin = (t - 6.6) * 0.35;

      for (const item of barMeshes) {
        const { def, posAttr } = item;
        const alpha = (def.a * Math.PI) / 180 + spin;
        const cosA = Math.cos(alpha);
        const sinA = Math.sin(alpha);

        _A.set(cosA * ribSq * def.rf, sinA * def.rf, -Z);
        _B.set(cosA * ribSq * def.rn, sinA * def.rn, -(Z + def.dn));

        // Project A and B to keep reading direction strictly left-to-right and upright
        _projA.copy(_A).project(camera);
        _projB.copy(_B).project(camera);

        if (_projB.x < _projA.x) {
          _L.copy(_B);
          _R.copy(_A);
        } else {
          _L.copy(_A);
          _R.copy(_B);
        }

        _D.subVectors(_R, _L).normalize();
        _N.addVectors(_L, _R).multiplyScalar(-0.5).normalize();
        // N x D points UP (+Y) when D points right (+X) and N points toward camera (+Z)
        _Wv.crossVectors(_N, _D).normalize().multiplyScalar(def.w * 0.5);

        const arr = posAttr.array as Float32Array;
        // 0: uv (0,1) -> left top
        arr[0] = _L.x + _Wv.x;
        arr[1] = _L.y + _Wv.y;
        arr[2] = _L.z + _Wv.z;
        // 1: uv (0,0) -> left bottom
        arr[3] = _L.x - _Wv.x;
        arr[4] = _L.y - _Wv.y;
        arr[5] = _L.z - _Wv.z;
        // 2: uv (1,1) -> right top
        arr[6] = _R.x + _Wv.x;
        arr[7] = _R.y + _Wv.y;
        arr[8] = _R.z + _Wv.z;
        // 3: uv (1,0) -> right bottom
        arr[9] = _R.x - _Wv.x;
        arr[10] = _R.y - _Wv.y;
        arr[11] = _R.z - _Wv.z;
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    stateRef.current.renderFn = renderNow;

    // Load Anton font before baking bar textures
    const fontPromise = document.fonts
      ? document.fonts.load("400 40px Anton").catch(() => undefined)
      : Promise.resolve();
    const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, 1800));
    Promise.race([fontPromise, timeoutPromise]).then(() => {
      buildBars();
    });

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    return () => {
      disposed = true;
      stateRef.current.renderFn = null;
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      for (const item of barMeshes) {
        item.geo.dispose();
        item.mat.dispose();
        item.tex?.dispose();
      }
      renderer.dispose();
    };
  }, []);

  return <canvas id="ribCanvas" ref={canvasRef} aria-hidden="true" />;
});
