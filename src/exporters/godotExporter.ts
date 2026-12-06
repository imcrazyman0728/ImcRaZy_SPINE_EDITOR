import JSZip from 'jszip';
import { degToRad, sortBonesTopologically } from '../engine/skeletonMath';
import { CurveType, SpineProject } from '../types/spine';
import { dataUrlToPngBlob, sanitizeFilename } from './imageUtils';

function godotTransition(curve?: CurveType): number {
  switch (curve) {
    case 'easeIn':
      return 2.0;
    case 'easeOut':
      return 0.5;
    case 'easeInOut':
      return -2.0;
    case 'linear':
    case 'stepped':
    default:
      return 1.0;
  }
}

function safeNodeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, '_') || 'Node';
}

export async function exportToGodotZip(project: SpineProject): Promise<Blob> {
  const zip = new JSZip();
  const baseName = sanitizeFilename(project.name || 'character');
  const texFolder = zip.folder('textures')!;

  // 1. Export all sprite textures as PNG
  const assetFileMap = new Map<string, { filename: string; extId: string }>();
  let texIdx = 1;
  for (const asset of project.assets) {
    const fname = `${sanitizeFilename(asset.name)}.png`;
    const blob = await dataUrlToPngBlob(asset.dataUrl, asset.width, asset.height);
    texFolder.file(fname, blob);
    assetFileMap.set(asset.id, { filename: fname, extId: `tex_${texIdx++}` });
  }

  const orderedBones = sortBonesTopologically(project.bones);
  const boneById = new Map(project.bones.map((b) => [b.id, b]));

  // Compute node paths relative to Root Node2D -> Skeleton2D/...
  const boneNodeName = new Map<string, string>();
  const usedNames = new Set<string>();
  for (const b of orderedBones) {
    let candidate = safeNodeName(b.name);
    let n = 2;
    while (usedNames.has(candidate)) {
      candidate = `${safeNodeName(b.name)}_${n++}`;
    }
    usedNames.add(candidate);
    boneNodeName.set(b.id, candidate);
  }

  const boneRelPath = new Map<string, string>();
  for (const b of orderedBones) {
    const name = boneNodeName.get(b.id)!;
    if (!b.parentId || !boneRelPath.has(b.parentId)) {
      boneRelPath.set(b.id, `Skeleton2D/${name}`);
    } else {
      boneRelPath.set(b.id, `${boneRelPath.get(b.parentId)}/${name}`);
    }
  }

  // 2. Build ext_resources
  const extResources: string[] = [];
  for (const [, info] of assetFileMap) {
    extResources.push(
      `[ext_resource type="Texture2D" path="res://textures/${info.filename}" id="${info.extId}"]`
    );
  }

  // 3. Build Animation sub_resources
  const subResources: string[] = [];
  const animEntries: Array<{ name: string; subId: string }> = [];

  for (let aIdx = 0; aIdx < project.animations.length; aIdx++) {
    const anim = project.animations[aIdx];
    const subId = `Animation_${aIdx + 1}`;
    const animName = sanitizeFilename(anim.name);
    animEntries.push({ name: animName, subId });

    const lines: string[] = [
      `[sub_resource type="Animation" id="${subId}"]`,
      `resource_name = "${animName}"`,
      `length = ${anim.duration.toFixed(4)}`,
      `loop_mode = ${anim.loop ? 1 : 0}`,
      `step = ${(1 / (anim.fps || 30)).toFixed(4)}`,
    ];

    let trackIdx = 0;
    for (const [boneId, tl] of Object.entries(anim.timelines)) {
      const bone = boneById.get(boneId);
      const path = boneRelPath.get(boneId);
      if (!bone || !path) continue;

      if (tl.translate.length > 0) {
        const times = tl.translate.map((k) => k.time.toFixed(4)).join(', ');
        const trans = tl.translate.map((k) => godotTransition(k.curve)).join(', ');
        const vals = tl.translate
          .map((k) => `Vector2(${(bone.x + k.x).toFixed(3)}, ${(bone.y + k.y).toFixed(3)})`)
          .join(', ');
        const isStepped = tl.translate.some((k) => k.curve === 'stepped');
        lines.push(`tracks/${trackIdx}/type = "value"`);
        lines.push(`tracks/${trackIdx}/imported = false`);
        lines.push(`tracks/${trackIdx}/enabled = true`);
        lines.push(`tracks/${trackIdx}/path = NodePath("${path}:position")`);
        lines.push(`tracks/${trackIdx}/interp = ${isStepped ? 0 : 1}`);
        lines.push(`tracks/${trackIdx}/loop_wrap = true`);
        lines.push(`tracks/${trackIdx}/keys = {`);
        lines.push(`"times": PackedFloat32Array(${times}),`);
        lines.push(`"transitions": PackedFloat32Array(${trans}),`);
        lines.push(`"update": 0,`);
        lines.push(`"values": [${vals}]`);
        lines.push(`}`);
        trackIdx++;
      }

      if (tl.rotate.length > 0) {
        const times = tl.rotate.map((k) => k.time.toFixed(4)).join(', ');
        const trans = tl.rotate.map((k) => godotTransition(k.curve)).join(', ');
        const vals = tl.rotate
          .map((k) => degToRad(bone.rotation + k.angle).toFixed(5))
          .join(', ');
        const isStepped = tl.rotate.some((k) => k.curve === 'stepped');
        lines.push(`tracks/${trackIdx}/type = "value"`);
        lines.push(`tracks/${trackIdx}/imported = false`);
        lines.push(`tracks/${trackIdx}/enabled = true`);
        lines.push(`tracks/${trackIdx}/path = NodePath("${path}:rotation")`);
        lines.push(`tracks/${trackIdx}/interp = ${isStepped ? 0 : 1}`);
        lines.push(`tracks/${trackIdx}/loop_wrap = true`);
        lines.push(`tracks/${trackIdx}/keys = {`);
        lines.push(`"times": PackedFloat32Array(${times}),`);
        lines.push(`"transitions": PackedFloat32Array(${trans}),`);
        lines.push(`"update": 0,`);
        lines.push(`"values": [${vals}]`);
        lines.push(`}`);
        trackIdx++;
      }

      if (tl.scale.length > 0) {
        const times = tl.scale.map((k) => k.time.toFixed(4)).join(', ');
        const trans = tl.scale.map((k) => godotTransition(k.curve)).join(', ');
        const vals = tl.scale
          .map((k) => `Vector2(${(bone.scaleX * k.x).toFixed(4)}, ${(bone.scaleY * k.y).toFixed(4)})`)
          .join(', ');
        const isStepped = tl.scale.some((k) => k.curve === 'stepped');
        lines.push(`tracks/${trackIdx}/type = "value"`);
        lines.push(`tracks/${trackIdx}/imported = false`);
        lines.push(`tracks/${trackIdx}/enabled = true`);
        lines.push(`tracks/${trackIdx}/path = NodePath("${path}:scale")`);
        lines.push(`tracks/${trackIdx}/interp = ${isStepped ? 0 : 1}`);
        lines.push(`tracks/${trackIdx}/loop_wrap = true`);
        lines.push(`tracks/${trackIdx}/keys = {`);
        lines.push(`"times": PackedFloat32Array(${times}),`);
        lines.push(`"transitions": PackedFloat32Array(${trans}),`);
        lines.push(`"update": 0,`);
        lines.push(`"values": [${vals}]`);
        lines.push(`}`);
        trackIdx++;
      }
    }

    subResources.push(lines.join('\n'));
  }

  // AnimationLibrary sub_resource
  const libEntries = animEntries
    .map((e) => `&"${e.name}": SubResource("${e.subId}")`)
    .join(',\n');
  subResources.push(
    `[sub_resource type="AnimationLibrary" id="AnimationLibrary_main"]\n_data = {\n${libEntries}\n}`
  );

  const loadSteps = 1 + extResources.length + subResources.length;

  // 4. Build Scene Nodes
  const nodeLines: string[] = [
    `[node name="${safeNodeName(baseName)}" type="Node2D"]`,
    ``,
    `[node name="Skeleton2D" type="Skeleton2D" parent="."]`,
  ];

  for (const b of orderedBones) {
    const nName = boneNodeName.get(b.id)!;
    const parentPath =
      !b.parentId || !boneRelPath.has(b.parentId)
        ? 'Skeleton2D'
        : boneRelPath.get(b.parentId)!;
    const rad = degToRad(b.rotation);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const t2d = `Transform2D(${(cos * b.scaleX).toFixed(5)}, ${(sin * b.scaleX).toFixed(5)}, ${(-sin * b.scaleY).toFixed(5)}, ${(cos * b.scaleY).toFixed(5)}, ${b.x.toFixed(3)}, ${b.y.toFixed(3)})`;

    nodeLines.push('');
    nodeLines.push(`[node name="${nName}" type="Bone2D" parent="${parentPath}"]`);
    if (b.x !== 0 || b.y !== 0) {
      nodeLines.push(`position = Vector2(${b.x.toFixed(3)}, ${b.y.toFixed(3)})`);
    }
    if (b.rotation !== 0) {
      nodeLines.push(`rotation = ${rad.toFixed(5)}`);
    }
    if (b.scaleX !== 1 || b.scaleY !== 1) {
      nodeLines.push(`scale = Vector2(${b.scaleX.toFixed(4)}, ${b.scaleY.toFixed(4)})`);
    }
    nodeLines.push(`rest = ${t2d}`);
    nodeLines.push(`auto_calculate_length_and_angle = false`);
    nodeLines.push(`length = ${b.length.toFixed(2)}`);
    nodeLines.push(`bone_angle = 0.0`);
  }

  // Slots as Sprite2D under their Bone2D
  const orderedSlots = [...project.slots].sort((a, b) => a.drawOrder - b.drawOrder);
  for (const s of orderedSlots) {
    const parentBonePath = boneRelPath.get(s.boneId) ?? 'Skeleton2D';
    const texInfo = s.assetId ? assetFileMap.get(s.assetId) : undefined;
    nodeLines.push('');
    nodeLines.push(`[node name="${safeNodeName(s.name)}" type="Sprite2D" parent="${parentBonePath}"]`);
    if (!s.visible) {
      nodeLines.push(`visible = false`);
    }
    nodeLines.push(`z_index = ${s.drawOrder}`);
    if (s.opacity < 1) {
      nodeLines.push(`modulate = Color(1, 1, 1, ${s.opacity.toFixed(3)})`);
    }
    if (s.x !== 0 || s.y !== 0) {
      nodeLines.push(`position = Vector2(${s.x.toFixed(3)}, ${s.y.toFixed(3)})`);
    }
    if (s.rotation !== 0) {
      nodeLines.push(`rotation = ${degToRad(s.rotation).toFixed(5)}`);
    }
    if (s.scaleX !== 1 || s.scaleY !== 1) {
      nodeLines.push(`scale = Vector2(${s.scaleX.toFixed(4)}, ${s.scaleY.toFixed(4)})`);
    }
    if (texInfo) {
      nodeLines.push(`texture = ExtResource("${texInfo.extId}")`);
    }
  }

  // AnimationPlayer
  nodeLines.push('');
  nodeLines.push(`[node name="AnimationPlayer" type="AnimationPlayer" parent="."]`);
  nodeLines.push(`libraries = {`);
  nodeLines.push(`"": SubResource("AnimationLibrary_main")`);
  nodeLines.push(`}`);
  if (animEntries.length > 0) {
    nodeLines.push(`autoplay = "${animEntries[0].name}"`);
  }

  const tscn = [
    `[gd_scene load_steps=${loadSteps} format=3]`,
    '',
    ...extResources,
    '',
    ...subResources,
    '',
    ...nodeLines,
    '',
  ].join('\n');

  zip.file(`${baseName}.tscn`, tscn);
  zip.file(
    'README_GODOT.txt',
    [
      `ImcRaZy Spine Editor -> Godot 4 Native Export`,
      `============================================`,
      `1. Copy 'textures/' and '${baseName}.tscn' into your Godot 4 project root (res://).`,
      `2. Open '${baseName}.tscn' in Godot 4.`,
      `3. All Bone2D hierarchy, Sprite2D attachments, and AnimationPlayer tracks are ready to play!`,
      `   (If you move 'textures/' into a subfolder, update the ExtResource paths in the .tscn or re-import.)`,
    ].join('\n')
  );

  return zip.generateAsync({ type: 'blob' });
}
