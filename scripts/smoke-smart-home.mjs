import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const output = fileURLToPath(new URL("../.workflow-data/house-smoke/", import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1460, height: 990 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto((process.env.WORKFLOW_BASE_URL || "http://127.0.0.1:16080") + "/smart-home");
  const button = name => page.getByRole("button", { name, exact: true });
  const room = page.getByLabel("选择房间");
  const canvas = page.locator(".house-canvas canvas");
  await page.waitForFunction(() => document.querySelector(".house-enter")?.disabled === false);
  const morning = await canvas.screenshot();
  assert(morning.length > 6500);
  await page.screenshot({ path: output + "overview.png" });
  await button("黄昏").click();
  assert(!(await canvas.screenshot()).equals(morning));

  await button("观影模式").click();
  assert.equal(await page.getByLabel("落地灯").inputValue(), "12");
  assert.equal(await page.getByLabel("窗帘开合").inputValue(), "0");
  await button("恢复日常").click();
  assert.equal(await page.getByLabel("窗帘开合").inputValue(), "88");
  await page.getByRole("switch", { name: "空调" }).click();
  await page.getByLabel("设定温度").fill("21");
  assert.equal(await page.getByLabel("设定温度").inputValue(), "21");
  await page.getByRole("switch", { name: "弱电示意" }).click();
  await page.getByLabel("弱电点位").selectOption("电视网口");
  await page.getByText("电视柜 · 有线连接至弱电箱").waitFor();
  await page.getByRole("switch", { name: "弱电示意" }).click();

  await button("进入房间").click();
  await page.waitForFunction(() => document.querySelector(".house-stage").dataset.view === "walk");
  await page.screenshot({ path: output + "walk.png" });
  await room.selectOption("entry");
  await canvas.focus();
  await page.keyboard.down("KeyW");
  await page.waitForFunction(() => document.querySelector('[aria-label="选择房间"]').value === "living");
  const zPos = () => +document.querySelector(".house-canvas").dataset.position.split(",")[1];
  await page.waitForFunction(() => +document.querySelector(".house-canvas").dataset.position.split(",")[1] >= 9.34);
  await page.waitForTimeout(350);
  const beforeWall = await page.evaluate(zPos);
  await page.waitForTimeout(400);
  const afterWall = await page.evaluate(zPos);
  await page.keyboard.up("KeyW");
  assert(afterWall >= 9.34 && afterWall <= 9.47);
  assert.equal(afterWall, beforeWall);

  await room.selectOption("middle");
  await page.waitForFunction(() => document.querySelector(".house-canvas").dataset.position === "3.50,4.70");
  await button("返回全屋").click();
  await button("查看户型原图").click();
  await page.locator("dialog[open]").waitFor();
  await page.waitForFunction(() => document.querySelector("dialog img").naturalWidth > 1000);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog").isVisible(), false);

  await page.setViewportSize({ width: 390, height: 844 });
  await button("进入房间").click();
  const forward = button("前进");
  await forward.scrollIntoViewIfNeeded();
  const before = await page.locator(".house-canvas").getAttribute("data-position");
  await forward.hover();
  await page.mouse.down();
  await page.waitForFunction(start => document.querySelector(".house-canvas").dataset.position !== start, before);
  await page.mouse.up();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: output + "mobile.png", fullPage: true });
  assert.deepEqual(errors, []);
  console.log("PASS 3D overview, daylight, movie/daily presets, AC, wiring, doorway, wall collision, teleport, plan dialog, mobile movement and width");
} finally {
  await browser.close();
}
