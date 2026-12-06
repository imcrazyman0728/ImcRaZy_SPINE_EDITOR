import React from 'react';
import { KeyRound, RotateCcw } from 'lucide-react';
import { TranslationDict } from '../i18n/translations';
import { Bone, BonePose, EditorMode, Slot, SpriteAsset } from '../types/spine';

interface InspectorPanelProps {
  t: TranslationDict;
  mode: EditorMode;
  selectedBone: Bone | null;
  selectedPose: BonePose | null;
  selectedSlot: Slot | null;
  bones: Bone[];
  slots: Slot[];
  assets: SpriteAsset[];
  onUpdateBoneSetup: (boneId: string, patch: Partial<Bone>) => void;
  onUpdateBonePose: (
    boneId: string,
    pose: Partial<BonePose>,
    trackHint: 'translate' | 'rotate' | 'scale'
  ) => void;
  onKeyAllForBone: (boneId: string) => void;
  onResetBonePose: (boneId: string) => void;
  onUpdateSlot: (slotId: string, patch: Partial<Slot>) => void;
  onSelectSlot: (slotId: string | null) => void;
}

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '72px 1fr', alignItems: 'center', gap: 6, marginBottom: 6 }}>
    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{label}</span>
    <div>{children}</div>
  </div>
);

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  t,
  mode,
  selectedBone,
  selectedPose,
  selectedSlot,
  bones,
  slots,
  assets,
  onUpdateBoneSetup,
  onUpdateBonePose,
  onKeyAllForBone,
  onResetBonePose,
  onUpdateSlot,
  onSelectSlot,
}) => {
  const boneSlots = selectedBone ? slots.filter((s) => s.boneId === selectedBone.id) : [];

  return (
    <div
      style={{
        width: 265,
        background: 'var(--bg-panel)',
        borderLeft: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          padding: '8px 10px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-panel-alt)',
          fontWeight: 600,
          fontSize: 11,
          letterSpacing: 0.4,
          color: 'var(--text-muted)',
        }}
      >
        {t.inspector}
      </div>

      {!selectedBone && !selectedSlot && (
        <div style={{ padding: 16, color: 'var(--text-dim)', fontSize: 12 }}>
          {t.inspectorEmpty}
        </div>
      )}

      {selectedBone && (
        <div style={{ padding: 10, borderBottom: '1px solid var(--border)' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <span style={{ fontWeight: 600, fontSize: 12, color: mode === 'setup' ? 'var(--setup-color)' : 'var(--animate-color)' }}>
              {t.boneLabel}: {selectedBone.name}
            </span>
            {mode === 'animate' && (
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  onClick={() => onKeyAllForBone(selectedBone.id)}
                  title="Key Translate, Rotate & Scale at current time (K)"
                  style={{ padding: '2px 6px', fontSize: 11, color: 'var(--keyframe-color)' }}
                >
                  <KeyRound size={11} /> {t.keyBtn}
                </button>
                <button
                  onClick={() => onResetBonePose(selectedBone.id)}
                  title="Reset bone to Setup pose"
                  style={{ padding: '2px 6px', fontSize: 11 }}
                >
                  <RotateCcw size={11} />
                </button>
              </div>
            )}
          </div>

          {mode === 'setup' && (
            <>
              <Row label={t.name}>
                <input
                  type="text"
                  value={selectedBone.name}
                  onChange={(e) => onUpdateBoneSetup(selectedBone.id, { name: e.target.value })}
                />
              </Row>
              <Row label={t.parent}>
                <select
                  value={selectedBone.parentId || ''}
                  onChange={(e) =>
                    onUpdateBoneSetup(selectedBone.id, {
                      parentId: e.target.value || null,
                    })
                  }
                  disabled={!selectedBone.parentId && bones[0]?.id === selectedBone.id}
                >
                  <option value="">{t.rootOption}</option>
                  {bones
                    .filter((b) => b.id !== selectedBone.id)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </Row>
            </>
          )}

          <Row label={t.translate}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <input
                type="number"
                step={1}
                value={Number((selectedPose?.x ?? selectedBone.x).toFixed(2))}
                onChange={(e) =>
                  onUpdateBonePose(selectedBone.id, { x: parseFloat(e.target.value) || 0 }, 'translate')
                }
              />
              <input
                type="number"
                step={1}
                value={Number((selectedPose?.y ?? selectedBone.y).toFixed(2))}
                onChange={(e) =>
                  onUpdateBonePose(selectedBone.id, { y: parseFloat(e.target.value) || 0 }, 'translate')
                }
              />
            </div>
          </Row>

          <Row label={t.rotation}>
            <input
              type="number"
              step={1}
              value={Number((selectedPose?.rotation ?? selectedBone.rotation).toFixed(2))}
              onChange={(e) =>
                onUpdateBonePose(
                  selectedBone.id,
                  { rotation: parseFloat(e.target.value) || 0 },
                  'rotate'
                )
              }
            />
          </Row>

          <Row label={t.scale}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <input
                type="number"
                step={0.05}
                value={Number((selectedPose?.scaleX ?? selectedBone.scaleX).toFixed(3))}
                onChange={(e) =>
                  onUpdateBonePose(
                    selectedBone.id,
                    { scaleX: parseFloat(e.target.value) || 1 },
                    'scale'
                  )
                }
              />
              <input
                type="number"
                step={0.05}
                value={Number((selectedPose?.scaleY ?? selectedBone.scaleY).toFixed(3))}
                onChange={(e) =>
                  onUpdateBonePose(
                    selectedBone.id,
                    { scaleY: parseFloat(e.target.value) || 1 },
                    'scale'
                  )
                }
              />
            </div>
          </Row>

          {mode === 'setup' && (
            <>
              <Row label={t.length}>
                <input
                  type="number"
                  step={2}
                  min={10}
                  value={selectedBone.length}
                  onChange={(e) =>
                    onUpdateBoneSetup(selectedBone.id, {
                      length: Math.max(10, parseFloat(e.target.value) || 30),
                    })
                  }
                />
              </Row>
              <Row label={t.color}>
                <input
                  type="color"
                  value={selectedBone.color}
                  onChange={(e) => onUpdateBoneSetup(selectedBone.id, { color: e.target.value })}
                  style={{ width: 44, height: 22, padding: 0, border: '1px solid var(--border)', background: 'none' }}
                />
              </Row>
            </>
          )}

          {boneSlots.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                {t.attachedSlots}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {boneSlots.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => onSelectSlot(s.id)}
                    className={selectedSlot?.id === s.id ? 'active-tool' : ''}
                    style={{ fontSize: 11, padding: '2px 7px' }}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {selectedSlot && (
        <div style={{ padding: 10 }}>
          <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 8, color: '#a78bfa' }}>
            {t.slotLabel}: {selectedSlot.name}
          </div>
          <Row label={t.name}>
            <input
              type="text"
              value={selectedSlot.name}
              onChange={(e) => onUpdateSlot(selectedSlot.id, { name: e.target.value })}
            />
          </Row>
          <Row label={t.sprite}>
            <select
              value={selectedSlot.assetId || ''}
              onChange={(e) =>
                onUpdateSlot(selectedSlot.id, { assetId: e.target.value || null })
              }
            >
              <option value="">{t.noneOption}</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Row>
          <Row label={t.offsetXY}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <input
                type="number"
                step={1}
                value={selectedSlot.x}
                onChange={(e) =>
                  onUpdateSlot(selectedSlot.id, { x: parseFloat(e.target.value) || 0 })
                }
              />
              <input
                type="number"
                step={1}
                value={selectedSlot.y}
                onChange={(e) =>
                  onUpdateSlot(selectedSlot.id, { y: parseFloat(e.target.value) || 0 })
                }
              />
            </div>
          </Row>
          <Row label={t.rotation}>
            <input
              type="number"
              step={1}
              value={selectedSlot.rotation}
              onChange={(e) =>
                onUpdateSlot(selectedSlot.id, { rotation: parseFloat(e.target.value) || 0 })
              }
            />
          </Row>
          <Row label={t.scale}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <input
                type="number"
                step={0.05}
                value={selectedSlot.scaleX}
                onChange={(e) =>
                  onUpdateSlot(selectedSlot.id, { scaleX: parseFloat(e.target.value) || 1 })
                }
              />
              <input
                type="number"
                step={0.05}
                value={selectedSlot.scaleY}
                onChange={(e) =>
                  onUpdateSlot(selectedSlot.id, { scaleY: parseFloat(e.target.value) || 1 })
                }
              />
            </div>
          </Row>
          <Row label={t.opacity}>
            <input
              type="number"
              step={0.05}
              min={0}
              max={1}
              value={selectedSlot.opacity}
              onChange={(e) =>
                onUpdateSlot(selectedSlot.id, {
                  opacity: Math.max(0, Math.min(1, parseFloat(e.target.value) || 0)),
                })
              }
            />
          </Row>
        </div>
      )}
    </div>
  );
};
