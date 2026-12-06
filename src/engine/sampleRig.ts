import { SpineProject, SpriteAsset } from '../types/spine';

function svgToDataUrl(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/"/g, '%22');
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

function makeSampleAssets(): SpriteAsset[] {
  return [
    {
      id: 'asset_torso',
      name: 'torso.png',
      width: 64,
      height: 80,
      dataUrl: svgToDataUrl(`
        <svg xmlns="http://www.w3.org/2000/svg" width="64" height="80" viewBox="0 0 64 80">
          <defs>
            <linearGradient id="t" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#3b82f6"/>
              <stop offset="100%" stop-color="#1d4ed8"/>
            </linearGradient>
          </defs>
          <rect x="10" y="6" width="44" height="68" rx="14" fill="url(#t)" stroke="#93c5fd" stroke-width="3"/>
          <rect x="14" y="50" width="36" height="10" rx="3" fill="#f59e0b"/>
          <rect x="27" y="48" width="10" height="14" rx="2" fill="#fde68a"/>
        </svg>
      `),
    },
    {
      id: 'asset_head',
      name: 'head.png',
      width: 64,
      height: 64,
      dataUrl: svgToDataUrl(`
        <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
          <circle cx="32" cy="34" r="24" fill="#fde68a" stroke="#f59e0b" stroke-width="2.5"/>
          <path d="M10 26 Q32 4 54 26 Q46 14 32 16 Q18 14 10 26 Z" fill="#1e293b"/>
          <circle cx="24" cy="34" r="3.5" fill="#0f172a"/>
          <circle cx="40" cy="34" r="3.5" fill="#0f172a"/>
          <circle cx="25" cy="33" r="1.2" fill="#ffffff"/>
          <circle cx="41" cy="33" r="1.2" fill="#ffffff"/>
          <path d="M26 44 Q32 49 38 44" fill="none" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      `),
    },
    {
      id: 'asset_arm',
      name: 'arm.png',
      width: 28,
      height: 64,
      dataUrl: svgToDataUrl(`
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="64" viewBox="0 0 28 64">
          <rect x="5" y="4" width="18" height="44" rx="9" fill="#60a5fa" stroke="#bfdbfe" stroke-width="2"/>
          <circle cx="14" cy="52" r="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
        </svg>
      `),
    },
    {
      id: 'asset_leg',
      name: 'leg.png',
      width: 30,
      height: 70,
      dataUrl: svgToDataUrl(`
        <svg xmlns="http://www.w3.org/2000/svg" width="30" height="70" viewBox="0 0 30 70">
          <rect x="6" y="4" width="18" height="48" rx="8" fill="#334155" stroke="#64748b" stroke-width="2"/>
          <rect x="4" y="48" width="24" height="16" rx="6" fill="#0f172a" stroke="#475569" stroke-width="2"/>
        </svg>
      `),
    },
    {
      id: 'asset_sword',
      name: 'sword.png',
      width: 32,
      height: 96,
      dataUrl: svgToDataUrl(`
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="96" viewBox="0 0 32 96">
          <polygon points="16,4 22,22 20,70 12,70 10,22" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
          <line x1="16" y1="10" x2="16" y2="66" stroke="#ffffff" stroke-width="2"/>
          <rect x="4" y="68" width="24" height="7" rx="3" fill="#f59e0b" stroke="#b45309" stroke-width="1.5"/>
          <rect x="13" y="75" width="6" height="16" rx="2" fill="#78350f"/>
        </svg>
      `),
    },
  ];
}

export function createEmptyProject(name = 'NewCharacter'): SpineProject {
  return {
    name,
    assets: [],
    bones: [
      {
        id: 'root',
        name: 'root',
        parentId: null,
        x: 0,
        y: 80,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        length: 50,
        color: '#f59e0b',
        visible: true,
      },
    ],
    slots: [],
    animations: [
      {
        id: 'anim_1',
        name: 'idle',
        duration: 1.0,
        fps: 30,
        loop: true,
        timelines: {},
      },
    ],
  };
}

export function createSampleProject(): SpineProject {
  const assets = makeSampleAssets();

  return {
    name: 'HeroRig',
    assets,
    bones: [
      {
        id: 'root',
        name: 'root',
        parentId: null,
        x: 0,
        y: 120,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        length: 40,
        color: '#f59e0b',
        visible: true,
      },
      {
        id: 'hip',
        name: 'hip',
        parentId: 'root',
        x: 0,
        y: -85,
        rotation: -90,
        scaleX: 1,
        scaleY: 1,
        length: 30,
        color: '#38bdf8',
        visible: true,
      },
      {
        id: 'torso',
        name: 'torso',
        parentId: 'hip',
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        length: 66,
        color: '#60a5fa',
        visible: true,
      },
      {
        id: 'head',
        name: 'head',
        parentId: 'torso',
        x: 70,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        length: 52,
        color: '#fbbf24',
        visible: true,
      },
      {
        id: 'arm_l',
        name: 'arm_L',
        parentId: 'torso',
        x: 56,
        y: -18,
        rotation: 155,
        scaleX: 1,
        scaleY: 1,
        length: 52,
        color: '#34d399',
        visible: true,
      },
      {
        id: 'arm_r',
        name: 'arm_R',
        parentId: 'torso',
        x: 56,
        y: 18,
        rotation: -150,
        scaleX: 1,
        scaleY: 1,
        length: 52,
        color: '#a78bfa',
        visible: true,
      },
      {
        id: 'sword',
        name: 'weapon',
        parentId: 'arm_r',
        x: 52,
        y: 0,
        rotation: -75,
        scaleX: 1,
        scaleY: 1,
        length: 76,
        color: '#f472b6',
        visible: true,
      },
      {
        id: 'leg_l',
        name: 'leg_L',
        parentId: 'hip',
        x: 0,
        y: -14,
        rotation: 175,
        scaleX: 1,
        scaleY: 1,
        length: 64,
        color: '#34d399',
        visible: true,
      },
      {
        id: 'leg_r',
        name: 'leg_R',
        parentId: 'hip',
        x: 0,
        y: 14,
        rotation: -175,
        scaleX: 1,
        scaleY: 1,
        length: 64,
        color: '#a78bfa',
        visible: true,
      },
    ],
    slots: [
      {
        id: 'slot_arm_l',
        name: 'arm_L',
        boneId: 'arm_l',
        assetId: 'asset_arm',
        x: 26,
        y: 0,
        rotation: -90,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        drawOrder: 1,
      },
      {
        id: 'slot_leg_l',
        name: 'leg_L',
        boneId: 'leg_l',
        assetId: 'asset_leg',
        x: 32,
        y: 0,
        rotation: -90,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        drawOrder: 2,
      },
      {
        id: 'slot_leg_r',
        name: 'leg_R',
        boneId: 'leg_r',
        assetId: 'asset_leg',
        x: 32,
        y: 0,
        rotation: -90,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        drawOrder: 3,
      },
      {
        id: 'slot_torso',
        name: 'torso',
        boneId: 'torso',
        assetId: 'asset_torso',
        x: 34,
        y: 0,
        rotation: 90,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        drawOrder: 4,
      },
      {
        id: 'slot_head',
        name: 'head',
        boneId: 'head',
        assetId: 'asset_head',
        x: 24,
        y: 0,
        rotation: 90,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        drawOrder: 5,
      },
      {
        id: 'slot_sword',
        name: 'weapon',
        boneId: 'sword',
        assetId: 'asset_sword',
        x: 38,
        y: 0,
        rotation: 90,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        drawOrder: 6,
      },
      {
        id: 'slot_arm_r',
        name: 'arm_R',
        boneId: 'arm_r',
        assetId: 'asset_arm',
        x: 26,
        y: 0,
        rotation: -90,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        drawOrder: 7,
      },
    ],
    animations: [
      {
        id: 'anim_idle',
        name: 'idle',
        duration: 1.2,
        fps: 30,
        loop: true,
        timelines: {
          hip: {
            translate: [
              { time: 0, x: 0, y: 0, curve: 'easeInOut' },
              { time: 0.6, x: 0, y: 5, curve: 'easeInOut' },
              { time: 1.2, x: 0, y: 0, curve: 'linear' },
            ],
            rotate: [],
            scale: [],
          },
          torso: {
            translate: [],
            rotate: [
              { time: 0, angle: 0, curve: 'easeInOut' },
              { time: 0.6, angle: 3, curve: 'easeInOut' },
              { time: 1.2, angle: 0, curve: 'linear' },
            ],
            scale: [],
          },
          head: {
            translate: [],
            rotate: [
              { time: 0, angle: 0, curve: 'easeInOut' },
              { time: 0.6, angle: -4, curve: 'easeInOut' },
              { time: 1.2, angle: 0, curve: 'linear' },
            ],
            scale: [],
          },
          arm_l: {
            translate: [],
            rotate: [
              { time: 0, angle: 0, curve: 'easeInOut' },
              { time: 0.6, angle: 8, curve: 'easeInOut' },
              { time: 1.2, angle: 0, curve: 'linear' },
            ],
            scale: [],
          },
          arm_r: {
            translate: [],
            rotate: [
              { time: 0, angle: 0, curve: 'easeInOut' },
              { time: 0.6, angle: -10, curve: 'easeInOut' },
              { time: 1.2, angle: 0, curve: 'linear' },
            ],
            scale: [],
          },
        },
      },
      {
        id: 'anim_attack',
        name: 'attack',
        duration: 0.8,
        fps: 30,
        loop: true,
        timelines: {
          torso: {
            translate: [],
            rotate: [
              { time: 0, angle: 0, curve: 'easeOut' },
              { time: 0.25, angle: -18, curve: 'easeIn' },
              { time: 0.45, angle: 24, curve: 'easeOut' },
              { time: 0.8, angle: 0, curve: 'linear' },
            ],
            scale: [],
          },
          arm_r: {
            translate: [],
            rotate: [
              { time: 0, angle: 0, curve: 'easeOut' },
              { time: 0.25, angle: -65, curve: 'easeIn' },
              { time: 0.45, angle: 75, curve: 'easeOut' },
              { time: 0.8, angle: 0, curve: 'linear' },
            ],
            scale: [],
          },
          sword: {
            translate: [],
            rotate: [
              { time: 0, angle: 0, curve: 'easeOut' },
              { time: 0.25, angle: -25, curve: 'easeIn' },
              { time: 0.45, angle: 35, curve: 'easeOut' },
              { time: 0.8, angle: 0, curve: 'linear' },
            ],
            scale: [],
          },
        },
      },
    ],
  };
}
