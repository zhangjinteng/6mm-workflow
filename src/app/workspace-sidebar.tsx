import capabilities from "@/server/capabilities/manifest.json";
import originalNodes from "@/server/workflow-nodes/manifest.json";
import Link from "next/link";
import gameProjects from "./godot-assets/projects.json";
import {
  BookOpen,
  GitBranch,
  Cpu,
  ChevronDown,
  CircleHelp,
  Terminal,
  PawPrint,
  Sailboat,
  Cat,
  House,
  Flag,
  Images,
  Blocks,
  Box,
  Scissors,
  Spool,
  Palette,
  Layers,
  Swords,
} from "lucide-react";
export function WorkspaceSidebar({
  active,
  models,
}: {
  active: "models" | "skills" | "shell" | "pets" | "bongocat" | "smart-home" | "turbokart" | "frog-ferry" | "four-star-road" | "thread-ripper" | "thread-ripper-color" | "survivors" | "mario" | "open-rpg" | "microverse" | "kaykit" | "braided-hair" | `godot:${string}`;
  models?: number;
}) {
  return (
    <aside className="sidebar">
      <Link href="/" className="brand">
        <span className="brand-icon">
          <GitBranch size={20} />
        </span>
        <span>
          ZJT <strong>Workflow</strong>
        </span>
      </Link>
      <div className="workspace-switch">
        <span className="workspace-avatar">W</span>
        <span>
          本地工作空间<small>Local workspace</small>
        </span>
        <ChevronDown size={14} />
      </div>
      <div className="nav-caption">工作空间</div>
      <nav>
        <Link
          className={active === "models" ? "nav-item selected" : "nav-item"}
          aria-current={active === "models" ? "page" : undefined}
          href="/models"
        >
          <Cpu size={17} />
          模型配置
          {models !== undefined && <span className="nav-count">{models}</span>}
        </Link>
        <Link className="nav-item" href="/nodes">
          <GitBranch size={17} />
          工作流节点
          <small>{originalNodes.nodes.length + capabilities.length}</small>
        </Link>
        <Link
          className={active === "skills" ? "nav-item selected" : "nav-item"}
          aria-current={active === "skills" ? "page" : undefined}
          href="/skills"
        >
          <BookOpen size={17} />
          Skill 管理
        </Link>
        <Link className={active === "shell" ? "nav-item selected" : "nav-item"} aria-current={active === "shell" ? "page" : undefined} href="/shell" title="Shell 控制台">
          <Terminal size={17} />Shell 控制台
        </Link>
        <Link className={active === "pets" ? "nav-item selected" : "nav-item"} aria-current={active === "pets" ? "page" : undefined} href="/pets" title="2D 桌宠">
          <PawPrint size={17} />2D 桌宠
        </Link>
        <Link className={active === "smart-home" ? "nav-item selected" : "nav-item"} aria-current={active === "smart-home" ? "page" : undefined} href="/smart-home" title="智能小屋">
          <House size={17} />智能小屋
        </Link>
        <Link className={active === "turbokart" ? "nav-item selected" : "nav-item"} aria-current={active === "turbokart" ? "page" : undefined} href="/turbokart" title="卡丁车展厅">
          <Flag size={17} />卡丁车展厅
        </Link>
        <Link href="/thread-ripper" title="断线者素材库" aria-current={active === "thread-ripper" ? "page" : undefined} className={active === "thread-ripper" ? "nav-item selected" : "nav-item"}>
          <Spool size={17} />断线者素材库
        </Link>
        <Link href="/thread-ripper-color" title="断线者彩色素材库" aria-current={active==="thread-ripper-color"?"page":undefined} className={active==="thread-ripper-color"?"nav-item selected":"nav-item"}><Palette size={17}/>断线者彩色素材库</Link>
        <Link href="/four-star-road" title="四星之路素材库" aria-current={active === "four-star-road" ? "page" : undefined} className={active === "four-star-road" ? "nav-item selected" : "nav-item"}>
          <Swords size={17} />四星之路素材库
        </Link>
        <Link href="/frog-ferry" title="青蛙摆渡素材库" aria-current={active === "frog-ferry" ? "page" : undefined} className={active === "frog-ferry" ? "nav-item selected" : "nav-item"}>
          <Sailboat size={17} />青蛙摆渡素材库
        </Link>
        <Link className={active === "survivors" ? "nav-item selected" : "nav-item"} aria-current={active === "survivors" ? "page" : undefined} href="/survivors" title="幸存者素材库">
          <Images size={17} />幸存者素材库
        </Link>
        <Link className={active === "mario" ? "nav-item selected" : "nav-item"} aria-current={active === "mario" ? "page" : undefined} href="/mario" title="马里奥素材库">
          <Blocks size={17} />马里奥素材库
        </Link>
        <Link className={active === "open-rpg" ? "nav-item selected" : "nav-item"} aria-current={active === "open-rpg" ? "page" : undefined} href="/open-rpg" title="Open RPG 素材库">
          <Swords size={17} />Open RPG 素材库
        </Link>
        <Link className={active === "microverse" ? "nav-item selected" : "nav-item"} aria-current={active === "microverse" ? "page" : undefined} href="/microverse" title="Microverse 素材库">
          <Layers size={17} />Microverse 素材库
        </Link>
        <Link href="/bongocat" title="BongoCat 素材库" aria-current={active === "bongocat" ? "page" : undefined} className={active === "bongocat" ? "nav-item selected" : "nav-item"}>
          <Cat size={17}/> BongoCat 素材库
        </Link>
        <Link href="/kaykit" title="KayKit 素材库" aria-current={active === "kaykit" ? "page" : undefined} className={active === "kaykit" ? "nav-item selected" : "nav-item"}>
          <Box size={17} />KayKit 素材库
        </Link>
        <Link href="/braided-hair" title="双辫发型" aria-current={active === "braided-hair" ? "page" : undefined} className={active === "braided-hair" ? "nav-item selected" : "nav-item"}>
          <Scissors size={17}/>双辫发型
        </Link>
        <div className="nav-caption">Godot 游戏素材</div>
        {gameProjects.map((game, index) => {
          const selected = active === `godot:${game.slug}`;
          return <Link key={game.slug} href={`/godot-assets/${game.slug}`} prefetch={false}
            className={selected ? "nav-item selected" : "nav-item"} aria-current={selected ? "page" : undefined}
            title={game.name + " 素材库"} aria-label={game.name + " 素材库"}>
            <span className="game-nav-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{game.name}
          </Link>;
        })}
      </nav>
      <div className="sidebar-bottom">
        <span className="local-badge">
          <span />
          本地服务 · 16080
        </span>
        <a href="/api/health" target="_blank" title="服务状态" rel="noreferrer">
          <CircleHelp size={17} />
        </a>
      </div>
    </aside>
  );
}
