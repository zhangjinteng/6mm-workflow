import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { PNG } from "pngjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, ".workflow-data/pet-smoke");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, args: ["--enable-unsafe-swiftshader"] });
let checks = 0;
const passed = message => { checks++; console.log("PASS " + message); };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => requests.push({ method: request.method(), url: request.url() }));
  await page.goto((process.env.PET_BASE_URL || "http://127.0.0.1:16080") + "/pets");
  const stage = page.locator(".pet-stage");
  const info = () => stage.evaluate(el => ({ x: +el.dataset.x, y: +el.dataset.y, state: el.dataset.state, width: +el.dataset.petWidth, height: +el.dataset.petHeight }));
  const idle = () => page.waitForFunction(() => document.querySelector(".pet-stage")?.dataset.state === "idle", null, { timeout: 8000 });
  const ready = () => page.waitForFunction(() => document.querySelector("button.pet-primary")?.disabled === false, null, { timeout: 20000 });
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  await ready(); await idle();
  assert.equal(await stage.locator("canvas").count(), 1);
  const first = await stage.locator("canvas").screenshot();
  const png = PNG.sync.read(first);
  let bright = 0;
  for (let i = 0; i < png.data.length; i += 4) if (png.data[i] > 115 && png.data[i + 1] > 100 && png.data[i + 2] > 100) bright++;
  assert(bright > 1000, "actual character pixels must be present");
  await wait(210);
  assert(!first.equals(await stage.locator("canvas").screenshot()), "breathing must change rendered pixels");
  passed("nonblank PixiJS canvas and animated character pixels");

  let bounds = await stage.boundingBox(), pet = await info();
  await page.mouse.click(bounds.x + pet.x, bounds.y + pet.y - pet.height * 0.45);
  await page.waitForFunction(() => document.querySelector(".pet-stage").dataset.state === "jumping", null, { timeout: 2000 });
  await idle();
  passed("clicking the character jumps and lands");

  await page.mouse.click(bounds.x + 125, bounds.y + bounds.height - 55);
  await page.waitForFunction(() => document.querySelector(".pet-stage").dataset.state === "running", null, { timeout: 2000 });
  await idle();
  pet = await info();
  assert(Math.abs(pet.x - 125) < 2);
  passed("clicking the ground runs to the target");

  await stage.focus(); const beforeKey = await info();
  await page.keyboard.down("ArrowRight"); await wait(350); await page.keyboard.up("ArrowRight");
  assert((await info()).x > beforeKey.x + 20);
  await page.keyboard.press("Space");
  await page.waitForFunction(() => document.querySelector(".pet-stage").dataset.state === "jumping", null, { timeout: 2000 });
  await idle();
  await page.keyboard.press("b");
  assert.match(await page.locator(".pet-events").innerText(), /键盘反馈/);
  passed("arrow movement, space jump and typing feedback");

  await page.keyboard.down("ArrowRight"); await wait(100);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  const stopped = await info(); await wait(240);
  assert.equal((await info()).x, stopped.x);
  await page.keyboard.up("ArrowRight");
  passed("blur clears held keys and prevents stuck movement");

  await page.getByRole("checkbox", { name: "页面键盘响应" }).uncheck();
  await stage.focus(); const disabledKey = await info();
  await page.keyboard.down("ArrowLeft"); await wait(220); await page.keyboard.up("ArrowLeft");
  assert.equal((await info()).x, disabledKey.x);
  await page.getByRole("checkbox", { name: "页面键盘响应" }).check();
  await page.evaluate(() => { const field = document.createElement("input"); field.id = "pet-input-test"; document.body.appendChild(field); field.focus(); });
  await page.keyboard.type("wasd sample");
  assert.equal((await info()).x, disabledKey.x);
  await page.evaluate(() => document.getElementById("pet-input-test").remove());
  passed("keyboard toggle and editable-field isolation");

  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await page.waitForFunction(() => document.querySelector(".pet-stage").dataset.state === "paused");
  const frozen = await stage.locator("canvas").screenshot(); await wait(180);
  assert(frozen.equals(await stage.locator("canvas").screenshot()));
  await page.getByRole("button", { name: "继续", exact: true }).click(); await idle();
  passed("pause freezes animation pixels and resume works");

  await page.getByRole("checkbox", { name: "跟随鼠标" }).check();
  await stage.scrollIntoViewIfNeeded(); bounds = await stage.boundingBox();
  const previous = await info();
  await page.mouse.move(bounds.x + bounds.width - 120, bounds.y + bounds.height - 70);
  await wait(400); assert((await info()).x > previous.x);
  await page.getByRole("checkbox", { name: "跟随鼠标" }).uncheck();
  await idle();
  passed("mouse-follow toggle moves toward pointer");

  await stage.scrollIntoViewIfNeeded(); bounds = await stage.boundingBox();
  pet = await info();
  await page.mouse.move(bounds.x + pet.x, bounds.y + pet.y - pet.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(bounds.x + pet.x - 130, bounds.y + pet.y - pet.height * 0.4, { steps: 6 });
  await page.mouse.up();
  assert((await info()).x < pet.x - 80);
  assert.match(await page.locator(".pet-events").innerText(), /拖动/);
  passed("dragging repositions the pet");

  const picker = page.getByLabel("上传角色图片");
  const uploadError = page.locator(".pet-error[role='alert']");
  await picker.setInputFiles({ name: "invalid.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await uploadError.waitFor();
  assert.match(await uploadError.innerText(), /PNG/);
  await page.getByRole("button", { name: "关闭提示" }).click();
  await picker.setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await uploadError.waitFor();
  assert.match(await uploadError.innerText(), /内容/);
  await page.getByRole("button", { name: "关闭提示" }).click();
  const empty = PNG.sync.write(new PNG({ width: 16, height: 16 }));
  await picker.setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: empty });
  await uploadError.waitFor();
  assert.match(await uploadError.innerText(), /完全透明/);
  await page.getByRole("button", { name: "关闭提示" }).click();
  passed("SVG, forged raster and fully transparent images are rejected");

  const fixture = await readFile(path.join(root, "public/pets/cloud-kitten.png"));
  await picker.setInputFiles({ name: "my-kitten.png", mimeType: "image/png", buffer: fixture });
  await ready();
  await page.getByRole("status").filter({ hasText: "已保存到本机" }).waitFor();
  assert.equal(await page.locator(".pet-profile strong").innerText(), "my-kitten");
  assert.match(await page.getByAltText("当前角色预览").getAttribute("src"), /^blob:/);
  assert((await info()).height > 100);
  await page.getByRole("slider", { name: "角色大小" }).focus();
  await page.getByRole("slider", { name: "角色大小" }).press("End");
  await page.getByRole("status").filter({ hasText: "已保存到本机" }).waitFor();
  await page.reload(); await ready();
  assert.equal(await page.locator(".pet-profile strong").innerText(), "my-kitten");
  assert.equal(await page.getByRole("slider", { name: "角色大小" }).inputValue(), "260");
  assert(!requests.some(request => request.method === "POST" && !request.url.includes("__nextjs")), "no image is uploaded to server");
  passed("real upload, trimmed alpha, local image/settings persistence and no server upload");
  await page.screenshot({ path: path.join(output, "desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 }); await wait(250);
  bounds = await stage.boundingBox(); pet = await info();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert(pet.x >= pet.width / 2 && pet.x + pet.width / 2 <= bounds.width);
  await stage.tap({ position: { x: 60, y: bounds.height - 45 } }); await idle();
  await page.screenshot({ path: path.join(output, "mobile.png"), fullPage: true });
  passed("mobile layout, resized bounds and touch interaction");

  await page.getByRole("button", { name: "恢复示例" }).click(); await ready();
  assert.equal(await page.locator(".pet-profile strong").innerText(), "云朵");
  await page.getByRole("link", { name: "工作流节点", exact: false }).click();
  await page.waitForURL("**/nodes");
  await page.goBack(); await ready();
  assert.equal(await page.locator(".pet-stage canvas").count(), 1);
  assert.deepEqual(errors, []);
  passed("sample restore, route cleanup/remount and no browser errors");
  await context.close();

  const reduced = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  const reducedPage = await reduced.newPage();
  await reducedPage.goto((process.env.PET_BASE_URL || "http://127.0.0.1:16080") + "/pets");
  await reducedPage.waitForFunction(() => document.querySelector("button.pet-primary")?.disabled === false);
  assert.equal(await reducedPage.getByRole("checkbox", { name: "呼吸动画" }).isChecked(), false);
  await reduced.close();
  passed("reduced-motion preference disables breathing by default");
  console.log(`${checks} browser checks passed; screenshots: ${output}`);
} finally { await browser.close(); }
