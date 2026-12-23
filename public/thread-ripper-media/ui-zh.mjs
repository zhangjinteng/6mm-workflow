const words = new Map(`
Thread Ripper|断线者
Begin|开始游戏
Upgrades|成长
Book|图鉴
About|世界观
Dev Log|更新日志
Settings|设置
Exit|离开
Back|返回
Mission|章节
State|状态
Cleared|已通关
Open|已开启
New|未挑战
Best wave|最高波次
Fastest|最短用时
Sealed|已封印
Level|等级
common|普通
rare|稀有
frayed|残缺
Wave|波次
Time|用时
Kills|击杀
Best chain|最高连击
Chain|连击
Mana|灵力
Mana kept|保留灵力
Style|流派
HP|生命
Damage|伤害
Attack speed|攻速
Move speed|移速
Reach|攻击距离
Dash charges|突进次数
Spin cooldown|回旋冷却
Crit|暴击
Regen|生命恢复
Heal on kill|击杀回血
Thorns|反伤
Mana gain|灵力收益
XP gain|经验收益
Harm taken|所受伤害
Paused|已暂停
Resume|继续战斗
Restart run|重新挑战
Character|角色
Loom|织机
Quit to title|返回标题
Restart the run?|重新开始本次挑战？
Quit to title?|结束本次挑战并返回标题？
Yes|确定
No|取消
Unravelled|丝尽线散
Try again|再次挑战
Title|标题画面
Cut free|斩断束缚
Onward|进入下一章
Sound|声音
Screen shake|画面震动
Controls|操作设置
Saves|存档
on|开
off|关
Erase this save|清除此存档
Erase all Mana, knots and scraps?|清除该存档中的全部灵力、线结和残页？
Keyboard|键盘
Controller|手柄
Touch|触屏
Reset to default|恢复默认
No controller connected|未连接手柄
Run by|奔跑方式
full stick push|推满摇杆
Button size|按钮大小
Stick side|摇杆位置
right|右侧
left|左侧
Tap to attack|点按攻击
Push stick to run|推满摇杆奔跑
Run upgrades|局内强化
Badges|徽章
Badge|获得徽章
Scraps|残页
Ranks|通关纪录
Missions|章节
Body|体魄
Thread|丝线
Equipped|已装备
Fastest Clear|本机最快通关
No clears yet|暂无通关纪录
Earned|已获得
No knots left|线结已用尽
Not enough Mana|灵力不足
Fully woven|已织满
View only during a run|战斗中仅可查看
Available|可编织
The Loom|织机
Unpick all|拆除全部线结
Owned|已编织
Locked|未解锁
Unpick every knot? Mana returns.|拆除所有线结并返还已消耗的灵力？
The thread is cut.|丝线已断。
Return|返回标题
Method|战法
Abilities|招式
Hunt|狩猎
Journey|旅途
Attack|爪击
Spin|回旋斩
Pounce|扑跃
Claw|利爪
Dash|突进
Run|奔跑
Move up|向上移动
Move down|向下移动
Move left|向左移动
Move right|向右移动
Pause|暂停
press a key|请按键盘按键
press a button|请按手柄按钮
Health|生命
Damage taken|承伤倍率
Finisher|终结技
Cuts|连段数
Crit chance|暴击率
Crit damage|暴击伤害
Radius|范围
Cooldown|冷却
Charges|可用次数
Mana pull|灵力吸取范围
Distance|距离
Claw Combo|连环爪击
Unbound|无羁
Ripper|撕裂者
Stalker|潜行者
Binder|缚线者
You|你
Daily|每日
Weekly|每周
All time|全部
New best|新纪录
One capstone at a time|同时只能选择一个终极线结
Clear Mission I|通关第一章
Reach wave 3 of Mission II|到达第二章第三波
Reach wave 6 of Mission II|到达第二章第六波
Wave cleared|此波已肃清
A stitch holds|命线未断
COMBO|连击
Loading|加载中
Loading progress|加载进度
Built with|制作平台
Create yours ↗|创作游戏 ↗
Space|空格
Escape|退出键
View|视图键
Menu|菜单键
Home|主页键
D-pad up|方向键上
D-pad down|方向键下
D-pad left|方向键左
D-pad right|方向键右
`.trim().split('\n').map(line=>line.split('|')).map(([a,b])=>[a.toLowerCase(),b]));
const rules=[
 [/^Mission\s*([一二三]+)$/i,'第$1章'],
 [/^Level\s+(\S+)$/i,'等级 $1'],
 [/^Save\s+(\S+)$/i,'存档 $1'],
 [/\bKnots\s*/gi,'线结 '],
 [/Rank\s+/gi,'等级 '],
 [/Book\s*·/gi,'图鉴 ·'],[/Scrap found\s*·/gi,'发现残页 ·'],
 [/Needs\s+/gi,'需要：'],[/Reach wave\s+(\d+)/gi,'到达第 $1 波'],
 [/\bholding\s+/gi,'按住 '],[/\bButton (\d+)/gi,'按钮 $1'],
 [/\bXP\b/g,'经验'],[/\bfps\b/gi,'帧/秒'],[/\b(\d+(?:\.\d+)?) m\/s\b/g,'$1 米/秒'],[/\b(\d+(?:\.\d+)?) m\b/g,'$1 米'],[/\b(\d+(?:\.\d+)?) s\b/g,'$1 秒'],[/\/s\b/g,'/秒'],
 [/Up arrow/g,'↑'],[/Down arrow/g,'↓'],[/Left arrow/g,'←'],[/Right arrow/g,'→'],[/Left Shift/g,'左 Shift'],[/Right Shift/g,'右 Shift'],[/Left Control/g,'左 Ctrl'],[/Right Control/g,'右 Ctrl']
];
function translate(value,parent){
 const key=value.trim();if(!/[a-z]/i.test(key))return value;
 if(parent?.closest('[data-act="size"] b'))return {S:'小',M:'中',L:'大'}[key]||value;
 const direct=words.get(key.toLowerCase());if(direct)return value.replace(key,direct);
 return rules.reduce((s,[rx,r])=>s.replace(rx,r),value);
}
function update(node){
 if(node.nodeType===3){const next=translate(node.data,node.parentElement);if(next!==node.data)node.data=next;return}
 if(node.nodeType!==1||['SCRIPT','STYLE','NOSCRIPT'].includes(node.tagName))return;
 for(const attr of ['alt','aria-label','title'])if(node.hasAttribute(attr)){let s=node.getAttribute(attr),t=translate(s,node);if(t!==s)node.setAttribute(attr,t)}
 for(const child of node.childNodes)update(child);
}
// Only inserted UI nodes and changed text are visited; the WebGL render loop is untouched.
new MutationObserver(records=>{for(const change of records){if(change.type==='characterData')update(change.target);else for(const n of change.addedNodes)update(n)}}).observe(document.body,{subtree:true,characterData:true,childList:true});

