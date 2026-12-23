"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Download } from "lucide-react";

const ModelView = dynamic(() => import("../godot-assets/model-view"), { ssr: false });
const themes = { lagoon: "碧水潟湖", stream: "晴光溪流", moonlit: "月夜池塘", papercraft: "折纸水乡" };
const models = {
  "frog-red": "红帽青蛙", "frog-yellow": "黄帽青蛙", "frog-blue": "蓝帽青蛙", "frog-purple": "紫帽青蛙",
  boat: "渡船与船夫", fish: "游鱼", lily: "睡莲",
};
const sounds = {
  ribbit: "蛙鸣", hop: "青蛙起跳", plop: "落水", oar: "划桨", creak: "船板吱响",
  chain_plips: "连续送达", bell: "铃声", ui_click: "菜单点击",
  ambience_lap: "水拍岸边", ambience_trickle: "溪流", ambience_wind: "风声", ambience_birds: "鸟鸣", ambience_dusk: "薄暮",
  mix_morning: "清晨池塘", mix_golden: "金色黄昏", mix_dusk: "暮色池塘", mix_stream_morning: "清晨溪流",
};

export default function Gallery() {
  const [theme, setTheme] = useState<keyof typeof themes>("lagoon");
  const [model, setModel] = useState<keyof typeof models>("frog-red");
  const [sound, setSound] = useState<keyof typeof sounds>("ribbit");
  const modelUrl = `/frog-ferry/models/${theme}-${model}.glb`;
  const imageUrl = `/frog-ferry/themes/${theme}.webp`;
  const soundUrl = `/frog-ferry/audio/${sound}.wav`;

  return <>
    <div className="ff-theme-list" role="group" aria-label="池塘主题">
      {(Object.keys(themes) as (keyof typeof themes)[]).map(id =>
        <button key={id} onClick={() => setTheme(id)} aria-pressed={theme === id}>
          <Image src={`/frog-ferry/themes/${id}.webp`} width={480} height={270} alt="" unoptimized />
          <span>{themes[id]}</span>
        </button>)}
    </div>
    <section className="ff-panel">
      <header><h2>{themes[theme]} · {models[model]}</h2><a href={modelUrl} download><Download size={15} />下载模型</a></header>
      <div className={`ff-stage ff-${theme}`}><ModelView url={modelUrl} /></div>
      <div className="ff-options" role="group" aria-label="模型">
        {(Object.keys(models) as (keyof typeof models)[]).map(id =>
          <button key={id} aria-pressed={model === id} onClick={() => setModel(id)}>{models[id]}</button>)}
      </div>
      <div className="ff-caption"><span>拖动旋转 · 滚轮或双指缩放</span><a href={imageUrl} download>下载主题原图</a></div>
    </section>
    <section className="ff-panel ff-sounds">
      <header><h2>环境音与音效</h2><a href={soundUrl} download><Download size={15} />下载音频</a></header>
      <div><select aria-label="选择音效" value={sound} onChange={e => setSound(e.target.value as keyof typeof sounds)}>
        {Object.entries(sounds).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select><audio key={sound} controls preload="metadata" src={soundUrl} aria-label={sounds[sound]} /></div>
    </section>
  </>;
}
