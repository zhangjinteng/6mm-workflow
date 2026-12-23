"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { Box, ExternalLink, Search, UserRound } from "lucide-react";
import type { AnimationMixer, Object3D } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { packs, title, type Files } from "./catalog";
import { ActionButtons } from "../asset-actions/buttons";

const ModelView = dynamic(() => import("../godot-assets/model-view"), { ssr: false });
type Folder = keyof Files;
type Item = { folder: Folder; file: string };
type Playback = { url: string; names: string[]; current: string };
const sectionNames: Record<Folder, string> = { characters: "角色造型", equipment: "配套装备", dungeon: "地牢组件" };

export default function Gallery({ files }: { files: Files }) {
  const [item, setItem] = useState<Item>({ folder: "characters", file: "Mage.glb" });
  const [query, setQuery] = useState("");
  const [playback, setPlayback] = useState<Playback | null>(null);
  const play = useRef<(name: string) => void>(() => {});
  const backpack = useRef<Object3D | null>(null);
  const [bagVisible, setBagVisible] = useState(true);
  const isSchoolgirl = item.folder === "characters" && item.file === "Schoolgirl.glb";
  const [showMotion, setShowMotion] = useState(false);
  const portrait = isSchoolgirl && !showMotion;
  const isMage2 = item.folder === "characters" && item.file === "Mage2.glb";
  const localDownload = portrait || isMage2;
  const animatedCharacter = item.folder === "characters" && !portrait;
  const isDungeon = item.folder === "dungeon";
  const pack = isDungeon ? packs.dungeon : packs.characters;
  const url = portrait ? "/kaykit/portraits/dad9d5250b709d9a800aec0e92794b32.glb" : "/kaykit/" + item.folder + "/" + encodeURIComponent(item.file);
  const upstream = pack.repo + "/blob/" + pack.revision + "/" + pack.folder +
    (item.folder === "characters" ? "/Characters/gltf/" : "/Assets/gltf/") + encodeURIComponent(isSchoolgirl ? "Mage.glb" : item.file);
  const folders: Folder[] = isDungeon ? ["dungeon"] : ["characters", "equipment"];
  const search = query.trim().toLowerCase().replaceAll("_", " ");
  const sections = folders.map(folder => ({
    folder,
    entries: files[folder].filter(file =>
      title(file).toLowerCase().includes(search) || file.toLowerCase().replaceAll("_", " ").includes(search)),
  }));

  const initialize = useCallback((asset: GLTF, mixer: AnimationMixer) => {
    // Each hand socket contains several alternate weapons in the original character file.
    asset.scene.traverse(node => { if (node.name.startsWith("handslot")) node.visible = false; });
    backpack.current = asset.scene.getObjectByName("SchoolBackpack") ?? null;
    const names = asset.animations.map(clip => clip.name);
    play.current = name => {
      const clip = asset.animations.find(entry => entry.name === name);
      if (!clip) return;
      if (backpack.current) {
        const visible = !name.startsWith("Sit_Chair") && !name.startsWith("Lie_");
        backpack.current.visible = visible;
        setBagVisible(visible);
      }
      mixer.stopAllAction();
      mixer.clipAction(clip).reset().play();
    };
    const current = names.includes("Idle") ? "Idle" : names[0];
    play.current(current);
    setPlayback({ url, names, current });
  }, [url]);

  function select(next: Item) {
    if (next.file === item.file && next.folder === item.folder) return;
    play.current = () => {};
    backpack.current = null;
    setPlayback(null);
    setShowMotion(false);
    setItem(next);
  }

  return <section className="kk-gallery" aria-label="模型预览">
    <div className="kk-tabs">
      <button aria-pressed={!isDungeon} onClick={() => { if (isDungeon) { setQuery(""); select({ folder: "characters", file: "Mage.glb" }); } }}><UserRound size={16}/>角色</button>
      <button aria-pressed={isDungeon} onClick={() => { if (!isDungeon) { setQuery(""); select({ folder: "dungeon", file: "chest.glb" }); } }}><Box size={16}/>场景</button>
    </div>
    <div className="kk-columns">
      <article className="kk-preview">
        <header><h2>{title(item.file)}</h2><a href={localDownload ? url : upstream} download={localDownload || undefined} target="_blank" rel="noreferrer">{isMage2 ? "下载动作 GLB" : portrait ? "下载造型 GLB" : isSchoolgirl ? "骨架来源 · KayKit Mage" : "GitHub 源文件"} <ExternalLink size={14}/></a></header>
        <div className={portrait ? "kk-stage kk-portrait" : "kk-stage"}><ModelView url={url} studioPortrait={portrait} initializeAnimation={animatedCharacter ? initialize : undefined} /></div>
        <div className="kk-controls">
          {isSchoolgirl && <button className="kk-pose-switch" onClick={() => {
            setPlayback(null);
            setShowMotion(!showMotion);
          }}>{portrait ? "查看原动作版" : "返回自然站姿"}</button>}
          {animatedCharacter && playback?.url===url && <ActionButtons clips={playback.names}
            current={playback.names.indexOf(playback.current)} onPlay={i=>{
              const current = playback.names[i];
              play.current(current);
              setPlayback({ ...playback, current });
            }}/>}
          {isSchoolgirl && !portrait && <label><input type="checkbox" checked={bagVisible} disabled={playback?.url !== url}
            onChange={event => {
              if (backpack.current) backpack.current.visible = event.target.checked;
              setBagVisible(event.target.checked);
            }}/>显示书包</label>}
          <span>拖动旋转 · 滚轮或双指缩放</span>
        </div>
      </article>
      <aside className="kk-picker" aria-label="模型目录">
        <label className="kk-search"><Search size={16}/><input type="search" aria-label="搜索当前分类" placeholder="搜索当前分类" value={query} onChange={e => setQuery(e.target.value)}/></label>
        <div className="kk-list">{sections.map(({ folder, entries }) => entries.length > 0 && <div key={folder}>
          <h3>{sectionNames[folder]} <small>{entries.length}</small></h3>
          {entries.map(file => <button key={file} aria-pressed={item.file === file && item.folder === folder} onClick={() => select({ folder, file })}>
            {folder === "characters" ? <UserRound size={14}/> : <Box size={14}/>} {title(file)}
          </button>)}
        </div>)}
        {sections.every(section => !section.entries.length) && <p>没有匹配的模型</p>}</div>
      </aside>
    </div>
  </section>;
}
