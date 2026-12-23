import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin=process.env.WORKFLOW_URL || "http://127.0.0.1:16080";
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
try {
  for(const mobile of [false,true]){
    const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile});
    const errors=[];p.on("pageerror",e=>errors.push(e.message));
    const controls=p.getByRole("group",{name:"角色动作"});
    async function play(){
      await controls.getByRole("button").first().waitFor();
      const buttons=controls.getByRole("button");
      const texts=await buttons.allTextContents();
      for(const text of texts)assert(/\p{Script=Han}/u.test(text)&&!/[A-Za-z]|^动作 \d+$/.test(text),text);
      const last=buttons.last();
      await last.click();await last.click();
      assert.equal(await last.getAttribute("aria-pressed"),"true");
      assert.equal(await controls.getByRole("button",{pressed:true}).count(),1);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      return texts.length;
    }
    await p.goto(origin+"/kaykit");assert(await play()>10);
    await p.goto(origin+"/four-star-road");assert(await play()>1);
    const model=p.getByRole("combobox",{name:"模型"});
    const staticOption=await model.locator("option").filter({hasText:"静态"}).first().getAttribute("value");
    await model.selectOption(staticOption);assert.equal(await controls.count(),0);
    await p.goto(origin+"/mario");
    await p.getByRole("button",{name:"预览 Assets/Sprites/Players/Mario/Small.png",exact:true}).click();
    await play();await controls.getByRole("button",{name:"移动",exact:true}).click();
    const frame=p.locator(".mr-stage span img");
    await frame.waitFor();const start=await frame.getAttribute("style");
    await p.waitForFunction(style=>document.querySelector(".mr-stage span img")?.getAttribute("style")!==style,start);
    await controls.getByRole("button",{name:"原始图集"}).click();assert.equal(await frame.count(),0);
    await p.goto(origin+"/godot-assets/supertuxworld");await p.getByRole("searchbox").fill("tux4.glb");
    await p.locator(".gd-card").first().click();assert.equal(await play(),11);
    assert.deepEqual(errors,[]);await p.close();
  }
  console.log("桌面与手机动作按钮检查通过：KayKit、四星之路、马里奥、SuperTuxWorld");
}finally{await browser.close()}
