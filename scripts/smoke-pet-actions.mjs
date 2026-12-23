import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import JSZip from "jszip";
import { PNG } from "pngjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, ".workflow-data/pet-smoke");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, args: ["--enable-unsafe-swiftshader"] });
const base = process.env.PET_BASE_URL || "http://127.0.0.1:16080";
let checks = 0;
const passed = text => { checks++; console.log("PASS " + text); };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, hasTouch: true });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  await page.goto(base + "/pets");
  const stage = page.locator(".pet-stage"), canvas = stage.locator("canvas");
  const ready = () => page.waitForFunction(() => document.querySelector("button.pet-primary")?.disabled === false, null, { timeout: 20000 });
  const action = value => page.waitForFunction(action => document.querySelector(".pet-stage")?.dataset.action === action, value, { timeout: 5000 });
  const info = () => stage.evaluate(el => ({ ...el.dataset }));
  const button = name => page.locator(".pet-action-list").getByRole("button", { name: new RegExp(name) });
  await ready();
  await page.getByRole("radio", { name: "AFK 少侠" }).click(); await ready(); await action("idle");
  assert.equal(await page.locator(".pet-profile strong").innerText(), "AFK 少侠");
  const source = PNG.sync.read(await canvas.screenshot());
  let pixels = 0;
  for (let i = 0; i < source.data.length; i += 4) if (source.data[i] > 100 && source.data[i + 1] > 60) pixels++;
  assert(pixels > 500, "actual hero artwork must be visible");
  passed("authorized hero loads real textures and all five action controls");

  await button("移动").click(); await action("move");
  const frames = new Set();
  for (let i = 0; i < 6; i++) { await wait(90); frames.add((await info()).frame); }
  assert(frames.size > 2); assert.equal((await info()).frames, "6");
  await button("待机").click(); await action("idle");
  passed("six-frame run advances actual frames and returns to idle");

  await button("战斗准备").click(); await action("combat");
  await stage.focus(); await page.keyboard.press("j"); await action("attack");
  assert.equal((await info()).frames, "4");
  await page.waitForFunction(() => +document.querySelector(".pet-stage").dataset.frame >= 1, null, { timeout: 1000 });
  await page.screenshot({ path: path.join(output, "hero-attack.png"), fullPage: true });
  await action("combat");
  passed("J attacks once and automatically restores combat stance");

  await button("待机").click(); await action("idle");
  await stage.scrollIntoViewIfNeeded();
  let rect = await stage.boundingBox(), pet = await info();
  await page.mouse.click(rect.x + +pet.x, rect.y + +pet.y - +pet.petHeight * 0.5);
  await action("attack"); await action("idle");
  passed("clicking the action character attacks instead of jumping");

  await stage.focus(); await page.keyboard.press("c"); await action("combat");
  await page.keyboard.press("j"); await action("attack");
  await page.keyboard.press("h"); await action("hurt");
  const hurt = await canvas.screenshot();
  await action("combat");
  assert(!hurt.equals(await canvas.screenshot()));
  passed("H interrupts attack with visible hurt tint, then recovers");

  await button("攻击").click(); await action("attack");
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await page.waitForFunction(() => document.querySelector(".pet-stage").dataset.state === "paused");
  const frozen = await canvas.screenshot(), stoppedFrame = (await info()).frame;
  await wait(350);
  assert.equal((await info()).frame, stoppedFrame);
  assert(frozen.equals(await canvas.screenshot()));
  await page.getByRole("button", { name: "继续", exact: true }).click(); await action("combat");
  passed("pause freezes both frame playback and action timers");

  await page.getByRole("status").filter({ hasText: "已保存到本机" }).waitFor();
  await page.reload(); await ready();
  assert.equal(await page.locator(".pet-profile strong").innerText(), "AFK 少侠");
  assert.equal(await page.getByRole("radio", { name: "AFK 少侠" }).getAttribute("aria-checked"), "true");
  passed("built-in hero selection survives reload");

  const file = path.join(root, "public/pets/afk-hero/afk-hero.zip");
  await page.getByLabel("导入动作包文件").setInputFiles(file); await ready();
  await page.getByRole("status").filter({ hasText: "已保存到本机" }).waitFor();
  await page.reload(); await ready();
  assert.equal(await page.locator(".pet-profile strong").innerText(), "AFK 少侠");
  await button("攻击").click(); await action("attack"); await action("idle");
  passed("ZIP import persists its complete frames and reloads playable actions");

  const zip = await JSZip.loadAsync(await readFile(file));
  zip.remove("hero_move_anim_06.png");
  await page.getByLabel("导入动作包文件").setInputFiles({ name: "broken.zip", mimeType: "application/zip", buffer: await zip.generateAsync({ type: "nodebuffer" }) });
  const error = page.locator(".pet-error[role='alert']"); await error.waitFor();
  assert.match(await error.innerText(), /缺少图片/);
  await page.getByRole("button", { name: "关闭提示" }).click();
  const unequal = await JSZip.loadAsync(await readFile(file));
  unequal.file("hero_move_anim_06.png", PNG.sync.write(new PNG({ width: 16, height: 16 })));
  await page.getByLabel("导入动作包文件").setInputFiles({ name: "unequal.zip", mimeType: "application/zip", buffer: await unequal.generateAsync({ type: "nodebuffer" }) });
  await error.waitFor(); assert.match(await error.innerText(), /相同.*尺寸/);
  await page.getByRole("button", { name: "关闭提示" }).click();
  await button("攻击").click(); await action("attack"); await action("idle");
  passed("bad archives and unequal frame sizes leave the existing character intact");

  const withHurt = await JSZip.loadAsync(await readFile(file));
  const descriptor = JSON.parse(await withHurt.file("pet.json").async("string"));
  descriptor.animations.hurt = { fps: 2, frames: ["hero_idle_v2.png", "hero_combat_pose_v2.png"] };
  withHurt.file("pet.json", JSON.stringify(descriptor));
  await page.getByLabel("导入动作包文件").setInputFiles({ name: "with-hurt.zip", mimeType: "application/zip", buffer: await withHurt.generateAsync({ type: "nodebuffer" }) }); await ready();
  await button("受击").click(); await action("hurt");
  await wait(550);
  assert.equal((await info()).action, "hurt");
  assert.equal((await info()).frames, "2");
  assert.equal((await info()).frame, "1");
  await action("idle");
  await page.getByLabel("导入动作包文件").setInputFiles(file); await ready();
  passed("optional hurt frames play their full configured duration");

  const modelResponse = page.waitForResponse(r => r.url().endsWith("/pets/baston/baston.glb"));
  const bastonStart = Date.now();
  await page.getByRole("radio", { name: "Baston" }).click();
  await ready(); await action("idle");
  await page.locator(".pet-model-canvas").waitFor();
  assert((await modelResponse).ok());
  const clip = name => page.waitForFunction(n => document.querySelector(".pet-stage")?.dataset.modelClip === n, name);
  await clip("Stand");
  console.log("Baston first visible model (local, ms):", Date.now() - bastonStart);
  assert.equal(await page.locator(".pet-profile strong").innerText(), "Baston Labatte");
  await stage.evaluate(el => {
    window.petClipHistory = [];
    new MutationObserver(() => {
      const c = el.dataset.modelClip;
      if (window.petClipHistory.at(-1) !== c) window.petClipHistory.push(c);
    }).observe(el, { attributes: true, attributeFilter: ["data-model-clip"] });
  });
  await stage.focus(); await page.keyboard.down("ArrowLeft"); await clip("Run");
  await page.keyboard.up("ArrowLeft"); await clip("Stand");
  await page.keyboard.press("Space"); await clip("AirIdle"); await clip("Stand");
  assert.match((await page.evaluate(() => window.petClipHistory)).join(","), /RunStart,Run,RunStop,Stand,Jumpsquat,AirIdle,Jumpsquat,Stand/);
  await button("战斗准备").click(); await clip("B-BlockStand");
  await button("挥棒").click(); await clip("N-BatSwing");
  await stage.focus(); await page.keyboard.press("h"); await clip("H-HitstunStand"); await clip("B-BlockStand");
  await button("待机").click(); await clip("Stand");
  const modelCanvas = page.locator(".pet-model-canvas");
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  const pausedModel = await modelCanvas.screenshot();
  await wait(200);
  assert(pausedModel.equals(await modelCanvas.screenshot()));
  await page.getByRole("button", { name: "继续", exact: true }).click();
  await page.reload(); await ready(); await clip("Stand");
  assert.equal(await page.getByRole("radio", { name: "Baston" }).getAttribute("aria-checked"), "true");
  await stage.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(output, "baston.png"), fullPage: true });
  const savedContext = await modelCanvas.evaluateHandle(c => c.getContext("webgl2"));
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "下载序列帧动作包" }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), "baston.zip");
  const downloaded = await download.path();
  const bastonZip = await JSZip.loadAsync(await readFile(downloaded));
  assert.match(await bastonZip.file("NOTICE.txt").async("string"), /NonCommercial-ShareAlike/);
  await page.getByLabel("导入动作包文件").setInputFiles({ name: "baston.zip", mimeType: "application/zip", buffer: await readFile(downloaded) });
  await ready(); await action("idle");
  assert.equal(await page.locator(".pet-profile strong").innerText(), "Baston Labatte");
  assert.equal((await info()).frames, "12");
  assert.equal(await modelCanvas.count(), 0);
  await page.waitForFunction(gl => gl.isContextLost(), savedContext);
  await savedContext.dispose();
  passed("Baston GLB animates run and jump phases, interrupts, pauses, restores, releases WebGL, and reimports its separate sprite pack");

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 }); await wait(180);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await button("战斗准备").click(); await action("combat");
    await stage.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, `hero-mobile-${width}.png`), fullPage: true });
    await button("待机").click(); await action("idle");
  }
  passed("390px and 320px mobile layouts keep action controls usable");

  await page.getByRole("radio", { name: "云朵", exact: true }).click(); await ready();
  assert.equal(await page.locator(".pet-action-list").count(), 0);
  await stage.scrollIntoViewIfNeeded(); rect = await stage.boundingBox(); pet = await info();
  await page.mouse.click(rect.x + +pet.x, rect.y + +pet.y - +pet.petHeight * 0.4);
  await page.waitForFunction(() => document.querySelector(".pet-stage").dataset.state === "jumping");
  assert.deepEqual(errors, []);
  passed("switching back preserves single-image jump behavior and cleans pack textures");
  console.log(`${checks} action browser checks passed`);
  await context.close();
} finally { await browser.close(); }
