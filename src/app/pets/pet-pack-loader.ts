import { PET_PACK_LIMIT, petFramePaths, type PetManifest } from "@/lib/pet-actions";
import { decodePetPackage } from "@/lib/pet-package";
import { decodeImage, type BuiltinPet } from "./pet-storage";

export type LoadedPetPack = { manifest: PetManifest; images: Record<string, HTMLImageElement>; dispose(): void };

async function decodeFrames(manifest: PetManifest, blobs: Record<string, Blob>): Promise<LoadedPetPack> {
  const urls: string[] = [], images: Record<string, HTMLImageElement> = {};
  let width = 0, height = 0, pixels = 0;
  try {
    for (const path of petFramePaths(manifest)) {
      const source = URL.createObjectURL(blobs[path]); urls.push(source);
      const image = await decodeImage(source);
      const w = image.naturalWidth, h = image.naturalHeight;
      if (!width) { width = w; height = h; }
      pixels += w * h;
      if (w !== width || h !== height) throw new Error("动作帧必须使用相同的画布尺寸，不能逐帧裁边");
      if (!w || !h || w > 2048 || h > 2048 || pixels > 16_000_000) throw new Error("动作帧分辨率过大：单帧最多 2048 像素，总像素最多 1600 万");
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("浏览器不支持动作帧处理");
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, w, h).data;
      let visible = false;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 16) { visible = true; break; }
      if (!visible) throw new Error("动作帧完全透明：" + path);
      images[path] = image;
    }
    return { manifest, images, dispose() { for (const url of urls) URL.revokeObjectURL(url); } };
  } catch (error) { for (const url of urls) URL.revokeObjectURL(url); throw error; }
}

export async function loadPetArchive(blob: Blob) {
  if (!blob.size || blob.size > PET_PACK_LIMIT) throw new Error("动作包 ZIP 不能为空且不能超过 25 MB");
  const pack = await decodePetPackage(new Uint8Array(await blob.arrayBuffer()));
  const blobs: Record<string, Blob> = {};
  for (const [path, bytes] of Object.entries(pack.files)) blobs[path] = new Blob([Uint8Array.from(bytes)]);
  return decodeFrames(pack.manifest, blobs);
}

export function builtinPackPath(id: BuiltinPet) {
  return `/pets/${id}/${id}.zip`;
}

export async function loadBuiltinPack(id: BuiltinPet, signal?: AbortSignal) {
  const response = await fetch(builtinPackPath(id), { signal });
  if (!response.ok) throw new Error("内置角色动作包加载失败");
  return loadPetArchive(await response.blob());
}
