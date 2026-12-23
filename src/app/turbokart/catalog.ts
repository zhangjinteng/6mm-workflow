import { CHARACTERS } from "./upstream/characters";

export const ember = CHARACTERS[0];
export const seaBreeze = {
  ...ember, id: "sea-breeze", name: "海风", species: "human",
  kartStyle: "sea-breeze", cssColor: "#25cda9", number: null, stats: null,
};
export const vehicles = [...CHARACTERS, seaBreeze];
export type Vehicle = (typeof vehicles)[number];
const guests = [
  { model: "sophia", name: "Sophia", species: "human" },
  { model: "gdbot", name: "GDBot", species: "robot" },
  { model: "gobot", name: "Gobot", species: "robot" },
  { model: "bat", name: "Round Bat", species: "bat" },
  { model: "bee_bot", name: "Bee Bot", species: "bee" },
  { model: "beetle_bot", name: "Beetle Bot", species: "beetle" },
] as const;
const gdquestRacers = guests.map((guest) => ({
  ...ember,
  ...guest,
  id: "gdquest-" + guest.model,
}));
export type GuestModel = (typeof guests)[number]["model"];
const adventurers = [
  { kaykit: "Knight", name: "骑士", cssColor: "#7597b9" },
  { kaykit: "Mage", name: "法师", cssColor: "#9974c6" },
  { kaykit: "Barbarian", name: "野蛮人", cssColor: "#ce7757" },
  { kaykit: "Rogue", name: "游侠", cssColor: "#68a77d" },
  { kaykit: "Rogue_Hooded", name: "兜帽游侠", cssColor: "#4c987f" },
] as const;
export type Adventurer = (typeof adventurers)[number]["kaykit"];
export const skeletons = [
  { kaykit: "Skeleton_Minion", name: "骷髅兵", cssColor: "#92a6ae" },
  { kaykit: "Skeleton_Warrior", name: "骷髅战士", cssColor: "#b88565" },
  { kaykit: "Skeleton_Mage", name: "骷髅法师", cssColor: "#a384bf" },
  { kaykit: "Skeleton_Rogue", name: "骷髅游侠", cssColor: "#739c8d" },
] as const;
export type KayKitCharacter = Adventurer | (typeof skeletons)[number]["kaykit"];
export type KayKitPack = "adventurers" | "skeletons";
const kaykitRacers = [
  ...adventurers.map((role) => ({
    ...ember, ...role, id: "kaykit-" + role.kaykit, species: "adventurer",
    kaykitPack: "adventurers" as const,
  })),
  ...skeletons.map((role) => ({
    ...ember, ...role, id: "kaykit-" + role.kaykit, species: "skeleton",
    kaykitPack: "skeletons" as const,
  })),
];
export type Racer =
  | Vehicle
  | (typeof kaykitRacers)[number]
  | (typeof gdquestRacers)[number];
export type Mode = "pair" | "driver" | "kart";
export const roster: Racer[] = [...vehicles, ...gdquestRacers, ...kaykitRacers];
export const styles: Record<string, string> = {
  "sea-breeze": "海风展示型",
  racer: "竞速型",
  bubble: "圆舱型",
  buggy: "越野型",
  mech: "机甲型",
  muscle: "肌肉型",
};
export const species: Record<string, string> = {
  adventurer: "KayKit 冒险者",
  skeleton: "KayKit 骷髅角色",
  bat: "蝙蝠",
  bee: "机械蜂",
  beetle: "机械甲虫",
  fox: "狐狸",
  bunny: "兔子",
  penguin: "企鹅",
  redpanda: "小熊猫",
  human: "人类",
  robot: "机器人",
  dino: "恐龙",
  bulldog: "斗牛犬",
};
