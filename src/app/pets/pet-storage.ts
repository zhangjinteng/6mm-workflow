import { DEFAULT_PET_SETTINGS, clamp, sniffPetMime, validatePetFile, type PetSettings } from "@/lib/pet-motion";

export type BuiltinPet = "afk-hero" | "baston";
export type PetProfile = { blob?: Blob; pack?: Blob; builtin?: BuiltinPet; name: string; settings: PetSettings };

export function readSettings(input: unknown = {}): PetSettings {
  const value = input && typeof input === "object" ? input as Partial<PetSettings> : {};
  return {
    size: typeof value.size === "number" && Number.isFinite(value.size) ? clamp(value.size, 100, 260) : DEFAULT_PET_SETTINGS.size,
    speed: typeof value.speed === "number" && Number.isFinite(value.speed) ? clamp(value.speed, 80, 500) : DEFAULT_PET_SETTINGS.speed,
    breathing: typeof value.breathing === "boolean" ? value.breathing : true,
    keyboard: typeof value.keyboard === "boolean" ? value.keyboard : true,
    follow: typeof value.follow === "boolean" ? value.follow : false,
  };
}

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("workflow-pet", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("profiles");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("浏览器存储被其他窗口占用"));
  });
}

export async function loadProfile(): Promise<PetProfile | undefined> {
  const db = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("profiles", "readonly");
      const request = transaction.objectStore("profiles").get("active");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export async function saveProfile(profile: PetProfile) {
  const db = await openStore();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("profiles", "readwrite");
      transaction.objectStore("profiles").put(profile, "active");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

export function decodeImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("无法读取图片，请更换有效的 PNG、JPG 或 WebP 文件"));
    image.src = source;
  });
}

export async function preparePetImage(file: File) {
  const error = validatePetFile(file);
  if (error) throw new Error(error);
  if (sniffPetMime(new Uint8Array(await file.slice(0, 12).arrayBuffer())) !== file.type) throw new Error("图片内容与文件类型不符");
  const url = URL.createObjectURL(file);
  try {
    const image = await decodeImage(url);
    const w = image.naturalWidth, h = image.naturalHeight;
    if (w > 8192 || h > 8192 || w * h > 32_000_000) throw new Error("图片分辨率过大，请使用 8192 像素以内且不超过 3200 万像素的图片");
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1024 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("浏览器不支持图片处理");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      if (data[(y * canvas.width + x) * 4 + 3] > 16) {
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left) throw new Error("图片完全透明，没有可显示的角色");
    const cropped = document.createElement("canvas");
    cropped.width = right - left + 1; cropped.height = bottom - top + 1;
    const croppedContext = cropped.getContext("2d");
    if (!croppedContext) throw new Error("浏览器不支持图片处理");
    croppedContext.drawImage(canvas, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
    return await new Promise<Blob>((resolve, reject) => cropped.toBlob(blob => blob ? resolve(blob) : reject(new Error("图片处理失败")), "image/png"));
  } finally { URL.revokeObjectURL(url); }
}
