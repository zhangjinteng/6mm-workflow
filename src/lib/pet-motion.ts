export type PetState = "idle" | "running" | "jumping";
export type PetSettings = { size: number; speed: number; breathing: boolean; keyboard: boolean; follow: boolean };
export const DEFAULT_PET_SETTINGS: PetSettings = { size: 180, speed: 260, breathing: true, keyboard: true, follow: false };
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export type PetMotion = {
  x: number; y: number; targetX: number; targetY: number;
  width: number; height: number; petWidth: number; petHeight: number;
  phase: number; jumpTime: number; direction: number; reaction: number;
};

export function fitPet(imageWidth: number, imageHeight: number, size: number, width: number, height: number) {
  const scale = Math.min(size / Math.max(imageWidth, imageHeight), Math.max(1, width - 60) / imageWidth, Math.max(1, height * 0.6) / imageHeight);
  return { width: imageWidth * scale, height: imageHeight * scale };
}

function bounds(pet: PetMotion) {
  const margin = Math.min(pet.width / 2, pet.petWidth / 2 + 22);
  return { minX: margin, maxX: pet.width - margin, minY: Math.min(pet.height - 24, pet.petHeight + 60), maxY: pet.height - 24 };
}

export function createPetMotion(width: number, height: number, size: number): PetMotion {
  const pet: PetMotion = { x: width / 2, y: height * 0.75, targetX: width / 2, targetY: height * 0.75, width, height, petWidth: size, petHeight: size, phase: 0, jumpTime: -1, direction: 1, reaction: 0 };
  resizePet(pet, width, height, size, size);
  return pet;
}

export function resizePet(pet: PetMotion, width: number, height: number, petWidth: number, petHeight: number) {
  pet.x *= width / pet.width;
  pet.y *= height / pet.height;
  pet.targetX *= width / pet.width;
  pet.targetY *= height / pet.height;
  Object.assign(pet, { width, height, petWidth, petHeight });
  const b = bounds(pet);
  pet.x = clamp(pet.x, b.minX, b.maxX);
  pet.y = clamp(pet.y, b.minY, b.maxY);
  movePet(pet, pet.targetX, pet.targetY);
}

export function movePet(pet: PetMotion, x: number, y: number) {
  const b = bounds(pet);
  pet.targetX = clamp(x, b.minX, b.maxX);
  pet.targetY = clamp(y, b.minY, b.maxY);
}

export function jumpPet(pet: PetMotion) {
  if (pet.jumpTime >= 0) return false;
  pet.jumpTime = 0;
  return true;
}

export function stepPet(pet: PetMotion, seconds: number, speed: number, axis = { x: 0, y: 0 }) {
  const dt = Number.isFinite(seconds) ? clamp(seconds, 0, 0.05) : 0;
  pet.phase += dt;
  pet.reaction = Math.max(0, pet.reaction - dt);
  if (axis.x || axis.y) movePet(pet, pet.x + axis.x * speed, pet.y + axis.y * speed);
  const dx = pet.targetX - pet.x, dy = pet.targetY - pet.y;
  const distance = Math.hypot(dx, dy), travel = Math.min(distance, speed * dt);
  if (distance > 0) {
    pet.x += dx / distance * travel;
    pet.y += dy / distance * travel;
    if (Math.abs(dx) > 0.1) pet.direction = Math.sign(dx);
    if (distance <= travel) { pet.x = pet.targetX; pet.y = pet.targetY; }
  }
  if (pet.jumpTime >= 0) {
    pet.jumpTime += dt;
    if (pet.jumpTime >= 0.62) pet.jumpTime = -1;
  }
}

export function posePet(pet: PetMotion, breathing: boolean) {
  const running = Math.hypot(pet.targetX - pet.x, pet.targetY - pet.y) > 0.5;
  const jumping = pet.jumpTime >= 0;
  const breath = breathing ? Math.sin(pet.phase * 2.5) * 0.022 : 0;
  const lift = jumping ? Math.sin(pet.jumpTime / 0.62 * Math.PI) * Math.min(68, pet.petHeight * 0.36) : 0;
  const bob = running ? Math.abs(Math.sin(pet.phase * 17)) * 7 : 0;
  return {
    x: pet.x, y: pet.y - lift - bob,
    scaleX: 1 - breath * 0.55 + (pet.reaction > 0 ? 0.035 : 0),
    scaleY: 1 + breath - (pet.reaction > 0 ? 0.045 : 0),
    rotation: running ? Math.sin(pet.phase * 17) * 0.055 + pet.direction * 0.07 : 0,
    lift, state: (jumping ? "jumping" : running ? "running" : "idle") as PetState,
  };
}

export function validatePetFile(file: { size: number; type: string }) {
  if (!file.size) return "图片文件为空";
  if (file.size > 10 * 1024 * 1024) return "图片不能超过 10 MB";
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return "请选择 PNG、JPG 或 WebP 图片";
  return null;
}

export function sniffPetMime(bytes: Uint8Array) {
  if ([137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v)) return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  const text = String.fromCharCode(...bytes.slice(0, 12));
  if (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}
