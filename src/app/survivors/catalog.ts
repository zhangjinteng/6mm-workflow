const group = (id: string, name: string, directory: string, files: string[]) => ({
  id, name, paths: files.map(file => directory ? directory + "/" + file : file),
});

export const sections = [
  { id: "cast", name: "角色与敌人", paths: [
    "Textures/Player/player_sprite.png",
    ...["kolbold_weak", "kolbold_strong", "cyclops", "juggernaut", "giant_amoeba_new", "explosion_pixelfied"].map(name => "Textures/Enemy/" + name + ".png"),
  ] },
  group("weapons", "武器", "Textures/Items/Weapons", ["ice_spear.png", "javelin_3_new.png", "javelin_3_new_attack.png", "sword.png", "tornado.png"]),
  { id: "loot", name: "宝石与升级", paths: [
    ...["green", "blue", "red"].map(color => "Textures/Items/Gems/Gem_" + color + ".png"),
    ...["urand_mage", "chunk", "boots_4_green", "low_boots", "helmet_1", "thick_new", "scroll_old"].map(name => "Textures/Items/Upgrades/" + name + ".png"),
  ] },
  { id: "world", name: "场景与界面", paths: [
    "Textures/dirt_full_new.png", "icon.svg",
    ...["exp_background", "exp_progress", "healthbar", "health", "EmptyItem"].map(name => "Textures/GUI/" + name + ".png"),
  ] },
  { id: "audio", name: "音乐与音效", paths: [
    "Audio/Music/battleThemeA.mp3", "Audio/GUI/click.wav", "Audio/GUI/hover.wav",
    ...["ice.wav", "levelup.ogg", "woosh.wav", "collectgem.mp3", "enemy_death.ogg", "enemy_hit.ogg", "tornado.ogg", "Victory.wav", "Lose.ogg"].map(name => "Audio/SoundEffect/" + name),
  ] },
  group("font", "字体", "Font", ["tenderness.otf"]),
];

export function spriteLayout(path: string) {
  if (path.endsWith("explosion_pixelfied.png")) return "burst";
  if (path.startsWith("Textures/Player/") || (path.startsWith("Textures/Enemy/") && !path.endsWith("giant_amoeba_new.png"))) return "walk";
  return null;
}
