import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";

const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args:["--enable-unsafe-swiftshader"]});
const output = ".workflow-data/turbokart-smoke";
try {
  await mkdir(output, {recursive:true});
  for (const [width,height] of [[1440,900],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height}, reducedMotion:"reduce"});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto((process.env.BASE_URL || "http://127.0.0.1:16080")+"/turbokart");
    const host = page.locator(".kart-canvas");
    const car = page.getByRole("combobox", {name:"选择车辆"});
    const pick = (name) => page.getByRole("button",{name:new RegExp("^"+name+" ")}).click();
    const mode = (name) => page.getByRole("button",{name,exact:true}).click();
    const ready = async (driver,kart,view) => {
      await host.locator(`xpath=self::*[@data-model="${driver}" and @data-vehicle="${kart}" and @data-mode="${view}" and not(@aria-busy)]`).waitFor();
      await host.scrollIntoViewIfNeeded();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    };
    const snap = async (suffix) => PNG.sync.read(await host.screenshot({path:`${output}/${width}-${suffix}.png`}));
    function difference(a,b) {
      assert.equal(a.data.length,b.data.length);
      let count=0;
      for(let i=0;i<a.data.length;i+=4) if(Math.max(...[0,1,2].map(k=>Math.abs(a.data[i+k]-b.data[i+k])))>12)count++;
      return count/(a.width*a.height);
    }
    await ready("ember","ember","pair");
    const initial = await snap("default");
    await car.selectOption("torque");await ready("ember","torque","pair");
    const mixed=await snap("mixed");
    assert.ok(difference(initial,mixed)>0.01);
    await mode("仅车辆");await ready("ember","torque","kart");
    const bare=await snap("vehicle");
    await pick("Mochi");await ready("mochi","torque","kart");
    assert.ok(difference(bare,await snap("vehicle-after-driver"))<0.001);
    await mode("驾驶展示");await ready("mochi","torque","pair");
    assert.ok(difference(bare,await snap("mochi-torque"))>0.002);
    await mode("仅车手");await ready("mochi","torque","driver");
    const portrait=await snap("portrait");
    await car.selectOption("maple");await ready("mochi","maple","driver");
    assert.ok(difference(portrait,await snap("portrait-after-car"))<0.001);
    await pick("Sophia");await car.selectOption("sea-breeze");await mode("驾驶展示");
    await ready("gdquest-sophia","sea-breeze","pair");
    await snap("guest");
    await pick("海风");await car.selectOption("bruno");await ready("sea-breeze","bruno","pair");
    await snap("sea-breeze");
    await mode("仅车辆");await ready("sea-breeze","bruno","kart");
    const bruno = await snap("bruno-bare");
    for (const [name,id] of [["骑士","Knight"],["法师","Mage"],["野蛮人","Barbarian"],["游侠","Rogue"],["兜帽游侠","Rogue_Hooded"],
      ["骷髅兵","Skeleton_Minion"],["骷髅战士","Skeleton_Warrior"],["骷髅法师","Skeleton_Mage"],["骷髅游侠","Skeleton_Rogue"]]) {
      await pick(name);
      await mode("驾驶展示");await ready("kaykit-"+id,"bruno","pair");
      assert.ok(difference(bruno,await snap(id+"-driving"))>0.002);
      await mode("仅车手");await ready("kaykit-"+id,"bruno","driver");
      const standing=await snap(id+"-standing");
      assert.ok(difference(standing,portrait)>0.01);
    }
    await page.emulateMedia({reducedMotion:"no-preference"});
    const idle = await snap("skeleton-idle-before");
    await page.waitForTimeout(600);
    assert.ok(difference(idle,await snap("skeleton-idle-after"))>0.00005, "skeleton idle animation must move");
    const canvas = await host.boundingBox();
    const beforeOrbit = await snap("skeleton-before-orbit");
    await page.mouse.move(canvas.x+canvas.width*.5,canvas.y+canvas.height*.5);
    await page.mouse.down();
    await page.mouse.move(canvas.x+canvas.width*.75,canvas.y+canvas.height*.55,{steps:12});
    await page.mouse.up();
    assert.ok(difference(beforeOrbit,await snap("skeleton-after-orbit"))>0.01,"skeleton view must rotate");
    await page.getByRole("button",{name:"重置视角"}).click();
    assert.equal(await car.inputValue(),"bruno");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    assert.deepEqual(errors,[]);
    console.log(width+"px: driver, kart, mixed pairs, guests and mode isolation passed");
    await page.close();
  }
} finally {await browser.close();}
