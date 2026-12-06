import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import {
  computeWorldTransforms,
  degToRad,
  evaluateAnimationPose,
  localToWorldPoint,
} from '../engine/skeletonMath';
import { AnimationClip, SpineProject } from '../types/spine';

export interface PixelGifOptions {
  clipId: string;
  fps: number;
  pixelSize: number;
  outputSize: number;
  maxColors: number;
  transparent: boolean;
  bgColor: string;
  outline: boolean;
}

export interface LoadedAssetMap {
  images: Map<string, HTMLImageElement>;
}

export async function loadProjectImages(project: SpineProject): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  await Promise.all(
    project.assets.map(
      (asset) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            map.set(asset.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = asset.dataUrl;
        })
    )
  );
  return map;
}

export interface AnimBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export function computeAnimationBounds(
  project: SpineProject,
  clip: AnimationClip | null,
  images: Map<string, HTMLImageElement>
): AnimBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const sampleCount = clip ? 12 : 1;
  const dur = clip?.duration || 1;
  const orderedSlots = [...project.slots].sort((a, b) => a.drawOrder - b.drawOrder);

  for (let i = 0; i < sampleCount; i++) {
    const t = sampleCount > 1 ? (i / (sampleCount - 1)) * dur : 0;
    const poses = clip ? evaluateAnimationPose(project.bones, clip, t) : undefined;
    const worlds = computeWorldTransforms(project.bones, poses);

    for (const slot of orderedSlots) {
      if (!slot.visible || !slot.assetId) continue;
      const w = worlds[slot.boneId];
      const img = images.get(slot.assetId);
      if (!w || !img) continue;
      const asset = project.assets.find((a) => a.id === slot.assetId);
      const sw = asset?.width || img.naturalWidth || 64;
      const sh = asset?.height || img.naturalHeight || 64;

      // Approximate 4 corners in bone local space
      const rad = degToRad(slot.rotation);
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const hw = (sw * slot.scaleX) / 2;
      const hh = (sh * slot.scaleY) / 2;
      const corners = [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ];
      for (const [cx, cy] of corners) {
        const lx = slot.x + cx * cos - cy * sin;
        const ly = slot.y + cx * sin + cy * cos;
        const wp = localToWorldPoint(w, lx, ly);
        minX = Math.min(minX, wp.x);
        minY = Math.min(minY, wp.y);
        maxX = Math.max(maxX, wp.x);
        maxY = Math.max(maxY, wp.y);
      }
    }
  }

  if (!Number.isFinite(minX)) {
    return {
      minX: -128,
      minY: -128,
      maxX: 128,
      maxY: 128,
      width: 256,
      height: 256,
      centerX: 0,
      centerY: 0,
    };
  }

  const pad = 24;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(32, maxX - minX),
    height: Math.max(32, maxY - minY),
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return [17, 19, 23];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function renderPixelatedFrame(
  project: SpineProject,
  clip: AnimationClip | null,
  time: number,
  images: Map<string, HTMLImageElement>,
  bounds: AnimBounds,
  options: PixelGifOptions,
  targetCanvas: HTMLCanvasElement
): void {
  const outSize = options.outputSize;
  const lowSize = Math.max(16, Math.round(outSize / Math.max(1, options.pixelSize)));

  const lowCanvas = document.createElement('canvas');
  lowCanvas.width = lowSize;
  lowCanvas.height = lowSize;
  const lctx = lowCanvas.getContext('2d', { willReadFrequently: true })!;
  lctx.imageSmoothingEnabled = false;
  lctx.clearRect(0, 0, lowSize, lowSize);

  const scale = Math.min(lowSize / bounds.width, lowSize / bounds.height);

  lctx.save();
  lctx.translate(lowSize / 2, lowSize / 2);
  lctx.scale(scale, scale);
  lctx.translate(-bounds.centerX, -bounds.centerY);

  const poses = clip ? evaluateAnimationPose(project.bones, clip, time) : undefined;
  const worlds = computeWorldTransforms(project.bones, poses);
  const orderedSlots = [...project.slots].sort((a, b) => a.drawOrder - b.drawOrder);

  for (const slot of orderedSlots) {
    if (!slot.visible || !slot.assetId) continue;
    const w = worlds[slot.boneId];
    const img = images.get(slot.assetId);
    if (!w || !img) continue;

    const asset = project.assets.find((a) => a.id === slot.assetId);
    const drawW = asset?.width || img.naturalWidth;
    const drawH = asset?.height || img.naturalHeight;

    lctx.save();
    lctx.transform(w.a, w.b, w.c, w.d, w.tx, w.ty);
    lctx.translate(slot.x, slot.y);
    lctx.rotate(degToRad(slot.rotation));
    lctx.scale(slot.scaleX, slot.scaleY);
    lctx.globalAlpha = slot.opacity;
    lctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    lctx.restore();
  }
  lctx.restore();

  // Crisp alpha cutoff & optional 1px pixel-art outline
  const imgData = lctx.getImageData(0, 0, lowSize, lowSize);
  const data = imgData.data;

  // Snap alpha to 0 or 255
  for (let i = 0; i < data.length; i += 4) {
    data[i + 3] = data[i + 3] >= 110 ? 255 : 0;
  }

  if (options.outline) {
    const origAlpha = new Uint8Array(lowSize * lowSize);
    for (let p = 0; p < lowSize * lowSize; p++) {
      origAlpha[p] = data[p * 4 + 3];
    }
    for (let y = 0; y < lowSize; y++) {
      for (let x = 0; x < lowSize; x++) {
        const idx = y * lowSize + x;
        if (origAlpha[idx] !== 0) continue;
        const hasNeighbor =
          (x > 0 && origAlpha[idx - 1] > 0) ||
          (x < lowSize - 1 && origAlpha[idx + 1] > 0) ||
          (y > 0 && origAlpha[idx - lowSize] > 0) ||
          (y < lowSize - 1 && origAlpha[idx + lowSize] > 0);
        if (hasNeighbor) {
          const p4 = idx * 4;
          data[p4] = 15;
          data[p4 + 1] = 23;
          data[p4 + 2] = 42;
          data[p4 + 3] = 255;
        }
      }
    }
  }

  if (!options.transparent) {
    const [br, bg, bb] = hexToRgb(options.bgColor);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) {
        data[i] = br;
        data[i + 1] = bg;
        data[i + 2] = bb;
        data[i + 3] = 255;
      }
    }
  }

  lctx.putImageData(imgData, 0, 0);

  // Upscale nearest-neighbor to targetCanvas
  targetCanvas.width = outSize;
  targetCanvas.height = outSize;
  const octx = targetCanvas.getContext('2d', { willReadFrequently: true })!;
  octx.imageSmoothingEnabled = false;
  octx.clearRect(0, 0, outSize, outSize);
  octx.drawImage(lowCanvas, 0, 0, outSize, outSize);
}

export async function exportToPixelGif(
  project: SpineProject,
  options: PixelGifOptions,
  onProgress?: (ratio: number) => void
): Promise<Blob> {
  const clip =
    project.animations.find((a) => a.id === options.clipId) ?? project.animations[0] ?? null;
  const images = await loadProjectImages(project);
  const bounds = computeAnimationBounds(project, clip, images);

  const fps = Math.max(1, Math.min(60, options.fps));
  const duration = clip?.duration || 1.0;
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const delayMs = Math.round(1000 / fps);

  const gif = GIFEncoder();
  const frameCanvas = document.createElement('canvas');

  for (let f = 0; f < totalFrames; f++) {
    const t = totalFrames > 1 ? (f / totalFrames) * duration : 0;
    renderPixelatedFrame(project, clip, t, images, bounds, options, frameCanvas);

    const ctx = frameCanvas.getContext('2d', { willReadFrequently: true })!;
    const rgba = ctx.getImageData(0, 0, options.outputSize, options.outputSize).data;

    const palette = quantize(rgba, options.maxColors, {
      format: 'rgba4444',
      oneBitAlpha: true,
    });
    const index = applyPalette(rgba, palette, 'rgba4444');
    const transparentIndex = options.transparent
      ? palette.findIndex((c) => c[3] === 0)
      : -1;

    gif.writeFrame(index, options.outputSize, options.outputSize, {
      palette,
      delay: delayMs,
      repeat: clip?.loop !== false ? 0 : -1,
      transparent: options.transparent && transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
      dispose: options.transparent ? 2 : 0,
    });

    if (onProgress) onProgress((f + 1) / totalFrames);
    // Yield to UI thread so progress updates smoothly
    await new Promise((r) => setTimeout(r, 0));
  }

  gif.finish();
  const bytes = gif.bytes();
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
