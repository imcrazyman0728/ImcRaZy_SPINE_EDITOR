import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bone as BoneIcon,
  Download,
  Eye,
  FilePlus,
  FolderOpen,
  Grid,
  Hand,
  Layers,
  MousePointer,
  Move,
  Plus,
  RotateCw,
  Settings,
  Maximize2,
  Sparkles,
} from 'lucide-react';
import { ExportModal } from './components/ExportModal';
import { HierarchyPanel } from './components/HierarchyPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { SettingsModal } from './components/SettingsModal';
import { SelectedKeyframe, TimelinePanel } from './components/TimelinePanel';
import { ViewportCanvas } from './components/ViewportCanvas';
import { createEmptyProject, createSampleProject } from './engine/sampleRig';
import { evaluateAnimationPose, getDescendantIds } from './engine/skeletonMath';
import { Language, translations } from './i18n/translations';
import {
  AnimationClip,
  Bone,
  BonePose,
  BoneTimeline,
  CurveType,
  EditorMode,
  Slot,
  SpineProject,
  SpriteAsset,
  TransformTool,
} from './types/spine';

function emptyTimeline(): BoneTimeline {
  return { translate: [], rotate: [], scale: [] };
}

function upsertKeyframe<T extends { time: number }>(arr: T[], item: T): T[] {
  const idx = arr.findIndex((k) => Math.abs(k.time - item.time) < 1e-4);
  const next = [...arr];
  if (idx >= 0) {
    next[idx] = { ...next[idx], ...item };
  } else {
    next.push(item);
    next.sort((a, b) => a.time - b.time);
  }
  return next;
}

export function App() {
  const [project, setProject] = useState<SpineProject>(() => createSampleProject());
  const [mode, setMode] = useState<EditorMode>('animate');
  const [tool, setTool] = useState<TransformTool>('select');
  const [selectedBoneId, setSelectedBoneId] = useState<string | null>('torso');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [activeClipId, setActiveClipId] = useState<string>('anim_idle');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [autoKey, setAutoKey] = useState<boolean>(true);
  const [showBones, setShowBones] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [onionSkin, setOnionSkin] = useState<boolean>(false);
  const [showExport, setShowExport] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('imcrazy_spine_lang');
    return saved === 'en' || saved === 'ko' ? saved : 'ko';
  });
  const [selectedKeyframe, setSelectedKeyframe] = useState<SelectedKeyframe | null>(null);

  const t = translations[language];

  const handleChangeLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem('imcrazy_spine_lang', lang);
  };

  const projectInputRef = useRef<HTMLInputElement>(null);

  const activeClip =
    project.animations.find((a) => a.id === activeClipId) ?? project.animations[0] ?? null;

  // Playback loop
  useEffect(() => {
    if (!isPlaying || mode !== 'animate' || !activeClip) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= activeClip.duration) {
          if (activeClip.loop) {
            return next % activeClip.duration;
          } else {
            setIsPlaying(false);
            return activeClip.duration;
          }
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, mode, activeClip]);

  const currentPoses =
    mode === 'animate' && activeClip
      ? evaluateAnimationPose(project.bones, activeClip, currentTime)
      : undefined;

  const selectedBone = project.bones.find((b) => b.id === selectedBoneId) ?? null;
  const selectedSlot = project.slots.find((s) => s.id === selectedSlotId) ?? null;
  const selectedPose =
    selectedBone && currentPoses ? currentPoses[selectedBone.id] : selectedBone;

  const handleUpdateBoneSetup = useCallback((boneId: string, patch: Partial<Bone>) => {
    setProject((prev) => ({
      ...prev,
      bones: prev.bones.map((b) => (b.id === boneId ? { ...b, ...patch } : b)),
    }));
  }, []);

  const keyPoseTracks = useCallback(
    (
      boneId: string,
      pose: Partial<BonePose>,
      tracks: Array<'translate' | 'rotate' | 'scale'>,
      time: number
    ) => {
      setProject((prev) => {
        const bone = prev.bones.find((b) => b.id === boneId);
        if (!bone) return prev;
        return {
          ...prev,
          animations: prev.animations.map((anim) => {
            if (anim.id !== (activeClip?.id ?? '')) return anim;
            const prevTl = anim.timelines[boneId] ?? emptyTimeline();
            const nextTl: BoneTimeline = {
              translate: [...prevTl.translate],
              rotate: [...prevTl.rotate],
              scale: [...prevTl.scale],
            };

            if (tracks.includes('translate') && (pose.x !== undefined || pose.y !== undefined)) {
              const curPose = evaluateAnimationPose(prev.bones, anim, time)[boneId];
              const nx = pose.x ?? curPose.x;
              const ny = pose.y ?? curPose.y;
              nextTl.translate = upsertKeyframe(nextTl.translate, {
                time,
                x: Number((nx - bone.x).toFixed(2)),
                y: Number((ny - bone.y).toFixed(2)),
                curve: 'linear',
              });
            }

            if (tracks.includes('rotate') && pose.rotation !== undefined) {
              nextTl.rotate = upsertKeyframe(nextTl.rotate, {
                time,
                angle: Number((pose.rotation - bone.rotation).toFixed(2)),
                curve: 'linear',
              });
            }

            if (tracks.includes('scale') && (pose.scaleX !== undefined || pose.scaleY !== undefined)) {
              const curPose = evaluateAnimationPose(prev.bones, anim, time)[boneId];
              const nsx = pose.scaleX ?? curPose.scaleX;
              const nsy = pose.scaleY ?? curPose.scaleY;
              nextTl.scale = upsertKeyframe(nextTl.scale, {
                time,
                x: Number((nsx / (bone.scaleX || 1)).toFixed(3)),
                y: Number((nsy / (bone.scaleY || 1)).toFixed(3)),
                curve: 'linear',
              });
            }

            return {
              ...anim,
              timelines: {
                ...anim.timelines,
                [boneId]: nextTl,
              },
            };
          }),
        };
      });
    },
    [activeClip?.id]
  );

  const handleUpdateBonePose = useCallback(
    (boneId: string, pose: Partial<BonePose>, trackHint: 'translate' | 'rotate' | 'scale') => {
      if (mode === 'setup') {
        handleUpdateBoneSetup(boneId, pose);
      } else if (activeClip) {
        if (autoKey) {
          keyPoseTracks(boneId, pose, [trackHint], currentTime);
        } else {
          // Even if autoKey is off, update keyframe at currentTime if one exists, or insert so drag is visible
          keyPoseTracks(boneId, pose, [trackHint], currentTime);
        }
      }
    },
    [mode, activeClip, autoKey, currentTime, handleUpdateBoneSetup, keyPoseTracks]
  );

  const handleKeyAllForBone = useCallback(
    (boneId: string) => {
      if (!activeClip) return;
      const cur = evaluateAnimationPose(project.bones, activeClip, currentTime)[boneId];
      if (!cur) return;
      keyPoseTracks(boneId, cur, ['translate', 'rotate', 'scale'], currentTime);
    },
    [activeClip, project.bones, currentTime, keyPoseTracks]
  );

  const handleResetBonePose = useCallback(
    (boneId: string) => {
      const bone = project.bones.find((b) => b.id === boneId);
      if (!bone || !activeClip) return;
      keyPoseTracks(
        boneId,
        {
          x: bone.x,
          y: bone.y,
          rotation: bone.rotation,
          scaleX: bone.scaleX,
          scaleY: bone.scaleY,
        },
        ['translate', 'rotate', 'scale'],
        currentTime
      );
    },
    [project.bones, activeClip, currentTime, keyPoseTracks]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();
      if (k === 'q') setTool('select');
      else if (k === 'w') setTool('translate');
      else if (k === 'e') setTool('rotate');
      else if (k === 'r') setTool('scale');
      else if (k === 'b' && mode === 'setup') setTool('createBone');
      else if (k === 'k' && mode === 'animate' && selectedBoneId) {
        handleKeyAllForBone(selectedBoneId);
      } else if (e.key === 'Enter' && mode === 'animate') {
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, selectedBoneId, handleKeyAllForBone]);

  const handleCreateBone = (
    parentId: string | null,
    x: number,
    y: number,
    rotation: number,
    length: number
  ) => {
    const id = `bone_${Date.now().toString(36)}`;
    const colors = ['#38bdf8', '#34d399', '#a78bfa', '#f472b6', '#fbbf24'];
    const newBone: Bone = {
      id,
      name: `bone_${project.bones.length + 1}`,
      parentId,
      x,
      y,
      rotation,
      scaleX: 1,
      scaleY: 1,
      length,
      color: colors[project.bones.length % colors.length],
      visible: true,
    };
    setProject((prev) => ({ ...prev, bones: [...prev.bones, newBone] }));
    setSelectedBoneId(id);
  };

  const handleAddBoneFromTree = (parentId: string | null) => {
    const parent = project.bones.find((b) => b.id === parentId);
    handleCreateBone(parentId, parent ? parent.length : 0, 0, 0, 48);
  };

  const handleDeleteBone = (boneId: string) => {
    if (project.bones.length <= 1) return;
    const toRemove = getDescendantIds(project.bones, boneId);
    setProject((prev) => ({
      ...prev,
      bones: prev.bones.filter((b) => !toRemove.has(b.id)),
      slots: prev.slots.filter((s) => !toRemove.has(s.boneId)),
    }));
    if (selectedBoneId && toRemove.has(selectedBoneId)) {
      setSelectedBoneId(project.bones[0]?.id ?? null);
    }
  };

  const handleUploadAssets = (files: FileList) => {
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const img = new Image();
        img.onload = () => {
          const newAsset: SpriteAsset = {
            id: `asset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            dataUrl,
            width: img.naturalWidth || 64,
            height: img.naturalHeight || 64,
          };
          setProject((prev) => ({
            ...prev,
            assets: [...prev.assets, newAsset],
          }));
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAttachAssetToBone = (assetId: string, boneId: string) => {
    const asset = project.assets.find((a) => a.id === assetId);
    const maxOrder = project.slots.reduce((m, s) => Math.max(m, s.drawOrder), 0);
    const newSlot: Slot = {
      id: `slot_${Date.now().toString(36)}`,
      name: asset ? asset.name.replace(/\.[^/.]+$/, '') : `slot_${project.slots.length + 1}`,
      boneId,
      assetId,
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      drawOrder: maxOrder + 1,
    };
    setProject((prev) => ({ ...prev, slots: [...prev.slots, newSlot] }));
    setSelectedSlotId(newSlot.id);
    setSelectedBoneId(boneId);
  };

  const handleMoveSlotOrder = (slotId: string, delta: -1 | 1) => {
    setProject((prev) => {
      const sorted = [...prev.slots].sort((a, b) => a.drawOrder - b.drawOrder);
      const idx = sorted.findIndex((s) => s.id === slotId);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return prev;
      const tmp = sorted[idx];
      sorted[idx] = sorted[targetIdx];
      sorted[targetIdx] = tmp;
      const reassigned = sorted.map((s, i) => ({ ...s, drawOrder: i + 1 }));
      return { ...prev, slots: reassigned };
    });
  };

  const handleLoadProjectFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as SpineProject;
        if (parsed.bones && parsed.slots && parsed.animations) {
          setProject(parsed);
          setActiveClipId(parsed.animations[0]?.id ?? '');
          setSelectedBoneId(parsed.bones[0]?.id ?? null);
          setSelectedSlotId(null);
          setCurrentTime(0);
          setIsPlaying(false);
        }
      } catch {
        alert('Invalid .wspine.json project file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh' }}>
      {/* Top Toolbar */}
      <div
        style={{
          height: 44,
          background: 'var(--bg-panel)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
          <BoneIcon size={16} color="var(--setup-color)" />
          <span>ImcRaZy Spine</span>
        </div>

        <input
          type="text"
          value={project.name}
          onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
          style={{ width: 120, fontWeight: 600 }}
          title="Project Name"
        />

        {/* Mode Switcher */}
        <div
          style={{
            display: 'flex',
            background: 'var(--bg-app)',
            border: '1px solid var(--border)',
            borderRadius: 6,
            padding: 2,
          }}
        >
          <button
            onClick={() => {
              setIsPlaying(false);
              setMode('setup');
            }}
            style={{
              border: 'none',
              borderRadius: 4,
              padding: '3px 10px',
              background: mode === 'setup' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
              color: mode === 'setup' ? 'var(--setup-color)' : 'var(--text-muted)',
              fontWeight: mode === 'setup' ? 600 : 400,
            }}
          >
            {t.setup}
          </button>
          <button
            onClick={() => {
              if (tool === 'createBone') setTool('select');
              setMode('animate');
            }}
            style={{
              border: 'none',
              borderRadius: 4,
              padding: '3px 10px',
              background: mode === 'animate' ? 'rgba(245, 158, 11, 0.22)' : 'transparent',
              color: mode === 'animate' ? 'var(--animate-color)' : 'var(--text-muted)',
              fontWeight: mode === 'animate' ? 600 : 400,
            }}
          >
            {t.animate}
          </button>
        </div>

        <div style={{ width: 1, height: 22, background: 'var(--border)' }} />

        {/* Transform Tools */}
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            onClick={() => setTool('select')}
            className={tool === 'select' ? 'active-tool' : ''}
            title={t.toolSelect}
          >
            <MousePointer size={13} />
          </button>
          <button
            onClick={() => setTool('translate')}
            className={tool === 'translate' ? 'active-tool' : ''}
            title={t.toolTranslate}
          >
            <Move size={13} />
          </button>
          <button
            onClick={() => setTool('rotate')}
            className={tool === 'rotate' ? 'active-tool' : ''}
            title={t.toolRotate}
          >
            <RotateCw size={13} />
          </button>
          <button
            onClick={() => setTool('scale')}
            className={tool === 'scale' ? 'active-tool' : ''}
            title={t.toolScale}
          >
            <Maximize2 size={13} />
          </button>
          <button
            onClick={() => setTool('createBone')}
            disabled={mode !== 'setup'}
            className={tool === 'createBone' ? 'active-tool' : ''}
            title={t.toolCreateBone}
          >
            <Plus size={13} /> {t.addBone}
          </button>
          <button
            onClick={() => setTool('pan')}
            className={tool === 'pan' ? 'active-tool' : ''}
            title={t.toolPan}
          >
            <Hand size={13} />
          </button>
        </div>

        <div style={{ width: 1, height: 22, background: 'var(--border)' }} />

        {/* View Toggles */}
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            onClick={() => setShowBones((v) => !v)}
            className={showBones ? 'active-tool' : ''}
            title={t.bones}
          >
            <Eye size={13} /> {t.bones}
          </button>
          <button
            onClick={() => setShowGrid((v) => !v)}
            className={showGrid ? 'active-tool' : ''}
            title={t.showGridDefault}
          >
            <Grid size={13} />
          </button>
          {mode === 'animate' && (
            <button
              onClick={() => setOnionSkin((v) => !v)}
              className={onionSkin ? 'active-tool' : ''}
              title={t.onion}
            >
              <Layers size={13} /> {t.onion}
            </button>
          )}
        </div>

        <div style={{ flex: 1 }} />

        {/* File & Export */}
        <button
          onClick={() => {
            setIsPlaying(false);
            setMode('setup');
            setProject(createEmptyProject());
            setActiveClipId('anim_1');
            setSelectedBoneId('root');
            setSelectedSlotId(null);
            setSelectedKeyframe(null);
            setCurrentTime(0);
          }}
          title={t.newProject}
        >
          <FilePlus size={13} /> {t.newProject}
        </button>

        <button
          onClick={() => {
            setIsPlaying(false);
            setProject(createSampleProject());
            setActiveClipId('anim_idle');
            setSelectedBoneId('torso');
            setCurrentTime(0);
          }}
          title={t.demoRig}
        >
          <Sparkles size={13} /> {t.demoRig}
        </button>

        <button onClick={() => projectInputRef.current?.click()} title="Open .wspine.json">
          <FolderOpen size={13} /> {t.open}
        </button>
        <input
          ref={projectInputRef}
          type="file"
          accept=".json,.wspine.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files?.[0]) {
              handleLoadProjectFile(e.target.files[0]);
              e.target.value = '';
            }
          }}
        />

        <button onClick={() => setShowSettings(true)} title={t.settings}>
          <Settings size={13} /> {t.settings}
        </button>

        <button className="primary" onClick={() => setShowExport(true)}>
          <Download size={13} /> {t.exportBtn}
        </button>
      </div>

      {/* Main Workspace */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <HierarchyPanel
          t={t}
          mode={mode}
          bones={project.bones}
          slots={project.slots}
          assets={project.assets}
          selectedBoneId={selectedBoneId}
          selectedSlotId={selectedSlotId}
          onSelectBone={setSelectedBoneId}
          onSelectSlot={setSelectedSlotId}
          onAddBone={handleAddBoneFromTree}
          onDeleteBone={handleDeleteBone}
          onToggleBoneVisible={(id) =>
            setProject((p) => ({
              ...p,
              bones: p.bones.map((b) => (b.id === id ? { ...b, visible: !b.visible } : b)),
            }))
          }
          onUploadAssets={handleUploadAssets}
          onAttachAssetToBone={handleAttachAssetToBone}
          onMoveSlotOrder={handleMoveSlotOrder}
          onDeleteSlot={(slotId) => {
            setProject((p) => ({ ...p, slots: p.slots.filter((s) => s.id !== slotId) }));
            if (selectedSlotId === slotId) setSelectedSlotId(null);
          }}
          onToggleSlotVisible={(slotId) =>
            setProject((p) => ({
              ...p,
              slots: p.slots.map((s) => (s.id === slotId ? { ...s, visible: !s.visible } : s)),
            }))
          }
        />

        <ViewportCanvas
          mode={mode}
          tool={tool}
          bones={project.bones}
          slots={project.slots}
          assets={project.assets}
          activeClip={activeClip}
          currentTime={currentTime}
          selectedBoneId={selectedBoneId}
          selectedSlotId={selectedSlotId}
          showBones={showBones}
          showGrid={showGrid}
          onionSkin={onionSkin}
          onSelectBone={(id) => {
            setSelectedBoneId(id);
            setSelectedSlotId(null);
          }}
          onUpdateBonePose={handleUpdateBonePose}
          onCreateBone={handleCreateBone}
        />

        <InspectorPanel
          t={t}
          mode={mode}
          selectedBone={selectedBone}
          selectedPose={selectedPose ?? null}
          selectedSlot={selectedSlot}
          bones={project.bones}
          slots={project.slots}
          assets={project.assets}
          onUpdateBoneSetup={handleUpdateBoneSetup}
          onUpdateBonePose={handleUpdateBonePose}
          onKeyAllForBone={handleKeyAllForBone}
          onResetBonePose={handleResetBonePose}
          onUpdateSlot={(slotId, patch) =>
            setProject((p) => ({
              ...p,
              slots: p.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
            }))
          }
          onSelectSlot={setSelectedSlotId}
        />
      </div>

      {/* Bottom Timeline */}
      <TimelinePanel
        t={t}
        mode={mode}
        bones={project.bones}
        animations={project.animations}
        activeClip={activeClip}
        currentTime={currentTime}
        isPlaying={isPlaying}
        autoKey={autoKey}
        selectedBoneId={selectedBoneId}
        selectedKeyframe={selectedKeyframe}
        onSelectClip={(id) => {
          setIsPlaying(false);
          setActiveClipId(id);
          setCurrentTime(0);
          setSelectedKeyframe(null);
        }}
        onCreateClip={() => {
          const id = `anim_${Date.now().toString(36)}`;
          const newClip: AnimationClip = {
            id,
            name: `anim_${project.animations.length + 1}`,
            duration: 1.0,
            fps: 30,
            loop: true,
            timelines: {},
          };
          setProject((p) => ({ ...p, animations: [...p.animations, newClip] }));
          setActiveClipId(id);
          setCurrentTime(0);
        }}
        onDeleteClip={(id) => {
          if (project.animations.length <= 1) return;
          const remaining = project.animations.filter((a) => a.id !== id);
          setProject((p) => ({ ...p, animations: remaining }));
          setActiveClipId(remaining[0].id);
          setCurrentTime(0);
        }}
        onUpdateClipMeta={(patch) => {
          if (!activeClip) return;
          setProject((p) => ({
            ...p,
            animations: p.animations.map((a) =>
              a.id === activeClip.id ? { ...a, ...patch } : a
            ),
          }));
        }}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onStop={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onSeek={(t) => {
          setIsPlaying(false);
          setCurrentTime(t);
        }}
        onToggleAutoKey={() => setAutoKey((a) => !a)}
        onSelectBone={(id) => setSelectedBoneId(id)}
        onSelectKeyframe={setSelectedKeyframe}
        onSetKeyframeCurve={(kf, curve: CurveType) => {
          if (!activeClip) return;
          setProject((prev) => ({
            ...prev,
            animations: prev.animations.map((anim) => {
              if (anim.id !== activeClip.id) return anim;
              const tl = anim.timelines[kf.boneId];
              if (!tl) return anim;
              const updatedTrack = (tl[kf.track] as Array<{ time: number; curve?: CurveType }>).map(
                (item) =>
                  Math.abs(item.time - kf.time) < 1e-4 ? { ...item, curve } : item
              );
              return {
                ...anim,
                timelines: {
                  ...anim.timelines,
                  [kf.boneId]: {
                    ...tl,
                    [kf.track]: updatedTrack,
                  },
                },
              };
            }),
          }));
        }}
        onDeleteKeyframe={(kf) => {
          if (!activeClip) return;
          setProject((prev) => ({
            ...prev,
            animations: prev.animations.map((anim) => {
              if (anim.id !== activeClip.id) return anim;
              const tl = anim.timelines[kf.boneId];
              if (!tl) return anim;
              const filtered = (tl[kf.track] as Array<{ time: number }>).filter(
                (item) => Math.abs(item.time - kf.time) >= 1e-4
              );
              return {
                ...anim,
                timelines: {
                  ...anim.timelines,
                  [kf.boneId]: {
                    ...tl,
                    [kf.track]: filtered,
                  },
                },
              };
            }),
          }));
          setSelectedKeyframe(null);
        }}
      />

      {showExport && (
        <ExportModal t={t} project={project} onClose={() => setShowExport(false)} />
      )}

      {showSettings && (
        <SettingsModal
          t={t}
          language={language}
          showBones={showBones}
          showGrid={showGrid}
          autoKey={autoKey}
          onChangeLanguage={handleChangeLanguage}
          onToggleShowBones={() => setShowBones((v) => !v)}
          onToggleShowGrid={() => setShowGrid((v) => !v)}
          onToggleAutoKey={() => setAutoKey((v) => !v)}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
