export const packs = {
  characters: {
    name: "Adventurers",
    repo: "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
    revision: "672074b73ba276876a19e8816ecdc5241817ab47",
    folder: "addons/kaykit_character_pack_adventures",
  },
  dungeon: {
    name: "Dungeon Remastered",
    repo: "https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0",
    revision: "b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07",
    folder: "addons/kaykit_dungeon_remastered",
  },
} as const;

export type Files = { characters: string[]; equipment: string[]; dungeon: string[] };
const names: Record<string, string> = {
  Schoolgirl: "双辫小姑娘", Knight: "骑士", Mage: "法师", Mage2: "法师2", Barbarian: "野蛮人", Rogue: "盗贼", Rogue_Hooded: "兜帽盗贼",
  arrow: "箭矢",
  arrow_bundle: "一捆箭",
  axe_1handed: "单手斧",
  axe_2handed: "双手斧",
  crossbow_1handed: "单手弩",
  crossbow_2handed: "双手弩",
  dagger: "匕首",
  mug_empty: "空酒杯",
  mug_full: "盛满的酒杯",
  quiver: "箭袋",
  shield_badge: "纹章盾",
  shield_badge_color: "纹章盾（彩色）",
  shield_round: "圆盾",
  shield_round_barbarian: "野蛮人圆盾",
  shield_round_color: "圆盾（彩色）",
  shield_spikes: "尖刺盾",
  shield_spikes_color: "尖刺盾（彩色）",
  shield_square: "方盾",
  shield_square_color: "方盾（彩色）",
  smokebomb: "烟雾弹",
  spellbook_closed: "魔法书（合上）",
  spellbook_open: "魔法书（翻开）",
  staff: "法杖",
  sword_1handed: "单手剑",
  sword_2handed: "双手剑",
  sword_2handed_color: "双手剑（彩色）",
  wand: "魔杖",
};

export function title(file: string) {
  const stem = file.replace(/(\.gltf)?\.glb$|\.gltf$/i, "");
  return names[stem] ?? stem.replaceAll("_", " ");
}
