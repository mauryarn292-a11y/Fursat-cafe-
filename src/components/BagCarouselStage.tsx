import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SIGNATURE_ITEMS, SignatureShowcaseItem } from "../lib/constants";

interface BagCarouselStageProps {
  isWarm: boolean;
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  onAddToCart: (item: SignatureShowcaseItem) => void;
  onInspectItem: (item: SignatureShowcaseItem) => void;
  onJumpToMenu: () => void;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

function createCardFaceTexture(
  item: SignatureShowcaseItem,
  img: HTMLImageElement | null,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 600;
  const H = 820;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  drawCardCanvas(ctx, W, H, item, img);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function drawCardCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  item: SignatureShowcaseItem,
  img: HTMLImageElement | null,
) {
  ctx.fillStyle = item.cardBg;
  ctx.fillRect(0, 0, W, H);

  // Subtle top accent bar
  ctx.fillStyle = item.accentColor;
  ctx.fillRect(0, 0, W, 16);

  // Hairline frame
  ctx.strokeStyle =
    item.cardInk === "#F2ECE4" ? "rgba(242,236,228,0.18)" : "rgba(47,34,25,0.14)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 34, W - 48, H - 58);

  // Brand micro line
  ctx.fillStyle = item.cardInk;
  ctx.textAlign = "center";
  ctx.globalAlpha = 0.72;
  ctx.font = "600 16px Manrope, sans-serif";
  ctx.fillText(`FURSAT CAFÉ  ·  ${item.category.toUpperCase()}`, W / 2, 74);
  ctx.globalAlpha = 1;

  // Photo frame (square-ish rounded inset)
  const px = 44;
  const py = 98;
  const pw = W - 88;
  const ph = 420;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 14);
  ctx.clip();

  if (img && img.naturalWidth > 0) {
    // Cover fit photo cleanly inside frame
    const targetAspect = pw / ph;
    const srcAspect = img.naturalWidth / img.naturalHeight;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (srcAspect > targetAspect) {
      sw = img.naturalHeight * targetAspect;
      sx = (img.naturalWidth - sw) * 0.5;
    } else {
      sh = img.naturalWidth / targetAspect;
      sy = (img.naturalHeight - sh) * 0.5;
    }
    ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph);
  } else {
    ctx.fillStyle = "#C8B8A9";
    ctx.fillRect(px, py, pw, ph);
  }
  ctx.restore();

  // Photo hairline outline
  ctx.strokeStyle =
    item.cardInk === "#F2ECE4" ? "rgba(242,236,228,0.22)" : "rgba(47,34,25,0.12)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 14);
  ctx.stroke();

  // Dish tag
  ctx.fillStyle = item.accentColor;
  ctx.font = "700 16px Manrope, sans-serif";
  ctx.fillText(item.tag.toUpperCase(), W / 2, 562);

  // Dish title
  ctx.fillStyle = item.cardInk;
  ctx.font = "800 44px Fraunces, Georgia, serif";
  ctx.fillText(item.name, W / 2, 618, W - 76);

  // Divider
  ctx.fillStyle = item.accentColor;
  ctx.fillRect(W / 2 - 40, 646, 80, 3);

  // Notes line
  ctx.fillStyle = item.cardInk;
  ctx.globalAlpha = 0.78;
  ctx.font = "500 18px Manrope, sans-serif";
  const parts = item.notes.split(", ");
  ctx.fillText(parts.slice(0, 2).join(" · "), W / 2, 688, W - 80);
  if (parts[2]) {
    ctx.fillText(parts.slice(2).join(" · "), W / 2, 716, W - 80);
  }
  ctx.globalAlpha = 1;

  // Price line
  ctx.fillStyle = item.cardInk;
  ctx.font = "800 28px Fraunces, Georgia, serif";
  ctx.fillText(item.priceLabel, W / 2, 766);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
  grad.addColorStop(0, "rgba(47,34,25,0.40)");
  grad.addColorStop(0.55, "rgba(47,34,25,0.16)");
  grad.addColorStop(1, "rgba(47,34,25,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignatureCard3D(
  item: SignatureShowcaseItem,
  frontTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(item.cardBg),
    roughness: 0.72,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(item.accentColor),
    roughness: 0.42,
    metalness: 0.25,
  });

  // 1. Sculptural thick gallery menu slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.88, 0.14), bodyMat);
  slab.position.y = 1.02;
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  // 2. Top & bottom metallic/accent bevel strips
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.045, 0.16), rimMat);
  topTrim.position.set(0, 1.96, 0);
  const botTrim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.045, 0.16), rimMat);
  botTrim.position.set(0, 0.08, 0);
  group.add(topTrim, botTrim);

  // 3. Weighted base stand bar so card sits grounded on the linen floor
  const baseFoot = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.06, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x3b2719, roughness: 0.58, metalness: 0.18 }),
  );
  baseFoot.position.set(0, 0.03, 0);
  baseFoot.castShadow = true;
  baseFoot.receiveShadow = true;
  group.add(baseFoot);

  // 4. Front printed photo card surface
  const faceMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.52,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.83), faceMat);
  face.position.set(0, 1.02, 0.072);
  group.add(face);

  // 5. Back face with matching clean surface
  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.83), faceMat);
  backFace.position.set(0, 1.02, -0.072);
  backFace.rotation.y = Math.PI;
  group.add(backFace);

  // 6. Soft contact shadow directly underneath pedestal
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  group.add(shadow);

  return group;
}

function buildGlowSpiral(): {
  group: THREE.Group;
  sparkMesh: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
} {
  const pts: THREE.Vector3[] = [];
  const turns = 1.65;
  const count = 90;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const ang = t * Math.PI * 2 * turns - Math.PI * 0.5;
    const rad = 1.0 + Math.sin(t * Math.PI) * 0.14;
    const y = 0.18 + t * 1.62 + Math.sin(ang * 2) * 0.04;
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad * 0.62));
  }
  const curve = new THREE.CatmullRomCurve3(pts);

  const group = new THREE.Group();
  const coreGeo = new THREE.TubeGeometry(curve, 120, 0.015, 10, false);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffd59c,
    transparent: true,
    opacity: 0.92,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);

  const haloGeo = new THREE.TubeGeometry(curve, 120, 0.044, 10, false);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xc98340,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);

  const sparkGeo = new THREE.SphereGeometry(0.055, 16, 16);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xfff0d4,
    transparent: true,
    opacity: 0.95,
  });
  const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);

  group.add(haloMesh, coreMesh, sparkMesh);
  return { group, sparkMesh, curve, coreMat, haloMat };
}

export function BagCarouselStage({
  isWarm,
  activeIndex,
  onActiveIndexChange,
  onAddToCart,
  onInspectItem,
  onJumpToMenu,
}: BagCarouselStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const targetIndexRef = useRef(activeIndex);
  const onActiveIndexChangeRef = useRef(onActiveIndexChange);

  targetIndexRef.current = activeIndex;
  onActiveIndexChangeRef.current = onActiveIndexChange;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let disposed = false;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    camera.position.set(0, 2.05, 8.2);
    camera.lookAt(0, 0.95, 0);

    const hemi = new THREE.HemisphereLight(0xfaf3eb, 0xb89f87, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1dc, 1.9);
    key.position.set(4.8, 7.2, 5.4);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd9e0ec, 0.7);
    rim.position.set(-5.2, 4.0, -5.0);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      new THREE.ShadowMaterial({ opacity: 0.14 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const labelTextures = SIGNATURE_ITEMS.map((p) => createCardFaceTexture(p, null, maxAniso));

    // Load real Fursat Café photos onto the 3D card textures
    const refreshTextures = () => {
      SIGNATURE_ITEMS.forEach((item, idx) => {
        const img = new Image();
        img.onload = () => {
          if (disposed) return;
          const tex = labelTextures[idx];
          const canvas = tex.image as HTMLCanvasElement;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            drawCardCanvas(ctx, canvas.width, canvas.height, item, img);
            tex.needsUpdate = true;
          }
        };
        img.src = item.image;
      });
    };

    // Wait briefly for Fraunces/Manrope fonts so crisp text renders onto textures
    const fontWait = document.fonts
      ? Promise.all([
          document.fonts.load("800 44px Fraunces").catch(() => undefined),
          document.fonts.load("600 18px Manrope").catch(() => undefined),
        ])
      : Promise.resolve();
    Promise.race([fontWait, new Promise((r) => setTimeout(r, 1200))]).then(() => {
      if (!disposed) refreshTextures();
    });

    const ringGroup = new THREE.Group();
    scene.add(ringGroup);

    const cardSlots: THREE.Group[] = [];
    const hitBoxes: THREE.Mesh[] = [];
    const proxyGeo = new THREE.BoxGeometry(1.45, 2.05, 0.45);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });

    const RADIUS_X = 3.4;
    const RADIUS_Z = 2.65;
    const COUNT = SIGNATURE_ITEMS.length;

    SIGNATURE_ITEMS.forEach((item, idx) => {
      const slot = new THREE.Group();
      const card = createSignatureCard3D(item, labelTextures[idx], shadowTex);
      slot.add(card);

      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.y = 1.02;
      proxy.userData.index = idx;
      slot.add(proxy);
      hitBoxes.push(proxy);

      ringGroup.add(slot);
      cardSlots.push(slot);
    });

    const glow = buildGlowSpiral();
    const glowHolder = new THREE.Group();
    glowHolder.position.set(0, 0, RADIUS_Z);
    glowHolder.add(glow.group);
    scene.add(glowHolder);

    const resize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      const compact = w < 820;
      camera.position.set(0, compact ? 1.75 : 2.02, compact ? 10.6 : 8.3);
      camera.lookAt(0, compact ? 0.35 : 0.96, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    resize();
    window.addEventListener("resize", resize);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let dragStartX = 0;
    let dragAccum = 0;
    let currentAngle = -((targetIndexRef.current * Math.PI * 2) / COUNT);
    let dragAngleOffset = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      dragStartX = e.clientX;
      dragAccum = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      dragAccum = Math.max(dragAccum, Math.abs(dx));
      dragAngleOffset = dx * 0.0065;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (dragAccum < 8) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(hitBoxes, false);
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData.index as number;
          if (hitIdx !== targetIndexRef.current) {
            onActiveIndexChangeRef.current(hitIdx);
          }
        }
      } else {
        const step = (Math.PI * 2) / COUNT;
        const effective = currentAngle + dragAngleOffset;
        const rawIdx = Math.round(-effective / step);
        const wrapped = ((rawIdx % COUNT) + COUNT) % COUNT;
        currentAngle = effective;
        dragAngleOffset = 0;
        onActiveIndexChangeRef.current(wrapped);
      }
      dragAngleOffset = 0;
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const shortestAngleDelta = (from: number, to: number) => {
      let diff = (to - from) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return diff;
    };

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const _sparkPos = new THREE.Vector3();

    const afterDraw = (cb: () => void) => {
      const glCtx = renderer.getContext() as WebGL2RenderingContext;
      const sync = glCtx.fenceSync?.(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      glCtx.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS);
        if (state === glCtx.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) glCtx.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = (now?: number) => {
      if (disposed) return;
      const tNow = now ?? performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (tNow - lastTime) / 1000));
      lastTime = tNow;
      elapsed += dt;

      const step = (Math.PI * 2) / COUNT;
      const desired = -targetIndexRef.current * step;
      if (!dragging) {
        const delta = shortestAngleDelta(currentAngle, desired);
        currentAngle += delta * (1 - Math.exp(-7.5 * dt));
      }
      const angle = currentAngle + dragAngleOffset;

      cardSlots.forEach((slot, idx) => {
        const a = angle + idx * step;
        const x = Math.sin(a) * RADIUS_X;
        const z = Math.cos(a) * RADIUS_Z;
        const depth = (z + RADIUS_Z) / (RADIUS_Z * 2);

        const floatY = Math.sin(elapsed * 1.3 + idx * 1.1) * 0.04;
        slot.position.set(x, floatY + depth * 0.06, z);
        slot.rotation.y = a * 0.48;
        const s = 0.7 + depth * 0.34;
        slot.scale.setScalar(s);
      });

      glowHolder.rotation.y = Math.sin(elapsed * 0.55) * 0.14;
      glowHolder.position.y = Math.sin(elapsed * 1.3) * 0.035 + 0.03;
      const sparkT = (elapsed * 0.32) % 1;
      glow.curve.getPointAt(sparkT, _sparkPos);
      glow.sparkMesh.position.copy(_sparkPos);
      glow.coreMat.opacity = 0.78 + Math.sin(elapsed * 2.4) * 0.16;
      glow.haloMat.opacity = 0.24 + Math.sin(elapsed * 2.4) * 0.08;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(() => tick());
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const onContextLost = (e: Event) => e.preventDefault();
    dom.addEventListener("webglcontextlost", onContextLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("resize", resize);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("webglcontextlost", onContextLost);
      labelTextures.forEach((t) => t.dispose());
      shadowTex.dispose();
      proxyGeo.dispose();
      proxyMat.dispose();
      renderer.dispose();
      if (dom.parentElement === mount) {
        mount.removeChild(dom);
      }
    };
  }, []);

  const item = SIGNATURE_ITEMS[activeIndex];
  const prev = () =>
    onActiveIndexChange((activeIndex - 1 + SIGNATURE_ITEMS.length) % SIGNATURE_ITEMS.length);
  const next = () => onActiveIndexChange((activeIndex + 1) % SIGNATURE_ITEMS.length);

  return (
    <div className={`carousel-stage${isWarm ? " is-warm" : ""}`}>
      <div ref={mountRef} className="carousel-canvas-mount" />

      <div className="carousel-frame">
        <div className="carousel-bag-label-top">
          <div className="sub">Fursat Signatures · Drag or click any card</div>
        </div>

        <div className="carousel-mobile-dock">
          <div className="bag-info-panel">
            <div className="bag-kicker">
              {item.tag} · {item.category}
            </div>
            <h2 className="bag-title">{item.name}</h2>
            <p className="bag-notes">{item.notes}</p>
          </div>

          <div className="bag-actions-panel">
            <div className="bag-price-row">
              <span className="bag-price">{item.priceLabel}</span>
              <button
                type="button"
                onClick={onJumpToMenu}
                className="bag-weight underline underline-offset-4 cursor-pointer hover:opacity-80"
              >
                Full menu ↓
              </button>
            </div>
            <div className="bag-cta-row">
              <button type="button" className="cta-outline" onClick={() => onInspectItem(item)}>
                Details
              </button>
              <button type="button" className="cta-mocha" onClick={() => onAddToCart(item)}>
                Add to Order
              </button>
            </div>
          </div>

          <div className="carousel-controls" role="group" aria-label="Signature showcase controls">
            <button
              type="button"
              className="carousel-arrow"
              onClick={prev}
              aria-label="Previous dish"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="carousel-dots">
              {SIGNATURE_ITEMS.map((entry, idx) => (
                <button
                  key={entry.id}
                  type="button"
                  className="carousel-dot"
                  data-active={idx === activeIndex ? "true" : "false"}
                  aria-label={`Select ${entry.name}`}
                  onClick={() => onActiveIndexChange(idx)}
                />
              ))}
            </div>

            <button
              type="button"
              className="carousel-arrow"
              onClick={next}
              aria-label="Next dish"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
