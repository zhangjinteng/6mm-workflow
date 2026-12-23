"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import ModelView from "../godot-assets/model-view";

import SculptView, { hairFile } from "./sculpt-view";

export default function HairViewer({body, headMode, initialSide}: {body: boolean; headMode?: "head" | "portrait"; initialSide?: boolean}) {
  const [orientation, setOrientation] = useState({ yaw: initialSide ? Math.PI/2 : 0 });
  const [clay, setClay] = useState(true);
  const url = headMode ? "/braided-hair/" + (headMode === "head" ? "PortraitHead" : "PortraitTwinBraids")
    + (clay ? "-Clay.glb" : ".glb") + "?v=profile-2" : body ? "/braided-hair/UniformBody.glb" : hairFile(clay);
  const references = headMode ? [["head-reference.png","头部灰模三视图",2172,724] as const] : body ? [["uniform-reference.png", "身体灰模三视图", 1774, 887] as const] :
    [["sculpt-reference.png","发型参考图",2172,724] as const];
  return <>
    <nav className="hair-parts" aria-label="模型部件">
      <Link href="/braided-hair" scroll={false} aria-current={!body && !headMode ? "page" : undefined}>双辫发型</Link>
      <Link href="/braided-hair?model=head" scroll={false} aria-current={headMode === "head" ? "page" : undefined}>仅头部</Link>
      <Link href="/braided-hair?model=portrait" scroll={false} aria-current={headMode === "portrait" ? "page" : undefined}>头部＋双辫</Link>
      <Link href="/braided-hair?model=body" scroll={false} aria-current={body ? "page" : undefined}>校服身体</Link>
    </nav>
    <header className="hair-heading"><div><h1>{headMode ? (headMode === "head" ? "微笑头像" : "双短辫头像") : body ? "无头校服身体" : "齐刘海双短辫"}</h1><p>{headMode ? "角色头模" : body ? "身体灰模" : "发型配件"} · glTF 2.0</p></div>
      <a href={url} download><Download size={16}/>{headMode ? (headMode === "head" ? "下载头部 GLB" : "下载组合 GLB") : body ? "下载身体 GLB" : clay ? "下载灰模 GLB" : "下载原色 GLB"}</a>
    </header>
    {!body && <div className="hair-finishes" role="group" aria-label="模型材质">
      <button type="button" aria-pressed={clay} onClick={() => setClay(true)}>灰模</button>
      <button type="button" aria-pressed={!clay} onClick={() => setClay(false)}>原色</button>
    </div>}
    {body || headMode ? <><div className="hair-stage"><ModelView url={url} orientation={orientation} orthographic={!!headMode}/></div>
    <div className="hair-angles" role="group" aria-label="切换模型视角">
      {(["正面", "侧面", "背面"] as const).map((label, i) =>
        <button key={label} type="button" onClick={() => setOrientation({ yaw: i*Math.PI/2 })}>{label}</button>)}
    </div>
    </> : <SculptView clay={clay}/>}
    <section className="hair-reference">{references.map(([file,title,width,height])=><div key={file}><h2>{title}</h2>
      <a href={"/braided-hair/"+file}><Image unoptimized src={"/braided-hair/"+file} width={width} height={height} alt={title+"：正面、侧面、背面"}/></a>
    </div>)}</section>
  </>;
}
