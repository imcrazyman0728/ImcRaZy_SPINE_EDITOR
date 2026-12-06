import React, { useEffect, useRef, useState } from 'react';
import { Download, X, FileArchive, FileJson, Film } from 'lucide-react';
import { exportToGodotZip } from '../exporters/godotExporter';
import { downloadBlob, sanitizeFilename } from '../exporters/imageUtils';
import {
  AnimBounds,
  computeAnimationBounds,
  exportToPixelGif,
  loadProjectImages,
  PixelGifOptions,
  renderPixelatedFrame,
} from '../exporters/pixelGifExporter';
import { exportToSpineZip } from '../exporters/spineExporter';
import { exportToUnityZip } from '../exporters/unityExporter';
import { TranslationDict } from '../i18n/translations';
import { SpineProject } from '../types/spine';

interface ExportModalProps {
  t: TranslationDict;
  project: SpineProject;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ t, project, onClose }) => {
  const [tab, setTab] = useState<'engines' | 'pixelgif'>('engines');
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [gifOpts, setGifOpts] = useState<PixelGifOptions>({
    clipId: project.animations[0]?.id || '',
    fps: 15,
    pixelSize: 4,
    outputSize: 256,
    maxColors: 64,
    transparent: true,
    bgColor: '#111317',
    outline: true,
  });

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImagesRef = useRef<Map<string, HTMLImageElement> | null>(null);
  const boundsRef = useRef<AnimBounds | null>(null);

  const baseName = sanitizeFilename(project.name || 'character');

  // Live animated pixel-art preview when on Pixel GIF tab
  useEffect(() => {
    if (tab !== 'pixelgif') return;
    let cancelled = false;
    let rafId = 0;

    const clip =
      project.animations.find((a) => a.id === gifOpts.clipId) ?? project.animations[0] ?? null;

    loadProjectImages(project).then((imgs) => {
      if (cancelled) return;
      loadedImagesRef.current = imgs;
      boundsRef.current = computeAnimationBounds(project, clip, imgs);

      const start = performance.now();
      const dur = clip?.duration || 1.0;

      const loop = (now: number) => {
        if (cancelled) return;
        const canvas = previewCanvasRef.current;
        if (canvas && loadedImagesRef.current && boundsRef.current) {
          const elapsed = (now - start) / 1000;
          const quantizedTime =
            Math.floor((elapsed % dur) * gifOpts.fps) / Math.max(1, gifOpts.fps);
          renderPixelatedFrame(
            project,
            clip,
            quantizedTime,
            loadedImagesRef.current,
            boundsRef.current,
            gifOpts,
            canvas
          );
        }
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [tab, project, gifOpts]);

  const handleExport = async (kind: 'godot' | 'unity' | 'spine' | 'project' | 'pixelgif') => {
    setBusy(kind);
    setProgress(0);
    setStatusMsg(null);
    try {
      if (kind === 'godot') {
        const blob = await exportToGodotZip(project);
        downloadBlob(blob, `${baseName}_godot4.zip`);
        setStatusMsg('Godot 4 (.tscn + PNGs) 내보내기 완료!');
      } else if (kind === 'unity') {
        const blob = await exportToUnityZip(project);
        downloadBlob(blob, `${baseName}_unity.zip`);
        setStatusMsg('Unity (Rig JSON + Editor Importer + PNGs) 내보내기 완료!');
      } else if (kind === 'spine') {
        const blob = await exportToSpineZip(project);
        downloadBlob(blob, `${baseName}_spine.zip`);
        setStatusMsg('Spine JSON + Atlas + PNG 내보내기 완료!');
      } else if (kind === 'project') {
        const blob = new Blob([JSON.stringify(project, null, 2)], {
          type: 'application/json',
        });
        downloadBlob(blob, `${baseName}.wspine.json`);
        setStatusMsg('프로젝트 파일 (.wspine.json) 저장 완료!');
      } else if (kind === 'pixelgif') {
        const clip =
          project.animations.find((a) => a.id === gifOpts.clipId) ?? project.animations[0];
        const clipName = sanitizeFilename(clip?.name || 'anim');
        const blob = await exportToPixelGif(project, gifOpts, (r) => setProgress(r));
        downloadBlob(blob, `${baseName}_${clipName}_pixel.gif`);
        setStatusMsg('픽셀아트 GIF 내보내기 완료!');
      }
    } catch (err) {
      setStatusMsg(`오류: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 580,
          maxWidth: '95vw',
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-light)',
          borderRadius: 10,
          boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-panel-alt)',
          }}
        >
          <span style={{ fontWeight: 600, fontSize: 14 }}>{t.exportTitle}</span>
          <button onClick={onClose} style={{ padding: 4 }}>
            <X size={14} />
          </button>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-panel-alt)',
          }}
        >
          <button
            onClick={() => {
              setTab('engines');
              setStatusMsg(null);
            }}
            style={{
              flex: 1,
              border: 'none',
              borderRadius: 0,
              padding: '9px 12px',
              borderBottom: tab === 'engines' ? '2px solid var(--accent)' : '2px solid transparent',
              background: tab === 'engines' ? 'var(--bg-panel)' : 'transparent',
              fontWeight: tab === 'engines' ? 600 : 400,
            }}
          >
            <FileArchive size={14} /> {t.tabEngines}
          </button>
          <button
            onClick={() => {
              setTab('pixelgif');
              setStatusMsg(null);
            }}
            style={{
              flex: 1,
              border: 'none',
              borderRadius: 0,
              padding: '9px 12px',
              borderBottom: tab === 'pixelgif' ? '2px solid #f59e0b' : '2px solid transparent',
              background: tab === 'pixelgif' ? 'var(--bg-panel)' : 'transparent',
              color: tab === 'pixelgif' ? '#fbbf24' : 'var(--text-muted)',
              fontWeight: tab === 'pixelgif' ? 600 : 400,
            }}
          >
            <Film size={14} /> {t.tabPixelGif}
          </button>
        </div>

        {tab === 'engines' ? (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Godot 4 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 12,
                background: 'var(--bg-panel-alt)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#38bdf8' }}>
                  Godot Engine 4 (.tscn + PNGs)
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                  플러그인 없이 바로 열리는 네이티브 Skeleton2D, Bone2D, Sprite2D 및 AnimationPlayer 씬을 생성합니다.
                </div>
              </div>
              <button
                className="primary"
                disabled={busy !== null}
                onClick={() => handleExport('godot')}
                style={{ whiteSpace: 'nowrap' }}
              >
                <FileArchive size={14} /> {busy === 'godot' ? 'Exporting...' : 'Godot ZIP'}
              </button>
            </div>

            {/* Unity */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 12,
                background: 'var(--bg-panel-alt)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#e2e8f0' }}>
                  Unity Engine (Prefab + .anim Importer)
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                  Assets 폴더에 넣고 Tools → WebSpine → Import Rig JSON을 실행하면 Prefab과 .anim 클립을 자동 생성합니다.
                </div>
              </div>
              <button
                className="primary"
                disabled={busy !== null}
                onClick={() => handleExport('unity')}
                style={{ whiteSpace: 'nowrap' }}
              >
                <FileArchive size={14} /> {busy === 'unity' ? 'Exporting...' : 'Unity ZIP'}
              </button>
            </div>

            {/* Spine JSON + Atlas */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 12,
                background: 'var(--bg-panel-alt)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#f59e0b' }}>
                  Spine Runtime Format (.json + .atlas + .png)
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                  공식 spine-unity, spine-godot, spine-ts 런타임과 호환되는 아틀라스 패킹 패키지입니다.
                </div>
              </div>
              <button
                disabled={busy !== null}
                onClick={() => handleExport('spine')}
                style={{ whiteSpace: 'nowrap' }}
              >
                <Download size={14} /> {busy === 'spine' ? 'Exporting...' : 'Spine ZIP'}
              </button>
            </div>

            {/* Project JSON */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 12,
                background: 'var(--bg-panel-alt)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  WebSpine Project (.wspine.json)
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                  현재 본, 스프라이트, 애니메이션 작업을 그대로 저장해 나중에 다시 불러올 수 있습니다.
                </div>
              </div>
              <button
                disabled={busy !== null}
                onClick={() => handleExport('project')}
                style={{ whiteSpace: 'nowrap' }}
              >
                <FileJson size={14} /> Save Project
              </button>
            </div>
          </div>
        ) : (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr', gap: 14 }}>
              {/* Live Pixel Preview */}
              <div
                style={{
                  width: 210,
                  height: 210,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundImage: gifOpts.transparent
                    ? 'linear-gradient(45deg, #1e222a 25%, transparent 25%), linear-gradient(-45deg, #1e222a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e222a 75%), linear-gradient(-45deg, transparent 75%, #1e222a 75%)'
                    : undefined,
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: gifOpts.transparent ? '#14171c' : gifOpts.bgColor,
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    imageRendering: 'pixelated',
                  }}
                />
              </div>

              {/* Pixel GIF Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.pixelAnimation}</span>
                  <select
                    value={gifOpts.clipId}
                    onChange={(e) => setGifOpts((o) => ({ ...o, clipId: e.target.value }))}
                  >
                    {project.animations.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.duration}s)
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {t.pixelSize} ({gifOpts.pixelSize}px)
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={gifOpts.pixelSize}
                    onChange={(e) =>
                      setGifOpts((o) => ({ ...o, pixelSize: parseInt(e.target.value, 10) }))
                    }
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.outputSize}</span>
                  <select
                    value={gifOpts.outputSize}
                    onChange={(e) =>
                      setGifOpts((o) => ({ ...o, outputSize: parseInt(e.target.value, 10) }))
                    }
                  >
                    <option value={128}>128 × 128</option>
                    <option value={192}>192 × 192</option>
                    <option value={256}>256 × 256</option>
                    <option value={384}>384 × 384</option>
                    <option value={512}>512 × 512</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.fpsColors}</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <select
                      value={gifOpts.fps}
                      onChange={(e) =>
                        setGifOpts((o) => ({ ...o, fps: parseInt(e.target.value, 10) }))
                      }
                    >
                      <option value={8}>8 FPS</option>
                      <option value={12}>12 FPS</option>
                      <option value={15}>15 FPS</option>
                      <option value={24}>24 FPS</option>
                      <option value={30}>30 FPS</option>
                    </select>
                    <select
                      value={gifOpts.maxColors}
                      onChange={(e) =>
                        setGifOpts((o) => ({ ...o, maxColors: parseInt(e.target.value, 10) }))
                      }
                    >
                      <option value={16}>16 Colors</option>
                      <option value={32}>32 Colors</option>
                      <option value={64}>64 Colors</option>
                      <option value={128}>128 Colors</option>
                      <option value={256}>256 Colors</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer', fontSize: 11 }}>
                    <input
                      type="checkbox"
                      checked={gifOpts.outline}
                      onChange={(e) => setGifOpts((o) => ({ ...o, outline: e.target.checked }))}
                    />
                    {t.pixelOutline}
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer', fontSize: 11 }}>
                    <input
                      type="checkbox"
                      checked={gifOpts.transparent}
                      onChange={(e) =>
                        setGifOpts((o) => ({ ...o, transparent: e.target.checked }))
                      }
                    />
                    {t.transparentBg}
                  </label>
                  {!gifOpts.transparent && (
                    <input
                      type="color"
                      value={gifOpts.bgColor}
                      onChange={(e) => setGifOpts((o) => ({ ...o, bgColor: e.target.value }))}
                      style={{ width: 28, height: 20, padding: 0, border: '1px solid var(--border)', background: 'none' }}
                    />
                  )}
                </div>

                <div style={{ marginTop: 6 }}>
                  <button
                    className="primary"
                    disabled={busy !== null}
                    onClick={() => handleExport('pixelgif')}
                    style={{ width: '100%', padding: '8px 12px', fontWeight: 600 }}
                  >
                    <Download size={14} />{' '}
                    {busy === 'pixelgif'
                      ? `${t.encodingGif} (${Math.round(progress * 100)}%)...`
                      : t.downloadGif}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {statusMsg && (
          <div style={{ padding: '0 16px 14px' }}>
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 6,
                background: 'rgba(34, 197, 94, 0.14)',
                border: '1px solid rgba(34, 197, 94, 0.4)',
                color: '#86efac',
                fontSize: 12,
              }}
            >
              {statusMsg}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
