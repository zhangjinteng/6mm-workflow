# 2D 桌宠动作包

入口：`http://127.0.0.1:16080/pets`。选择内置角色“AFK 少侠”或“Baston”后，右侧提供五种动作；单图上传和云朵示例仍可独立使用。

## 交互

| 操作 | 单图角色 | 动作包角色 |
| --- | --- | --- |
| 点击人物 | 弹跳 | 攻击一次 |
| 点击场地、方向键或 WASD | 移动 | 播放跑步序列并移动 |
| 空格 | 弹跳 | 位移弹跳，不生成新姿势 |
| J | 普通字符反馈 | 攻击一次 |
| H | 普通字符反馈 | 受击闪红，可打断攻击 |
| C | 普通字符反馈 | 切换战斗准备姿态 |
| 右侧待机按钮 | 不适用 | 停止移动、攻击并退出战斗姿态 |

攻击与受击优先于移动；攻击期间不重复触发。攻击结束回到待机，或恢复已开启的战斗姿态。暂停同时冻结动画帧与动作计时。键盘只作用于当前页面，不拦截输入框、系统快捷键和输入法组合输入。

## ZIP 格式

`pet.json` 必须位于 ZIP 根目录；图片可以放在子目录内。仅支持包内相对路径，不支持远程 URL、脚本、SVG 和路径穿越。

```json
{
  "version": 1,
  "name": "我的角色",
  "facing": "right",
  "animations": {
    "idle": { "fps": 1, "frames": ["idle.png"] },
    "move": { "fps": 8, "frames": ["run/01.png", "run/02.png"] },
    "attack": { "fps": 6, "frames": ["attack/01.png", "attack/02.png"] },
    "combat": { "fps": 1, "frames": ["combat.png"] }
  }
}
```

- `idle`、`move`、`attack`、`combat` 必填；可选 `hurt` 使用相同格式。
- 待机、跑步、战斗姿态循环播放；攻击和可选受击帧不循环。
- 未提供 `hurt` 图片时使用待机或战斗图片叠加闪红。
- `facing` 可为 `right`、`left`、`front`，默认 `front`。侧向角色随移动方向水平翻转。
- 每组 1–32 帧，合计最多 96 帧，帧率 1–30 FPS。
- ZIP 压缩大小和实际解压总量均最多 25 MiB；单文件解压最多 8 MiB，`pet.json` 最多 64 KiB，含目录最多 128 项。
- 每张图片最长边最多 2048 像素，所有独立图片总计最多 1600 万像素。
- 所有帧必须具有相同画布尺寸，并自行保持人物比例与脚底锚点一致。导入不会独立裁剪或缩放各帧。
- 支持 PNG/JPEG/WebP。所有声明的图片必须存在；未声明图片会被拒绝。可以额外携带 JSON、MD、TXT 说明文件，但也计入解压大小限制。
- 导入失败保留原角色，不提交部分资源。图片和完整 ZIP 保存在当前浏览器的 IndexedDB，不上传服务器。

## AFK-RPG 资源

原资源和来源记录位于 `public/pets/afk-hero/`。本次使用以用户确认已获得授权为依据，未独立验证书面许可；上游仍为 All Rights Reserved，不因本次集成变成开放授权。

仅接入 PNG，不复制 Godot 战斗代码。原始素材中四个攻击文件实际复用了待机和战斗两张图；动作间已有的造型、服装和尺度差异予以保留，不宣称是四个不同攻击姿势或重新生成的流畅动画。

内置角色提供“下载动作包”，下载包含原许可和来源说明。资源或 `pet.json` 变更后，可在项目根目录执行 `pnpm exec tsx scripts/package-pet-hero.ts` 重新生成 ZIP；该命令不访问网络，也不上传文件。

## Baston Labatte

选择 Baston 时按需加载 Three.js 和 `public/pets/baston/baston.glb`。角色来自 Castagne v0.58，包含蒙皮网格、骨骼、贴图和九段动画。待机使用 Stand。移动依次播放 RunStart、Run、RunStop。J 挥棒，C 播放并保持防御姿势，H 可打断攻击并播放受击。空格使用 Jumpsquat 起跳、AirIdle 腾空，并复用 Jumpsquat 落地。脚底位置、拖动和跳跃轨迹由桌宠场地控制，暂停冻结动画与位移。退出模型角色时释放 Three.js 场景、纹理及 WebGL 上下文。

“下载序列帧动作包”提供之前的二维兼容 ZIP，导入后以序列帧播放。GLB 仅用于内置角色。模型、肖像及序列帧使用 CC BY-NC-SA 4.0，详见角色旁的署名及 `public/pets/baston/NOTICE.txt`。商业用途需要另获授权。

## 验证

保持 16080 服务运行后执行：

```sh
pnpm test:pets
pnpm test:pet-actions
```

两套测试使用隔离浏览器配置，不修改日常浏览器的桌宠。可通过 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 指定已有 Chromium 可执行文件；测试截图保存在 `.workflow-data/pet-smoke/`。
