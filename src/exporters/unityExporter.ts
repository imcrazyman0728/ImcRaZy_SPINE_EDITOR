import JSZip from 'jszip';
import { sortBonesTopologically } from '../engine/skeletonMath';
import { SpineProject } from '../types/spine';
import { dataUrlToPngBlob, sanitizeFilename } from './imageUtils';

const UNITY_PPU = 100;

export async function exportToUnityZip(project: SpineProject): Promise<Blob> {
  const zip = new JSZip();
  const baseName = sanitizeFilename(project.name || 'character');
  const spritesFolder = zip.folder('Sprites')!;
  const editorFolder = zip.folder('Editor')!;

  const assetFileMap = new Map<string, string>();
  for (const asset of project.assets) {
    const fname = `${sanitizeFilename(asset.name)}.png`;
    const blob = await dataUrlToPngBlob(asset.dataUrl, asset.width, asset.height);
    spritesFolder.file(fname, blob);
    assetFileMap.set(asset.id, fname);
  }

  const orderedBones = sortBonesTopologically(project.bones);
  const boneById = new Map(project.bones.map((b) => [b.id, b]));

  const unityData = {
    name: baseName,
    pixelsPerUnit: UNITY_PPU,
    bones: orderedBones.map((b) => ({
      id: b.id,
      name: b.name,
      parentId: b.parentId || '',
      x: Number((b.x / UNITY_PPU).toFixed(4)),
      y: Number((-b.y / UNITY_PPU).toFixed(4)),
      rotation: Number((-b.rotation).toFixed(3)),
      scaleX: Number(b.scaleX.toFixed(4)),
      scaleY: Number(b.scaleY.toFixed(4)),
    })),
    slots: [...project.slots]
      .sort((a, b) => a.drawOrder - b.drawOrder)
      .map((s) => ({
        name: s.name,
        boneId: s.boneId,
        spriteFile: s.assetId ? assetFileMap.get(s.assetId) || '' : '',
        x: Number((s.x / UNITY_PPU).toFixed(4)),
        y: Number((-s.y / UNITY_PPU).toFixed(4)),
        rotation: Number((-s.rotation).toFixed(3)),
        scaleX: Number(s.scaleX.toFixed(4)),
        scaleY: Number(s.scaleY.toFixed(4)),
        opacity: Number(s.opacity.toFixed(3)),
        visible: s.visible,
        sortingOrder: s.drawOrder,
      })),
    animations: project.animations.map((anim) => ({
      name: sanitizeFilename(anim.name),
      duration: Number(anim.duration.toFixed(4)),
      fps: anim.fps || 30,
      loop: anim.loop,
      boneTracks: Object.entries(anim.timelines)
        .filter(([boneId]) => boneById.has(boneId))
        .map(([boneId, tl]) => {
          const bone = boneById.get(boneId)!;
          return {
            boneId,
            translate: tl.translate.map((k) => ({
              time: Number(k.time.toFixed(4)),
              x: Number(((bone.x + k.x) / UNITY_PPU).toFixed(4)),
              y: Number((-(bone.y + k.y) / UNITY_PPU).toFixed(4)),
              curve: k.curve || 'linear',
            })),
            rotate: tl.rotate.map((k) => ({
              time: Number(k.time.toFixed(4)),
              angle: Number((-(bone.rotation + k.angle)).toFixed(3)),
              curve: k.curve || 'linear',
            })),
            scale: tl.scale.map((k) => ({
              time: Number(k.time.toFixed(4)),
              x: Number((bone.scaleX * k.x).toFixed(4)),
              y: Number((bone.scaleY * k.y).toFixed(4)),
              curve: k.curve || 'linear',
            })),
          };
        }),
    })),
  };

  zip.file(`${baseName}_rig.json`, JSON.stringify(unityData, null, 2));

  const importerCs = `using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace WebSpineImporter
{
    [Serializable] public class RigData { public string name; public float pixelsPerUnit; public BoneData[] bones; public SlotData[] slots; public AnimData[] animations; }
    [Serializable] public class BoneData { public string id; public string name; public string parentId; public float x; public float y; public float rotation; public float scaleX; public float scaleY; }
    [Serializable] public class SlotData { public string name; public string boneId; public string spriteFile; public float x; public float y; public float rotation; public float scaleX; public float scaleY; public float opacity; public bool visible; public int sortingOrder; }
    [Serializable] public class AnimData { public string name; public float duration; public float fps; public bool loop; public BoneTrackData[] boneTracks; }
    [Serializable] public class BoneTrackData { public string boneId; public Vec2Key[] translate; public FloatKey[] rotate; public Vec2Key[] scale; }
    [Serializable] public class Vec2Key { public float time; public float x; public float y; public string curve; }
    [Serializable] public class FloatKey { public float time; public float angle; public string curve; }

    public static class WebSpineRigImporter
    {
        [MenuItem("Tools/WebSpine/Import Rig JSON...")]
        public static void ImportRig()
        {
            string jsonPath = EditorUtility.OpenFilePanel("Select *_rig.json", Application.dataPath, "json");
            if (string.IsNullOrEmpty(jsonPath)) return;

            string folder = Path.GetDirectoryName(jsonPath);
            string assetFolder = "Assets" + folder.Substring(Application.dataPath.Length).Replace("\\\\", "/");
            RigData rig = JsonUtility.FromJson<RigData>(File.ReadAllText(jsonPath));

            // Configure sprites
            string spritesDir = assetFolder + "/Sprites";
            if (AssetDatabase.IsValidFolder(spritesDir))
            {
                foreach (string guid in AssetDatabase.FindAssets("t:Texture2D", new[] { spritesDir }))
                {
                    string texPath = AssetDatabase.GUIDToAssetPath(guid);
                    var imp = AssetImporter.GetAtPath(texPath) as TextureImporter;
                    if (imp != null && imp.textureType != TextureImporterType.Sprite)
                    {
                        imp.textureType = TextureImporterType.Sprite;
                        imp.spritePixelsPerUnit = rig.pixelsPerUnit > 0 ? rig.pixelsPerUnit : 100f;
                        imp.SaveAndReimport();
                    }
                }
            }

            GameObject root = new GameObject(rig.name);
            var boneMap = new Dictionary<string, Transform>();
            var bonePaths = new Dictionary<string, string>();

            foreach (var b in rig.bones)
            {
                GameObject go = new GameObject(b.name);
                Transform parent = (!string.IsNullOrEmpty(b.parentId) && boneMap.ContainsKey(b.parentId)) ? boneMap[b.parentId] : root.transform;
                go.transform.SetParent(parent, false);
                go.transform.localPosition = new Vector3(b.x, b.y, 0f);
                go.transform.localRotation = Quaternion.Euler(0f, 0f, b.rotation);
                go.transform.localScale = new Vector3(b.scaleX, b.scaleY, 1f);
                boneMap[b.id] = go.transform;
                bonePaths[b.id] = AnimationUtility.CalculateTransformPath(go.transform, root.transform);
            }

            foreach (var s in rig.slots)
            {
                GameObject go = new GameObject("slot_" + s.name);
                Transform parent = boneMap.ContainsKey(s.boneId) ? boneMap[s.boneId] : root.transform;
                go.transform.SetParent(parent, false);
                go.transform.localPosition = new Vector3(s.x, s.y, 0f);
                go.transform.localRotation = Quaternion.Euler(0f, 0f, s.rotation);
                go.transform.localScale = new Vector3(s.scaleX, s.scaleY, 1f);
                go.SetActive(s.visible);

                var sr = go.AddComponent<SpriteRenderer>();
                sr.sortingOrder = s.sortingOrder;
                sr.color = new Color(1f, 1f, 1f, s.opacity);
                if (!string.IsNullOrEmpty(s.spriteFile))
                {
                    sr.sprite = AssetDatabase.LoadAssetAtPath<Sprite>(spritesDir + "/" + s.spriteFile);
                }
            }

            string animOutDir = assetFolder + "/Animations";
            if (!AssetDatabase.IsValidFolder(animOutDir))
                AssetDatabase.CreateFolder(assetFolder, "Animations");

            var controller = AnimatorController.CreateAnimatorControllerAtPath(animOutDir + "/" + rig.name + ".controller");
            var rootStateMachine = controller.layers[0].stateMachine;

            foreach (var anim in rig.animations)
            {
                AnimationClip clip = new AnimationClip { frameRate = anim.fps > 0 ? anim.fps : 30f };
                var settings = AnimationUtility.GetAnimationClipSettings(clip);
                settings.loopTime = anim.loop;
                AnimationUtility.SetAnimationClipSettings(clip, settings);

                foreach (var bt in anim.boneTracks)
                {
                    if (!bonePaths.ContainsKey(bt.boneId)) continue;
                    string path = bonePaths[bt.boneId];

                    if (bt.translate != null && bt.translate.Length > 0)
                    {
                        var cx = new AnimationCurve();
                        var cy = new AnimationCurve();
                        foreach (var k in bt.translate) { cx.AddKey(k.time, k.x); cy.AddKey(k.time, k.y); }
                        clip.SetCurve(path, typeof(Transform), "localPosition.x", cx);
                        clip.SetCurve(path, typeof(Transform), "localPosition.y", cy);
                    }
                    if (bt.rotate != null && bt.rotate.Length > 0)
                    {
                        var cz = new AnimationCurve();
                        foreach (var k in bt.rotate) { cz.AddKey(k.time, k.angle); }
                        clip.SetCurve(path, typeof(Transform), "localEulerAnglesRaw.z", cz);
                    }
                    if (bt.scale != null && bt.scale.Length > 0)
                    {
                        var sx = new AnimationCurve();
                        var sy = new AnimationCurve();
                        foreach (var k in bt.scale) { sx.AddKey(k.time, k.x); sy.AddKey(k.time, k.y); }
                        clip.SetCurve(path, typeof(Transform), "localScale.x", sx);
                        clip.SetCurve(path, typeof(Transform), "localScale.y", sy);
                    }
                }

                string clipPath = animOutDir + "/" + rig.name + "_" + anim.name + ".anim";
                AssetDatabase.CreateAsset(clip, clipPath);
                var state = rootStateMachine.AddState(anim.name);
                state.motion = clip;
            }

            var animator = root.AddComponent<Animator>();
            animator.runtimeAnimatorController = controller;
            PrefabUtility.SaveAsPrefabAssetAndConnect(root, assetFolder + "/" + rig.name + ".prefab", InteractionMode.AutomatedAction);
            AssetDatabase.SaveAssets();
            Debug.Log("[WebSpine] Imported rig & animations for: " + rig.name);
        }
    }
}
`;

  editorFolder.file('WebSpineRigImporter.cs', importerCs);
  zip.file(
    'README_UNITY.txt',
    [
      `ImcRaZy Spine Editor -> Unity Native Export`,
      `===========================================`,
      `1. Copy this entire folder into your Unity project's Assets/ directory.`,
      `2. In Unity, open menu: Tools -> WebSpine -> Import Rig JSON...`,
      `3. Select '${baseName}_rig.json'.`,
      `4. Unity will automatically create:`,
      `   - Sprite assets (PPU = ${UNITY_PPU})`,
      `   - Native .anim AnimationClips & AnimatorController`,
      `   - A ready-to-use '${baseName}.prefab' in your scene!`,
      ``,
      `Tip: If you use the official 'spine-unity' runtime, use "Export -> Spine JSON + Atlas" instead.`,
    ].join('\n')
  );

  return zip.generateAsync({ type: 'blob' });
}
