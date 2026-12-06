import JSZip from 'jszip';
import { sortBonesTopologically } from '../engine/skeletonMath';
import { CurveType, SpineProject } from '../types/spine';
import { sanitizeFilename } from './imageUtils';

function mapCurveToSpine(curve?: CurveType): string | number[] | undefined {
  switch (curve) {
    case 'stepped':
      return 'stepped';
    case 'easeIn':
      return [0.42, 0, 1, 1];
    case 'easeOut':
      return [0, 0, 0.58, 1];
    case 'easeInOut':
      return [0.42, 0, 0.58, 1];
    case 'linear':
    default:
      return undefined;
  }
}

async function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load sprite image'));
    img.src = dataUrl;
  });
}

export async function exportToSpineZip(project: SpineProject): Promise<Blob> {
  const zip = new JSZip();
  const baseName = sanitizeFilename(project.name || 'character');

  // 1. Pack all used assets into a single atlas PNG (simple shelf packing)
  const pad = 4;
  const maxAtlasWidth = 1024;
  let curX = pad;
  let curY = pad;
  let rowH = 0;
  let atlasW = 64;
  let atlasH = 64;

  const placements: Array<{
    assetId: string;
    regionName: string;
    img: HTMLImageElement;
    x: number;
    y: number;
    w: number;
    h: number;
  }> = [];

  for (const asset of project.assets) {
    const img = await loadImage(asset.dataUrl);
    const w = asset.width || img.naturalWidth || 64;
    const h = asset.height || img.naturalHeight || 64;
    if (curX + w + pad > maxAtlasWidth) {
      curX = pad;
      curY += rowH + pad;
      rowH = 0;
    }
    placements.push({
      assetId: asset.id,
      regionName: sanitizeFilename(asset.name),
      img,
      x: curX,
      y: curY,
      w,
      h,
    });
    atlasW = Math.max(atlasW, curX + w + pad);
    atlasH = Math.max(atlasH, curY + h + pad);
    curX += w + pad;
    rowH = Math.max(rowH, h);
  }

  // Round up to power of 2 or clean size
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = atlasW;
  atlasCanvas.height = atlasH;
  const ctx = atlasCanvas.getContext('2d')!;
  for (const p of placements) {
    ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
  }

  const atlasPngBlob = await new Promise<Blob>((resolve, reject) => {
    atlasCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Atlas PNG failed'))), 'image/png');
  });

  // 2. Build .atlas text
  const atlasLines: string[] = [
    `${baseName}.png`,
    `size: ${atlasW},${atlasH}`,
    'format: RGBA8888',
    'filter: Linear,Linear',
    'repeat: none',
  ];
  const assetRegionMap = new Map<string, { name: string; w: number; h: number }>();
  for (const p of placements) {
    assetRegionMap.set(p.assetId, { name: p.regionName, w: p.w, h: p.h });
    atlasLines.push(p.regionName);
    atlasLines.push('  rotate: false');
    atlasLines.push(`  xy: ${p.x}, ${p.y}`);
    atlasLines.push(`  size: ${p.w}, ${p.h}`);
    atlasLines.push(`  orig: ${p.w}, ${p.h}`);
    atlasLines.push('  offset: 0, 0');
    atlasLines.push('  index: -1');
  }

  // 3. Build Spine JSON (3.8 compatible structure)
  const orderedBones = sortBonesTopologically(project.bones);
  const boneById = new Map(project.bones.map((b) => [b.id, b]));
  const orderedSlots = [...project.slots].sort((a, b) => a.drawOrder - b.drawOrder);

  const spineBones = orderedBones.map((b) => {
    const parent = b.parentId ? boneById.get(b.parentId) : undefined;
    const entry: Record<string, unknown> = {
      name: b.name,
    };
    if (parent) entry.parent = parent.name;
    if (b.length) entry.length = Number(b.length.toFixed(2));
    if (b.x !== 0) entry.x = Number(b.x.toFixed(2));
    if (b.y !== 0) entry.y = Number((-b.y).toFixed(2));
    if (b.rotation !== 0) entry.rotation = Number((-b.rotation).toFixed(2));
    if (b.scaleX !== 1) entry.scaleX = Number(b.scaleX.toFixed(3));
    if (b.scaleY !== 1) entry.scaleY = Number(b.scaleY.toFixed(3));
    return entry;
  });

  const spineSlots = orderedSlots.map((s) => {
    const bone = boneById.get(s.boneId);
    const region = s.assetId ? assetRegionMap.get(s.assetId) : undefined;
    const entry: Record<string, unknown> = {
      name: s.name,
      bone: bone ? bone.name : 'root',
    };
    if (region) entry.attachment = region.name;
    return entry;
  });

  const defaultSkin: Record<string, Record<string, unknown>> = {};
  for (const s of orderedSlots) {
    if (!s.assetId) continue;
    const region = assetRegionMap.get(s.assetId);
    if (!region) continue;
    defaultSkin[s.name] = {
      [region.name]: {
        x: Number(s.x.toFixed(2)),
        y: Number((-s.y).toFixed(2)),
        rotation: Number((-s.rotation).toFixed(2)),
        scaleX: Number(s.scaleX.toFixed(3)),
        scaleY: Number(s.scaleY.toFixed(3)),
        width: region.w,
        height: region.h,
      },
    };
  }

  const spineAnimations: Record<string, unknown> = {};
  for (const anim of project.animations) {
    const bonesAnim: Record<string, unknown> = {};
    for (const [boneId, tl] of Object.entries(anim.timelines)) {
      const bone = boneById.get(boneId);
      if (!bone) continue;
      const boneTrack: Record<string, unknown> = {};

      if (tl.translate.length > 0) {
        boneTrack.translate = tl.translate.map((kf) => {
          const obj: Record<string, unknown> = {
            time: Number(kf.time.toFixed(4)),
            x: Number(kf.x.toFixed(2)),
            y: Number((-kf.y).toFixed(2)),
          };
          const c = mapCurveToSpine(kf.curve);
          if (c !== undefined) obj.curve = c;
          return obj;
        });
      }

      if (tl.rotate.length > 0) {
        boneTrack.rotate = tl.rotate.map((kf) => {
          const obj: Record<string, unknown> = {
            time: Number(kf.time.toFixed(4)),
            angle: Number((-kf.angle).toFixed(2)),
          };
          const c = mapCurveToSpine(kf.curve);
          if (c !== undefined) obj.curve = c;
          return obj;
        });
      }

      if (tl.scale.length > 0) {
        boneTrack.scale = tl.scale.map((kf) => {
          const obj: Record<string, unknown> = {
            time: Number(kf.time.toFixed(4)),
            x: Number(kf.x.toFixed(3)),
            y: Number(kf.y.toFixed(3)),
          };
          const c = mapCurveToSpine(kf.curve);
          if (c !== undefined) obj.curve = c;
          return obj;
        });
      }

      if (Object.keys(boneTrack).length > 0) {
        bonesAnim[bone.name] = boneTrack;
      }
    }

    spineAnimations[anim.name] = {
      bones: bonesAnim,
    };
  }

  const spineJson = {
    skeleton: {
      hash: 'imcrazy-web-spine',
      spine: '3.8.99',
      x: -256,
      y: -256,
      width: 512,
      height: 512,
    },
    bones: spineBones,
    slots: spineSlots,
    skins: [
      {
        name: 'default',
        attachments: defaultSkin,
      },
    ],
    animations: spineAnimations,
  };

  zip.file(`${baseName}.json`, JSON.stringify(spineJson, null, 2));
  zip.file(`${baseName}.atlas`, atlasLines.join('\n'));
  zip.file(`${baseName}.png`, atlasPngBlob);

  return zip.generateAsync({ type: 'blob' });
}
