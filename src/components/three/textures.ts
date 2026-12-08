import * as THREE from "three";
import { LOGOMARK } from "@/lib/brand-paths";

// Small textures drawn at runtime, so the leash needs no image downloads.

const cache = new Map<string, THREE.Texture>();
const memo = (key: string, make: () => THREE.Texture) => {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
};

function canvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return { c, ctx };
}

/** Draw the dog logomark centred at (cx, cy) with the given width. */
export function drawLogomark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  color: string,
) {
  const [vx, vy, vw, vh] = LOGOMARK.viewBox.split(" ").map(Number);
  const s = width / vw;
  ctx.save();
  ctx.translate(cx - (vw * s) / 2, cy - (vh * s) / 2);
  ctx.scale(s, s);
  ctx.translate(-vx, -vy);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(LOGOMARK.d), "evenodd");
  ctx.restore();
}

/** White logomark on transparent, tinted by the material colour. */
export const logoDecal = () =>
  memo("logo", () => {
    const { c, ctx } = canvas(1024);
    drawLogomark(ctx, 512, 512, 800, "#fff");
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });

/**
 * Bump map for the bowl lid face: the moulded OPEN ⟵⟶ CLOSE lettering along
 * the bottom edge and a faint ring where the lid seats.
 */
export const lidBump = () =>
  memo("lidBump", () => {
    const S = 2048;
    const { c, ctx } = canvas(S);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#fff";
    const cx = S / 2;
    const cy = S / 2;
    const r = S * 0.39;
    ctx.font = `600 ${S * 0.052}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // text runs along the lower arc, left to right, upright to the viewer
    const text = "OPEN ← → CLOSE";
    const span = 1.25; // radians covered
    const start = Math.PI / 2 + span / 2; // canvas angles: +y is down
    const chars = [...text];
    chars.forEach((ch, i) => {
      const a = start - (span * (i + 0.5)) / chars.length;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.rotate(a - Math.PI / 2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
    ctx.lineWidth = 12;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, S * 0.485, 0, Math.PI * 2);
    ctx.stroke();
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  });

/** Black nylon webbing: twill weave with a reflective dashed stripe near each edge. */
export const webbing = () =>
  memo("webbing", () => {
    const { c, ctx } = canvas(512, 128);
    ctx.fillStyle = "#101011";
    ctx.fillRect(0, 0, 512, 128);
    // diagonal twill
    ctx.strokeStyle = "#1c1c1e";
    ctx.lineWidth = 3;
    for (let x = -128; x < 512; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 128, 128);
      ctx.stroke();
    }
    // edge selvedge
    ctx.fillStyle = "#08080a";
    ctx.fillRect(0, 0, 512, 6);
    ctx.fillRect(0, 122, 512, 6);
    // reflective dashes
    ctx.fillStyle = "#d9d9d9";
    for (let x = 0; x < 512; x += 32) {
      ctx.fillRect(x + 2, 16, 20, 7);
      ctx.fillRect(x + 12, 105, 20, 7);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 8;
    return t;
  });

/** Vertical ridges for the knurled bag-dispenser cap. */
export const knurl = () =>
  memo("knurl", () => {
    const { c, ctx } = canvas(1024, 32);
    const g = ctx.createLinearGradient(0, 0, 16, 0);
    g.addColorStop(0, "#000");
    g.addColorStop(0.5, "#fff");
    g.addColorStop(1, "#000");
    ctx.fillStyle = g;
    for (let x = 0; x < 1024; x += 16) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.fillRect(0, 0, 16, 32);
      ctx.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.anisotropy = 8;
    return t;
  });

/**
 * Bottom of the bag-dispenser cap: matte disc with the X-shaped slit the bag
 * feeds through. White reads as the cap colour, so one texture serves as the
 * colour map and the bump map.
 */
export const capBottom = () =>
  memo("capBottom", () => {
    const S = 512;
    const { c, ctx } = canvas(S);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = "#cfcfcf";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(S / 2, S / 2);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save();
      ctx.rotate(a);
      // bevelled slot: a grey lip around a dark slit
      ctx.fillStyle = "#8a8a8a";
      ctx.beginPath();
      ctx.roundRect(-S * 0.31, -S * 0.05, S * 0.62, S * 0.1, S * 0.045);
      ctx.fill();
      ctx.restore();
    }
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = "#121212";
      ctx.beginPath();
      ctx.roundRect(-S * 0.28, -S * 0.026, S * 0.56, S * 0.052, S * 0.024);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });

/** Soft round glow for the LED and its lens. */
export const glow = () =>
  memo("glow", () => {
    const { c, ctx } = canvas(256);
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,248,230,1)");
    g.addColorStop(0.15, "rgba(255,236,200,0.75)");
    g.addColorStop(0.45, "rgba(255,210,160,0.18)");
    g.addColorStop(1, "rgba(255,200,150,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
