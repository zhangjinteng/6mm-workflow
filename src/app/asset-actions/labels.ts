// Keep clip IDs intact for the players; translations are only display names.
const labels: Record<string,string> = Object.fromEntries(`
idle:待机 run:奔跑 walk:行走 jump:跳跃 fall:下落 default:默认姿势 crawl_idle:匍匐待机 crawl_walk:爬行
idle_1:待机一 idle_2:待机二 swim_idle:游泳待机 swimming:游泳
1h_melee_attack_chop:单手劈砍 1h_melee_attack_slice_diagonal:单手斜斩 1h_melee_attack_slice_horizontal:单手横斩 1h_melee_attack_stab:单手突刺
1h_ranged_aiming:单手瞄准 1h_ranged_reload:单手装填 1h_ranged_shoot:单手射击 1h_ranged_shooting:单手连射
2h_melee_attack_chop:双手劈砍 2h_melee_attack_slice:双手斩击 2h_melee_attack_spin:双手回旋斩 2h_melee_attack_spinning:双手连续回旋
2h_melee_attack_stab:双手突刺 2h_melee_idle:双手持械待机 2h_ranged_aiming:双手瞄准 2h_ranged_reload:双手装填 2h_ranged_shoot:双手射击 2h_ranged_shooting:双手连射
block:格挡 block_attack:格挡反击 block_hit:格挡受击 blocking:持续格挡 cheer:欢呼 death_a:倒下一 death_a_pose:倒地姿势一 death_b:倒下二 death_b_pose:倒地姿势二
dodge_backward:后撤闪避 dodge_forward:前冲闪避 dodge_left:向左闪避 dodge_right:向右闪避 dualwield_melee_attack_chop:双持劈砍 dualwield_melee_attack_slice:双持斩击 dualwield_melee_attack_stab:双持突刺
hit_a:受击一 hit_b:受击二 interact:互动 jump_full_long:远跳 jump_full_short:短跳 jump_idle:空中姿势 jump_land:落地 jump_start:起跳
lie_down:躺下 lie_idle:躺卧待机 lie_pose:卧姿 lie_standup:卧姿起身 pickup:拾取 running_a:奔跑一 running_b:奔跑二 running_strafe_left:向左侧跑 running_strafe_right:向右侧跑
sit_chair_down:坐到椅上 sit_chair_idle:椅上待机 sit_chair_pose:椅上坐姿 sit_chair_standup:离椅起身 sit_floor_down:席地坐下 sit_floor_idle:席地待机 sit_floor_pose:席地坐姿 sit_floor_standup:从地上起身
spellcast_long:持续施法 spellcast_raise:举手施法 spellcast_shoot:法术发射 spellcasting:施法中 t-pose:展臂姿势 throw:投掷 unarmed_idle:徒手待机 unarmed_melee_attack_kick:徒手踢击 unarmed_melee_attack_punch_a:徒手出拳一 unarmed_melee_attack_punch_b:徒手出拳二 unarmed_pose:徒手架势
use_item:使用道具 walking_a:行走一 walking_b:行走二 walking_c:行走三 walking_backwards:后退行走
victory_cheer:胜利欢呼 afraid:畏惧 agree:点头同意 aimfist:举拳瞄准 attention:立正 backflip:后空翻 bow:鞠躬 box_01:拳击一 box_02:拳击二 box_03:拳击三 cast_a_spell:施法 chop:劈击 clap:鼓掌 cover_face:遮脸 crouch:蹲下 dash:冲刺
beckon:招手示意 cover:掩护 cower:畏缩 flinch:退缩 getup:起身 give:递出 look:张望 offer:献上 phew:松口气 point:指向 punch:出拳 roar:咆哮 scared:惊恐 shove:推击 sit:坐下 think:思考 thumbs:竖起拇指 wave:挥手
fanthrow:投扇 fire:开火 fire3:三连射 flee_02:逃跑二 flip:翻身 flykick:飞踢 fold_arms:抱臂 frightened:受惊 front_kick_01:前踢一 front_kick_02:前踢二 getup2:起身二 greet_01:问候 guard:防守 handsign:手势 haymaker:重摆拳 hit_to_body_01:身体受击 hit_to_head:头部受击 hit_to_stomach:腹部受击
hopfoot:单脚跳 iaistep:拔刀步 jog:慢跑 jump_down:向下跳 kame:龟派气功蓄力 kamefire:龟派气功发射 kickbox:踢拳 knockdown:击倒 launcher:挑空 leap:跃起 lift_heavy:举重物 look_around:环顾 lumber:蹒跚前进 lunge:突进
m_charge:冲锋 m_doorpunch:破门拳 m_fist:铁拳 m_idle:机械待机 m_leap:机械跃起 m_missile:发射导弹 m_powerdown:关闭动力 m_rage:暴怒 m_roster:展示姿势 m_slam:重砸 m_sweep:横扫 m_walk:机械行走
march:踏步行进 mgsweep:机枪扫射 order:下令 panicrun:慌忙逃跑 pistol:手枪射击 pitch_baseball:投球 reload:装填 robot:机械步 roll:翻滚 roundhouse:回旋踢 scared_01:惊吓 shoot:射击 shuffle:碎步 shuriken:投掷手里剑 slam:重砸 slash:挥斩 staff:挥棍 staffspin:旋棍 stagger:踉跄 stance:战斗架势 standing_relax:放松站立 stomp:跺脚 surf:冲浪 surrender:投降 sword:挥剑 wave_goodbye_01:挥手告别
active:激活 aim:瞄准 aimdown:向下瞄准 aimup:向上瞄准 airattack:空中攻击 angry:生气 attack:攻击 await:等待 blue:蓝色 blueactive:蓝色激活 blueinactive:蓝色未激活 bluetored:由蓝变红 body:身体 bounce:弹跳 breathe:呼吸 charge:蓄力 climb:攀爬 close:关闭 collected:已收集 crumble:碎裂 damage:受伤 dead:死亡姿势 diagonal:斜向 die:死亡 dissolve:消散 dive:俯冲 egg:蛋形态 emote:表情 faceforward:面朝前方 firebreathe:喷火 firecharge:火焰蓄力 flap:振翅 float:漂浮 fly:飞行 grabball:接球 green:绿色 greenactive:绿色激活 greeninactive:绿色未激活 groundpoundair:空中下砸 groundpoundland:砸地着陆 grow:变大 hammer:挥锤 head:头部 hit:受击 hold:持物 hop:小跳 idledown:朝下待机 idlered:红色待机 idleup:朝上待机 jumpfall:跳跃下落 laugh:大笑 locked:锁定 loop:循环 lose:落败 move:移动 moving:移动中 movingred:红色移动 normal:普通 off:关闭状态 off1:关闭一 off2:关闭二 off3:关闭三 on:开启状态 on1:开启一 on2:开启二 on3:开启三 open:打开 orangeactive:橙色激活 orangeinactive:橙色未激活 pinkactive:粉色激活 pinkinactive:粉色未激活 pose:摆姿势 pressed:按下 red:红色 redtoblue:由红变蓝 rest:休息 rise:上升 shell:龟壳 shootdown:向下射击 shootup:向上射击 skid:急停滑步 spin:旋转 stomped:被踩踏 stopped:停止 stoppedred:红色停止 swimattack:游泳攻击 swimidle:游泳待机 swimup:向上游 talk:说话 turn:转身 wake:醒来 win:胜利 yellow:黄色
`.trim().split(/\s+/).map(pair=>pair.split(":")));

const captions: [string,string][] = [
  ["a big strong man plants","扎步收拳"],["a person holding a long staff","持棍下蹲"],
  ["a person sprints","全速前冲"],["a person stands straight","背手站立"],
  ["crouching low","低身回旋"],["starting with both hands cupped","腰侧聚气"],
  ["with legs braced","双掌前推"],
];

export function actionLabel(name:string,index:number){
  if(name==="") return "动作 "+(index+1);
  const text=name.trim().toLowerCase();
  return labels[text.replace(/\s+/g,"_").replace(/^e_/,"")] ??
    captions.find(([prefix])=>text.startsWith(prefix))?.[1] ?? "动作 "+(index+1);
}
