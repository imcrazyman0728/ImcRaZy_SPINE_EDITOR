import {
  AnimationClip,
  Bone,
  BonePose,
  BoneTimeline,
  CurveType,
  WorldTransform,
} from '../types/spine';

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function applyCurve(t: number, curve: CurveType = 'linear'): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (curve) {
    case 'stepped':
      return clamped < 1 ? 0 : 1;
    case 'easeIn':
      return clamped * clamped;
    case 'easeOut':
      return 1 - (1 - clamped) * (1 - clamped);
    case 'easeInOut':
      return clamped < 0.5
        ? 2 * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
    case 'linear':
    default:
      return clamped;
  }
}

export function sampleTimelineValue<T extends { time: number; curve?: CurveType }>(
  frames: T[],
  time: number,
  interpolate: (a: T, b: T, alpha: number) => void,
  applySingle: (a: T) => void
): void {
  if (!frames || frames.length === 0) return;
  if (frames.length === 1 || time <= frames[0].time) {
    applySingle(frames[0]);
    return;
  }
  const last = frames[frames.length - 1];
  if (time >= last.time) {
    applySingle(last);
    return;
  }
  for (let i = 0; i < frames.length - 1; i++) {
    const f0 = frames[i];
    const f1 = frames[i + 1];
    if (time >= f0.time && time <= f1.time) {
      const span = f1.time - f0.time;
      const rawT = span > 1e-6 ? (time - f0.time) / span : 0;
      const alpha = applyCurve(rawT, f0.curve ?? 'linear');
      interpolate(f0, f1, alpha);
      return;
    }
  }
}

export function evaluateAnimationPose(
  bones: Bone[],
  clip: AnimationClip | null,
  time: number
): Record<string, BonePose> {
  const poses: Record<string, BonePose> = {};
  for (const bone of bones) {
    const pose: BonePose = {
      x: bone.x,
      y: bone.y,
      rotation: bone.rotation,
      scaleX: bone.scaleX,
      scaleY: bone.scaleY,
    };

    if (clip) {
      const tl: BoneTimeline | undefined = clip.timelines[bone.id];
      if (tl) {
        sampleTimelineValue(
          tl.translate,
          time,
          (a, b, alpha) => {
            pose.x = bone.x + a.x + (b.x - a.x) * alpha;
            pose.y = bone.y + a.y + (b.y - a.y) * alpha;
          },
          (a) => {
            pose.x = bone.x + a.x;
            pose.y = bone.y + a.y;
          }
        );

        sampleTimelineValue(
          tl.rotate,
          time,
          (a, b, alpha) => {
            pose.rotation = bone.rotation + a.angle + (b.angle - a.angle) * alpha;
          },
          (a) => {
            pose.rotation = bone.rotation + a.angle;
          }
        );

        sampleTimelineValue(
          tl.scale,
          time,
          (a, b, alpha) => {
            pose.scaleX = bone.scaleX * (a.x + (b.x - a.x) * alpha);
            pose.scaleY = bone.scaleY * (a.y + (b.y - a.y) * alpha);
          },
          (a) => {
            pose.scaleX = bone.scaleX * a.x;
            pose.scaleY = bone.scaleY * a.y;
          }
        );
      }
    }

    poses[bone.id] = pose;
  }
  return poses;
}

export function sortBonesTopologically(bones: Bone[]): Bone[] {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const visited = new Set<string>();
  const result: Bone[] = [];

  function visit(bone: Bone) {
    if (visited.has(bone.id)) return;
    if (bone.parentId && byId.has(bone.parentId)) {
      visit(byId.get(bone.parentId)!);
    }
    visited.add(bone.id);
    result.push(bone);
  }

  for (const b of bones) {
    visit(b);
  }
  return result;
}

export function computeWorldTransforms(
  bones: Bone[],
  poses?: Record<string, BonePose>
): Record<string, WorldTransform> {
  const ordered = sortBonesTopologically(bones);
  const worlds: Record<string, WorldTransform> = {};

  for (const bone of ordered) {
    const pose = poses?.[bone.id] ?? bone;
    const rad = degToRad(pose.rotation);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // Local matrix: T(x, y) * R(rad) * S(sx, sy)
    const la = cos * pose.scaleX;
    const lb = sin * pose.scaleX;
    const lc = -sin * pose.scaleY;
    const ld = cos * pose.scaleY;
    const ltx = pose.x;
    const lty = pose.y;

    const parent = bone.parentId ? worlds[bone.parentId] : undefined;
    if (!parent) {
      worlds[bone.id] = {
        x: ltx,
        y: lty,
        rotation: pose.rotation,
        scaleX: pose.scaleX,
        scaleY: pose.scaleY,
        a: la,
        b: lb,
        c: lc,
        d: ld,
        tx: ltx,
        ty: lty,
      };
    } else {
      const a = parent.a * la + parent.c * lb;
      const b = parent.b * la + parent.d * lb;
      const c = parent.a * lc + parent.c * ld;
      const d = parent.b * lc + parent.d * ld;
      const tx = parent.a * ltx + parent.c * lty + parent.tx;
      const ty = parent.b * ltx + parent.d * lty + parent.ty;

      worlds[bone.id] = {
        x: tx,
        y: ty,
        rotation: parent.rotation + pose.rotation,
        scaleX: parent.scaleX * pose.scaleX,
        scaleY: parent.scaleY * pose.scaleY,
        a,
        b,
        c,
        d,
        tx,
        ty,
      };
    }
  }

  return worlds;
}

export function localToWorldPoint(
  world: WorldTransform,
  lx: number,
  ly: number
): { x: number; y: number } {
  return {
    x: world.a * lx + world.c * ly + world.tx,
    y: world.b * lx + world.d * ly + world.ty,
  };
}

export function worldToLocalPoint(
  world: WorldTransform,
  wx: number,
  wy: number
): { x: number; y: number } {
  const det = world.a * world.d - world.b * world.c;
  if (Math.abs(det) < 1e-8) {
    return { x: wx - world.tx, y: wy - world.ty };
  }
  const dx = wx - world.tx;
  const dy = wy - world.ty;
  return {
    x: (world.d * dx - world.c * dy) / det,
    y: (-world.b * dx + world.a * dy) / det,
  };
}

export function getDescendantIds(bones: Bone[], rootId: string): Set<string> {
  const result = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const b of bones) {
      if (b.parentId && result.has(b.parentId) && !result.has(b.id)) {
        result.add(b.id);
        changed = true;
      }
    }
  }
  return result;
}
