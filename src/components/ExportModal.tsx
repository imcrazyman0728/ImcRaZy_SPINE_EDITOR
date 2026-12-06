import React, { useState } from 'react';
import { Download, X, FileArchive, FileJson } from 'lucide-react';
import { exportToGodotZip } from '../exporters/godotExporter';
import { downloadBlob, sanitizeFilename } from '../exporters/imageUtils';
import { exportToSpineZip } from '../exporters/spineExporter';
import { exportToUnityZip } from '../exporters/unityExporter';
import { SpineProject } from '../types/spine';

interface ExportModalProps {
  project: SpineProject;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ project, onClose }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const baseName = sanitizeFilename(project.name || 'character');

  const handleExport = async (kind: 'godot' | 'unity' | 'spine' | 'project') => {
    setBusy(kind);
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
          width: 520,
          maxWidth: '94vw',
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
          <span style={{ fontWeight: 600, fontSize: 14 }}>Export Animation & Rig</span>
          <button onClick={onClose} style={{ padding: 4 }}>
            <X size={14} />
          </button>
        </div>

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

          {statusMsg && (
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
          )}
        </div>
      </div>
    </div>
  );
};
