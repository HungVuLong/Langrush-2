import { CanvasTexture, Color, SRGBColorSpace, type Texture } from 'three';

const WHITE = new Color('#ffffff');
const SHADOW = new Color('#1e293b');
const cache = new Map<string, Texture>();

/**
 * Bakes a "lit sphere" matcap into a canvas, one per colour. Matcaps replace
 * per-fragment lighting with a single texture lookup, which is what lets the
 * pets and gates stay cheap on school tablets. No external assets involved.
 */
export function getMatcap(color: string): Texture {
  const cached = cache.get(color);

  if (cached) {
    return cached;
  }

  const base = new Color(color);
  const highlight = base.clone().lerp(WHITE, 0.66);
  const shadow = base.clone().lerp(SHADOW, 0.52);
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext('2d');

  if (context) {
    context.fillStyle = shadow.getStyle();
    context.fillRect(0, 0, size, size);

    const sphere = context.createRadialGradient(
      size * 0.37,
      size * 0.3,
      size * 0.02,
      size * 0.47,
      size * 0.46,
      size * 0.64,
    );
    sphere.addColorStop(0, highlight.getStyle());
    sphere.addColorStop(0.55, base.getStyle());
    sphere.addColorStop(1, shadow.getStyle());

    context.fillStyle = sphere;
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.fill();

    // Toy-plastic specular dot so the pet reads as glossy, not clay.
    const gloss = context.createRadialGradient(
      size * 0.35,
      size * 0.26,
      1,
      size * 0.35,
      size * 0.26,
      size * 0.24,
    );
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');

    context.fillStyle = gloss;
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.fill();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  cache.set(color, texture);

  return texture;
}
