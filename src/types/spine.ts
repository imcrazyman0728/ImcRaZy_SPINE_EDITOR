export type EditorMode = 'setup' | 'animate';

export type TransformTool = 'select' | 'translate' | 'rotate' | 'scale' | 'createBone' | 'pan';

export type CurveType = 'linear' | 'stepped' | 'easeInOut' | 'easeIn' | 'easeOut';

export type TrackType = 'translate' | 'rotate' | 'scale';

export interface Bone {
  id: string;
  name: string;
  parentId: string | null;
  x: number;
  y: number;
  rotation: number; // degrees
  scaleX: number;
  scaleY: number;
  length: number;
  color: string;
  visible: boolean;
}

export interface SpriteAsset {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
}

export interface Slot {
  id: string;
  name: string;
  boneId: string;
  assetId: string | null;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  visible: boolean;
  drawOrder: number;
}

export interface TranslateKeyframe {
  time: number;
  x: number;
  y: number;
  curve?: CurveType;
}

export interface RotateKeyframe {
  time: number;
  angle: number;
  curve?: CurveType;
}

export interface ScaleKeyframe {
  time: number;
  x: number;
  y: number;
  curve?: CurveType;
}

export interface BoneTimeline {
  translate: TranslateKeyframe[];
  rotate: RotateKeyframe[];
  scale: ScaleKeyframe[];
}

export interface AnimationClip {
  id: string;
  name: string;
  duration: number; // seconds
  fps: number;
  loop: boolean;
  timelines: Record<string, BoneTimeline>;
}

export interface SpineProject {
  name: string;
  bones: Bone[];
  slots: Slot[];
  assets: SpriteAsset[];
  animations: AnimationClip[];
}

export interface WorldTransform {
  x: number;
  y: number;
  rotation: number; // degrees
  scaleX: number;
  scaleY: number;
  // 2D affine matrix components: [a, b, c, d, tx, ty]
  // x' = a*x + c*y + tx
  // y' = b*x + d*y + ty
  a: number;
  b: number;
  c: number;
  d: number;
  tx: number;
  ty: number;
}

export interface BonePose {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}
