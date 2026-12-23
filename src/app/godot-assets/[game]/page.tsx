import { readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";
import { ChevronRight, GitBranch } from "lucide-react";
import projects from "../projects.json";
import { WorkspaceSidebar } from "../../workspace-sidebar";
import Gallery from "../gallery";
import "../library.css";

type Props = { params: Promise<{ game: string }> };
type Manifest = { files: string[]; notices: { path: string; file: string }[] };

export const dynamicParams = false;
export const generateStaticParams = () => projects.map(({ slug: game }) => ({ game }));

async function projectFor({ params }: Props) {
  const { game } = await params;
  return projects.find(({ slug }) => slug === game) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const project = await projectFor(props);
  return { title: project.name + " 素材库 · ZJT Workflow" };
}

export default async function GamePage(props: Props) {
  const project = await projectFor(props);
  const { files, notices }: Manifest = JSON.parse(await readFile(path.join(
    process.cwd(), "public", "godot-media", project.slug, "manifest.json"), "utf8"));
  const git = "https://github.com/" + project.repo;
  const base = "/godot-media/" + project.slug + "/";
  return <div className="workspace"><WorkspaceSidebar active={`godot:${project.slug}`} />
    <div className="workspace-main">
      <header className="topbar"><span>工作空间 <ChevronRight size={13}/> Godot 素材 <ChevronRight size={13}/><strong>{project.name}</strong></span></header>
      <main className="gd-library">
        <header className="gd-heading">
          <div><p>{project.genre}</p><h1>{project.name}</h1></div>
          <a href={git} target="_blank" rel="noreferrer"><GitBranch size={15}/> {project.repo}</a>
        </header>
        <Gallery key={project.slug} files={files} base={base + "files/"} source={git + "/blob/" + project.rev + "/"}/>
        <footer><strong>来源与授权</strong><p>{project.rights}</p>
          <a href={git + "/tree/" + project.rev} target="_blank" rel="noreferrer">Git 版本 · {project.rev.slice(0, 8)}</a>
          {notices.map(n => <a key={n.path} href={base + n.file} target="_blank" rel="noreferrer">{n.path}</a>)}
        </footer>
      </main>
    </div>
  </div>;
}
