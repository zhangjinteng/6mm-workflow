import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import JSZip from "jszip";
import { parsePetManifest, petFramePaths } from "../src/lib/pet-actions";

const directory = fileURLToPath(new URL("../public/pets/afk-hero/", import.meta.url));
const manifest = parsePetManifest(JSON.parse(await readFile(path.join(directory, "pet.json"), "utf8")));
const zip = new JSZip();
for (const name of ["pet.json", "NOTICE.md", "LICENSE.txt", ...petFramePaths(manifest)]) zip.file(name, await readFile(path.join(directory, name)));
const output = path.join(directory, "afk-hero.zip");
await writeFile(output, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log(output);
