import React, { useRef, useState } from 'react';
import {
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  Trash2,
  KeyRound,
} from 'lucide-react';
import {
  AnimationClip,
  Bone,
  CurveType,
  EditorMode,
  TrackType,
} from '../types/spine';

export interface SelectedKeyframe {
  boneId: string;
  track: TrackType;
  time: number;
}

interface TimelinePanelProps {
  mode: EditorMode;
  bones: Bone[];
  animations: AnimationClip[];
  activeClip: AnimationClip | null;
  currentTime: number;
  isPlaying: boolean;
  autoKey: boolean;
  selectedBoneId: string | null;
  selectedKeyframe: SelectedKeyframe | null;
  onSelectClip: (clipId: string) => void;
  onCreateClip: () => void;
  onDeleteClip: (clipId: string) => void;
  onUpdateClipMeta: (patch: Partial<Pick<AnimationClip, 'name' | 'duration' | 'fps' | 'loop'>>) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onSeek: (time: number) => void;
  onToggleAutoKey: () => void;
  onSelectBone: (boneId: string) => void;
  onSelectKeyframe: (kf: SelectedKeyframe | null) => void;
  onSetKeyframeCurve: (kf: SelectedKeyframe, curve: CurveType) => void;
  onDeleteKeyframe: (kf: SelectedKeyframe) => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  mode,
  bones,
  animations,
  activeClip,
  currentTime,
  isPlaying,
  autoKey,
  selectedBoneId,
  selectedKeyframe,
  onSelectClip,
  onCreateClip,
  onDeleteClip,
  onUpdateClipMeta,
  onTogglePlay,
  onStop,
  onSeek,
  onToggleAutoKey,
  onSelectBone,
  onSelectKeyframe,
  onSetKeyframeCurve,
  onDeleteKeyframe,
}) => {
  const trackAreaRef = useRef<HTMLDivElement>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const duration = activeClip?.duration || 1.0;

  const clientXToTime = (clientX: number) => {
    const el = trackAreaRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const fps = activeClip?.fps || 30;
    const raw = ratio * duration;
    return Number((Math.round(raw * fps) / fps).toFixed(4));
  };

  const handleRulerMouseDown = (e: React.MouseEvent) => {
    setIsScrubbing(true);
    onSeek(clientXToTime(e.clientX));
  };

  const handleRulerMouseMove = (e: React.MouseEvent) => {
    if (!isScrubbing) return;
    onSeek(clientXToTime(e.clientX));
  };

  const handleRulerMouseUp = () => {
    setIsScrubbing(false);
  };

  // Find current curve of selected keyframe
  let selectedKfCurve: CurveType = 'linear';
  if (selectedKeyframe && activeClip) {
    const tl = activeClip.timelines[selectedKeyframe.boneId];
    const arr = tl?.[selectedKeyframe.track] as Array<{ time: number; curve?: CurveType }> | undefined;
    const found = arr?.find((k) => Math.abs(k.time - selectedKeyframe.time) < 1e-4);
    if (found?.curve) selectedKfCurve = found.curve;
  }

  const playheadPct = Math.max(0, Math.min(100, (currentTime / Math.max(0.01, duration)) * 100));

  return (
    <div
      style={{
        height: 230,
        background: 'var(--bg-panel)',
        borderTop: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
      }}
      onMouseUp={handleRulerMouseUp}
      onMouseLeave={handleRulerMouseUp}
    >
      {/* Timeline Controls Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '5px 10px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-panel-alt)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Anim:</span>
          <select
            value={activeClip?.id || ''}
            onChange={(e) => onSelectClip(e.target.value)}
            style={{ minWidth: 110 }}
          >
            {animations.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button onClick={onCreateClip} title="New Animation" style={{ padding: '3px 6px' }}>
            <Plus size={12} />
          </button>
          <button
            onClick={() => activeClip && onDeleteClip(activeClip.id)}
            disabled={!activeClip || animations.length <= 1}
            title="Delete Animation"
            style={{ padding: '3px 6px' }}
          >
            <Trash2 size={12} />
          </button>
        </div>

        <div style={{ width: 1, height: 18, background: 'var(--border)' }} />

        {/* Playback */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button onClick={onStop} title="Stop & Rewind" style={{ padding: '4px 6px' }}>
            <SkipBack size={13} />
          </button>
          <button
            onClick={onTogglePlay}
            className={isPlaying ? 'primary' : ''}
            title={isPlaying ? 'Pause' : 'Play'}
            style={{ padding: '4px 10px' }}
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            onClick={() => activeClip && onUpdateClipMeta({ loop: !activeClip.loop })}
            className={activeClip?.loop ? 'active-tool' : ''}
            title="Loop Playback"
            style={{ padding: '4px 6px' }}
          >
            <Repeat size={13} />
          </button>
        </div>

        <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 11, color: 'var(--animate-color)', minWidth: 85 }}>
          {currentTime.toFixed(2)}s / {duration.toFixed(2)}s
        </span>

        {activeClip && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
            <span>Dur:</span>
            <input
              type="number"
              step={0.1}
              min={0.1}
              value={activeClip.duration}
              onChange={(e) =>
                onUpdateClipMeta({ duration: Math.max(0.1, parseFloat(e.target.value) || 1) })
              }
              style={{ width: 50 }}
            />
            <span>FPS:</span>
            <input
              type="number"
              step={1}
              min={1}
              max={120}
              value={activeClip.fps}
              onChange={(e) =>
                onUpdateClipMeta({ fps: Math.max(1, parseInt(e.target.value, 10) || 30) })
              }
              style={{ width: 44 }}
            />
          </div>
        )}

        <div style={{ flex: 1 }} />

        {selectedKeyframe && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Curve:</span>
            <select
              value={selectedKfCurve}
              onChange={(e) => onSetKeyframeCurve(selectedKeyframe, e.target.value as CurveType)}
            >
              <option value="linear">Linear</option>
              <option value="easeInOut">Ease In-Out</option>
              <option value="easeIn">Ease In</option>
              <option value="easeOut">Ease Out</option>
              <option value="stepped">Stepped</option>
            </select>
            <button
              onClick={() => onDeleteKeyframe(selectedKeyframe)}
              title="Delete Selected Keyframe"
              style={{ padding: '3px 6px', color: 'var(--danger)' }}
            >
              <Trash2 size={12} />
            </button>
          </div>
        )}

        <button
          onClick={onToggleAutoKey}
          className={autoKey ? 'active-tool' : ''}
          title="Automatically insert keyframes when transforming bones in Animate Mode"
          style={{ padding: '3px 8px', fontSize: 11 }}
        >
          <KeyRound size={12} /> Auto-Key: {autoKey ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Dopesheet Body */}
      {mode === 'setup' ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-dim)',
            fontSize: 12,
          }}
        >
          Setup Mode — Switch to <strong style={{ color: 'var(--animate-color)', margin: '0 5px' }}>Animate Mode</strong> in the top bar to edit keyframes & play animations.
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {/* Ruler Row */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', background: '#171a20' }}>
            <div style={{ width: 190, padding: '4px 10px', fontSize: 11, color: 'var(--text-muted)', borderRight: '1px solid var(--border)' }}>
              Dopesheet
            </div>
            <div
              ref={trackAreaRef}
              onMouseDown={handleRulerMouseDown}
              onMouseMove={handleRulerMouseMove}
              style={{
                flex: 1,
                position: 'relative',
                height: 24,
                cursor: 'ew-resize',
              }}
            >
              {/* Tick marks */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => (
                <div
                  key={frac}
                  style={{
                    position: 'absolute',
                    left: `${frac * 100}%`,
                    top: 0,
                    bottom: 0,
                    borderLeft: '1px solid var(--border-light)',
                    paddingLeft: 3,
                    fontSize: 10,
                    color: 'var(--text-dim)',
                    pointerEvents: 'none',
                    transform: frac === 1 ? 'translateX(-100%)' : undefined,
                  }}
                >
                  {(frac * duration).toFixed(2)}s
                </div>
              ))}
              {/* Playhead handle */}
              <div
                style={{
                  position: 'absolute',
                  left: `${playheadPct}%`,
                  top: 0,
                  bottom: 0,
                  width: 2,
                  background: 'var(--animate-color)',
                  transform: 'translateX(-1px)',
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>

          {/* Bone Rows */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {bones.map((bone) => {
              const tl = activeClip?.timelines[bone.id];
              const isSelected = bone.id === selectedBoneId;
              const hasAnyKeys =
                (tl?.translate.length || 0) +
                  (tl?.rotate.length || 0) +
                  (tl?.scale.length || 0) >
                0;

              const tracks: Array<{ key: TrackType; label: string; color: string; times: number[] }> = [
                {
                  key: 'translate',
                  label: 'Translate',
                  color: '#38bdf8',
                  times: tl?.translate.map((k) => k.time) || [],
                },
                {
                  key: 'rotate',
                  label: 'Rotate',
                  color: '#f59e0b',
                  times: tl?.rotate.map((k) => k.time) || [],
                },
                {
                  key: 'scale',
                  label: 'Scale',
                  color: '#a78bfa',
                  times: tl?.scale.map((k) => k.time) || [],
                },
              ];

              return (
                <div key={bone.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  {/* Bone Summary Row */}
                  <div
                    onClick={() => onSelectBone(bone.id)}
                    style={{
                      display: 'flex',
                      height: 22,
                      background: isSelected ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        width: 190,
                        padding: '2px 10px',
                        borderRight: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        fontWeight: isSelected ? 600 : 400,
                      }}
                    >
                      <span>{bone.name}</span>
                      {hasAnyKeys && (
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--keyframe-color)' }} />
                      )}
                    </div>
                    <div style={{ flex: 1, position: 'relative' }}>
                      {/* Playhead line */}
                      <div
                        style={{
                          position: 'absolute',
                          left: `${playheadPct}%`,
                          top: 0,
                          bottom: 0,
                          width: 1,
                          background: 'rgba(245, 158, 11, 0.45)',
                          pointerEvents: 'none',
                        }}
                      />
                    </div>
                  </div>

                  {/* Expanded Track Rows for Selected Bone or Bones with Keys */}
                  {(isSelected || hasAnyKeys) &&
                    tracks
                      .filter((tr) => isSelected || tr.times.length > 0)
                      .map((tr) => (
                        <div key={tr.key} style={{ display: 'flex', height: 20, background: 'rgba(0,0,0,0.16)' }}>
                          <div
                            style={{
                              width: 190,
                              padding: '2px 10px 2px 24px',
                              borderRight: '1px solid var(--border)',
                              fontSize: 10,
                              color: tr.color,
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            {tr.label}
                          </div>
                          <div
                            onMouseDown={(e) => {
                              // Allow clicking empty track area to seek
                              if (e.target === e.currentTarget) {
                                onSeek(clientXToTime(e.clientX));
                              }
                            }}
                            style={{ flex: 1, position: 'relative' }}
                          >
                            <div
                              style={{
                                position: 'absolute',
                                left: `${playheadPct}%`,
                                top: 0,
                                bottom: 0,
                                width: 1,
                                background: 'rgba(245, 158, 11, 0.35)',
                                pointerEvents: 'none',
                              }}
                            />
                            {tr.times.map((t, idx) => {
                              const pct = (t / Math.max(0.01, duration)) * 100;
                              const isSelKf =
                                selectedKeyframe &&
                                selectedKeyframe.boneId === bone.id &&
                                selectedKeyframe.track === tr.key &&
                                Math.abs(selectedKeyframe.time - t) < 1e-4;
                              return (
                                <div
                                  key={`${tr.key}_${idx}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectBone(bone.id);
                                    onSelectKeyframe({ boneId: bone.id, track: tr.key, time: t });
                                    onSeek(t);
                                  }}
                                  title={`${tr.label} @ ${t.toFixed(2)}s`}
                                  style={{
                                    position: 'absolute',
                                    left: `${pct}%`,
                                    top: '50%',
                                    width: 9,
                                    height: 9,
                                    background: isSelKf ? '#ffffff' : tr.color,
                                    border: '1px solid #0f172a',
                                    transform: 'translate(-50%, -50%) rotate(45deg)',
                                    cursor: 'pointer',
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
