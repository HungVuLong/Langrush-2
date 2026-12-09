import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';

interface TextSpriteProps {
  text: string;
  position?: [number, number, number];
  scale?: [number, number, number];
  background?: string;
  color?: string;
  fontSize?: number;
}

/**
 * Billboard text built from a canvas texture. Used instead of drei's <Html>
 * because HTML overlays inside the canvas caused React root warnings.
 */
export function TextSprite({
  text,
  position = [0, 2.4, 0],
  scale = [2.6, 0.65, 1],
  background = 'rgba(15, 23, 42, 0.82)',
  color = '#ffffff',
  fontSize = 64,
}: TextSpriteProps) {
  const texture = useMemo(
    () => createTextTexture(text, { background, color, fontSize }),
    [text, background, color, fontSize],
  );

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <sprite position={position} scale={scale}>
      <spriteMaterial
        map={texture}
        transparent
        toneMapped={false}
        depthWrite={false}
      />
    </sprite>
  );
}

interface TextureOptions {
  background: string;
  color: string;
  fontSize: number;
}

function createTextTexture(
  text: string,
  { background, color, fontSize }: TextureOptions,
): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;

  const context = canvas.getContext('2d');

  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);

    context.fillStyle = background;
    roundRect(context, 6, 18, 500, 92, 40);
    context.fill();

    let size = fontSize;
    context.font = `800 ${size}px system-ui, sans-serif`;

    while (context.measureText(text).width > 456 && size > 24) {
      size -= 4;
      context.font = `800 ${size}px system-ui, sans-serif`;
    }

    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 256, 64);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  return texture;
}

function roundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(
    x + width,
    y + height,
    x + width - radius,
    y + height,
  );
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}
