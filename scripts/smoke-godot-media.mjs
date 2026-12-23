import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";

const projects = JSON.parse(await readFile("src/app/godot-assets/projects.json", "utf8"));
const base = process.env.BASE_URL || "http://127.0.0.1:16080";
const output = ".workflow-data/godot-media-smoke";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 840 } });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  for (const p of projects) {
    const url = base + "/godot-assets/" + p.slug;
    assert.equal((await page.goto(url)).status(), 200);
    await page.getByRole("heading",{name:p.name,exact:true}).waitFor();
    assert.equal(await page.locator("nav a[aria-current=page]").getAttribute("href"),new URL(url).pathname);
    assert.equal(await page.locator('nav a[href^="/godot-assets/"]').count(),10);
    assert.equal(await page.locator(".gd-heading a").getAttribute("href"),"https://github.com/"+p.repo);
    await page.locator(".gd-card").first().click();
    await page.locator("dialog img").evaluate(el=>el.decode());
    assert.ok((await page.locator("dialog img").getAttribute("src")).startsWith("/godot-media/"+p.slug+"/"));
    assert.equal(await page.getByRole("link",{name:"Git 源文件"}).getAttribute("href"),"https://github.com/"+p.repo+"/blob/"+p.rev+"/"+p.lead);
    await page.keyboard.press("Escape");
    await page.getByRole("button",{name:/^音频/}).click();
    await page.locator(".gd-card").first().click();
    await page.waitForFunction(()=>document.querySelector("dialog audio")?.readyState>=1);
    await page.keyboard.press("Escape");
    await page.getByRole("searchbox").fill("__no_such_asset__");
    await page.getByText("本项目没有匹配的素材。").waitFor();
    console.log(p.name, "OK");
  }
  for (const width of [1360,390]) {
    await page.setViewportSize({width,height:840});
    await page.goto(base+"/godot-assets/supertuxworld");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:output+"/"+width+"-gallery.png"});
    await page.getByRole("button",{name:/^模型/}).click();
    await page.getByRole("button",{name:/tux4\.glb/}).click();
    const canvas=page.locator(".gd-model canvas");
    await canvas.waitFor();
    await page.locator(".gd-model span[hidden]").waitFor({state:"attached"});
    const shot=async()=>PNG.sync.read(await canvas.screenshot());
    const first=await shot();
    const colors=new Set();
    for(let i=0;i<first.data.length;i+=16) colors.add(first.data.readUInt32BE(i));
    assert.ok(colors.size>80,"模型应有可见像素");
    const box=await canvas.boundingBox();
    await page.mouse.move(box.x+box.width*.4,box.y+box.height*.5);
    await page.mouse.down(); await page.mouse.move(box.x+box.width*.7,box.y+box.height*.5,{steps:12}); await page.mouse.up();
    const second=await shot();
    assert.notDeepEqual(first.data,second.data);
    await canvas.screenshot({path:output+"/"+width+"-model.png"});
    await page.keyboard.press("Escape");
  }
  assert.equal((await page.goto(base+"/godot-assets/nonexistent")).status(),404);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
