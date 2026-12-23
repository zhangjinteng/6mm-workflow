export const revision = "d59f2f71bc046ac53239a4e590861269e7100a36";
export const repository = "https://github.com/gdquest-demos/godot-open-rpg";
export const root = "/open-rpg-assets/";
export const categories = ["战斗角色", "地图与场景", "地图角色", "角色动画", "道具", "界面与图标", "音乐与音效", "字体", "对话素材", "插件图标"] as const;

export function category(path: string): typeof categories[number] {
  if (path.endsWith(".ttf")) return "字体";
  if (/\.(mp3|ogg|wav)$/.test(path)) return "音乐与音效";
  if (path.endsWith(".anim")) return "角色动画";
  if (path.startsWith("addons/dialogic/Example Assets/")) return "对话素材";
  if (path.startsWith("addons/")) return "插件图标";
  if (path.startsWith("assets/items/")) return "道具";
  if (path.startsWith("overworld/characters/")) return "地图角色";
  if (/^(overworld\/maps|combat\/arenas|media)\//.test(path)) return "地图与场景";
  if (path.startsWith("combat/battlers/") && path.endsWith(".png")) return "战斗角色";
  return "界面与图标";
}

export function assetUrl(path: string) {
  return root + path.split("/").map(encodeURIComponent).join("/");
}

const labels: Record<string, string> = {
  bear: "熊", squirrel: "松鼠", wolf: "狼", bugcat: "虫猫", steppes: "草原战场",
  bomb: "炸弹", coin: "金币", key: "钥匙", wand_blue: "蓝色魔杖", wand_red: "红色魔杖", wand_green: "绿色魔杖",
  ghost: "幽灵", knight: "骑士", wizard: "法师", monk: "修士", smith: "铁匠", thief: "盗贼",
  generic: "旅行者", gobot: "机器人", character_generic: "旅行者动作图集", gobot_field: "机器人动作图集",
  town_tilemap: "小镇地块图集", dungeon_tilemap: "地牢地块图集", "Open-RPG": "项目封面", RESET: "初始姿势",
};

const directions: Record<string, string> = { n: "北", s: "南", e: "东", w: "西" };

export function assetName(path: string) {
  const stem = path.split("/").pop()!.replace(/\.[^.]+$/, "");
  const match = /^(idle|run)_([nsew])$/.exec(stem);
  if (match) return "向" + directions[match[2]] + (match[1] === "idle" ? "待机" : "奔跑");
  return labels[stem] ?? stem;
}
