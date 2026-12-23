import JSZip from "jszip";
import { parsePetManifest, PET_FRAME_LIMIT, PET_PACK_LIMIT, petFramePaths, safePetPath, type PetManifest } from "./pet-actions";
import { sniffPetMime } from "./pet-motion";

export type PetPackage = { manifest: PetManifest; files: Record<string, Uint8Array> };

async function boundedRead(entry: JSZip.JSZipObject, limit: number) {
  return new Promise<Uint8Array>((resolve, reject) => {
    const chunks: Uint8Array[] = []; let size = 0, failed = false;
    // JSZip exposes this streaming API at runtime but omits it from JSZipObject's types.
    const stream = (entry as JSZip.JSZipObject & { internalStream(type: "uint8array"): JSZip.JSZipStreamHelper<Uint8Array> }).internalStream("uint8array");
    stream.on("data", bytes => {
      if (failed) return;
      size += bytes.length;
      if (size > limit) { failed = true; stream.pause(); reject(new Error("动作包解压内容超过大小限制")); return; }
      chunks.push(bytes);
    });
    stream.on("error", () => reject(new Error("动作包压缩内容损坏")));
    stream.on("end", () => {
      if (failed) return;
      const result = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
      resolve(result);
    });
    stream.resume();
  });
}

export async function decodePetPackage(input: Uint8Array): Promise<PetPackage> {
  if (!input.length || input.length > PET_PACK_LIMIT) throw new Error("动作包 ZIP 不能为空且不能超过 25 MB");
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(input); } catch { throw new Error("动作包不是有效的 ZIP 文件"); }
  const entries = Object.values(zip.files);
  if (entries.length > 128) throw new Error("动作包文件数量超过 128 个");
  for (const entry of entries) {
    const original = entry.unsafeOriginalName ?? entry.name;
    safePetPath(original.replace(/\/$/, ""));
    if (entry.unsafeOriginalName && original !== entry.name) throw new Error("动作包包含不安全的资源路径");
    if (!entry.dir && !/\.(png|jpe?g|webp|json|md|txt)$/i.test(entry.name)) throw new Error("动作包包含不支持的文件类型");
  }
  const descriptor = zip.file("pet.json");
  if (!descriptor) throw new Error("动作包根目录缺少 pet.json");
  const manifestBytes = await boundedRead(descriptor, 64 * 1024);
  let manifest: PetManifest;
  try { manifest = parsePetManifest(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes))); }
  catch (error) { throw new Error(error instanceof Error ? error.message : "pet.json 无法解析"); }
  const files: Record<string, Uint8Array> = {};
  let total = manifestBytes.length;
  const referenced = new Set(petFramePaths(manifest));
  for (const entry of entries) {
    if (entry.dir || entry.name === "pet.json") continue;
    const bytes = await boundedRead(entry, Math.min(PET_FRAME_LIMIT, PET_PACK_LIMIT - total));
    total += bytes.length;
    if (!referenced.has(entry.name)) {
      if (/\.(png|jpe?g|webp)$/i.test(entry.name)) throw new Error("动作包包含未声明的图片：" + entry.name);
      continue;
    }
    const mime = sniffPetMime(bytes);
    const expected = /\.png$/i.test(entry.name) ? "image/png" : /\.webp$/i.test(entry.name) ? "image/webp" : "image/jpeg";
    if (mime !== expected) throw new Error("动作帧内容与文件类型不符：" + entry.name);
    files[entry.name] = bytes;
  }
  for (const name of referenced) if (!files[name]) throw new Error("动作包缺少图片：" + name);
  return { manifest, files };
}
