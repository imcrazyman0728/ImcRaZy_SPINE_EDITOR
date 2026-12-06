import React, { useRef, useState } from 'react';
import {
  Bone as BoneIcon,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Plus,
  Trash2,
  Upload,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { TranslationDict } from '../i18n/translations';
import { Bone, EditorMode, Slot, SpriteAsset } from '../types/spine';

interface HierarchyPanelProps {
  t: TranslationDict;
  mode: EditorMode;
  bones: Bone[];
  slots: Slot[];
  assets: SpriteAsset[];
  selectedBoneId: string | null;
  selectedSlotId: string | null;
  onSelectBone: (id: string | null) => void;
  onSelectSlot: (id: string | null) => void;
  onAddBone: (parentId: string | null) => void;
  onDeleteBone: (id: string) => void;
  onToggleBoneVisible: (id: string) => void;
  onUploadAssets: (files: FileList) => void;
  onAttachAssetToBone: (assetId: string, boneId: string) => void;
  onMoveSlotOrder: (slotId: string, delta: -1 | 1) => void;
  onDeleteSlot: (slotId: string) => void;
  onToggleSlotVisible: (slotId: string) => void;
}

export const HierarchyPanel: React.FC<HierarchyPanelProps> = ({
  t,
  mode,
  bones,
  slots,
  assets,
  selectedBoneId,
  selectedSlotId,
  onSelectBone,
  onSelectSlot,
  onAddBone,
  onDeleteBone,
  onToggleBoneVisible,
  onUploadAssets,
  onAttachAssetToBone,
  onMoveSlotOrder,
  onDeleteSlot,
  onToggleSlotVisible,
}) => {
  const [tab, setTab] = useState<'tree' | 'slots' | 'assets'>('tree');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderBoneTree = (parentId: string | null, depth: number): React.ReactNode => {
    const children = bones.filter((b) => b.parentId === parentId);
    return children.map((bone) => {
      const hasKids = bones.some((b) => b.parentId === bone.id);
      const isCollapsed = collapsed.has(bone.id);
      const isSelected = bone.id === selectedBoneId;
      const boneSlots = slots.filter((s) => s.boneId === bone.id);

      return (
        <div key={bone.id}>
          <div
            onClick={() => {
              onSelectBone(bone.id);
              onSelectSlot(null);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 8px',
              paddingLeft: 8 + depth * 14,
              cursor: 'pointer',
              background: isSelected ? 'var(--accent-soft)' : 'transparent',
              borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
            }}
          >
            <span
              onClick={(e) => {
                e.stopPropagation();
                if (hasKids) toggleCollapse(bone.id);
              }}
              style={{ width: 14, display: 'inline-flex', justifyContent: 'center', opacity: hasKids ? 1 : 0.2 }}
            >
              {hasKids ? (isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />) : null}
            </span>
            <BoneIcon size={12} color={bone.color || '#94a3b8'} />
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {bone.name}
            </span>
            {boneSlots.length > 0 && (
              <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{boneSlots.length}</span>
            )}
            <span
              onClick={(e) => {
                e.stopPropagation();
                onToggleBoneVisible(bone.id);
              }}
              style={{ opacity: 0.7, cursor: 'pointer' }}
              title="Toggle visibility"
            >
              {bone.visible ? <Eye size={12} /> : <EyeOff size={12} color="var(--text-dim)" />}
            </span>
          </div>
          {!isCollapsed && renderBoneTree(bone.id, depth + 1)}
        </div>
      );
    });
  };

  const sortedSlots = [...slots].sort((a, b) => b.drawOrder - a.drawOrder);

  return (
    <div
      style={{
        width: 255,
        background: 'var(--bg-panel)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
      }}
    >
      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-panel-alt)',
        }}
      >
        <button
          onClick={() => setTab('tree')}
          style={{
            flex: 1,
            border: 'none',
            borderRadius: 0,
            borderBottom: tab === 'tree' ? '2px solid var(--accent)' : '2px solid transparent',
            background: tab === 'tree' ? 'var(--bg-panel)' : 'transparent',
            padding: '7px 4px',
          }}
        >
          <BoneIcon size={13} /> {t.tabSkeleton}
        </button>
        <button
          onClick={() => setTab('slots')}
          style={{
            flex: 1,
            border: 'none',
            borderRadius: 0,
            borderBottom: tab === 'slots' ? '2px solid var(--accent)' : '2px solid transparent',
            background: tab === 'slots' ? 'var(--bg-panel)' : 'transparent',
            padding: '7px 4px',
          }}
        >
          <Layers size={13} /> {t.tabDrawOrder}
        </button>
        <button
          onClick={() => setTab('assets')}
          style={{
            flex: 1,
            border: 'none',
            borderRadius: 0,
            borderBottom: tab === 'assets' ? '2px solid var(--accent)' : '2px solid transparent',
            background: tab === 'assets' ? 'var(--bg-panel)' : 'transparent',
            padding: '7px 4px',
          }}
        >
          <ImageIcon size={13} /> {t.tabImages}
        </button>
      </div>

      {/* Tab Content */}
      {tab === 'tree' && (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 8px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
              {t.bonesCount} ({bones.length})
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                onClick={() => onAddBone(selectedBoneId || bones[0]?.id || null)}
                disabled={mode !== 'setup'}
                title={mode !== 'setup' ? 'Switch to Setup Mode to add bones' : 'Add child bone'}
                style={{ padding: '2px 6px', fontSize: 11 }}
              >
                <Plus size={12} /> {t.addBone}
              </button>
              <button
                onClick={() => selectedBoneId && onDeleteBone(selectedBoneId)}
                disabled={mode !== 'setup' || !selectedBoneId || bones.length <= 1}
                title="Delete selected bone"
                style={{ padding: '2px 6px', fontSize: 11 }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
            {renderBoneTree(null, 0)}
          </div>
        </>
      )}

      {tab === 'slots' && (
        <>
          <div
            style={{
              padding: '6px 8px',
              borderBottom: '1px solid var(--border)',
              fontSize: 11,
              color: 'var(--text-muted)',
              fontWeight: 600,
            }}
          >
            {t.slotsHeader}
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {sortedSlots.map((slot) => {
              const bone = bones.find((b) => b.id === slot.boneId);
              const isSel = slot.id === selectedSlotId;
              return (
                <div
                  key={slot.id}
                  onClick={() => {
                    onSelectSlot(slot.id);
                    onSelectBone(slot.boneId);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 8px',
                    cursor: 'pointer',
                    background: isSel ? 'var(--accent-soft)' : 'transparent',
                    borderBottom: '1px solid rgba(255,255,255,0.03)',
                  }}
                >
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {slot.name}
                    <span style={{ color: 'var(--text-dim)', fontSize: 10, marginLeft: 5 }}>
                      ({bone?.name || '?'})
                    </span>
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSlotOrder(slot.id, 1);
                    }}
                    title="Move Front"
                    style={{ padding: 2 }}
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSlotOrder(slot.id, -1);
                    }}
                    title="Move Back"
                    style={{ padding: 2 }}
                  >
                    <ArrowDown size={11} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSlotVisible(slot.id);
                    }}
                    style={{ padding: 2 }}
                  >
                    {slot.visible ? <Eye size={11} /> : <EyeOff size={11} color="var(--text-dim)" />}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSlot(slot.id);
                    }}
                    style={{ padding: 2 }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'assets' && (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 8px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
              {t.spritesHeader} ({assets.length})
            </span>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="primary"
              style={{ padding: '2px 8px', fontSize: 11 }}
            >
              <Upload size={12} /> {t.uploadPng}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadAssets(e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignContent: 'start' }}>
            {assets.map((asset) => (
              <div
                key={asset.id}
                style={{
                  background: 'var(--bg-panel-alt)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: 6,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <img
                  src={asset.dataUrl}
                  alt={asset.name}
                  style={{ width: 48, height: 48, objectFit: 'contain', background: '#111317', borderRadius: 4 }}
                />
                <span
                  style={{
                    fontSize: 10,
                    color: 'var(--text-muted)',
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {asset.name}
                </span>
                <button
                  onClick={() =>
                    onAttachAssetToBone(asset.id, selectedBoneId || bones[0]?.id || 'root')
                  }
                  style={{ width: '100%', fontSize: 10, padding: '2px 4px' }}
                  title="Attach to selected bone"
                >
                  {t.attachToBone}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
