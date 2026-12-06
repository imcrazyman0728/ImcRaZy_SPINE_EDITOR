import React from 'react';
import { Globe, X } from 'lucide-react';
import { Language, TranslationDict } from '../i18n/translations';

interface SettingsModalProps {
  t: TranslationDict;
  language: Language;
  showBones: boolean;
  showGrid: boolean;
  autoKey: boolean;
  onChangeLanguage: (lang: Language) => void;
  onToggleShowBones: () => void;
  onToggleShowGrid: () => void;
  onToggleAutoKey: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  t,
  language,
  showBones,
  showGrid,
  autoKey,
  onChangeLanguage,
  onToggleShowBones,
  onToggleShowGrid,
  onToggleAutoKey,
  onClose,
}) => {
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
          width: 420,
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
          <span style={{ fontWeight: 600, fontSize: 14 }}>{t.settingsTitle}</span>
          <button onClick={onClose} style={{ padding: 4 }}>
            <X size={14} />
          </button>
        </div>

        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 12,
              background: 'var(--bg-panel-alt)',
              border: '1px solid var(--border)',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <Globe size={15} color="var(--setup-color)" />
              <span>{t.languageLabel}</span>
            </div>
            <select
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as Language)}
              style={{ minWidth: 130 }}
            >
              <option value="ko">한국어 (Korean)</option>
              <option value="en">English</option>
            </select>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 12,
              background: 'var(--bg-panel-alt)',
              border: '1px solid var(--border)',
              borderRadius: 8,
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
              <span>{t.showBonesDefault}</span>
              <input type="checkbox" checked={showBones} onChange={onToggleShowBones} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
              <span>{t.showGridDefault}</span>
              <input type="checkbox" checked={showGrid} onChange={onToggleShowGrid} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
              <span>{t.autoKeyDefault}</span>
              <input type="checkbox" checked={autoKey} onChange={onToggleAutoKey} />
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="primary" onClick={onClose} style={{ padding: '6px 16px' }}>
              {t.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
