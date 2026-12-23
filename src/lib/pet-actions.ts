import { z } from "zod";

export const PET_CLIPS = ["idle", "move", "attack", "combat", "hurt"] as const;
export type PetAction = typeof PET_CLIPS[number];
export const PET_ACTION_LABELS: Record<PetAction, string> = { idle: "待机", move: "移动／跑步", attack: "攻击／挥刀", combat: "战斗准备姿态", hurt: "受击反馈" };
export const PET_PACK_LIMIT = 25 * 1024 * 1024;
export const PET_FRAME_LIMIT = 8 * 1024 * 1024;

export function safePetPath(path: string) {
  if (!path || path.length > 180 || /[\\:%?#\x00-\x1f]/.test(path) || path.split("/").some(part => !part || part === "." || part === "..")) throw new Error("动作包包含不安全的资源路径");
  return path;
}
const framePath = z.string().max(180).refine(path => {
  try { safePetPath(path); return /\.(png|jpe?g|webp)$/i.test(path); } catch { return false; }
}, "动作帧必须是包内的 PNG、JPG 或 WebP 文件");
const clip = z.object({ fps: z.number().finite().min(1).max(30), frames: z.array(framePath).min(1).max(32) }).strict();
export const petManifestSchema = z.object({
  version: z.literal(1), name: z.string().trim().min(1).max(80), facing: z.enum(["right", "left", "front"]).default("front"),
  animations: z.object({ idle: clip, move: clip, attack: clip, combat: clip, hurt: clip.optional() }).strict(),
}).strict().refine(value => Object.values(value.animations).reduce((n, action) => n + (action?.frames.length ?? 0), 0) <= 96, "动作包最多包含 96 个动作帧");
export type PetManifest = z.infer<typeof petManifestSchema>;
export function parsePetManifest(value: unknown): PetManifest {
  const result = petManifestSchema.safeParse(value);
  if (!result.success) throw new Error("pet.json 无效：" + result.error.issues.map(issue => issue.message).slice(0, 3).join("；"));
  return result.data;
}
export function petFramePaths(manifest: PetManifest) { return [...new Set(Object.values(manifest.animations).flatMap(clip => clip?.frames ?? []))]; }

export type PetActionState = { combat: boolean; attack: number; hurt: number };
export function createPetActions(): PetActionState { return { combat: false, attack: 0, hurt: 0 }; }
export function startPetAttack(state: PetActionState, duration: number) {
  if (state.attack > 0 || state.hurt > 0) return false;
  state.attack = duration;
  return true;
}
export function hurtPet(state: PetActionState, duration = 0.32) { state.attack = 0; state.hurt = duration; }
export function stepPetActions(state: PetActionState, seconds: number) {
  const dt = Number.isFinite(seconds) ? Math.max(0, Math.min(0.05, seconds)) : 0;
  state.attack = Math.max(0, state.attack - dt); state.hurt = Math.max(0, state.hurt - dt);
}
export function resolvePetAction(state: PetActionState, moving: boolean): PetAction {
  return state.hurt > 0 ? "hurt" : state.attack > 0 ? "attack" : moving ? "move" : state.combat ? "combat" : "idle";
}
