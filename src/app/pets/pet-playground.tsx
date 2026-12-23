"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AlertCircle, ArrowUp, Check, ChevronRight, Download, Footprints, HeartCrack, ImagePlus, Keyboard, LoaderCircle, MousePointer2, PackageOpen, Pause, PawPrint, Play, RotateCcw, Shield, Swords, Upload, X } from "lucide-react";
import { DEFAULT_PET_SETTINGS, type PetSettings } from "@/lib/pet-motion";
import { PET_ACTION_LABELS, PET_PACK_LIMIT, type PetManifest } from "@/lib/pet-actions";
import { loadProfile, preparePetImage, readSettings, saveProfile, type PetProfile, type BuiltinPet } from "./pet-storage";
import { builtinPackPath, loadBuiltinPack, loadPetArchive, type LoadedPetPack } from "./pet-pack-loader";
import type { PetController, PetTelemetry } from "./pet-scene";

const SAMPLE = "/pets/cloud-kitten.png";
const BASTON_PREVIEW = "/pets/baston/portrait.png";
const BASTON_NAME = "Baston Labatte";
const STATE_LABELS = { idle: "呼吸待机", running: "跑动中", jumping: "弹跳中", paused: "已暂停", dragging: "拖动中", attacking: "攻击中", combat: "战斗准备", hurt: "受击" };
type PetEvent = { id: number; action: string; time: string };

export default function PetPlayground() {
  const host = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), packInput = useRef<HTMLInputElement>(null);
  const controller = useRef<PetController | undefined>(undefined);
  const profile = useRef<PetProfile>({ name: "云朵", settings: DEFAULT_PET_SETTINGS });
  const currentUrl = useRef<string | undefined>(undefined);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(false), eventId = useRef(0);
  const [settings, setSettings] = useState<PetSettings>(DEFAULT_PET_SETTINGS);
  const [name, setName] = useState("云朵"), [preview, setPreview] = useState(SAMPLE);
  const [customImage, setCustomImage] = useState(false);
  const [manifest, setManifest] = useState<PetManifest | undefined>(undefined);
  const [character, setCharacter] = useState<"kitten" | BuiltinPet | "custom">("kitten");
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [paused, setPaused] = useState(false);
  const [error, setError] = useState(""), [saveState, setSaveState] = useState("本地存储"), [dragOver, setDragOver] = useState(false);
  const [telemetry, setTelemetry] = useState<PetTelemetry>({ state: "idle", action: "idle", combat: false, frame: 0, frames: 1, x: 0, y: 0, fps: 0 });
  const [events, setEvents] = useState<PetEvent[]>([]), [interactions, setInteractions] = useState(0);
  const [attempt, setAttempt] = useState(0);

  const addEvent = useCallback((action: string) => {
    if (!mounted.current) return;
    const entry = { id: ++eventId.current, action, time: new Date().toLocaleTimeString("zh-CN", { hour12: false }) };
    setEvents(previous => [entry, ...previous].slice(0, 6));
    setInteractions(previous => previous + 1);
  }, []);
  const persist = useCallback((value: PetProfile) => {
    const snapshot = { ...value, settings: { ...value.settings } };
    setSaveState("保存中");
    writeQueue.current = writeQueue.current.catch(() => {}).then(async () => {
      try {
        await saveProfile(snapshot);
        if (mounted.current) setSaveState("已保存到本机");
      } catch {
        if (mounted.current) { setSaveState("未能保存"); setError("浏览器本地存储不可用，当前仍可体验；刷新后可能需要重新上传。"); }
      }
    });
  }, []);

  useEffect(() => {
    mounted.current = true;
    const abort = new AbortController();
    async function start() {
      try {
        const [{ createPetScene }, saved] = await Promise.all([
          import("./pet-scene"),
          loadProfile().catch(() => { if (!abort.signal.aborted) setSaveState("存储不可用"); return undefined; }),
        ]);
        if (abort.signal.aborted || !host.current) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const value = saved && typeof saved.name === "string"
          ? { ...saved, settings: readSettings(saved.settings) }
          : { name: "云朵", settings: { ...DEFAULT_PET_SETTINGS, breathing: !reduced } };
        profile.current = value;
        setSettings(value.settings);
        const scene = await createPetScene(host.current, value.settings, abort.signal, { status: setTelemetry, event: addEvent });
        if (!scene) return;
        controller.current = scene;
        let source = SAMPLE, loaded: LoadedPetPack | undefined;
        if (value.blob instanceof Blob) { source = URL.createObjectURL(value.blob); currentUrl.current = source; }
        try {
          if (value.builtin === "baston" && !value.pack) {
            await scene.setBaston(); source = BASTON_PREVIEW; value.name = BASTON_NAME;
          } else if (value.pack instanceof Blob || value.builtin === "afk-hero") {
            loaded = value.pack instanceof Blob ? await loadPetArchive(value.pack) : await loadBuiltinPack(value.builtin!, abort.signal);
            if (abort.signal.aborted) { loaded.dispose(); return; }
            scene.setPack(loaded);
            source = loaded.images[loaded.manifest.animations.idle.frames[0]].src;
            value.name = loaded.manifest.name;
          } else await scene.setImage(source);
        }
        catch (e) {
          if (abort.signal.aborted) return;
          if (source === SAMPLE && !value.pack && !value.builtin) throw e;
          loaded?.dispose(); loaded = undefined;
          if (currentUrl.current) URL.revokeObjectURL(currentUrl.current); currentUrl.current = undefined;
          await scene.setImage(SAMPLE);
          value.blob = undefined; value.pack = undefined; value.builtin = undefined; value.name = "云朵"; source = SAMPLE;
          if (!abort.signal.aborted) setError("保存的角色无法读取，已载入示例角色。");
        }
        if (abort.signal.aborted) return;
        setName(value.name); setPreview(source); setCustomImage(!!value.blob);
        setManifest(loaded?.manifest); setCharacter(value.builtin ?? (value.pack || value.blob ? "custom" : "kitten"));
        setPaused(false); setReady(true);
      } catch (e) {
        if (!abort.signal.aborted) {
          controller.current?.destroy(); controller.current = undefined;
          setError("画布启动失败：" + (e instanceof Error ? e.message : "请检查浏览器 WebGL 支持"));
        }
      }
    }
    void start();
    return () => {
      mounted.current = false;
      abort.abort(); controller.current = undefined;
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
      currentUrl.current = undefined;
    };
  }, [addEvent, attempt]);

  function configure<K extends keyof PetSettings>(key: K, value: PetSettings[K]) {
    const next = { ...settings, [key]: value };
    setSettings(next); controller.current?.configure(next);
    profile.current = { ...profile.current, settings: next };
    persist(profile.current);
  }
  async function upload(file: File) {
    if (!ready || busy || !controller.current) return;
    setBusy(true); setError("");
    let source: string | undefined;
    try {
      if (/\.zip$/i.test(file.name) || ["application/zip", "application/x-zip-compressed"].includes(file.type)) {
        if (!file.size || file.size > PET_PACK_LIMIT) throw new Error("动作包 ZIP 不能为空且不能超过 25 MB");
        const loaded = await loadPetArchive(file);
        if (!mounted.current || !controller.current) { loaded.dispose(); return; }
        controller.current.setPack(loaded);
        if (currentUrl.current) URL.revokeObjectURL(currentUrl.current); currentUrl.current = undefined;
        profile.current = { name: loaded.manifest.name, pack: file, settings: { ...profile.current.settings } };
        setManifest(loaded.manifest); setCharacter("custom"); setCustomImage(false);
        setName(loaded.manifest.name); setPreview(loaded.images[loaded.manifest.animations.idle.frames[0]].src);
        persist(profile.current); addEvent("导入动作包"); return;
      }
      const blob = await preparePetImage(file);
      if (!mounted.current || !controller.current) return;
      source = URL.createObjectURL(blob);
      await controller.current.setImage(source);
      if (!mounted.current) { URL.revokeObjectURL(source); return; }
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
      currentUrl.current = source;
      const nextName = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "我的桌宠";
      profile.current = { name: nextName, blob, settings: { ...profile.current.settings } };
      setName(nextName); setPreview(source); setCustomImage(true);
      setManifest(undefined); setCharacter("custom");
      persist(profile.current); addEvent("更换角色");
    } catch (e) {
      if (source) URL.revokeObjectURL(source);
      if (mounted.current) setError(e instanceof Error ? e.message : "图片导入失败");
    } finally { if (mounted.current) setBusy(false); }
  }
  async function sample() {
    if (!controller.current || busy) return;
    setBusy(true); setError("");
    try {
      await controller.current.setImage(SAMPLE);
      if (!mounted.current) return;
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
      currentUrl.current = undefined;
      profile.current = { name: "云朵", settings: { ...settings } };
      setName("云朵"); setPreview(SAMPLE); setCustomImage(false); persist(profile.current); addEvent("恢复示例");
      setManifest(undefined); setCharacter("kitten");
    } catch { if (mounted.current) setError("示例图片载入失败"); }
    finally { if (mounted.current) setBusy(false); }
  }
  async function chooseBuiltin(id: BuiltinPet) {
    if (!controller.current || busy) return;
    setBusy(true); setError("");
    try {
      let loaded: LoadedPetPack | undefined;
      if (id === "baston") {
        await controller.current.setBaston();
        if (!mounted.current) return;
      } else {
        loaded = await loadBuiltinPack(id);
        if (!mounted.current || !controller.current) { loaded.dispose(); return; }
        controller.current.setPack(loaded);
      }
      const displayName = loaded?.manifest.name ?? BASTON_NAME;
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current); currentUrl.current = undefined;
      profile.current = { name: displayName, builtin: id, settings: { ...profile.current.settings } };
      setName(displayName); setPreview(loaded ? loaded.images[loaded.manifest.animations.idle.frames[0]].src : BASTON_PREVIEW);
      setManifest(loaded?.manifest); setCharacter(id); setCustomImage(false);
      persist(profile.current); addEvent("切换至" + displayName);
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : "角色加载失败"); }
    finally { if (mounted.current) setBusy(false); }
  }
  const modelActive = character === "baston";
  const attackLabel = character === "baston" ? "攻击／挥棒" : character === "afk-hero" ? PET_ACTION_LABELS.attack : "攻击";
  const disabled = !ready || busy;
  const stateLabel = !ready ? "正在加载" : paused ? "已暂停" : telemetry.state === "idle" && !settings.breathing ? "待机" : STATE_LABELS[telemetry.state];

  return <>
    <div className="pet-heading">
      <div><div className="eyebrow">WORKSPACE / COMPANION</div><h1>2D 桌宠 <span>Playground</span></h1></div>
      <div className="pet-heading-actions"><button className="button secondary" disabled={disabled} onClick={() => packInput.current?.click()}><PackageOpen size={15} />导入动作包</button><button className="button pet-primary" disabled={disabled} onClick={() => input.current?.click()}><Upload size={15} />上传角色</button></div>
      <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="上传角色图片" onChange={event => {
        const file = event.target.files?.[0]; event.target.value = "";
        if (file) void upload(file);
      }} />
      <input ref={packInput} type="file" hidden accept=".zip,application/zip" aria-label="导入动作包文件" onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file); }} />
    </div>
    {error && <div className="pet-error" role="alert"><AlertCircle size={16} /><span>{error}</span>{!ready && <button className="button secondary" onClick={() => { setError(""); setAttempt(v => v + 1); }}>重试</button>}<button className="icon-button" title="关闭提示" aria-label="关闭提示" onClick={() => setError("")}><X size={15} /></button></div>}
    <div className="pet-layout">
      <section className="pet-scene-section" aria-label="桌宠场地">
        <div className="pet-scene-toolbar">
          <div className="pet-scene-name"><PawPrint size={15} /><strong title={name}>{name}</strong><span className={paused ? "pet-indicator muted" : "pet-indicator"} />{stateLabel}</div>
          <div className="pet-tools">
            <button className="icon-button" title="弹跳" aria-label="弹跳" disabled={disabled || paused} onClick={() => controller.current?.jump()}><ArrowUp size={17} /></button>
            <button className="icon-button" title="跑动" aria-label="跑动" disabled={disabled || paused} onClick={() => controller.current?.run()}><Footprints size={17} /></button>
            <span className="pet-tool-divider" />
            <button className="icon-button" title={paused ? "继续" : "暂停"} aria-label={paused ? "继续" : "暂停"} disabled={disabled} onClick={() => { controller.current?.pause(!paused); setPaused(!paused); }}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
            <button className="icon-button" title="回到中央" aria-label="回到中央" disabled={disabled} onClick={() => { controller.current?.reset(); addEvent("回到中央"); }}><RotateCcw size={16} /></button>
          </div>
        </div>
        <div className={"pet-stage-wrap" + (dragOver ? " dragging-file" : "")} onDragOver={event => { event.preventDefault(); if (!disabled) setDragOver(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragOver(false); }} onDrop={event => { event.preventDefault(); setDragOver(false); const file = event.dataTransfer.files[0]; if (file) void upload(file); }}>
          <div className="pet-stage" ref={host} tabIndex={0} role="application" aria-label="桌宠互动场地" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Space Escape" />
          <div className="pet-stage-label" aria-hidden="true"><span />LOCAL COMPANION</div>
          {(!ready || busy) && <div className="pet-stage-overlay" role="status"><LoaderCircle className="spin" size={22} />{busy ? "正在加载角色" : "正在唤醒桌宠"}</div>}
          {dragOver && <div className="pet-drop-overlay"><ImagePlus size={32} /></div>}
          <div className="pet-stage-coordinate" aria-hidden="true">X {telemetry.x.toString().padStart(3, "0")}<span>Y {telemetry.y.toString().padStart(3, "0")}</span></div>
        </div>
        <div className="pet-scene-footer"><span><span className="pet-indicator" />{ready ? (modelActive ? "Three.js 骨骼模型" : "PixiJS 已连接") : "PixiJS 连接中"}</span><span>{telemetry.fps} FPS <i />{interactions} 次互动</span></div>
        <section className="pet-events" aria-label="互动记录"><div className="pet-section-heading"><h2>互动记录</h2><span>本次会话</span></div>{events.length ? <ol>{events.map(event => <li key={event.id}><span>{event.action}</span><time>{event.time}</time></li>)}</ol> : <div className="pet-no-events"><MousePointer2 size={16} /><span>暂无互动</span></div>}</section>
      </section>
      <aside className="pet-settings" aria-label="桌宠设置">
        <section className="pet-character"><div className="pet-section-heading"><h2>当前角色</h2><span>01</span></div>
          <div className="pet-character-switch" role="radiogroup" aria-label="内置角色"><button type="button" role="radio" aria-checked={character === "kitten"} disabled={disabled} onClick={() => void sample()}><PawPrint size={14} />云朵</button><button type="button" role="radio" aria-checked={character === "afk-hero"} disabled={disabled} onClick={() => void chooseBuiltin("afk-hero")}><Swords size={14} />AFK 少侠</button><button type="button" role="radio" aria-checked={character === "baston"} disabled={disabled} onClick={() => void chooseBuiltin("baston")}>Baston</button></div>
          <div className="pet-profile"><div className="pet-thumbnail"><Image src={preview} width={78} height={78} unoptimized alt="当前角色预览" /></div><div><strong title={name}>{name}</strong><span>{modelActive ? "2.5D 骨骼模型" : manifest ? "序列帧角色" : customImage ? "自定义角色" : "示例角色"}</span></div></div>
          <div className="pet-image-actions"><button className="button secondary" disabled={disabled} onClick={() => input.current?.click()}><ImagePlus size={14} />更换图片</button><button className="pet-text-button" disabled={disabled || character === "kitten"} onClick={() => void sample()}>恢复示例<ChevronRight size={13} /></button></div>
          <div className="pet-format">PNG / JPG / WEBP<span>≤ 10 MB</span></div>
        </section>
        {(modelActive || manifest) && <section className="pet-actions-section"><div className="pet-section-heading"><h2>人物动作</h2><span>{modelActive ? "实时骨骼" : `${telemetry.frame + 1} / ${telemetry.frames}`}</span></div>
          <div className="pet-action-list">
            <button disabled={disabled || paused} className={telemetry.action === "idle" ? "active" : ""} onClick={() => controller.current?.idle()}><Pause size={14} /><span>{PET_ACTION_LABELS.idle}</span><small>{manifest ? `${manifest.animations.idle.frames.length} 帧` : "循环"}</small></button>
            <button disabled={disabled || paused} className={telemetry.action === "move" ? "active" : ""} onClick={() => controller.current?.run()}><Footprints size={14} /><span>{PET_ACTION_LABELS.move}</span><small>{manifest ? `${manifest.animations.move.frames.length} 帧` : "起跑 · 跑动 · 停步"}</small></button>
            <button disabled={disabled || paused} className={telemetry.action === "attack" ? "active" : ""} title={attackLabel + "（J）"} onClick={() => controller.current?.attack()}><Swords size={14} /><span>{attackLabel}</span><small>{manifest ? `${manifest.animations.attack.frames.length} 帧` : "单次"}</small></button>
            <button disabled={disabled || paused} className={telemetry.combat ? "active" : ""} title="战斗准备姿态（C）" aria-pressed={telemetry.combat} onClick={() => controller.current?.combat(!telemetry.combat)}><Shield size={14} /><span>{PET_ACTION_LABELS.combat}</span><small>{manifest ? `${manifest.animations.combat.frames.length} 帧` : "保持"}</small></button>
            <button disabled={disabled || paused} className={telemetry.action === "hurt" ? "active" : ""} title="受击反馈（H）" onClick={() => controller.current?.hurt()}><HeartCrack size={14} /><span>{PET_ACTION_LABELS.hurt}</span><small>{modelActive ? "单次" : manifest?.animations.hurt ? `${manifest.animations.hurt.frames.length} 帧` : "闪红"}</small></button>
          </div>
          {(character === "afk-hero" || character === "baston") && <a className="pet-text-button pet-download" href={builtinPackPath(character)} download><Download size={13} />{modelActive ? "下载序列帧动作包" : "下载动作包"}</a>}
          {character === "baston" && <a className="pet-text-button" href="/pets/baston/NOTICE.txt" target="_blank" rel="noreferrer">Panthavma · CC BY-NC-SA 4.0</a>}
        </section>}
        <section><div className="pet-section-heading"><h2>外观与动作</h2></div>
          <div className="pet-range"><div><label htmlFor="pet-size">角色大小</label><output htmlFor="pet-size">{settings.size} px</output></div><input id="pet-size" type="range" min="100" max="260" step="5" value={settings.size} disabled={disabled} onChange={event => configure("size", Number(event.target.value))} /></div>
          <div className="pet-range"><div><label htmlFor="pet-speed">跑动速度</label><output htmlFor="pet-speed">{settings.speed} px/s</output></div><input id="pet-speed" type="range" min="80" max="500" step="10" value={settings.speed} disabled={disabled} onChange={event => configure("speed", Number(event.target.value))} /></div>
          <label className="pet-toggle"><span>呼吸动画</span><input type="checkbox" checked={settings.breathing} disabled={disabled} onChange={event => configure("breathing", event.target.checked)} /></label>
        </section>
        <section><div className="pet-section-heading"><h2>交互</h2><Keyboard size={14} /></div>
          <label className="pet-toggle"><span>页面键盘响应</span><input type="checkbox" checked={settings.keyboard} disabled={disabled} onChange={event => configure("keyboard", event.target.checked)} /></label>
          <label className="pet-toggle"><span>跟随鼠标</span><input type="checkbox" checked={settings.follow} disabled={disabled} onChange={event => configure("follow", event.target.checked)} /></label>
        </section>
        <div className="pet-save-state" role="status">{saveState === "保存中" ? <LoaderCircle size={13} className="spin" /> : <Check size={13} />}{saveState}</div>
      </aside>
    </div>
  </>;
}
