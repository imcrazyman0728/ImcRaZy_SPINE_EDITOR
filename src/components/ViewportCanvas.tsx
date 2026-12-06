import React, { useEffect, useRef, useState } from 'react';
import {
  computeWorldTransforms,
  degToRad,
  evaluateAnimationPose,
  localToWorldPoint,
  radToDeg,
  worldToLocalPoint,
} from '../engine/skeletonMath';
import {
  AnimationClip,
  Bone,
  BonePose,
  EditorMode,
  Slot,
  SpriteAsset,
  TransformTool,
  WorldTransform,
} from '../types/spine';

interface ViewportCanvasProps {
  mode: EditorMode;
  tool: TransformTool;
  bones: Bone[];
  slots: Slot[];
  assets: SpriteAsset[];
  activeClip: AnimationClip | null;
  currentTime: number;
  selectedBoneId: string | null;
  selectedSlotId: string | null;
  showBones: boolean;
  showGrid: boolean;
  onionSkin: boolean;
  onSelectBone: (boneId: string | null) => void;
  onUpdateBonePose: (
    boneId: string,
    pose: Partial<BonePose>,
    trackHint: 'translate' | 'rotate' | 'scale'
  ) => void;
  onCreateBone: (
    parentId: string | null,
    x: number,
    y: number,
    rotation: number,
    length: number
  ) => void;
}

type DragState =
  | { kind: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
  | {
      kind: 'transform';
      subTool: 'translate' | 'rotate' | 'scale';
      boneId: string;
      startWorldMouse: { x: number; y: number };
      startPose: BonePose;
      startWorldAngle: number;
      startDist: number;
    }
  | {
      kind: 'createBone';
      parentId: string | null;
      startWorld: { x: number; y: number };
      curWorld: { x: number; y: number };
    };

export const ViewportCanvas: React.FC<ViewportCanvasProps> = ({
  mode,
  tool,
  bones,
  slots,
  assets,
  activeClip,
  currentTime,
  selectedBoneId,
  selectedSlotId,
  showBones,
  showGrid,
  onionSkin,
  onSelectBone,
  onUpdateBonePose,
  onCreateBone,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [imageTick, setImageTick] = useState(0);

  const [camera, setCamera] = useState({ panX: 0, panY: 0, zoom: 1.35 });
  const [spaceDown, setSpaceDown] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const [createPreview, setCreatePreview] = useState<{
    start: { x: number; y: number };
    end: { x: number; y: number };
  } | null>(null);

  // Preload asset images
  useEffect(() => {
    const cache = imageCacheRef.current;
    for (const asset of assets) {
      const existing = cache.get(asset.id);
      if (!existing || existing.src !== asset.dataUrl) {
        const img = new Image();
        img.onload = () => setImageTick((t) => t + 1);
        img.src = asset.dataUrl;
        cache.set(asset.id, img);
      }
    }
  }, [assets]);

  // Track Spacebar for panning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) {
        setSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ro = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      setImageTick((t) => t + 1);
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cx = rect.width / 2 + camera.panX;
    const cy = rect.height / 2 + camera.panY;
    return {
      x: (sx - cx) / camera.zoom,
      y: (sy - cy) / camera.zoom,
    };
  };

  // Compute current poses & world transforms
  const currentPoses =
    mode === 'animate' && activeClip
      ? evaluateAnimationPose(bones, activeClip, currentTime)
      : undefined;
  const worldTransforms = computeWorldTransforms(bones, currentPoses);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = '#111317';
    ctx.fillRect(0, 0, width, height);

    const originX = width / 2 + camera.panX;
    const originY = height / 2 + camera.panY;

    ctx.save();
    ctx.translate(originX, originY);
    ctx.scale(camera.zoom, camera.zoom);

    // Grid
    if (showGrid) {
      const step = 40;
      const halfW = width / 2 / camera.zoom + Math.abs(camera.panX / camera.zoom) + 200;
      const halfH = height / 2 / camera.zoom + Math.abs(camera.panY / camera.zoom) + 200;
      const startX = Math.floor(-halfW / step) * step;
      const endX = Math.ceil(halfW / step) * step;
      const startY = Math.floor(-halfH / step) * step;
      const endY = Math.ceil(halfH / step) * step;

      ctx.strokeStyle = '#1c2028';
      ctx.lineWidth = 1 / camera.zoom;
      ctx.beginPath();
      for (let x = startX; x <= endX; x += step) {
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
      }
      for (let y = startY; y <= endY; y += step) {
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
      }
      ctx.stroke();

      // Origin axes
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(endX, 0);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(34, 197, 94, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, startY);
      ctx.lineTo(0, endY);
      ctx.stroke();
    }

    const orderedSlots = [...slots].sort((a, b) => a.drawOrder - b.drawOrder);

    const drawSlotsForWorlds = (
      worlds: Record<string, WorldTransform>,
      alphaScale: number,
      tint?: string
    ) => {
      for (const slot of orderedSlots) {
        if (!slot.visible || !slot.assetId) continue;
        const w = worlds[slot.boneId];
        if (!w) continue;
        const img = imageCacheRef.current.get(slot.assetId);
        if (!img || !img.complete || img.naturalWidth === 0) continue;

        ctx.save();
        ctx.transform(w.a, w.b, w.c, w.d, w.tx, w.ty);
        ctx.translate(slot.x, slot.y);
        ctx.rotate(degToRad(slot.rotation));
        ctx.scale(slot.scaleX, slot.scaleY);
        ctx.globalAlpha = slot.opacity * alphaScale;

        const asset = assets.find((a) => a.id === slot.assetId);
        const drawW = asset?.width || img.naturalWidth;
        const drawH = asset?.height || img.naturalHeight;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

        if (tint) {
          ctx.fillStyle = tint;
          ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
        }

        if (!tint && slot.id === selectedSlotId) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5 / camera.zoom;
          ctx.setLineDash([4 / camera.zoom, 3 / camera.zoom]);
          ctx.strokeRect(-drawW / 2, -drawH / 2, drawW, drawH);
        }
        ctx.restore();
      }
    };

    // Onion skinning in Animate mode
    if (mode === 'animate' && onionSkin && activeClip) {
      const prevTime = Math.max(0, currentTime - 0.1);
      const nextTime = Math.min(activeClip.duration, currentTime + 0.1);
      if (prevTime !== currentTime) {
        const prevWorlds = computeWorldTransforms(
          bones,
          evaluateAnimationPose(bones, activeClip, prevTime)
        );
        drawSlotsForWorlds(prevWorlds, 0.22);
      }
      if (nextTime !== currentTime) {
        const nextWorlds = computeWorldTransforms(
          bones,
          evaluateAnimationPose(bones, activeClip, nextTime)
        );
        drawSlotsForWorlds(nextWorlds, 0.18);
      }
    }

    // Main sprites
    drawSlotsForWorlds(worldTransforms, 1);

    // Draw Bones
    if (showBones) {
      // Parent-child dashed connectors
      for (const bone of bones) {
        if (!bone.visible || !bone.parentId) continue;
        const bw = worldTransforms[bone.id];
        const pw = worldTransforms[bone.parentId];
        if (!bw || !pw) continue;
        const dist = Math.hypot(bw.tx - pw.tx, bw.ty - pw.ty);
        if (dist > 2) {
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.lineWidth = 1 / camera.zoom;
          ctx.setLineDash([3 / camera.zoom, 3 / camera.zoom]);
          ctx.beginPath();
          ctx.moveTo(pw.tx, pw.ty);
          ctx.lineTo(bw.tx, bw.ty);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Bone shapes
      for (const bone of bones) {
        if (!bone.visible) continue;
        const w = worldTransforms[bone.id];
        if (!w) continue;
        const isSelected = bone.id === selectedBoneId;
        const len = Math.max(14, bone.length);
        const halfThick = Math.min(7, Math.max(4, len * 0.12));

        const p0 = localToWorldPoint(w, 0, 0);
        const pTip = localToWorldPoint(w, len, 0);
        const pMid1 = localToWorldPoint(w, len * 0.22, -halfThick);
        const pMid2 = localToWorldPoint(w, len * 0.22, halfThick);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(pMid1.x, pMid1.y);
        ctx.lineTo(pTip.x, pTip.y);
        ctx.lineTo(pMid2.x, pMid2.y);
        ctx.closePath();

        ctx.fillStyle = isSelected
          ? mode === 'setup'
            ? 'rgba(56, 189, 248, 0.42)'
            : 'rgba(245, 158, 11, 0.45)'
          : 'rgba(30, 41, 59, 0.45)';
        ctx.fill();

        ctx.strokeStyle = isSelected
          ? mode === 'setup'
            ? '#38bdf8'
            : '#f59e0b'
          : bone.color || '#94a3b8';
        ctx.lineWidth = (isSelected ? 2.2 : 1.4) / camera.zoom;
        ctx.stroke();

        // Joint circle
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, (isSelected ? 4.5 : 3.2) / camera.zoom, 0, Math.PI * 2);
        ctx.fillStyle = isSelected
          ? mode === 'setup'
            ? '#38bdf8'
            : '#f59e0b'
          : '#e2e8f0';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1 / camera.zoom;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Create bone preview
    if (createPreview) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 / camera.zoom;
      ctx.setLineDash([4 / camera.zoom, 3 / camera.zoom]);
      ctx.beginPath();
      ctx.moveTo(createPreview.start.x, createPreview.start.y);
      ctx.lineTo(createPreview.end.x, createPreview.end.y);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }, [
    bones,
    slots,
    assets,
    worldTransforms,
    camera,
    selectedBoneId,
    selectedSlotId,
    showBones,
    showGrid,
    onionSkin,
    mode,
    activeClip,
    currentTime,
    imageTick,
    createPreview,
  ]);

  const hitTestBone = (wx: number, wy: number): string | null => {
    let bestId: string | null = null;
    let bestDist = 14 / camera.zoom;

    // Reverse order so top-most / child bones are easier to pick
    for (let i = bones.length - 1; i >= 0; i--) {
      const b = bones[i];
      if (!b.visible) continue;
      const w = worldTransforms[b.id];
      if (!w) continue;
      const p0 = localToWorldPoint(w, 0, 0);
      const p1 = localToWorldPoint(w, Math.max(14, b.length), 0);

      // Distance from point to segment p0-p1
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 1e-5) {
        t = Math.max(0, Math.min(1, ((wx - p0.x) * dx + (wy - p0.y) * dy) / lenSq));
      }
      const projX = p0.x + t * dx;
      const projY = p0.y + t * dy;
      const dist = Math.hypot(wx - projX, wy - projY);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = b.id;
      }
    }
    return bestId;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 1 || spaceDown || tool === 'pan') {
      dragRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: camera.panX,
        origPanY: camera.panY,
      };
      return;
    }

    if (e.button !== 0) return;
    const worldPt = screenToWorld(e.clientX, e.clientY);

    if (tool === 'createBone' && mode === 'setup') {
      dragRef.current = {
        kind: 'createBone',
        parentId: selectedBoneId || (bones[0]?.id ?? null),
        startWorld: worldPt,
        curWorld: worldPt,
      };
      setCreatePreview({ start: worldPt, end: worldPt });
      return;
    }

    const hitId = hitTestBone(worldPt.x, worldPt.y);
    if (hitId) {
      onSelectBone(hitId);
      const bone = bones.find((b) => b.id === hitId)!;
      const pose: BonePose = currentPoses?.[hitId] ?? {
        x: bone.x,
        y: bone.y,
        rotation: bone.rotation,
        scaleX: bone.scaleX,
        scaleY: bone.scaleY,
      };
      const bw = worldTransforms[hitId];
      const startAngle = radToDeg(Math.atan2(worldPt.y - bw.ty, worldPt.x - bw.tx));
      const startDist = Math.max(10, Math.hypot(worldPt.x - bw.tx, worldPt.y - bw.ty));

      let subTool: 'translate' | 'rotate' | 'scale' = 'rotate';
      if (tool === 'translate') subTool = 'translate';
      else if (tool === 'scale') subTool = 'scale';
      else if (tool === 'rotate') subTool = 'rotate';
      else if (tool === 'select') {
        subTool = e.shiftKey || !bone.parentId ? 'translate' : 'rotate';
      }

      dragRef.current = {
        kind: 'transform',
        subTool,
        boneId: hitId,
        startWorldMouse: worldPt,
        startPose: { ...pose },
        startWorldAngle: startAngle,
        startDist,
      };
    } else {
      onSelectBone(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === 'pan') {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setCamera((c) => ({ ...c, panX: drag.origPanX + dx, panY: drag.origPanY + dy }));
      return;
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);

    if (drag.kind === 'createBone') {
      drag.curWorld = worldPt;
      setCreatePreview({ start: drag.startWorld, end: worldPt });
      return;
    }

    if (drag.kind === 'transform') {
      const bone = bones.find((b) => b.id === drag.boneId);
      if (!bone) return;
      const parentWorld = bone.parentId ? worldTransforms[bone.parentId] : undefined;
      const bw = worldTransforms[drag.boneId];

      if (drag.subTool === 'translate') {
        if (parentWorld) {
          const p0 = worldToLocalPoint(parentWorld, drag.startWorldMouse.x, drag.startWorldMouse.y);
          const p1 = worldToLocalPoint(parentWorld, worldPt.x, worldPt.y);
          onUpdateBonePose(
            drag.boneId,
            {
              x: Number((drag.startPose.x + (p1.x - p0.x)).toFixed(2)),
              y: Number((drag.startPose.y + (p1.y - p0.y)).toFixed(2)),
            },
            'translate'
          );
        } else {
          onUpdateBonePose(
            drag.boneId,
            {
              x: Number((drag.startPose.x + (worldPt.x - drag.startWorldMouse.x)).toFixed(2)),
              y: Number((drag.startPose.y + (worldPt.y - drag.startWorldMouse.y)).toFixed(2)),
            },
            'translate'
          );
        }
      } else if (drag.subTool === 'rotate') {
        const curAngle = radToDeg(Math.atan2(worldPt.y - bw.ty, worldPt.x - bw.tx));
        let delta = curAngle - drag.startWorldAngle;
        while (delta > 180) delta -= 360;
        while (delta < -180) delta += 360;
        onUpdateBonePose(
          drag.boneId,
          { rotation: Number((drag.startPose.rotation + delta).toFixed(2)) },
          'rotate'
        );
      } else if (drag.subTool === 'scale') {
        const curDist = Math.max(5, Math.hypot(worldPt.x - bw.tx, worldPt.y - bw.ty));
        const ratio = curDist / drag.startDist;
        onUpdateBonePose(
          drag.boneId,
          {
            scaleX: Number(Math.max(0.05, drag.startPose.scaleX * ratio).toFixed(3)),
            scaleY: Number(Math.max(0.05, drag.startPose.scaleY * ratio).toFixed(3)),
          },
          'scale'
        );
      }
    }
  };

  const handleMouseUp = () => {
    const drag = dragRef.current;
    if (drag?.kind === 'createBone') {
      const dx = drag.curWorld.x - drag.startWorld.x;
      const dy = drag.curWorld.y - drag.startWorld.y;
      const len = Math.max(20, Math.hypot(dx, dy));
      const worldAngle = radToDeg(Math.atan2(dy, dx));
      const parentWorld = drag.parentId ? worldTransforms[drag.parentId] : undefined;

      if (parentWorld) {
        const localStart = worldToLocalPoint(parentWorld, drag.startWorld.x, drag.startWorld.y);
        const localRot = worldAngle - parentWorld.rotation;
        onCreateBone(
          drag.parentId,
          Number(localStart.x.toFixed(1)),
          Number(localStart.y.toFixed(1)),
          Number(localRot.toFixed(1)),
          Number(len.toFixed(1))
        );
      } else {
        onCreateBone(
          null,
          Number(drag.startWorld.x.toFixed(1)),
          Number(drag.startWorld.y.toFixed(1)),
          Number(worldAngle.toFixed(1)),
          Number(len.toFixed(1))
        );
      }
      setCreatePreview(null);
    }
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setCamera((c) => ({
      ...c,
      zoom: Math.max(0.2, Math.min(6, Number((c.zoom * factor).toFixed(3)))),
    }));
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        flex: 1,
        overflow: 'hidden',
        cursor: spaceDown || tool === 'pan' ? 'grab' : tool === 'createBone' ? 'crosshair' : 'default',
      }}
    >
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 10,
          left: 12,
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          background: 'rgba(20, 22, 26, 0.82)',
          border: '1px solid var(--border)',
          borderRadius: 6,
          padding: '4px 10px',
          fontSize: 11,
          color: 'var(--text-muted)',
          pointerEvents: 'none',
        }}
      >
        <span>Zoom: {Math.round(camera.zoom * 100)}%</span>
        <span>•</span>
        <span>Space+Drag / Middle: Pan</span>
        <span>•</span>
        <span>Shift+Drag: Translate</span>
      </div>
      <button
        onClick={() => setCamera({ panX: 0, panY: 0, zoom: 1.35 })}
        style={{
          position: 'absolute',
          bottom: 10,
          right: 12,
          fontSize: 11,
          padding: '3px 8px',
          background: 'rgba(27, 30, 36, 0.9)',
        }}
      >
        Reset View
      </button>
    </div>
  );
};
