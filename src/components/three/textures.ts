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
    const { c, ctx } = canvas(512);
    drawLogomark(ctx, 256, 256, 400, "#fff");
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
    const S = 1024;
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
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, S * 0.485, 0, Math.PI * 2);
    ctx.stroke();
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  });

/** Black webbing with two reflective stripes, repeats along the cord. */
export const webbing = () =>
  memo("webbing", () => {
    const { c, ctx } = canvas(256, 64);
    ctx.fillStyle = "#121212";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = "#1d1d1d";
    for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 2, 64);
    ctx.fillStyle = "#cfcfcf";
    for (let x = 0; x < 256; x += 16) {
      ctx.fillRect(x, 10, 10, 4);
      ctx.fillRect(x + 6, 50, 10, 4);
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
    const { c, ctx } = canvas(512, 32);
    const g = ctx.createLinearGradient(0, 0, 16, 0);
    g.addColorStop(0, "#000");
    g.addColorStop(0.5, "#fff");
    g.addColorStop(1, "#000");
    ctx.fillStyle = g;
    for (let x = 0; x < 512; x += 16) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.fillRect(0, 0, 16, 32);
      ctx.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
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

/** Fine grain so large plastic faces are not perfectly even. */
export const grain = () =>
  memo("grain", () => {
    const S = 256;
    const { c, ctx } = canvas(S);
    const img = ctx.createImageData(S, S);
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < S * S; i++) {
      const v = 118 + rnd() * 20;
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    return t;
  });
