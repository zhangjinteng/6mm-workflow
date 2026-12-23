import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { ChevronRight, ExternalLink, Gamepad2, Palette } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import Gallery from "./gallery";
import { categories, type Asset, type Group } from "./catalog";
import "./gallery.css";

async function catalog(): Promise<Asset[]> {
  const root = path.join(process.cwd(),"public/thread-ripper-media/assets");
  const entries = await readdir(root,{recursive:true,withFileTypes:true});
  return Promise.all(entries.filter(e=>e.isFile()&&!e.name.startsWith(".")).map(async e=>{
    const local=path.join(e.parentPath,e.name);
    const file=path.relative(root,local).split(path.sep).join("/");
    const group=file.split("/")[0] as Group;
    if(!(group in categories)) throw new Error("未分类素材："+file);
    let clips:string[]=[];
    if(group==="models"){
      const glb=await readFile(local);
      if(glb.toString("ascii",0,4)!=="glTF"||glb.toString("ascii",16,20)!=="JSON") throw new Error("模型无效："+file);
      const data=JSON.parse(glb.toString("utf8",20,20+glb.readUInt32LE(12)));
      clips=(data.animations??[]).map((clip:{name:string})=>clip.name);
    }
    return {file,group,clips};
  })).then(rows=>rows.sort((a,b)=>a.file.localeCompare(b.file,"en")));
}

export default async function Library({color=false}:{color?:boolean}){
  const files=await catalog();
  const name=color?"断线者 · 彩色素材库":"断线者素材库";
  return <div className="workspace"><WorkspaceSidebar active={color?"thread-ripper-color":"thread-ripper"}/><div className="workspace-main">
    <header className="topbar"><span>工作空间 <ChevronRight size={14}/><strong>{name}</strong></span></header>
    <main className="tr-library"><header className="tr-head"><div><h1>{name}</h1><p>Thread Ripper · v14 · {files.length} 件素材 · {files.reduce((n,a)=>n+a.clips.length,0)} 段模型动画</p></div>
      <div><a href={color?"/thread-ripper":"/thread-ripper-color"}><Palette size={16}/>{color?"黑白原版":"彩色版"}</a>{!color&&<a href="/thread-ripper-media/index.html" target="_blank" rel="noreferrer"><Gamepad2 size={16}/>实机预览</a>}<a href="https://app.usecrayon.ai/play/thread-ripper" target="_blank" rel="noreferrer">原作 <ExternalLink size={14}/></a></div></header>
    <Gallery files={files} color={color}/><footer>原作：Tushar · {color?"本地再配色 · ":""}仅供本地预览，未确认素材再分发授权。</footer></main>
  </div></div>
}
