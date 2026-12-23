import assert from "node:assert/strict";
import { readdir, readFile, mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import { PNG } from "pngjs";

const origin=process.env.WORKFLOW_URL||"http://127.0.0.1:16080",root="public/thread-ripper-media/assets",out=await mkdtemp(path.join(tmpdir(),"thread-gallery-"));
const entries=await readdir(root,{recursive:true,withFileTypes:true}),models=new Map();
const color=process.argv.includes("--color");
let files=0;
for(const e of entries.filter(x=>x.isFile())){
  const local=path.join(e.parentPath,e.name),f=path.relative(root,local),data=await readFile(local);
  const r=await fetch(origin+"/thread-ripper-media/assets/"+f);assert.equal(r.status,200,f);
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(data),f);files++;
  if(color && /\.(glb|png|jpg)$/.test(f)){
    const response=await fetch(origin+"/thread-ripper-media/color/"+f);
    assert.equal(response.status,200,f);const copy=Buffer.from(await response.arrayBuffer());
    assert(!data.equals(copy),f);
    if(f.endsWith(".glb")){
      assert.deepEqual(data.subarray(20+data.readUInt32LE(12)),copy.subarray(20+copy.readUInt32LE(12)),f+" skeleton/animation buffer");
    }
  }
  if(f.endsWith(".glb")){const doc=JSON.parse(data.toString("utf8",20,20+data.readUInt32LE(12)));
    assert(doc.skins.length&&doc.animations.every(a=>a.channels.length&&a.samplers.length));
    models.set(f,doc.animations.map(a=>a.name))}
}
assert.equal(files,252);assert.equal(models.size,7);
const errors=[],b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
try{for(const mobile of [false,true]){
 const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1360,height:900},hasTouch:mobile});
 page.on("pageerror",e=>errors.push(e.message));
 page.on("console",msg=>{if(msg.type()==="error"&&/shader|WebGLProgram/i.test(msg.text()))errors.push(msg.text())});
 await page.goto(origin);await page.getByRole("link",{name:color?"断线者彩色素材库":"断线者素材库",exact:true}).click();
 const picker=page.getByRole("group",{name:"动作",exact:true});
 const action=n=>picker.locator(`button[value="${n}"]`);
 await picker.locator('button[value="Idle"][aria-pressed="true"]:enabled').waitFor();
 const stage=page.frameLocator(".tr-stage iframe").locator("canvas");
 await page.getByRole("button",{name:"暂停",exact:true}).click();
 await page.frameLocator(".tr-stage iframe").locator('canvas[data-paused="true"]').waitFor();
 const before=await stage.screenshot();
 if(color){
   const shot=PNG.sync.read(before);let colored=0;
   for(let i=0;i<shot.data.length;i+=4)if(Math.max(...shot.data.subarray(i,i+3))-Math.min(...shot.data.subarray(i,i+3))>50)colored++;
   assert(colored>shot.width*shot.height*.005,"没有渲染出彩色角色");
   assert((await page.locator(".tr-inspect header a").getAttribute("href")).includes("/color/models/"));
   await writeFile(path.join(out,mobile?"hero-mobile.png":"hero-desktop.png"),before);
 }
 await page.waitForTimeout(130);assert(before.equals(await stage.screenshot()),"暂停后画布仍在运动");
 await page.getByRole("button",{name:"播放",exact:true}).click();
 await action("Attack1").click();await page.waitForTimeout(170);
 const after=await stage.screenshot();const a=PNG.sync.read(before),c=PNG.sync.read(after);
 let diff=0,colors=new Set();for(let i=0;i<c.data.length;i+=4){colors.add(c.data.readUInt32BE(i));if(Math.abs(a.data[i]-c.data[i])>10)diff++}
 await page.getByLabel("速度").selectOption("0.25");await action("Dash").click();
 await page.getByRole("button",{name:"暂停",exact:true}).click();
 await page.getByRole("button",{name:"重播当前动作",exact:true}).click();
 await page.frameLocator(".tr-stage iframe").locator('canvas[data-clip="Dash"][data-pose="Dash"][data-paused="false"]').waitFor();
 assert.equal(await page.getByLabel("速度").inputValue(),"0.25");
 assert(colors.size>50&&diff>60,"模型未渲染或未动");await writeFile(path.join(out,mobile?"mobile.png":"desktop.png"),await page.screenshot());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(!mobile){let clips=0;for(const [f,names] of models){const id=f.split("/")[1].split(".")[0];
   await page.locator('.tr-actors button').filter({has:page.locator('img[src$="/'+id+'.jpg"]')}).click();
   await picker.locator('button[value="Idle"][aria-pressed="true"]:enabled').waitFor();
   assert.deepEqual(await picker.getByRole("button").evaluateAll(bs=>bs.map(b=>b.value)),names);
   for(const n of names){await action(n).click();
     await page.frameLocator(".tr-stage iframe").locator(`canvas[data-actor="${id}"][data-clip="${n}"]`).waitFor();
     const take=await stage.evaluate(c=>({...c.dataset}));
     if(n!=="Throw")assert.equal(take.pose,n,id+"/"+n);
     if(id==="hero"&&n.startsWith("Attack"))assert(+take.effects>0,"没有挥爪特效");
     if(n==="Dash")assert(+take.ghosts>0&&+take.effects>0,"没有突进残影或速度线");
     assert.equal(await picker.getByRole("button",{pressed:true}).getAttribute("value"),n);clips++}
 }assert.equal(clips,40);
 for(const [name,count] of [["场景",filesIn("env")],["插画与图鉴",filesIn("art")],["界面图标",filesIn("ui")]]){
   await page.locator(".tr-tabs button").filter({hasText:name}).click();assert.equal(await page.locator(".tr-grid button").count(),count);
   await page.locator(".tr-grid button").first().click();await page.locator("dialog[open] img").evaluate(img=>img.decode());await page.getByRole("button",{name:"关闭",exact:true}).click()
 }
 await page.locator(".tr-tabs button").filter({hasText:"配乐与音效"}).click();assert.equal(await page.locator("audio").count(),32);
 await page.locator("audio").first().evaluate(async el=>{el.muted=true;await el.play();el.pause()});
 await page.locator(".tr-tabs button").filter({hasText:"字体"}).click();assert.equal(await page.locator(".tr-font").count(),3);
 }
 await page.close();
}assert.deepEqual(errors,[]);console.log({files,clips:40,screenshots:out})}finally{await b.close()}
function filesIn(group){return entries.filter(e=>e.isFile()&&path.relative(root,path.join(e.parentPath,e.name)).startsWith(group+"/")).length}

