import { AnimatedSprite, Application, Graphics, Point, Texture } from "pixi.js";
import { createPetMotion, fitPet, jumpPet, movePet, posePet, resizePet, stepPet, type PetSettings, type PetState } from "@/lib/pet-motion";
import { createPetActions, hurtPet, resolvePetAction, startPetAttack, stepPetActions, type PetAction } from "@/lib/pet-actions";
import { decodeImage } from "./pet-storage";
import type { LoadedPetPack } from "./pet-pack-loader";

import type { BastonModel } from "./baston-model";

export type PetTelemetry = { state: PetState | "paused" | "dragging" | "attacking" | "combat" | "hurt"; action: PetAction; combat: boolean; frame: number; frames: number; x: number; y: number; fps: number };
export type PetController = {
  setImage(source: string): Promise<void>;
  setBaston(): Promise<void>;
  setPack(pack: LoadedPetPack): void;
  configure(settings: PetSettings): void;
  pause(value: boolean): void;
  jump(): void;
  run(): void;
  attack(): void;
  hurt(): void;
  combat(value: boolean): void;
  idle(): void;
  reset(): void;
  destroy(): void;
};

export async function createPetScene(host: HTMLDivElement, initial: PetSettings, signal: AbortSignal, callbacks: {
  status(value: PetTelemetry): void;
  event(value: string): void;
}): Promise<PetController | undefined> {
  const app = new Application();
  try {
    await app.init({ width: host.clientWidth, height: host.clientHeight, backgroundAlpha: 0, antialias: true, resolution: Math.min(devicePixelRatio || 1, 2), autoDensity: true, preference: "webgl" });
  } catch (error) {
    try { app.destroy(true); } catch { /* Initialization may fail before the renderer exists. */ }
    throw error;
  }
  if (signal.aborted) { app.destroy(true); return; }
  app.ticker.maxFPS = 60;
  app.ticker.minFPS = 20;
  host.appendChild(app.canvas);
  app.canvas.setAttribute("aria-hidden", "true");
  let settings = { ...initial }, paused = false, destroyed = false, generation = 0;
  let textures: Texture[] = [], pack: LoadedPetPack | undefined;
  let model: BastonModel | undefined;
  let clips: Partial<Record<PetAction, Texture[]>> = {}, currentClip: PetAction | undefined;
  let actions = createPetActions();
  let imageWidth = 1, imageHeight = 1, nextTelemetry = 0, lastKeyReaction = 0;
  let reportedState = "", reportedAction = "", reportedFrame = -1;
  const sprite = new AnimatedSprite([Texture.EMPTY], false);
  sprite.anchor.set(0.5, 1);
  sprite.visible = false;
  const shadow = new Graphics().ellipse(0, 0, 45, 9).fill({ color: 0x080b0c, alpha: 0.3 });
  const marker = new Graphics().circle(0, 0, 9).stroke({ color: 0xa6dfb0, width: 1.5 }).circle(0, 0, 2).fill(0xa6dfb0);
  marker.visible = false;
  app.stage.addChild(marker, shadow, sprite);
  const motion = createPetMotion(host.clientWidth, host.clientHeight, initial.size);
  const keys = new Set<string>();
  let press: { id: number; x: number; y: number; offsetX: number; offsetY: number; pet: boolean; dragged: boolean } | undefined;
  const movementCodes = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "KeyS"]);

  function resize() {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    app.renderer.resize(width, height);
    const fit = fitPet(imageWidth, imageHeight, settings.size, width, height);
    resizePet(motion, width, height, fit.width, fit.height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function point(event: PointerEvent) {
    const rect = host.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * motion.width / rect.width, y: (event.clientY - rect.top) * motion.height / rect.height };
  }
  function jump() {
    if (!paused && !actions.attack && !actions.hurt && jumpPet(motion)) callbacks.event("弹跳");
  }
  function attack() {
    const clip = pack?.manifest.animations.attack;
    const duration = model?.attackDuration ?? (clip ? clip.frames.length / clip.fps : 0);
    if (!paused && duration && motion.jumpTime < 0 && startPetAttack(actions, duration)) {
      clearInput(); motion.targetX = motion.x; motion.targetY = motion.y;
      callbacks.event("攻击");
    }
  }
  function hurt() {
    const clip = pack?.manifest.animations.hurt;
    if (!paused) { hurtPet(actions, model?.hurtDuration ?? (clip ? clip.frames.length / clip.fps : 0.32)); clearInput(); callbacks.event("受击反馈"); }
  }
  function cleanupTextures() {
    model?.dispose(); model = undefined; delete host.dataset.modelClip;
    for (const texture of textures) texture.destroy(true);
    textures = []; pack?.dispose(); pack = undefined; clips = {}; currentClip = undefined;
  }
  function release() {
    if (press && host.hasPointerCapture(press.id)) host.releasePointerCapture(press.id);
    press = undefined;
    host.style.cursor = "default";
  }
  function clearInput() {
    if (press?.dragged || keys.size) { motion.targetX = motion.x; motion.targetY = motion.y; }
    keys.clear();
    release();
  }
  function hitPet(x: number, y: number) {
    if (model) {
      const feet = motion.y - posePet(motion, false).lift;
      return Math.abs(x - motion.x) <= motion.petWidth / 2 && y >= feet - motion.petHeight && y <= feet;
    }
    return sprite.containsPoint(sprite.toLocal(new Point(x, y)));
  }
  function down(event: PointerEvent) {
    if (paused || (!model && !sprite.visible) || event.button !== 0 || !event.isPrimary || press) return;
    host.focus({ preventScroll: true });
    const p = point(event);
    const pet = hitPet(p.x, p.y);
    press = { id: event.pointerId, x: p.x, y: p.y, offsetX: p.x - motion.x, offsetY: p.y - motion.y, pet, dragged: false };
    host.setPointerCapture(event.pointerId);
    if (pet) host.style.cursor = "grab";
  }
  function move(event: PointerEvent) {
    if (paused || (!model && !sprite.visible)) return;
    const p = point(event);
    if (press?.id === event.pointerId && press.pet) {
      if (Math.hypot(p.x - press.x, p.y - press.y) > 7) press.dragged = true;
      if (press.dragged) {
        movePet(motion, p.x - press.offsetX, p.y - press.offsetY);
        motion.x = motion.targetX; motion.y = motion.targetY;
        host.style.cursor = "grabbing";
      }
    } else if (!press) {
      host.style.cursor = hitPet(p.x, p.y) ? "pointer" : "crosshair";
      if (settings.follow && event.pointerType !== "touch") movePet(motion, p.x, p.y);
    }
  }
  function up(event: PointerEvent) {
    if (!press || press.id !== event.pointerId) return;
    const p = point(event);
    if (!paused) {
      if (press.dragged) callbacks.event("拖动");
      else if (press.pet) { if (model || pack) attack(); else jump(); }
      else { movePet(motion, p.x, p.y); callbacks.event("点击跑动"); }
    }
    release();
  }
  function ignoreKey(event: KeyboardEvent) {
    return !settings.keyboard || paused || event.isComposing || event.metaKey || event.ctrlKey || event.altKey ||
      (event.target instanceof Element && !!event.target.closest("input,textarea,select,button,a,[contenteditable='true'],[role='textbox']"));
  }
  function keydown(event: KeyboardEvent) {
    if (ignoreKey(event)) return;
    if (movementCodes.has(event.code)) {
      event.preventDefault();
      if (!keys.size && !event.repeat) callbacks.event("键盘跑动");
      keys.add(event.code);
    } else if (event.code === "Space") { event.preventDefault(); if (!event.repeat) jump(); }
    else if ((model || pack) && ["KeyJ", "KeyH", "KeyC"].includes(event.code)) {
      if (!event.repeat) {
        if (event.code === "KeyJ") attack();
        else if (event.code === "KeyH") hurt();
        else { actions.combat = !actions.combat; callbacks.event(actions.combat ? "战斗准备姿态" : "退出战斗姿态"); }
      }
    }
    else if (event.code === "Escape") { clearInput(); motion.targetX = motion.x; motion.targetY = motion.y; }
    else if (event.key.length === 1 && !event.repeat && performance.now() - lastKeyReaction > 100) {
      motion.reaction = 0.18;
      lastKeyReaction = performance.now();
      callbacks.event("键盘反馈");
    }
  }
  function keyup(event: KeyboardEvent) {
    const held = keys.delete(event.code);
    if (held && !keys.size) { motion.targetX = motion.x; motion.targetY = motion.y; }
  }
  function visibility() {
    clearInput();
    if (document.hidden) app.ticker.stop();
    else app.ticker.start();
  }
  host.addEventListener("pointerdown", down);
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerup", up);
  host.addEventListener("pointercancel", clearInput);
  host.addEventListener("lostpointercapture", clearInput);
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", visibility);
  app.ticker.add(ticker => {
    const previousX = motion.x, previousY = motion.y;
    if (!paused && !press?.dragged) {
      stepPetActions(actions, ticker.deltaMS / 1000);
      let x = Number(keys.has("ArrowRight") || keys.has("KeyD")) - Number(keys.has("ArrowLeft") || keys.has("KeyA"));
      let y = Number(keys.has("ArrowDown") || keys.has("KeyS")) - Number(keys.has("ArrowUp") || keys.has("KeyW"));
      const length = Math.hypot(x, y);
      if (length) { x /= length; y /= length; }
      if (!actions.attack && !actions.hurt) stepPet(motion, ticker.deltaMS / 1000, settings.speed, { x, y });
    }
    const pose = posePet(motion, settings.breathing);
    const moving = pose.state === "running" || (model && (previousX !== motion.x || previousY !== motion.y));
    const action = resolvePetAction(actions, !!moving);
    if (model) host.dataset.modelClip = model.update({
      x: motion.x, y: motion.y - pose.lift, height: motion.petHeight, direction: motion.direction,
      dt: paused || press?.dragged ? 0 : Math.min(ticker.deltaMS / 1000, 0.05),
      action, jumpTime: motion.jumpTime, breathing: settings.breathing,
    });
    const displayed = clips[action] ? action : action === "hurt" ? (actions.combat ? "combat" : "idle") : "idle";
    if (currentClip !== displayed && clips[displayed]) {
      sprite.textures = clips[displayed]!;
      sprite.loop = displayed !== "attack" && displayed !== "hurt";
      sprite.animationSpeed = (pack?.manifest.animations[displayed]?.fps ?? 1) / 60;
      sprite.gotoAndPlay(0); currentClip = displayed;
    } else if (!paused && !press?.dragged && sprite.playing) sprite.update(ticker);
    sprite.position.set(pose.x, pose.y);
    const facing = pack?.manifest.facing;
    const mirror = facing && facing !== "front" && (facing === "right" ? motion.direction < 0 : motion.direction > 0) ? -1 : 1;
    sprite.scale.set(motion.petWidth / imageWidth * pose.scaleX * mirror, motion.petHeight / imageHeight * pose.scaleY);
    sprite.rotation = pack ? 0 : pose.rotation;
    sprite.tint = actions.hurt > 0 ? 0xff7777 : 0xffffff;
    shadow.position.set(motion.x, motion.y + 2);
    shadow.scale.set(motion.petWidth / 120 * (1 - pose.lift / 140), 0.8);
    shadow.alpha = (model || sprite.visible) ? 0.8 - pose.lift / 130 : 0;
    marker.position.set(motion.targetX, motion.targetY);
    marker.visible = pose.state === "running" && !press?.dragged;
    const state = paused ? "paused" : press?.dragged ? "dragging" : action === "hurt" ? "hurt" : action === "attack" ? "attacking" : pose.state === "jumping" ? "jumping" : action === "combat" ? "combat" : action === "move" ? "running" : pose.state;
    host.dataset.state = state;
    host.dataset.action = action; host.dataset.frame = String(sprite.currentFrame); host.dataset.frames = String(sprite.totalFrames);
    host.dataset.x = String(Math.round(motion.x)); host.dataset.y = String(Math.round(motion.y));
    host.dataset.petWidth = String(Math.round(motion.petWidth)); host.dataset.petHeight = String(Math.round(motion.petHeight));
    if (performance.now() >= nextTelemetry || state !== reportedState || action !== reportedAction || sprite.currentFrame !== reportedFrame) {
      callbacks.status({ state, action, combat: actions.combat, frame: sprite.currentFrame, frames: sprite.totalFrames, x: Math.round(motion.x), y: Math.round(motion.y), fps: Math.round(ticker.FPS) });
      nextTelemetry = performance.now() + 200;
      reportedState = state; reportedAction = action; reportedFrame = sprite.currentFrame;
    }
  });
  const controller: PetController = {
    async setBaston() {
      const request = ++generation;
      const { loadBaston } = await import("./baston-model");
      if (destroyed || request !== generation) return;
      const next = await loadBaston(signal);
      if (destroyed || request !== generation) { next.dispose(); return; }
      sprite.stop(); sprite.textures = [Texture.EMPTY]; sprite.visible = false;
      cleanupTextures(); model = next; host.appendChild(next.canvas);
      imageWidth = 1.2; imageHeight = 1.85;
      clearInput(); actions = createPetActions(); resize(); controller.reset();
    },
    async setImage(source) {
      const request = ++generation;
      const image = await decodeImage(source);
      if (destroyed || request !== generation) return;
      const texture = Texture.from(image);
      sprite.stop(); sprite.textures = [texture];
      cleanupTextures(); textures = [texture]; actions = createPetActions();
      imageWidth = image.naturalWidth; imageHeight = image.naturalHeight;
      sprite.visible = true;
      clearInput();
      resize();
      controller.reset();
    },
    setPack(value) {
      if (destroyed) { value.dispose(); return; }
      generation++;
      const created: Texture[] = [];
      try {
        const byPath: Record<string, Texture> = {};
        for (const [path, image] of Object.entries(value.images)) { byPath[path] = Texture.from(image); created.push(byPath[path]); }
        const next: Partial<Record<PetAction, Texture[]>> = {};
        for (const [action, clip] of Object.entries(value.manifest.animations)) if (clip) next[action as PetAction] = clip.frames.map(path => byPath[path]);
        sprite.stop(); sprite.textures = next.idle!;
        cleanupTextures(); textures = created; pack = value; clips = next; actions = createPetActions();
        const first = value.images[value.manifest.animations.idle.frames[0]];
        imageWidth = first.naturalWidth; imageHeight = first.naturalHeight;
        sprite.visible = true; clearInput(); resize(); controller.reset();
      } catch (error) { for (const texture of created) texture.destroy(true); value.dispose(); throw error; }
    },
    configure(value) { settings = { ...value }; if (!settings.keyboard) clearInput(); resize(); },
    pause(value) { paused = value; clearInput(); },
    jump,
    attack, hurt,
    combat(value) { if ((model || pack) && !paused) { actions.combat = value; callbacks.event(value ? "战斗准备姿态" : "退出战斗姿态"); } },
    idle() {
      if (paused) return;
      clearInput(); actions = createPetActions(); motion.targetX = motion.x; motion.targetY = motion.y; motion.jumpTime = -1;
      callbacks.event("待机");
    },
    run() { if (!paused) { movePet(motion, motion.x < motion.width / 2 ? motion.width - 30 : 30, motion.y); callbacks.event("跑动"); } },
    reset() {
      clearInput();
      movePet(motion, motion.width / 2, motion.height * 0.78);
      motion.x = motion.targetX; motion.y = motion.targetY; motion.jumpTime = -1; motion.phase = 0; motion.reaction = 0;
      actions.attack = 0; actions.hurt = 0;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true; generation++;
      clearInput(); observer.disconnect();
      host.removeEventListener("pointerdown", down); host.removeEventListener("pointermove", move); host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", clearInput); host.removeEventListener("lostpointercapture", clearInput);
      window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup); window.removeEventListener("blur", clearInput);
      document.removeEventListener("visibilitychange", visibility);
      app.destroy(true, { children: true });
      cleanupTextures();
    },
  };
  signal.addEventListener("abort", () => controller.destroy(), { once: true });
  return controller;
}
