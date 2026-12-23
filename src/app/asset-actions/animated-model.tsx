"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import type { AnimationMixer } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ActionButtons } from "./buttons";

const ModelView=dynamic(()=>import("../godot-assets/model-view"),{ssr:false});

export function AnimatedModel({url,stageClass}:{url:string;stageClass:string}){
  const player=useRef<{asset:GLTF;mixer:AnimationMixer}|null>(null);
  const [names,setNames]=useState<string[]>([]),[current,setCurrent]=useState(-1);
  const initialize=useCallback((asset:GLTF,mixer:AnimationMixer)=>{
    player.current={asset,mixer};
    const clips=asset.animations.map(a=>a.name);
    const i=Math.max(0,clips.findIndex(n=>/idle/i.test(n)));
    mixer.clipAction(asset.animations[i]).play();
    setNames(clips);setCurrent(i);
  },[]);
  return <><div className={stageClass}><ModelView url={url} initializeAnimation={initialize}/></div>
    <ActionButtons clips={names} current={current} onPlay={i=>{
      const p=player.current;if(!p)return;
      p.mixer.stopAllAction();p.mixer.clipAction(p.asset.animations[i]).reset().play();setCurrent(i);
    }}/></>;
}
