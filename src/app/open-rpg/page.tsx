import { readdir } from "node:fs/promises";
import path from "node:path";
import Image from "next/image";
import { ChevronRight, ExternalLink, Swords } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import { assetUrl, repository, revision } from "./catalog";
import Gallery from "./gallery";
import "./gallery.css";

export const metadata = { title: "Open RPG 素材库 · ZJT Workflow" };

export default async function OpenRpgPage() {
  const dir = path.join(process.cwd(), "public", "open-rpg-assets");
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  const files = entries.filter(entry => entry.isFile())
    .map(entry => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .filter(file => !file.startsWith("previews/") && /\.(png|svg|webp|atlastex|anim|ttf|mp3|ogg|wav)$/.test(file)).sort();
  return <div className="workspace">
    <WorkspaceSidebar active="open-rpg" />
    <div className="workspace-main">
      <header className="topbar"><span>工作空间 <ChevronRight size={13} /><strong>Open RPG 素材库</strong></span><Swords size={16} /></header>
      <main className="rpg-library">
        <header className="rpg-hero">
          <Image src={assetUrl("combat/arenas/steppes.png")} alt="" fill sizes="100vw" unoptimized loading="eager" className="rpg-landscape" />
          <Image src={assetUrl("combat/battlers/bear/bear.png")} alt="" width={418} height={370} unoptimized className="rpg-bear" />
          <div className="rpg-heading"><p>GDQuest</p><h1>Open RPG 素材库</h1>
            <a href={repository} target="_blank" rel="noreferrer">来源 GitHub <ExternalLink size={15} /></a>
          </div>
        </header>
        <Gallery files={files} />
        <footer><h2>来源与授权</h2>
          <p><a href={repository}>gdquest-demos/godot-open-rpg</a> · 素材版本 <a href={repository + "/tree/" + revision}>{revision.slice(0, 8)}</a> · <a href={assetUrl("LICENSE")}>项目 MIT 许可证</a></p>
          <p>美术与音频署名包括 Kenney、food_please、DragonDePlatino 和 Zane Little Music。<a href={assetUrl("CREDITS.md")}>上游完整署名</a></p>
          <p><a href="https://github.com/dialogic-godot/dialogic">Dialogic 对话插件</a> · <a href={assetUrl("addons/dialogic/LICENSE")}>插件许可</a> · <a href={assetUrl("addons/dialogic/Example Assets/sound-effects/LICENSE.txt")}>打字音效 · Tim Krief</a> · <a href={assetUrl("addons/dialogic/Example Assets/Fonts/LICENSE.txt")}>Roboto 字体许可</a> · <a href={assetUrl("assets/gui/font/SourceCodePro-LICENSE.md")}>Source Code Pro 字体许可</a></p>
        </footer>
      </main>
    </div>
  </div>;
}
