import {maritimeCopy} from './maritime-guide.js';
// The English UI copy is the catalog key. The rules and network protocol keep
// their canonical IDs in both languages.
import {CIVILIZATIONS} from './civilizations.js';
import {trainingTranslations} from './combat-training.js';
import {positionTranslations} from './field-position.js';
import {serviceTranslations} from './unit-service-copy.js';
import {catalinaCopy} from './catalina.js';
import {channelIslandsCopy} from './channel-islands.js';
export const catalog = new Map();
section(catalinaCopy);
section(channelIslandsCopy);
section(`
Status|状态
Embarked|已登船
Embark|登船
Disembark|登陆
Sail or disembark|航行或登陆
Aboard a transport. Sail up to two sea hexes per turn. Landing uses all remaining movement.|当前搭乘运输船，每回合可在海上航行两格。登陆将耗尽剩余移动力。
Select a reachable sea hex to embark. Boarding uses all remaining movement.|选择可到达的海面地块即可登船。登船将耗尽剩余移动力。
Research Celestial Navigation to embark from this shore.|研究“天文航海术”后，可从此处登船出海。
Land before issuing an attack order.|登陆后才能发动攻击。
Land before issuing orders ashore.|登陆后可执行陆上任务。
`);
section(`
Pacific swells reach deep inside Santa Cruz Island. Patches of lichen and algae color the rock at the cave mouth.|海浪深入圣克鲁斯岛的海蚀洞，成片的地衣与藻类在洞口的岩石上留下斑斓色彩。
Island Torrey pines grow in the fog above Bechers Bay on Santa Rosa Island.|圣罗莎岛的比彻斯湾上方，海雾滋养着坡上的岛生托里松。
Painted Cave Tide Station|彩绘海蚀洞潮位站
Measure the sea surge for 3 science and 2 gold per turn.|监测洞口涌浪，每回合获得 3 科研和 2 金币。
Island Pine Nursery|海岛松树苗圃
Tend seedlings from the island grove for 2 science and 2 culture per turn.|培育岛生托里松的树苗，每回合获得 2 科研和 2 文化。
`);
for(let number=1;number<=8;number++){
  section(`
Play in seat ${number}|加入 ${number} 号参战席
Watch from seat ${number}|加入 ${number} 号观战席
Switch to player seat ${number}|换至 ${number} 号参战席
Switch to spectator seat ${number}|换至 ${number} 号观战席
Playing in seat ${number}|当前在 ${number} 号参战席
Watching from seat ${number}|当前在 ${number} 号观战席
`);
}
section(`
Water layout|地图水系
Regional coast|地区海岸
Large lakes and rivers|大湖与河流
Island channels|群岛水道
Open sea and ferry crossings link the island settlements.|海峡与渡口将各岛聚落相连。
Play along the regional coastline and its local waterways.|沿着当地的海岸线和内陆水道发展。
The map preview shows one possible lake and river network. Each campaign draws a new one.|预览图展示一种湖河布局。每局都会重新生成大湖和通航河道。
Choose a water layout available for this map.|请选择这张地图支持的水系。
This room opened with a different water layout. Check the layout shown in the lobby.|此房间采用了不同的地图水系，请查看大厅中的地图设置。
Choose your seat|选择你的席位
Change your seat|更换席位
Hosting from the lobby|你正在大厅主持房间
In the lobby|你正在大厅等候
No other seats are open.|目前没有其他空闲席位。
Open human seats|待入座的玩家席
Agents to connect|待接入的智能体
Players not ready|已入座但未准备
The game starts automatically eight seconds after everyone is ready.|全员就绪后，游戏将在 8 秒后自动开始。
Take player seat|在此参战
That player seat is unavailable.|这个参战席位已不可用。
That spectator seat is unavailable.|这个观战席位已不可用。
Player seats are locked after the campaign starts.|战役开始后，参战席位将锁定。
This room uses its original seat assignments.|这个房间沿用原有的席位安排。
Agents must stay in their player seat.|智能体需要留在自己的参战席位。
Agents must join a player seat.|智能体需要加入参战席位。
Only a human can organize a room.|只有人类玩家可以创建并管理房间。
Take spectator seat|在此观战
Release seat|离开当前席位
Playing seats|参战席位
You are hosting from the lobby. Take an open seat to play or watch.|你正在大厅主持房间。选择空闲的席位即可参战或观战。
Take an open seat to play or watch.|选择空闲的席位即可参战或观战。
Take an open spectator seat to see the campaign map.|选择空闲的观战席，即可观看对局地图。
There are no open spectator seats. You can wait in the lobby.|目前没有空闲的观战席，你可以在大厅等候。
There are no open seats. You can wait in the lobby.|目前没有空闲席位，你可以在大厅等候。
Closing an occupied spectator seat returns its viewer to the lobby.|关闭已有人入座的观战席后，观战者将返回大厅。
Enter a room code or invitation link, then choose a seat in the lobby.|输入房间码或邀请链接，再到大厅选择席位。
Computers ready|电脑就绪
Only a seated spectator can change playback speed.|只有已入座的观众可以调整对局速度。
Playback speed can be changed during a live match.|可以在对局进行期间调整速度。
Playback speed is available when every player is a computer or an external agent.|参战方均为电脑或外部智能体时，观众可以调整对局速度。
Choose an available match speed.|请选择可用的对局速度。
Choose a valid room revision.|请刷新房间状态后重试。
The playback speed changed. Review the current speed.|另一位观众已更改对局速度，请查看当前设置。
Only the host in a spectator seat can ready a computer-only match.|全电脑对局只能由进入观战席的房主确认准备。
The host must take a spectator seat and ready up before starting.|房主需要先进入观战席并点击“准备就绪”，才能开局。
In a computer-only game, the host takes a spectator seat and chooses Ready up in the lobby.|全电脑对局需要房主先在大厅进入观战席，再点击“准备就绪”。
Waiting for the host to take a spectator seat and ready up.|等待房主进入观战席并点击“准备就绪”。
Choose Ready up to start the eight-second countdown.|点击“准备就绪”后，将开始 8 秒倒计时。
Take a spectator seat below, then choose Ready up.|请先在下方选择观战席，再点击“准备就绪”。
Both spectator seats are occupied. Ask a viewer to release a seat.|两个观战席都有人。请一位观众让出席位。
Open a spectator seat below, then take the seat and ready up.|请先在下方开启一个观战席，入座后点击“准备就绪”。
Players ready|参战席位就绪
Only a player can change their ready status.|只有参战玩家可以更改准备状态。
Only a player can change their own ready status.|玩家只能更改自己的准备状态。
This lobby uses the host start button.|这个房间由房主点击开始。
Choose a valid ready status.|请选择有效的准备状态。
The campaign starts automatically after everyone is ready.|所有参战席位准备就绪后，战役会自动开始。
Ready up|准备就绪
Start now|立即开始
Wait for every player to be ready.|请等待所有参战玩家准备就绪。
Cancel ready|取消准备
Seat open|等待入座
Not ready|未准备
Once all playing seats are filled and ready, the host can start immediately. The game starts automatically after eight seconds.|所有参战席位入座并准备就绪后，房主可以立即开局。8 秒后，对局会自动开始。
From the game repository, run one command on each computer. The agent runner marks its seat ready when it connects.|在每台电脑的游戏仓库目录里分别运行一条命令。智能体接入后会自动准备就绪。
Choose a civilization after taking this seat.|入座后选择自己的文明。
Set up the playing and spectator seats. After creating the room, you can choose a seat or stay in the lobby as host.|设置参战席和观战席。建房后，你可以选座，也可以留在大厅主持房间。
Number of playing seats|参战席位数
Spectator name|观战者名称
Spectator seats|观战席位
Spectator seat 1|观战席 1
Spectator seat 2|观战席 2
Spectators see the whole map. They never control a civilization.|观战者可以查看整张地图，无法向文明下达指令。
External agent|外部智能体
External agents to invite|待邀请的外部智能体
Watch room|加入观战
Open spectator seat|等待观战者
Leave spectator seat|离开观战席
Closing an occupied spectator seat disconnects its viewer.|关闭已有人入座的观战席，会让该观战者离开房间。
Copy spectator link|复制观战链接
Spectator link|观战链接
Enter the room code to watch the full map from an open spectator seat.|输入房间号，从可用的观战席观看整张地图。
You are watching. The host will start the campaign.|你已进入观战席，房主将开始战役。
Waiting for agent|等待智能体
Waiting for all players and agents to join.|正在等待玩家和智能体入座。
Connect external agents|连接外部智能体
From the game repository, run one command on each computer. Start the campaign when all players have joined.|在每台电脑的游戏仓库目录里分别运行一条命令。所有玩家入座后即可开始战役。
Copy command|复制命令
Command copied.|已复制命令。
Agent setup guide|智能体参战指南
This room server does not support spectator seats.|当前房间服务器不支持观战席。
Choose two spectator seat settings.|请分别设置两个观战席位。
Open a spectator seat for the host.|请为房主开启一个观战席。
The host must keep their spectator seat open.|房主自己的观战席必须保持开启。
All spectator seats are closed.|房主尚未开放观战席。
All open spectator seats are occupied.|已开放的观战席均已坐满。
This ticket belongs to a different role.|当前入场凭证属于其他房间身份。
Only the host can change spectator seats.|只有房主可以调整观战席。
Spectators cannot give player orders.|观战者无法下达玩家指令。
Only a visiting spectator can leave this seat.|只有来访的观战者可以释放自己的席位。
No agent seats are open.|没有可加入的智能体席位。
Choose a valid controller.|请选择有效的玩家类型。
Choose a valid host role.|请选择有效的房主身份。
The next turn is about to begin.|即将切换回合。
Nature preserve|自然保护地奇观
Nature preserves|自然保护地奇观
Choose an empty parcel belonging to the city. Deposits and improvements occupy their parcels. Each preserve can be completed once worldwide.|请在本城空地上建设保护地，有资源或改良设施的地块不可用。每种保护地在全世界只能建成一处。
Nature preserve established|自然保护地建成
Establish a nature preserve|建设自然保护地奇观
Open City production and choose Nature preserves after learning the listed technology or civic. Select a highlighted parcel belonging to that city. Each preserve can be completed once worldwide.|解锁对应科技或市政后，打开城市生产菜单，选择「自然保护地奇观」，再从地图上高亮的本城地块中选址。每种保护地在全世界只能建成一处。
Coast Live Oak Grove|海岸常绿栎林
Choose any open land within two hexes of the city.|选择距市中心两格以内、适合建造的任意本城空地。
The grove provides 1 food and 1 culture per harvest.|栎林每回合提供 1 点粮食和 1 点文化。
California Poppy Reserve|加州罂粟保护区
Choose open plains within two hexes of the city.|选择距市中心两格以内的一块本城低地空地。
The flowering meadow provides 2 food and 1 culture per harvest.|盛开的花田每回合提供 2 点粮食和 1 点文化。
Ridge Lookout Trail|山脊观景步道
Choose open foothills, or open land beside a charted mountain, within two hexes of the city.|选择距市中心两格以内的本城空地，地形须为丘陵或与已探明的山脉相邻。
Ridge surveys generate 2 science and 1 production per harvest.|在山脊开展测绘，每回合获得 2 点科研和 1 点生产力。
Natural wonder project|自然奇观工程
Natural wonder projects|自然奇观工程
Natural wonders|自然奇观
Survey|勘察
Beside|相邻景点
View project in city|前往城市查看工程
Choose an empty owned land tile beside this landmark and within two hexes of the city.|选择紧邻此景点、距城市不超过两格的一块己方空地。
This scenic work is complete.|这项自然奇观工程已完工。
This scenic work is already under construction.|这项自然奇观工程已开工。
Claim an empty land tile next to the landmark within two hexes of this city.|请先取得景点旁、距本城不超过两格的一块本城空地。
Scenic works require city production.|自然奇观工程需要由城市投入生产力。
Choose an eligible plot beside the natural wonder.|请选择紧邻自然奇观且符合条件的地块。
Build beside a natural wonder|在自然奇观旁建造工程
Find a landmark in the Wonders journal to see its project and the technology or civic it needs. Open a nearby city’s production menu and choose an empty tile belonging to that city, within two hexes of its center and next to the landmark. The project earns its listed yields each turn.|打开「奇观」日志，查看已发现景点的专属工程及所需科技或市政。进入附近城市的生产菜单，选择紧邻景点、距市中心不超过两格的本城空地。工程完工后，每回合可获得列出的收益。
La Brea Fossil Lab|拉布雷亚化石实验室
Catalog Ice Age fossils for 3 science per turn.|整理冰河时代化石，每回合获得 3 点科研。
Topanga Canyon Trail|托潘加峡谷步道
Maintain canyon trails for 1 production and 2 culture per turn.|维护峡谷步道，每回合获得 1 点生产力和 2 点文化。
Ballona Wetlands Boardwalk|巴洛纳湿地栈道
Restore the wetland edge for 2 food and 2 culture per turn.|修复湿地边缘，每回合获得 2 点粮食和 2 点文化。
Tamalpais Summit Lookout|塔玛尔派斯山顶瞭望台
Maintain a summit survey post for 2 science and 3 gold per turn.|运营山顶测绘站，每回合获得 2 点科研和 3 金币。
South Bay Bird Observatory|南湾鸟类观测站
Monitor the tidal marsh for 1 food and 2 science per turn.|监测潮汐盐沼，每回合获得 1 点粮食和 2 点科研。
Muir Woods Canopy Walk|缪尔红杉林树冠步道
Interpret the redwood canopy for 3 culture and 2 science per turn.|研究红杉树冠并为访客解说，每回合获得 3 点文化和 2 点科研。
Torrey Pines Bluff Overlook|托里松海崖观景台
Welcome bluff visitors for 2 gold and 1 culture per turn.|接待海崖游客，每回合获得 2 金币和 1 点文化。
Cabrillo Intertidal Station|卡布里洛潮间带研究站
Study the tide pools for 3 science and 1 food per turn.|研究潮池生态，每回合获得 3 点科研和 1 点粮食。
Mission Gorge Geology Trail|米申峡谷地质步道
Interpret the exposed canyon rock for 2 production and 2 science per turn.|解说峡谷裸露岩层，每回合获得 2 点生产力和 2 点科研。
`);

section(`
California Coast|加州海岸
Pacific coast|太平洋沿岸
California Coast official website|加州海岸官网
Game setup|游戏设置
Gameplay|玩法
Maps|选地图
Main menu|主导航
Return to website|返回官网
`);
section(`
Modern fortifications|现代城防
Fire a city battery|使用城防炮台
Build City walls in the city center. After Motorization, upgrade to Modern fortifications. Select the city, choose Fire city battery, then click a highlighted field force to review the shot. A city can fire once per round.|在市中心建造城墙，研究「机械化」后可升级为现代城防。选中城市，选择「发动城防炮击」，再点击高亮敌军查看预估伤害。每座城市每轮可炮击一次。
Built in the city center. Adds 50 maximum city health, reduces incoming damage by 7 and strengthens retaliation.|建在市中心。城市生命上限增加 50，受到的伤害减少 7，并增强反击。
Upgrades the city center. Adds 35 maximum city health and one battery shot per round for up to 32 damage against visible field forces within two hexes.|升级市中心城防，城市生命上限增加 35。每轮可炮击一次，两格内可见的野战部队最多受到 32 点伤害。
Build city walls in this city first.|请先在本城建成城墙。
City center|市中心
City battery|城防炮台
Cancel targeting|取消瞄准
Fire city battery|发动城防炮击
Battery fired this round.|本轮已炮击。
Two-hex range|射程两格
No visible field forces in range.|射程内没有可见敌军。
Choose a highlighted field formation.|请选择高亮地块上的敌方部队。
This city can fire once per round.|这座城市每轮可炮击一次。
City battery orders changed. Review the target again.|炮击指令已过期，请重新查看目标。
The city battery fired on a field formation.|城防炮台攻击了一支野战部队。
`);
section(serviceTranslations);
section(`
Review your remaining turn decisions.|请先处理本回合待办事项。
Choose a ready unit you control.|请选择仍可行动的己方单位。
This room does not support border charters.|当前房间版本暂不支持使用影响力扩地。
This city already expanded by charter this round.|本轮这座城市已用影响力扩过一次领土。
No visible neutral district is available.|当前视野内没有可供扩张的中立地块。
The influence price changed. Review this order.|影响力价格已改变，请重新查看这道指令。
The next district changed. Review the border charter again.|候选地块已改变，请重新查看扩地选项。
The city spent 6 influence to incorporate its next district.|城市花费了 6 点影响力，将下一块候选地纳入领土。
Scouting routes|侦察路线
Compare new ground|比较探图范围
Newly charted hexes|新增已探索地块
new hex|格新地块
new hexes|格新地块
Select a destination to preview it on the map. Each dotted hex will be added to your chart when the scout arrives.|选择目的地可在地图上预览。侦察兵抵达后，虚线标出的地块将加入你的已探索地图。
`);
section(positionTranslations);
import {stationCopy} from './field-stations.js';
section(stationCopy);
import {notebookCopy} from './regional-atlas.js';
section(notebookCopy);
section(`
Craft exhibition|工艺展
Each of the next three harvests adds 3 production to the city and 1 culture to the council.|接下来三次收获，本城每次额外获得 3 点生产力，议会额外获得 1 点文化。
Market days|集市
Each of the next three harvests earns 5 gold and 1 influence.|接下来三次收获，每次额外获得 5 金币与 1 点影响力。
Heritage festival|地方文化节
Each of the next three harvests earns 2 culture and 2 influence.|接下来三次收获，每次额外获得 2 点文化与 2 点影响力。
A festival is already underway.|本城正在举办节庆。
Festival preparations are still underway.|本城仍在筹备下一场节庆。
Save 4 food in this city.|本城需要储备 4 点粮食。
The festival requires 8 gold.|举办节庆需要 8 金币。
Choose an available city festival.|请选择可以举办的城市节庆。
City festival opened.|城市节庆已开幕。
City festivals|城市节庆
Adopt Municipal Charter to organize local festivals.|通过「市政宪章」即可举办地方节庆。
Hosting costs 8 gold and 4 stored city food. After three festival harvests the city needs three more harvests to prepare another event.|举办节庆需支付 8 金币和本城 4 点储粮。节庆持续三次收获，结束后还需三次收获来筹备下一场。
Festival harvests remaining|节庆剩余收获次数
Harvests before the next festival|距下次节庆的收获次数
Review festival|查看节庆
Spend 8 gold and 4 stored food to open this festival.|花费 8 金币和本城 4 点储粮开始节庆。
Open festival|举办节庆
City hall|市政厅
City charter|城市特许状
Return to city hall|返回市政厅
Gold after signing|签署后金币
Food after opening|开幕后存粮
Gold after opening|开幕后金币
A city with two residents can spend 18 gold on one permanent charter. The charter stays with the city if it changes hands.|至少有两位居民的城市可以花费 18 金币颁发一份永久特许状。城市易主后仍保留该特许状。
Growers’ cooperative|种植合作社
The granary supplies 3 additional food each harvest.|每次收获时，粮仓额外提供 3 点粮食。
Machinists’ guild|机械工匠行会
The workshop supplies 3 additional production each harvest.|每次收获时，工坊额外提供 3 点生产力。
Merchants’ exchange|商贸交易所
The monument attracts merchants, earning 3 gold and 1 influence each harvest.|纪念碑吸引商人，每次收获时额外获得 3 金币与 1 点影响力。
Review charter|查看特许状
Grant charter|颁发特许状
Spend 18 gold to grant this city its permanent charter.|花费 18 金币，为本城颁发永久特许状。
Charter in force|特许状已生效
This city has already granted its charter.|本城已颁发特许状。
The city needs two residents.|本城至少需要两位居民。
Build a granary first.|请先建造粮仓。
Build a workshop first.|请先建造工坊。
Build a monument first.|请先建造纪念碑。
The charter requires 18 gold.|颁发特许状需要 18 金币。
Choose a charter for one of your cities.|请选择己方城市的特许状。
Municipal charter granted.|城市特许状已颁发。
`);
section(trainingTranslations);
section(`
Applied Mechanics|应用力学
Each workshop supplies 1 additional production per turn.|每座工坊每回合额外提供 1 点产能。
Military Engineering|军事工程
Celestial Navigation|天文航海术
Naval Architecture|舰船设计
Aerial Surveying|航空测绘
Regional Power Grids|区域电网
Weather Forecasting|天气预报
Foundries add 2 production per turn to their cities.|建有铸造厂的城市每回合额外获得 2 生产力。
Each working farm, orchard or fishery adds 1 food to its city, up to 4 per turn.|每处正常运作的农田、果园或渔场使所属城市的粮食产出增加 1，每城每回合最多增加 4。
Market Charters|市场特许
Public Sanitation|公共卫生
Research Endowments|科研基金
Unlocks Barracks and Crossbow Companies. Barracks train combat units 25% faster.|解锁兵营和弩兵连。兵营使战斗单位的训练速度提高 25%。
Soldiers and civilians can embark from shore onto open sea. Ships and fishing crews can see three hexes away.|士兵和平民单位可从海岸登船出海。舰船和渔船队的视野扩大至 3 格。
Disembark on land before giving this order.|请先登陆，再执行此指令。
Allows a city with a shipyard to train Coastal Corvettes for fast attacks on enemy ships.|设有船厂的城市可以训练近海护卫舰，快速打击敌舰。
Each city center observes three hexes in every direction.|每座城市中心的视野扩大至周围 3 格。
Each city with a Shop earns 2 additional gold per turn.|建有商店的城市每回合额外获得 2 金币。
Every city gains 1 housing space, including newly founded settlements.|每座城市增加 1 个住房名额，新建城市同样受益。
Each completed university generates 3 additional science per turn.|每座已建成的大学每回合额外产出 3 科研点。
Electrical Engineering|电气工程
Each workshop generates 2 additional science per turn.|每座工坊每回合额外提供 2 点科研。
Land Registry|土地登记
Each city earns 1 additional gold per turn.|每座城市每回合额外获得 1 金币。
Public Libraries|公共图书馆
Each monument generates 2 additional culture per turn.|每座纪念碑每回合额外提供 2 点文化。
Regional Planning|区域规划
Cities with at least 5 residents gain 1 production and 1 culture per turn.|人口达到 5 的城市每回合额外获得 1 点产能和 1 点文化。
`);
section(`
Estimated completion|预计完成
Immediately|立即完成
Production remaining|剩余所需生产力
`);
section(`
Choose a contacted rival.|请选择一个已经接触的对手文明。
This civilization has been eliminated.|该文明已被淘汰。
War support is at its limit.|战争支持度已达上限。
The war status changed. Review the diplomacy panel.|战争状态已改变，请重新查看外交面板。
War mobilization approved.|战争动员已获批准。
War support increased.|战争支持度已提高。
A delegation is already active.|使团仍在任期内。
You need 6 influence.|需要 6 点影响力。
Diplomatic delegation dispatched.|外交使团已派出。
An unmet civilization ended its turn.|一个尚未接触的文明结束了回合。
`);
section(`
The route has changed. Choose a destination again.|路线已改变，请重新选择目的地。
Cancel|取消
Movement preview|移动预览
Move cost|消耗移动力
Remaining movement|剩余移动力
Confirm move|确认移动
Tap a highlighted hex to preview movement.|轻点高亮地块，预览路线与移动力。
Naval patrol unit|海上巡逻单位
Naval artillery unit|海上炮击单位
Maritime engineering unit|海上工程单位
Campaign soundtrack|战役配乐
Pacific Light|太平洋晨光
The Trestle|栈桥
Night Observatory|夜间天文台
Mute music|静音
Enable music|开启音乐
Music volume|音乐音量
Silent|已静音
Ready to play|待播放
Loading music…|正在载入音乐…
Playing|播放中
Music unavailable|暂时无法播放音乐
`);
section(maritimeCopy);
for (const civ of CIVILIZATIONS) {
  catalog.set(('First contact with '+civ.name+'.').toLowerCase(),'首次接触'+civ.nameZh+'。');
  for(const [label,translation] of [[civ.name,civ.nameZh],[civ.traitName,civ.traitNameZh],[civ.description,civ.descriptionZh]]) {
    catalog.set(label.toLowerCase(),translation);
  }
}
section(`
Victory conditions|胜利条件
Conquest victory|征服胜利
Science victory|科技胜利
Eliminate every opposing civilization or launch the Orbital Survey.|淘汰所有敌方文明，或率先发射轨道勘测卫星。
Eliminate every civilization outside your team.|淘汰己方队伍以外的所有文明。
Research Rocketry, then complete the Orbital Survey in one city.|研究火箭技术，再在一座城市完成轨道勘测计划。
Conquest requires a rival.|征服模式至少需要一个对手。
Random civilization|随机文明
Civilization|文明
Compare civilization traits|比较文明特性
Each civilization is unique in a campaign. Random draws from the civilizations still available.|每场战役中，同一文明只会出现一次。选择随机将从剩余文明中抽取。
The invited player chooses their civilization.|受邀玩家自行选择文明。
Allies share sight, discoveries and victory. Each player commands their own units and treasury.|盟友共享视野、探索记录和胜利。每位玩家独立指挥部队、管理国库。
Teams are uneven. Each civilization controls its own cities and units.|队伍人数不均。每个文明独立指挥自己的城市与单位。
Legacy civic rules|旧版市政积分规则
Victory progress|胜利进度
Victory|胜利
Space race|太空竞赛
Production required|所需生产力
Conquest|征服
Victory project|胜利项目
Your civilization|你的文明
The winning side completed the Orbital Survey.|获胜方率先完成了轨道勘测计划。
Every civilization outside the winning team was eliminated.|获胜队伍以外的所有文明均已被淘汰。
The winning side controls every original capital.|获胜方控制了所有文明的初始首都。
The winning side is the last surviving side.|获胜方是场上唯一仍然存续的一方。
Campaign ended|战役结束
Original capitals confirmed under your control|已确认由己方控制的初始首都
The chart counts only capitals visible to your side.|仅统计己方视野内已确认的首都。
Opposing civilizations remaining|仍在场的敌方文明
Opposing civilizations eliminated|已淘汰的敌方文明
A civilization survives while it has a city or a settler.|只要还有城市或开拓者，文明就会继续留在场上。
Pending|未完成
Launch city|发射城市
Paused project|暂停的发射项目
Future|未来
Future Era|未来时代
Orbital Systems|轨道系统
Quantum Computing|量子计算
Fusion Power|聚变能源
Planetary Engineering|行星工程
Interstellar Navigation|星际导航
Finish this previously funded survey to gain 60 science.|完成此前已投入生产力的轨道勘测计划，可获得 60 科研点。
Future technologies|未来科技
Rocketry opens all five Future technologies in Conquest mode. After Interstellar Navigation, the campaign continues until your team eliminates every opposing civilization.|征服模式也可以通过「火箭技术」解锁全部五项未来科技。完成「星际导航」后，战役会继续，直到己方阵营淘汰所有敌对文明。
Opens Orbital Systems, the first of five Future Era technologies.|解锁第一项未来科技「轨道系统」。
Build the orbital networks needed for Quantum Computing.|构建轨道网络，为研究量子计算打下基础。
Model plasma confinement to open Fusion Power.|模拟等离子体约束，为研究聚变能源打下基础。
Develop the energy supply needed for Planetary Engineering.|开发行星工程所需的能源。
Prepare planetary habitats for Interstellar Navigation.|建造行星栖居地，为研究星际导航打下基础。
Completes the five Future Era technologies. In Standard and Science modes, this discovery wins the game for your team.|完成全部五项未来科技。在标准和科技胜利模式下，这项发现为己方阵营赢得胜利。
Eliminate every opposing civilization or complete all five Future Era technologies.|淘汰所有敌方文明，或完成全部五项未来科技。
Research Rocketry, then complete five Future Era technologies. Interstellar Navigation wins the game.|研究火箭技术后，依次完成五项未来科技。完成星际导航即可获胜。
In practice, neutral camps remain on the map. Complete all five Future Era technologies to win.|练习模式保留中立营地。完成全部五项未来科技即可获胜。
Rocketry opens Orbital Systems for 400 science. Each later discovery costs 50% more than the last. Completing Interstellar Navigation wins for your entire side.|完成火箭技术后，第一项未来科技需要 400 点科研，后续每项比前一项贵 50%。完成星际导航即可为整个阵营赢得胜利。
The winning side completed Interstellar Navigation.|获胜方完成了星际导航研究。
Future discoveries|已完成的未来科技
Next discovery|下一项研究
Science still needed|尚需科研点
Estimated turns at current income|按当前收入预计所需回合
Plan the science victory route|规划科技胜利路线
Legacy Orbital Survey|原有轨道勘测计划
Completing the survey grants 60 science.|完成勘测可获得 60 科研点。
Switching projects keeps your invested production. Gold finishes the remaining share of a project at its current price. The standard rates are 4, 8, 14 and 22 gold across the eras. Industrial facilities and the Research Laboratory have longer construction schedules. For example, half of a 68-point laboratory costs half of its full gold price. An Integrated Defense Grid costs 16 gold per remaining point. Each additional city raises building and wonder costs by 10%. Wonders and scenic works require city production. Pillaged sites use a separate repair rate.|切换项目保留已投入的生产力。购买时只需支付当前全价中尚未完成的比例。四个时代的标准单价分别为 4、8、14、22 金币。工业设施与研究实验室的施工周期较长，例如基础造价 68 点生产力的实验室建成一半后，只需支付全价的一半。一体化防御网每点剩余生产力需 16 金币。每多一座城市，建筑和奇观造价增加单城基础值的 10%。奇观和自然景观工程须由城市生产完成。被掠夺的设施另按修复单价结算。
Playing on|实际地图尺寸
Additional city costs|城市数量加成
Deposit refund|退还保证金
Charter fee paid|已付特许费
Construction deposit paid|已付建造保证金
Construction costs changed. Review the new quote.|建造费用已变化，请重新确认报价。
Plan Rocketry|规划火箭技术路线
Follow Steam Power with Industrial Metallurgy and Electrical Engineering to unlock Radio Networks. The other branch of Rocketry runs through District Railways and Motorization.|研究蒸汽动力后，依次研究工业冶金和电气工程，即可解锁无线电网络。通向火箭技术的另一条分支需要先研究地区铁路与机械化。
Land Registry leads to County Federation, which gives each city 2 more border points per turn. Teachers Colleges and Public Libraries follow. A different branch leads to Park Conservancies.|郡县联邦的前置市政是土地登记，完成后每座城市每回合多获得 2 点扩地进度。之后可推进师范学院和公共图书馆。另一条路线通向公园保护区。
Rocketry|火箭技术
Orbital Survey|轨道勘测计划
Launch a satellite to survey California from orbit. Completing this city project wins a science victory.|发射卫星，从轨道勘测加州。完成此城市项目即可取得科技胜利。
Unlocks the Orbital Survey city project for a science victory.|解锁城市项目「轨道勘测计划」，可取得科技胜利。
Open City production and choose Orbital Survey.|打开城市生产，选择「轨道勘测计划」。
Research Radio Networks and Motorization to unlock Rocketry.|研究无线电网络和机械化，即可解锁火箭技术。
Four-island Catalina save|卡塔利娜四岛存档
Choose among Los Angeles, San Francisco Bay, San Diego and the eight Channel Islands of California. Each region, map size and water layout has its own solo save. Choose a civilization, a victory condition and up to seven opponents. In a multiplayer room, the host chooses the map for everyone.|可选择洛杉矶、旧金山湾、圣迭戈，或包含八座岛屿的加州海峡群岛。地区、地图大小和水系的每种组合都有独立的单人存档。你可以选择文明、胜利条件和最多七名对手。多人房间的地图由房主选择。
Your side wins by controlling every original capital or by being the last side with a surviving civilization.|己方控制所有初始首都，或成为唯一仍有文明存续的一方，即可获胜。
Your team wins when every opposing civilization is eliminated. A rival that loses its capital stays in the game as long as it has another city or a settler.|所有敌方文明被淘汰后，己方队伍即获胜。对手失去首都后，只要还有其他城市或开拓者，就能继续参战。
Research Radio Networks and Motorization, then Rocketry. In City production, choose Orbital Survey. Finish it in one city to win for your entire side.|先研究无线电网络和机械化，再研究火箭技术。打开城市生产，选择「轨道勘测计划」。在一座城市完成该项目即可为整个阵营赢得胜利。
In practice, neutral camps remain on the map. Complete the Orbital Survey to win.|练习模式保留中立营地。完成轨道勘测计划即可获胜。
Orbital Survey requires city production.|轨道勘测计划必须使用城市生产力。
Orbital Survey launches from the city.|轨道勘测计划从城市发射。
That civilization has already been chosen.|该文明已被选用。
Choose one civilization for the host.|请为房主选择一个文明。
Human players choose their own civilization.|人类玩家自行选择文明。
Choose a valid victory mode.|请选择有效的胜利模式。
Conquest requires a rival civilization.|征服模式至少需要一个对手文明。
Civilizations are locked after the campaign starts.|战役开始后，文明选择已锁定。
Choose a valid seat.|请选择有效的席位。
Only the seat owner can choose this civilization.|只有该席位的玩家可以选择此文明。
Choose a valid civilization.|请选择有效的文明。
Each civilization can be chosen only once. Choose an available civilization or Random.|每个文明只能被选择一次。请选择尚未被选的文明，或选择随机。
`);
section(`
Border expansion|领土扩张
Residents|居民
Locate next district|在地图上查看候选地
Explore neutral land within five hexes of this city. It must connect to the center through land belonging to this city.|探索距本城不超过五格的中立土地。该地须经本城领土与市中心相连。
Choose a district connected to one of your cities within its five-hex border.|请选择能经同一城市的领土连回其市中心、且全程位于该市中心五格范围内的地块。
Next district|下一块土地
Border progress|扩地进度
Frontier blocked|暂无可扩展土地
Points per turn|每回合扩地点数
Grow city borders|扩大城市领土
Each resident adds one border point per turn. Land Surveying adds 1 and County Federation adds 2 in each city. The next parcel needs more points as the city expands or your era advances. Select the city to see its next parcel and growth timer. The parcel must be visible, connected through this city’s own land and within five hexes of its center.|每名居民每回合贡献 1 点扩张进度，土地测绘为每城增加 1 点，郡县联合增加 2 点。随着城市扩张或时代推进，下一块领土所需的点数会提高。选中城市即可查看下一块土地及预计回合数。该地须为可见地块，经本城领土相连，且距市中心不超过五格。
The city incorporated a district.|城市将一块土地纳入领土。
Production changed. Review the current city order.|生产项目已变化，请重新查看城市的当前指令。
This city has no project to switch.|该城市没有可更换的生产项目。
Plan future civics|规划未来市政
Each Future civic costs 50% more culture than the last. Its new benefit per city doubles in size at each step, counting both yields where two are listed. Your cities keep earlier benefits, including after the fifth civic. The campaign continues.|未来市政每项比前一项多消耗 50% 的文化。每座城市新增的奖励总量逐级翻倍，若有两项产出则按两项之和计算。此前取得的收益持续生效，通过第五项市政后仍可继续对局。
Climate Adaptation Compacts|气候适应协定
Each city gains 2 food per harvest from shared water reserves and climate planning.|通过共享储水设施和气候规划，每座城市每次收获额外获得 2 点食物。
Housing Guarantees|住房保障
Every city gains 4 housing spaces, including cities founded after adoption.|每座城市增加 4 个住房名额，通过此项市政后新建的城市也享有同等保障。
Circular Procurement|循环采购
Reusing construction materials gives each city 8 extra production per harvest.|通过循环利用建材，每座城市每次收获额外获得 8 点生产力。
Open Knowledge Commons|开放知识共享
Open research and public collections earn 8 science and 8 culture per city each harvest.|通过开放研究成果和公共馆藏，每座城市每次收获额外获得 8 点科研和 8 点文化。
Distributed Infrastructure|分布式基础设施
Coordinate essential services across regional networks.|通过跨区域网络统筹公共服务。
Exceeding city capacity reduces production, gold, influence, science and culture across your empire.|超出城市容量将降低全境的生产力、金币、影响力、科研和文化产出。
Your city limit is full. Advance to a new era or complete a city-limit project to found or keep another city.|城市数量已达到上限。进入新时代或完成增加城市上限的项目后，即可继续建城或保留攻占的城市。
Participatory Budgeting|参与式预算
Residents direct local spending. Each city earns 20 extra gold and 12 influence per harvest.|居民共同决定地方支出，每座城市每次收获额外获得 20 枚金币和 12 点影响力。
World wonder|世界奇观
World wonders|世界奇观
World wonder completed|世界奇观建成
Dismiss world wonder notice|关闭世界奇观建成通知
Theatre Square|剧院广场
Generates 2 culture per harvest for civics.|每次收获为市政提供 2 点文化。
This city needs a working Theatre Square.|本城需要一座正常运作的剧院广场。
Old Point Loma Lighthouse|洛马角老灯塔
In San Diego, choose open coast, plains or hills within two hexes of the city beside charted open sea.|在圣迭戈，选择距市中心两格以内、紧邻已探明外海的空闲海岸、平原或丘陵。
Coastal navigation brings in 3 gold and 1 science per harvest.|沿海导航每次收获带来 3 金币和 1 点科研。
Cable Car Powerhouse|缆车动力站
In San Francisco, choose an open hill, or urban land or plains beside a charted hill, within two hexes of the city.|在旧金山，选择距市中心两格以内的空闲丘陵，或紧邻已探明丘陵的空闲城区或平原。
The cable works generate 4 production for this city and 3 gold per harvest.|缆车动力站每次收获为本城提供 4 点生产力，并为国库增加 3 金币。
Mount Wilson Observatory|威尔逊山天文台
In Los Angeles, choose an open hill, or forest beside a charted hill or mountain, within two hexes of the city.|在洛杉矶，选择距市中心两格以内的空闲丘陵，或紧邻已探明丘陵或山脉的空闲森林。
Generates 8 science per harvest, plus 2 if this city has a working Research Laboratory.|每次收获提供 8 点科研。若本城有正常运作的研究实验室，再增加 2 点科研。
Spreckels Organ Pavilion|斯普雷克尔斯管风琴亭
In San Diego, choose open urban land or plains within two hexes of a city with a working Theatre Square.|在圣迭戈，选择距市中心两格以内的空闲城区或平原。本城须有正常运作的剧院广场。
Public organ concerts generate 7 culture and 2 gold per harvest.|公共管风琴音乐会每次收获提供 7 点文化和 2 金币。
California Aqueduct|加利福尼亚输水渠
Construction deposit|建造保证金
Choose open flat land within two hexes of the city beside a river or a working friendly farm or orchard.|在距城市两格以内选择一块空置平地，须邻接河流或己方正在运作的农场或果园。
Choose an open hill within two hexes of the city.|在距城市两格以内选择一块空置丘陵。
Adds 2 housing and 1 food per working farm or orchard assigned to this city, up to 3 extra food.|增加 2 点住房。本城每处正在运作的农场或果园额外提供 1 点食物，最多增加 3 点。
Earns 5 culture per harvest. While this city hosts a festival, earn another 3 culture and 2 influence per harvest.|每次收获提供 5 点文化。本城举办节庆期间，每次收获再增加 3 点文化和 2 点影响力。
This world wonder has already been built.|这座世界奇观已经建成。
One of your cities is already building this world wonder.|你的另一座城市已在建造这座世界奇观。
World wonders require city production.|世界奇观必须由城市使用生产力建造。
A competing city completed this world wonder. Your construction deposit was returned.|另一座城市抢先建成了这座世界奇观，你的建造保证金已退还。
Build a world wonder|建造世界奇观
Open the Wonders journal to see which wonders your region offers. Each entry lists its council unlock, eligible land and harvest bonuses. Multiple cities can commission the same wonder. The first city to finish keeps it, and rivals recover their construction deposits.|打开奇观日志可查看本地区的奇观。每项都列出解锁所需的科技或市政、选址条件及收获收益。多座城市可以竞建同一座奇观，最先建成的城市获得奇观，其他城市收回开工保证金。
University wonders require city production.|大学奇观必须使用城市生产力建造。
This project is ready for completion.|项目已准备完成。
Not enough gold.|金币不足。
Choose a purchasable project.|请选择可用金币购买的项目。
The purchase price changed. Review the new quote.|购买价格已经变化，请查看新报价。
Units on this tile|同格单位
Combat unit|战斗单位
Train in city|在城中训练
Move the city's garrison before buying another combat unit.|请先将驻军移出市中心，再购买战斗单位。
Move the warship from the harbor before buying another combat vessel.|请先将战舰驶离港口，再购买战舰。
Choose a reachable tile with an open slot for this unit.|请选择移动范围内可容纳该类单位的地块。
No deployment tile is available. Move a unit before buying.|没有可部署的地块，请先移走一个单位再购买。
Barracks|兵营
Adds 25% production when training units that can attack. Land combat units deploy here or on an adjacent open tile.|训练可发动攻击的单位时，城市获得 25% 的生产力加成。陆地作战单位会在兵营或相邻的可用地块部署。
Barracks training +25%|兵营训练加成 +25%
Deployment tile|部署地块
production / turn|生产力／回合
Choose an available construction tile.|请选择可用的建造地块。
The deployment tile changed. Review the new location.|部署地块已变更，请核对新的位置。
The deployment tile is assigned by the city.|部署地块由城市分配。
Units deploy from the city.|单位从城市部署。
This project already has a construction tile.|这个项目已经选定建造地块。
Project purchased.|项目已用金币购入。
Buy with gold|金币购买
Gold cost|金币价格
Work saved if you switch|更换后保留的生产力
Details|详情
Stored production|已保留的生产力
Construction tile|建造地块
Confirm purchase|确认购买
Confirm project change|确认更换项目
Confirm production|确认生产
Choose a highlighted tile on the map.|请在地图上选择高亮地块。
Cancel placement|取消选址
Confirm site|确认选址
Choose a highlighted construction tile.|请选择高亮的建造地块。
Select this construction tile.|选择此地块建造。
Construction site selection|工程选址
Select a tile|选择地块
Municipal building|市政建筑
Construction site|施工地点
gold|金币
Specialty terrain|特色地形
Changing projects saves invested production in this city. Pausing a world wonder or university returns its deposit and releases its site.|更换项目后，已投入的生产力仍保存在本城。暂停世界奇观或大学建设时会退还保证金并释放用地。
Standard purchase rate. Select a project to see its gold quote after construction credit.|当前时代的标准单价如下。选择项目可查看抵扣施工进度后的金币报价。
Full purchase price|全额购买价
Current purchase rate|当前时代的购买单价
gold per production point|金币／点生产力
Choose a construction tile|选择建造地块
Choose a building in City production, then select one of the outlined map tiles and confirm. Municipal buildings can share the city center. Campuses need their own empty parcel. A harbor reserves a shore berth.|在城市生产中选择建筑，再从地图上点选有边线标记的地块并确认。市政建筑可共用市中心，大学校园需要独立空地，港口则使用近岸泊位。
Change production or buy|更换项目或购买
`);
section(`
E|东
W|西
NE|东北
NW|西北
SE|东南
SW|西南
`);
section(`
Civic projects|市政项目
Council agenda|可审议项目
Full civic tree|完整市政树
Unlocks policy|解锁方针
Unlocks unit|解锁单位
Unlocks building|解锁建筑
Fund a government program|推行施政方针
In Civics, open Government policy. Municipal Charter unlocks Public lectures. Public Works unlocks Public contracts. Compare the gain with the cost in each city, then ratify a program. Select Full tree to see which civics unlock future policies and universities.|在市政面板中打开施政方针。市政宪章解锁公众讲堂，公共工程解锁公共建设合同。比较各城市得到和付出的产出，再表决推行。选择「完整树」可查看各项施政方针和大学奇观所需的市政。
Government policy|施政方针
Balanced budget|平衡预算
Standard city yields with no program funded.|维持城市的标准产出。
Public contracts|公共建设合同
Each city gains 2 production and loses 1 food.|每座城市增加 2 生产力，减少 1 粮食。
Public lectures|公众讲堂
Each city gains 1 culture and loses 1 science.|每座城市增加 1 文化，减少 1 科研点。
Food relief|粮食援助
Each city gains 2 food and loses 1 production.|每座城市增加 2 粮食，减少 1 生产力。
Port concessions|港口专营
Each harbor earns 3 capital. Every city loses 1 influence.|每个港口增加 3 资金。每座城市减少 1 影响力。
Research fellowships|科研资助
Each city gains 2 science and spends 2 capital per turn.|每座城市每回合增加 2 科研点，花费 2 资金。
In force|现行方针
Civic required|尚未解锁市政
The assembly has already voted this turn.|议会本回合已经表决。
Choose an available policy.|请选择可实施的方针。
Found a city first.|请先建立城市。
Fund one program at a time. The first vote is free. Later changes cost influence at your current era’s rate, once per turn.|同一时间只能推行一项方针。首次颁布政策免费，此后调整按当前时代的价格花费影响力，每回合最多一次。
Adopt Municipal Charter or Public Works to fund a government program.|通过市政宪章或公共工程后，可以推行施政方针。
Ratify for 3 influence|消耗 3 影响力推行
Ratify for free|免费推行
Ruling policy|现行施政方针
Irrigation Districts|灌溉合作区
A city with a working farm or orchard gains 2 food per turn.|有运行中的农场或果园的城市每回合额外获得 2 粮食。
Mutual Aid Pacts|互助公约
When a damaged city repairs at its harvest, it also stores 2 food.|受损城市在己方收获时修复生命值，并额外储存 2 点粮食。
Harbor Commissions|港务委员会
Each city with a harbor earns 3 additional capital per turn.|每座建有港口的城市每回合额外获得 3 资金。
Teachers Colleges|师范学院
Cities with at least 3 residents generate 2 additional science per turn.|人口达到 3 的城市每回合额外获得 2 科研点。
Community Land Trusts|社区土地信托
Every city gains 2 housing spaces, including newly founded settlements.|每座城市额外获得 2 个住房名额，新建城市也能享受。
California Expositions|加州博览会
Each completed university generates 2 additional culture and 2 influence per turn.|每座已建成的大学每回合额外提供 2 文化和 2 影响力。
`);

function section(pairs) {
  for (const line of pairs.trim().split('\n')) {
    const [key, value] = line.split('|');
    if (!key || value === undefined) throw new Error('Invalid translation: ' + line);
    catalog.set(key.toLowerCase(), value);
  }
}
section(`
Room setup|房间设置
Open lobby for 2–8 people|开放房间（2–8 名真人）
You vs. computer|你对战电脑
Two friends vs. two computers|双人合作对战两名电脑
Four-way free-for-all|四方混战
Custom seats|自定义席位
Number of seats|席位数
Controller|席位类型
Human player|真人玩家
Computer|电脑
Team|队伍
Difficulty|难度
Computer difficulty|电脑难度
Compare computer difficulties|比较电脑难度
Easy|简单
Normal|一般
Hard|困难
Easy starts with 1 city and keeps military patrols within three hexes of its cities.|简单电脑以 1 座城市开局，军队在己方城市三格范围内巡逻。
Normal starts with 3 cities and balances scouting, growth and production.|普通电脑以 3 座城市开局，兼顾侦察、城市发展和生产。
Hard starts with 5 cities, expands early and coordinates attacks across its units.|困难电脑以 5 座城市开局，较早扩张，并协调多支部队发动进攻。
Invite up to three friends. The host can start once two people have joined.|最多可邀请三名好友。至少两名真人入座后，房主即可开局。
Teammates combine civic scores and share victory. Each player keeps their own units, treasury and vision.|队友的市政积分相加，全队共享胜利。部队、金库和地图视野由各自掌握。
The starting team is drawn at random.|开局随机抽取先手队伍。
Drew first turn|抽中先手
Teams are uneven. The larger team has more civilizations contributing points.|队伍人数不相等。人数较多的一队有更多文明可以贡献积分。
Computer playing…|电脑行动中…
Assign the seats to at least two different teams.|请将席位分到至少两支队伍。
Waiting for player|等待玩家加入
All required seats are ready.|所需席位均已就绪，可以开局。
Invite a friend to each open human seat before starting.|请邀请好友坐满空缺的真人席位后再开始。
Invite friends, face a computer opponent or form teams.|邀请好友、挑战电脑，或组队作战。
Enter a room code or invitation link. New players take the first open human seat. This device remembers your seat.|输入房间码或邀请链接。新玩家会进入第一个空缺的真人席位，当前设备会记住你的席位。
This room service supports open human lobbies only. Choose the open lobby to play here.|当前联机服务仅支持真人开放房间。请选择开放房间进行联机。
Your teammate commands this unit.|这支部队由你的队友指挥。
Allied city|盟友城市
Allied capital city|盟友首府
Your team|你的队伍
Team standings|队伍排名
Winning team|获胜队伍
Shared victory|并列获胜
All original capitals controlled|已控制全部初始首府
Last surviving team|最后存续的队伍
Team civic points|队伍市政积分
Team civic target|队伍积分目标
A team wins immediately when its members collectively hold every original capital.|只要全队合力控制所有初始首府，就会立即赢得统治胜利。
Living teammates combine their civic points. Compare team totals at the end of the round when a team reaches the target, or after round 30. Tied teams share victory.|队伍积分等于仍在场的队友市政积分之和。当任一队达到目标时，在该轮结束后比较各队总分；最迟在第 30 轮结束后结算。最高分并列的队伍共享胜利。
Choose two to four seats with a human host.|请选择 2–4 个席位，并由真人担任房主。
Choose two to eight player seats.|请选择 2 至 8 个参战席位。
Choose two to eight seats with a human host.|请选择 2–8 个席位，并由真人担任房主。
Choose two to eight seats.|请选择 2–8 个席位。
Choose zero to seven computer opponents.|请选择 0–7 名电脑对手。
A campaign needs two to eight factions.|战役需要 2–8 个阵营。
Choose a seat type and team for every player.|请为每个席位选择类型和队伍。
Choose a valid computer difficulty.|请选择有效的电脑难度。
Choose a valid AI difficulty.|请选择有效的电脑难度。
Choose at least two opposing teams.|至少设置两支互相对抗的队伍。
No human seats are open.|真人席位已满。
Wait for every human seat to join.|请等待所有真人入座。
Choose a team for every seat.|请为每个席位选择队伍。
A campaign needs at least two opposing teams.|对局需要至少两支互相对抗的队伍。
`);
section(`
Campaign controls|战役控制
Map size|地图尺寸
Standard|标准
Large|大型
playable hexes|块可玩地块
Computer opponents|电脑对手
Solo practice|单人练习
Solo game setup|单人游戏设置
In practice, neutral camps remain on the map and you can still earn civic points.|练习中仍会出现中立营地，你也可以赚取市政积分。
Victory target|胜利分数
Short|短局
Long|长局
100 civic points|100 市政积分
125 civic points|125 市政积分
150 civic points|150 市政积分
Choose a valid civic victory target.|请选择有效的积分胜利目标。
Practice needs one human player.|练习模式需要一名真人玩家。
Practice complete|练习结束
Practice goal reached|已达成练习目标
Civic points|市政积分
Reach the civic target to complete practice. At round 30, practice ends with your final score.|达到胜利分数即可完成练习。第 30 轮结束时，系统会结算你的最终积分。
New campaign settings|新战役设置
Saved campaign|已保存的战役
Replace saved campaign?|替换已保存的战役？
Replace and start|替换并开始
Edit settings|返回设置
Choose a valid map size.|请选择有效的地图尺寸。
Choose a region and map size. Each combination has its own solo save. Choose one to three computer opponents for a new solo campaign. Online, the host sets the map for everyone.|选择地区和地图尺寸，每种组合都有独立的单人存档。开始新的单人战役时，可以选择一至三名电脑对手。联机地图由房主设定。
Choose a region and map size. Each combination has its own solo save. Set the civic victory target and choose practice or up to three computer opponents. Online, the host sets the map for everyone.|选择地区和地图尺寸，每种组合都有独立的单人存档。设定胜利所需的市政积分，再选择单人练习或与最多三名电脑对手交战。联机地图由房主设定。
In a campaign with rivals, control every participating civilization’s original capital to win immediately.|在有对手的战役中，占领所有参战文明的初始首府即可立即获胜。
Starting over replaces the solo save for this region, size and water layout.|重新开始会覆盖所选地区、尺寸和水系的单人存档。
Official website|官方网站
New player tutorial|新手教程
Continue tutorial|继续新手教程
Learn the first turns in East Los Angeles, or choose a California region for your own campaign.|在东洛杉矶学会前几个回合，也可以选择加州地图，开启自己的战役。
Restart the tutorial?|重新开始新手教程？
Restart tutorial|重玩新手教程
Restarting replaces your tutorial progress. You will start in East Los Angeles with one Easy computer rival.|重玩将覆盖当前教程进度。你会回到东洛杉矶，与一名简单难度的电脑对手重新开局。
This room server created a Standard map. Large maps are available in solo play.|当前联机服务器创建了标准地图。你可以在单人模式中选择大型地图。
Planning|规划
Roster|名册
Chronicle|战史
Command|指挥
Close panel|关闭面板
Claim edge|领地边界
Shared frontier|文明交界
Border with neutral land|与中立土地的边界
Border between civilizations|文明之间的边界
`);

section(`
Research era|筛选时代
All eras|所有时代
Available research only|仅看可研究的科技
No discoveries match these filters.|没有符合条件的科技。
Trains|可训练
View prerequisites|查看前置路线
Leads to civics|后续市政
Leads to|后续科技
Hydrographic Charts|水道测绘
Ships and fishing crews gain 1 movement point when their next turn begins.|舰艇和渔船从下一回合起每回合增加 1 点移动力。
Field Medicine|战地医疗
Land combat units resting on friendly territory outside a city recover 6 health at the start of their turn.|位于己方领土且不在城内的地面战斗单位，回合开始时恢复 6 生命。
District Railways|地区铁路
Ground units spend only 1 movement between friendly districts, including bridge crossings.|地面单位在相邻己方地块间移动只消耗 1 点移动力，过桥同样适用。
Coastal Radar|海岸雷达
Each working harbor observes four hexes in every direction from its berth.|每座运作中的港口可观测以泊位为中心、半径四格的区域。
Topographic Mapping|地形测绘
Scouts and light cavalry spend one movement point to enter foothills.|侦察兵和轻骑兵进入丘陵只消耗一点移动力。
Crop Rotation|轮作制
Each working farm or orchard supplies 1 extra food to its city.|每块有产出的农田或果园为所属城市额外提供 1 粮食。
Industrial Metallurgy|工业冶金
Connected iron mines and stone quarries supply 2 extra production to the city they serve.|已连通的铁矿和石料采石场为所属城市额外提供 2 生产力。
Base sight radius|基础视野半径
`);
section(`
Manage citizens|管理居民
City planning|城市规划
Current → proposed|当前 → 调整后
City production per turn|城市每回合生产力
Civilization science per turn|文明每回合科研
Apply focus|采用工作重心
Current focus|当前工作重心
Proposed work assignments|调整后的工作地块
Choose site on map|在地图上选址
Citizen focus|居民工作重心
Worked districts|居民工作地块
Food / production / science per worker|每名居民的粮食 / 生产力 / 科研点
Balanced|均衡发展
Food supply|粮食优先
Industry focus|工业优先
Science focus|科研优先
City garden|城市菜园
City workshop|城市工坊
Study hall|研习室
Assign citizens|分配居民
Select your city and open Manage citizens. Food, industry and science priorities change which controlled districts are worked. Each citizen works one district or a specialist job in town. The same district cannot support two cities.|选中城市后打开「管理居民」。粮食、工业或科研优先级会改变居民使用的领土地块。每名居民可工作一块土地或在城内担任专职工作。同一地块只能服务一座城市。
Choose a valid citizen focus.|请选择有效的居民工作重心。
Residents / housing|居民 / 住房
Completed|已建成
Housing full|住房已满
Residential quarter|住宅区
Housing capacity|住房容量
Housing investments|住房建设
Plan housing|规划住房
Under construction|正在建设
Provides housing for 3 more citizens.|为三名额外居民提供住房。
Provides 2 food and housing for 2 more citizens.|提供两份粮食和两名额外居民的住房。
A new city has room for three citizens. A granary adds two places. Public Works unlocks residential quarters, which add three. A full city keeps one growth reserve and can grow after more housing opens. Choose a housing investment in the citizen panel.|新城可容纳三名居民。粮仓增加两处住房。完成公共工程后可建造住宅区，再增加三处住房。住房满额时，城市可以储备下一次人口增长所需的粮食；扩建住房后即可继续增长。可在「管理居民」中启动住房项目。
Stored food|存粮
Water access|水源
River or lake|河流或湖泊
Inland|内陆
Explore adjacent tiles to assess water access.|探索相邻地块以确认水源。
To grow from one resident to two, a city needs 6 stored food beside a river or lake, 8 on the coast or beside the sea, or 10 inland. Fresh water takes priority. Each additional resident raises the next target by 2 food.|城市从 1 人增长到 2 人，邻近河流或湖泊需 6 份存粮，海岸地块或临海需 8 份，内陆需 10 份。河口优先按淡水计算。每增加 1 人，下一次增长所需的存粮增加 2 份。
Harvest|粮食产量
Consumption|粮食消耗
Food balance|粮食结余
Population loss|人口减少
Next citizen|新增人口
Population stable|人口稳定
Each citizen eats two food every turn. Cities store surplus harvest for new citizens. A deficit uses the food reserve first. If it runs out, the city loses one citizen. Its founding household stays. Production advances the city queue.|每位居民每回合消耗两份粮食。盈余的粮食储存起来供人口增长。遇到短缺时先用存粮，存粮耗尽后失去一名居民，但始终保留第一户人家。生产力用于推进城市项目。
`);
section(`
Scout|侦察兵
Light reconnaissance infantry. Moves three points per turn, can skirmish with units, and cannot occupy cities.|轻装侦察步兵。每回合有三点移动力，可以与敌军交战，不能占领城市。
Train a scout|训练侦察兵
Train a Scout after founding a city. It has three movement points to a Militia unit’s two. Move again after revealing new ground. Topographic Mapping makes foothills cost only one point for scouts and light cavalry.|建城后可以训练侦察兵。侦察兵每回合有三点移动力，民兵有两点。发现新地块后，还可使用剩余移动力继续前进。研究地形测绘后，侦察兵和轻骑兵进入丘陵只需一点移动力。
Choose your first city site|选择首都的位置
You begin with a settler. Found your capital here or explore first. Each computer starts with 1 city on Easy, 3 on Normal or 5 on Hard. All cities use the same growth and production rules.|你以一名开拓者开局，可以就地建都，也可以先探索。每个电脑文明按难度拥有起始城市：简单 1 座、普通 3 座、困难 5 座。所有城市遵循相同的增长和生产规则。
Found capital|建立首都
Civilization drawn at start|开局随机分配文明
Los Angeles|洛杉矶
The Los Angeles Basin|洛杉矶盆地
Regional campaign|地区战役
Campaign map|战役地图
Game navigation|游戏导航
Map room|地图
Map explorer|地图探索器
Field guide|游戏指南
Chronicle|战史
Multiplayer|多人联机
Game menu|游戏菜单
Solo campaign|单人战役
Empire overview|势力概览
Treasury|金库
Capital|资金
Influence|影响力
Cities|城市
Units|单位
Score|得分
View faction standings|查看阵营排名
Tactical map of Los Angeles|洛杉矶战役地图
Drag to pan|拖动平移
Inspect hexes without moving|只查看地块，不移动单位
Inspect|查看
Layers|图层
Hex grid|六角格线
Resource icons|资源图标
Map edge|地图边界
Territory border|领土边界
Fit region|查看全图
Map line key|地图线型图例
Map key|地图图例
Original capital|初始首府
Place names|地名
Standard map resolution (1×)|标准地图分辨率（1×）
Render the map at one pixel per screen pixel to reduce drawing work on high-density displays.|按屏幕逻辑像素绘制地图，降低高像素密度屏幕的绘制开销。
Geographic labels|地名与地标名称
Show or hide place and landmark names. City names stay enabled.|显示或隐藏地名和地标名称。城市名称不受此开关影响。
Territories|领土
Zoom out|缩小
Zoom in|放大
Reset map view|重置视图
Select a unit to issue orders.|选择单位后即可下达指令。
Settlement survey|建城选址
Found this turn|本回合可建城
Found next turn|下回合可建城
View sites|查看选址
Factions|阵营
Field command|战场指挥
Civilian unit|平民单位
Engineering unit|工程单位
Melee unit|近战单位
Ranged unit|远程单位
Military unit|军事单位
Naval unit|海军单位
Land unit|陆地单位
Inspect a unit, city or district on this hex|查看本地块的单位、城市或地区
Research council|科技议会
Choose research|选择科技
Your turn|你的回合
End turn|结束回合
Empire roster|部队与城市
Roster view|名册视图
Next ready unit|下个待命单位
Campaign chronicle|战役记录
View log|查看记录
Your campaign has begun.|战役开始。
The campaign has begun.|战役开始。
City production|城市生产
Close production|关闭生产面板
Research agenda|科技研究
Close research|关闭科研面板
Settler orders|开拓者指令
Close settlement survey|关闭选址面板
Battlefield|战场
Combat forecast|战斗预测
Cancel attack|取消攻击
Stand down|取消
Confirm attack|确认攻击
Preview capture|预览占城
Confirm capture|确认占城
After occupation|占领后生命值
Current site|当前位置
Current hex|当前地块
Move here|移至此处
Wait here|在此等待
View sites (0)|查看选址（0）
No suitable sites are within this turn’s movement range.|本回合移动范围内没有合适的城址。
You can found a city here this turn.|本回合可在此建城。
Move here and found a city this turn.|移至此处，本回合即可建城。
End your turn to restore movement, then found a city here.|结束回合恢复移动力，下回合即可在此建城。
Move here and found a city next turn.|移至此处，下回合可在此建城。
Inspection mode. Click a hex to inspect it without moving.|查看模式下，点击地块可察看详情。
Select a unit, city or district to inspect it.|选择一个单位、城市或地块查看详情。
Click a red target to review the combat forecast.|点击红色目标查看战斗预测。
Click to preview attack|点击预览攻击
No suitable sites are within the settler’s current movement range.|开拓者当前移动范围内没有合适的城址。
Inspect mode|查看模式
City|城市
District|地区
Landmark|地标
Your city|己方城市
Rival city|敌方城市
This city is ready to produce.|这座城市可以开始生产。
Awaiting deployment|等待部署空间
Awaiting production|等待安排生产
Health|生命值
Movement|移动力
Charges|剩余次数
Terrain|地形
Move unit|移动单位
Show moves|显示可移动地块
Select|选择
Spent|已用尽
Skip turn|跳过回合
Leave unassigned cities idle and rest remaining units for this turn.|本回合不为闲置城市安排生产，尚可行动的单位原地休息。
Skip this turn|跳过本回合
Skipped this turn|本回合已跳过
Sleep|休眠
Sleeping|休眠中
Wake unit|唤醒单位
Resume order reminders|恢复单位行动提醒
Until woken or ordered|持续至唤醒或下达新指令
Choose a unit you control on your turn.|请在己方回合选择自己控制的单位。
Keeps remaining movement|保留剩余移动力
Can still act this turn|本回合仍可行动
No movement left|移动力已用尽
Updating orders…|正在同步指令…
Found city|建造城市
Settle here|在此建城
Unavailable|不可用
Settle at least four hexes from every city, with movement remaining.|保留至少一点移动力，在距离所有城市至少四格的地块建城。
Build farm|修建农场
Build mine|修建矿场
Build on an unimproved, friendly district outside a city.|选择城市外尚未改良的己方地块施工。
Preview attack|预览攻击
Rangers can strike enemies up to two hexes away.|游骑兵能攻击两格以内的敌人。
Militia can engage adjacent enemies and capture a city.|民兵能攻击相邻敌人，也能占领城市。
Select a friendly unit to give orders.|选择己方单位下达指令。
Population|人口
Production|生产力
City HP|城市生命值
Buildings|建筑
Food|粮食
View production|查看生产
Choose production|选择生产项目
City orders|城市指令
Open water|水域
Open ocean|远洋
Coast|海岸
Lowlands|低地
Plains|低地
Urban|城区
Woodland|林地
Forest|林地
Foothills|丘陵
Hills|丘陵
Mountains|山地
Unclaimed land|中立领土
Improvement|改良设施
None|无
Land units cannot cross open water.|陆地单位无法穿越海面。
Select a unit to give orders or a city to set production.|选择单位下达指令，或选择城市安排生产。
Select an enemy outlined in red to review the combat forecast.|选择红色边框的敌人查看战斗预测。
You have no units in the field.|战场上没有己方单位。
You have no cities.|你尚未拥有城市。
Train a unit|训练单位
Construct a building|建造建筑
Changing research keeps your banked science.|更换研究项目会保留已积累的科研点。
Changing debates keeps your banked culture.|更换市政议题会保留已积累的文化。
In progress|进行中
All research complete|所有科技已完成
Discovered|已发现
Discover now|立即研究
Attacker|进攻方
Defender|防守方
No retaliation|无反击伤害
This attack defeats the last guard and occupies the city in this assault.|此次攻击将击败最后一支驻军并占领城市。
This attack removes the guard. Clear any remaining guards before taking the city.|此次攻击将击败驻军。若还有其他驻军，需先将其击败。
This strike hits the defending combat unit directly.|本次攻击将直接打击守城部队。
No armed garrison remains. Your unit can enter without retaliation.|城内已无作战驻军。部队可直接进城，不会受到反击。
This strike hits the city first. Each garrison unit loses 25% of the city’s HP loss. At 1 HP or less, attack the surviving guard directly.|此次攻击先打城市。每支驻军将承受城市实际生命损失的 25%。城市生命不超过 1 时，可直接攻击幸存驻军。
At 0 HP, another ranged or naval strike can take the city once the last guard falls.|城市生命归零后，远程部队或战舰可再次攻击，在最后一支驻军倒下时占领城市。
On capture, the city garrison is defeated and removed.|城市陷落时，城内驻军将被击败并移除。
Each garrison unit loses 25% of the HP lost by the city, rounded to the nearest whole point.|每支驻军受到城市实际损失生命值的 25% 作为伤害，四舍五入取整。
Garrison|驻军
Reaching 0 HP pauses city repairs for one owner harvest.|城市生命归零后，所属方下次收获时城市不会回血。
Ranged strike|远程攻击
Melee strike|近战攻击
Attack the city first. Its strongest guard reduces city damage and boosts melee retaliation. Each garrison unit takes 25% of the city’s HP loss. At 1 HP or less, attacks hit any remaining guards. Melee troops can occupy immediately when they defeat the last guard. Ranged units and warships can reduce a city to 0 HP and attack again to take it once the last guard falls. Each hit at 0 HP delays repairs through the next owner harvest. Scouts cannot assault cities.|攻城时先扣城市生命。最强的驻军能减少城市受击伤害并增强近战反击。城内每支单位承受城市实际生命损失的 25%。城市生命不超过 1 时，攻击会直接打击驻军。近战部队击败最后的驻军后可立即占领。远程部队和战舰可将城市生命降至 0，再次攻击时若已无驻军或击败了最后的驻军，即可原地占领。城市生命归零时和归零后每次遭到攻击，所属方下次收获时城市都不会回血。侦察兵不能攻城。
Your militia will capture this city.|你的民兵将占领这座城市。
Both units will fall.|双方单位均会阵亡。
Your unit will fall in this attack.|你的单位会在这次进攻中阵亡。
The defending unit will fall.|防守单位会阵亡。
Both sides will hold their positions.|交战后双方均会留在原地。
Room lobby|房间大厅
Campaign over|战役结束
Open room|打开房间
Standings|排名
Rivals playing…|对手行动中…
Waiting…|等待中…
The game could not load. Refresh to try again.|游戏加载失败，请刷新重试。
Command center|指挥中心
Faction standings|阵营排名
Event log|事件记录
New solo campaign|新建单人战役
Return to solo|返回单人战役
Return to map|返回地图
Close dialog|关闭窗口
Play with friends|与好友联机
Multiplayer room|联机房间
Your room|你的房间
Room code|房间码
Copy invite link|复制邀请链接
Show link|显示链接
Hide link|隐藏链接
Invite link|邀请链接
Start when everyone has joined.|所有人加入后即可开始。
Send the invite link to a friend. Two players can start a campaign.|把邀请链接发给好友。两位玩家即可开局。
You have a seat. The host will start the campaign.|你已加入，请等待房主开始战役。
The sponsoring city changed. Review this land claim.|负责购地的城市已变更，请重新确认。
A building or construction project already uses this tile.|此格已有建筑或在建工程。
This tile already belongs to a city. Found a new city on neutral land.|这格土地已归属一座城市。请在中立陆地建立新城。
This site is unavailable for settlement.|此地无法建立城市。
This campaign has ended.|战役已结束。
Campaign in progress.|战役进行中。
Starting…|正在开始…
Start campaign|开始战役
Six-character code|六位房间码
Room options|房间选项
Create room|创建房间
Join room|加入房间
Enter a room code to join a friend or return to a saved seat.|输入房间码，加入好友或恢复已保存的席位。
Create a room for 2–4 players and share its invite link.|创建一个可容纳 2–4 人的房间，然后分享邀请链接。
Player name|玩家名称
Your name|你的名字
Connecting…|连接中…
Host|房主
You|你
How to play|游戏玩法
Field guide chapters|游戏指南章节
Campaign records|战役档案
No events yet.|暂无事件。
Campaign complete|战役结束
Holding every original capital wins immediately. Civic points are compared at the end of the round when a faction reaches 100, or after round 30.|占领所有初始首府即可立刻获胜。有阵营达到 100 分时，在本轮结束后比较积分；最迟于第 30 轮结算。
Start a new campaign?|开始新战役？
This replaces your saved solo campaign on this device.|这会替换本设备上保存的单人战役。
Start new campaign|开始新战役
Keep playing|继续当前战役
Checking order…|正在核对指令…
Reconnecting…|正在重连…
Your previous order was confirmed.|已确认上一条指令生效。
The room has moved on. Review the map before giving another order.|局势已变化，请先查看最新地图再下令。
The room has already received this order.|房间已收到这条指令。
Reconnected to the room.|已重新连接房间。
Connection lost. Reconnecting…|连接中断，正在重连…
Invite link copied.|已复制邀请链接。
Select and copy the invite link.|请选择并复制邀请链接。
Solo campaign resumed. Use the room code to return to your seat.|已返回单人战役。可使用房间码返回原席位。
New campaign started.|新战役已开始。
This turn could not be completed.|无法完成本回合。
This invitation has an invalid room code.|邀请中的房间码无效。
The room could not be reached.|无法连接房间。
The room did not load. Please try again.|房间加载失败，请重试。
Connection lost. Check your connection and try again.|连接中断，请检查网络后重试。
Language|语言
Los Angeles strategy map. Use arrow keys to preview a district. Press Enter or Space to select it. Use plus and minus to zoom, and Home to reset the view.|洛杉矶战役地图。用方向键预览地块，回车或空格选择。按加减键缩放，按 Home 重置视图。
`);
section(`
California Republic|加州共和国
Pacific Union|太平洋联盟
Valley Coalition|山谷联盟
Arroyo League|阿罗约同盟
Settler|开拓者
Builder|建设者
Militia|民兵
Rangers|游骑兵
Granary|粮仓
Workshop|工坊
Monument|纪念碑
City walls|城墙
Farm|农场
Mine|矿场
Agronomy|农学
Industrial Engineering|工业工程
Field Tactics|野战战术
Civic Administration|市政管理
Each city produces 2 more food per turn.|每座城市每回合粮食产量增加 2。
Each city produces 2 more production per turn.|每座城市每回合生产力增加 2。
Military units deal 7 more attack damage and 3 more retaliation damage.|军事单位的攻击伤害增加 7，反击伤害增加 3。
Each city earns 2 more gold, 1 influence and 1 point toward natural border growth per turn.|每座城市每回合额外获得 2 金币、1 影响力和 1 点自然扩地进度。
Founds a new city at least four hexes from another city. Train or buy at 5 or more residents. One resident leaves when the settler deploys.|在距离其他城市至少四格的位置建立新城。本城达到 5 人口才能训练或购买开拓者，部署时迁出 1 名居民。
Settlers need 5 residents in this city.|本城达到 5 人口才能招募开拓者。
Waiting for 5 residents|等待本城达到 5 人口
Train your next settler|训练下一名开拓者
Use your starting settler to found a city and a scout to explore. A new city has 3 housing spaces. A Granary adds 2 more, enough to grow to 5 residents and train or buy a settler. One resident leaves on deployment. If the city falls below 5, training pauses and its progress is saved.|用初始开拓者建城，派侦察兵探路。新城有 3 个住房名额，粮仓能再提供 2 个。城市达到 5 人口即可训练或购买开拓者，部署时迁出 1 名居民。若人口降至 5 以下，训练暂停，已有进度会保留。
Current residents|本城当前人口
Residents leaving on deployment|部署时迁出的人口
Increase housing so the city can grow to five residents. A Granary adds two spaces.|增加住房后，城市才能增长到 5 人口。粮仓可提供 2 个住房名额。
City of 5 or more residents|本城至少 5 人口
Founds a new city at least four hexes from another city.|在距离其他城市至少四格的位置建立新城。
Builds farms and mines in your territory. Three charges.|在领土内修建农场或矿场，可使用三次。
Fights adjacent enemies and captures weakened cities.|攻击相邻敌人，占领防御薄弱的城市。
Strikes enemies up to two hexes away.|可攻击两格以内的敌人。
Adds 2 food per turn to help this city grow.|每回合增加 2 粮食，帮助城市发展。
Adds 2 production per turn in this city.|这座城市每回合增加 2 生产力。
Adds 3 influence per turn.|每回合增加 3 影响力。
Increases this city’s defenses.|提高城市防御能力。
Capital per turn|每回合资金收入
Influence per turn|每回合影响力收入
1 border order|1 次边境指令
1 border order remains this turn.|本回合还可下达 1 次边境指令。
Select a city to manage production or send a builder to improve nearby land.|选择一座城市安排生产，或派建造者改良城市附近的土地。
Your capital city|己方首府
Rival capital city|敌方首府
Captured original capital|已易主的初始首府
Controlled by|当前控制方
Original capital of|建都阵营
Claim district|拓展领土
The campaign has ended.|战役已结束。
Wait for your turn.|请等待你的回合。
You have used both civic actions this turn.|本回合的两次边境指令均已用尽。
Choose a district next to your territory.|请选择与己方领土相邻的地区。
Select a tile on the map.|请选择一个地图地块。
Select a settler to survey this tile.|请选择开拓者勘察这块地。
Wait for the settler’s turn.|请等待开拓者所属阵营的回合。
Cities need land. This tile is open water.|城市必须建在陆地上，这里是水域。
Mountain terrain is impassable.|山地无法通行。
Another unit occupies this tile.|这块地已被其他单位占据。
This tile is outside the settler’s remaining movement range.|开拓者剩余移动力不足以到达这块地。
Movement is spent. Found here next turn.|移动力已用完，下回合可在此建城。
Reaching this tile uses all movement. Found here next turn.|抵达此处将耗尽移动力，下回合可建城。
Found a city here this turn.|本回合可在此建城。
Wait for the city owner’s turn.|请等待城市所属阵营的回合。
This city already has a project in progress.|这座城市已有正在进行的生产项目。
This city already has that building.|这座城市已经有此建筑。
Your faction already knows this technology.|你的阵营已掌握这项科技。
This is your current research project.|这就是当前研究项目。
Choose an available technology.|请选择一项当前可研究的科技。
Choose an enemy unit or city within range.|请选择射程内的敌方单位或城市。
Choose one of your units.|请选择己方单位。
This unit has spent its movement for the turn.|该单位本回合移动力已耗尽。
Choose an unoccupied tile within movement range.|请选择移动范围内的空地块。
Found a city on neutral land at least four hexes from every other city.|在中立陆地上建城，与其他城市至少相距四格。
Build a suitable improvement on one of your unimproved districts.|请在己方尚未改良的地区修建合适的设施。
Choose an action.|请选择行动。
Choose one of your cities.|请选择己方城市。
Choose an available production project.|请选择一个可用的生产项目。
Choose a district.|请选择地区。
That order is unavailable in this district.|该地区无法执行此指令。
Enter the six-character room code.|请输入六位房间码。
Enter a name between 1 and 24 characters.|请输入 1 至 24 个字符的名字。
Choose a player name between 1 and 24 characters.|玩家名称长度应为 1 至 24 个字符。
Your seat could not be verified. Rejoin the room.|无法验证你的席位，请重新加入房间。
No room matches that code.|找不到与此房间码匹配的房间。
Join the room to continue.|请先加入房间。
The room could not be created. Please try again.|创建房间失败，请重试。
This campaign has already started.|本局战役已经开始。
All four seats are taken.|四个席位均已满。
All eight seats are taken.|八个席位均已满。
The lobby changed while you were joining. Please try again.|大厅在你加入时发生变动，请重试。
The room has changed. Check the latest map before trying again.|对局已更新，请查看最新地图后重试。
Only the host can start the campaign.|仅房主可以开始战役。
At least two players are needed to start.|至少需要两名玩家才能开始。
The campaign has not started.|战役尚未开始。
Choose a valid order.|请选择有效的指令。
That order is unavailable.|无法执行该指令。
Unsupported request method.|请求方式不受支持。
The request is too large.|请求过大。
The request could not be read.|无法读取请求。
Unknown room operation.|未知的房间操作。
The room service is temporarily unavailable. Please try again.|联机服务暂时不可用，请稍后重试。
`);
section(`
First turn|第一回合
Use stored goods|使用库存物资
Each connected, improved deposit adds one good to your stockpile at the end of your turn. Open the Supply ledger to sell two matching goods for five capital or send them to one of your cities. You can make one shipment per turn.|每处已改良并连通城市的资源在回合结束时提供一份物资。打开「物资账簿」可将两份同类物资卖得五点资金，或运送到己方城市。每回合可发运一次。
Survey for deposits|寻找资源
Resources are hidden at the start. Choose Survey resources on your settler to spend one movement point and reveal deposits in sight. Founding your first city also unlocks surveying. Round icons mark surveyed deposits, even after construction. Zoom out to see colored dots. Use Layers → Resource icons to hide them.|开局时资源尚未显现。选择开拓者的「勘探资源」，消耗一点移动力即可看见视野内的资源。建立首都也会自动开启勘探。已发现的资源用圆形图标表示，建造设施后仍会保留。拉远镜头时，图标会缩成彩色圆点。可在「图层」里关闭「资源图标」。
Read city markers|辨认城市标记
Read territory borders|辨认领土边界
At the edge of neutral land, a solid line has a colored band on the owned side. Where two civilizations meet, a dashed line separates their colored bands. Open Layers to see both symbols.|领土与中立土地之间用实线分隔，色带在有主的一侧。两个文明接壤时，虚线两侧各有一道代表所属文明的色带。打开「图层」可查看这两种图例。
City markers use the owner’s color. A crown marks the first capital and stays with that city after capture. The green hex beside your city name estimates turns to the next district at its current population. Select the city to see the target and expansion progress. Zoom in when names overlap.|城市标记使用当前城主的颜色。首都被占领后仍保留王冠。己方城名旁的绿色六边形显示按当前人口估算的扩地回合数。选中城市即可查看候选地和扩地进度。城名拥挤时可放大地图。
Send out your settler|派出开拓者
Select the Settler on the map or in your roster. Point at a highlighted hex to preview the route. Click a reachable hex to move. You can also tap a highlighted destination on a touch screen.|在地图或名册中选择开拓者。指向高亮地块可预览路线，点击即可移动；触屏上直接轻点目的地。
Found a city|建立城市
With movement remaining, a settler can found a city on neutral land at least four hexes from any city. Choose Found capital for your first city or Found city for a later settlement. Nearby open land joins your territory.|开拓者还有移动力时，可以在距任何城市至少四格的中立陆地上建城。首座城市选择「建立首都」，之后选择「建造城市」。附近的空地会并入领土。
Give your capital a project|安排首府生产
Open Cities in the Empire roster, select your capital and choose production. Your cities add food and production when you end your turn.|在名册中打开「城市」，选择首府并指定生产项目。结束回合时，城市会积累粮食与生产力。
Open the Research council and select a project. Your cities generate science each turn. Completed research gives the whole faction a lasting benefit.|打开科技议会并选择项目。城市每回合产出科研点；完成研究后，全阵营都会获得长期收益。
Plan your turn|规划回合
City growth|城市发展
Food and production|粮食与生产
Food grows your population. Production completes the unit or building in a city’s queue. More residents contribute capital and can raise production.|粮食推动人口增长，生产力用于完成队列中的单位或建筑。更多居民能增加收入，也能提高生产力。
Improve nearby land|改良周边土地
A builder has three charges. Work a land tile within two connected steps of its own city center. Match the improvement to the deposit. Grain needs a farm, citrus an orchard, timber a lumber camp, stone a quarry, and iron a mine.|建设者可以施工三次。选择能经本城领土在两步内连到所属市中心的地块，并按资源选择设施。谷物需要农场，柑橘需要果园，木材需要伐木场，石料需要采石场，铁矿需要矿场。
Choose a building|选择建筑
Build a Granary for food or a Monument for influence from the start. Research Workshop Engineering for a Workshop, Land Surveying for a Shop or Topographic Mapping for an Academy. Each city can build one of each.|开局可以建粮仓增加粮食，或建纪念碑增加影响力。研究工坊工程可建工坊，土地测绘解锁商店，地形测绘解锁学院。每种建筑每座城市限建一座。
Make room for recruits|留出部署空间
A new unit deploys in the city or on an adjacent open, passable hex in friendly or neutral territory. If all those hexes are occupied, clear one and end the turn to deploy it.|新单位部署在城内或相邻的己方、中立可通行空地。如果地块已满，先腾出一个位置，再结束回合完成部署。
Field tactics|野战战术
Read the terrain|判读地形
Each unit starts its turn with two movement points. Coast, lowland and urban tiles cost one point. Woodland and foothills cost two. Mountains, open water and occupied hexes block movement.|每个单位起始有两点移动力。进入海岸、低地或城区消耗一点，林地与丘陵消耗两点。山地、水面和已有单位的地块无法通行。
Preview an attack|预览一次攻击
Select a military unit and click a highlighted enemy. The combat forecast shows the damage and possible losses. Choose Confirm attack to commit, or return to the map to reconsider. An attack spends the unit’s remaining movement.|选中军事单位，再点击高亮敌人。战斗预测会显示伤害和可能的损失。选择「确认攻击」执行进攻，或返回地图重新部署。攻击会消耗该单位的全部剩余移动力。
Choose how to resolve the occupied city.|请选择保留或夷平被占领的城市。
Your city limit is full. Raze this city or increase capacity before capturing another.|已达到城市上限，无法保留这座城市。请夷平它；下次占领前可先提升上限。
Decide whether to keep or raze the occupied city first.|请先决定保留还是夷平被占领的城市。
This city is under occupation.|这座城市正被占领。
Occupied cities|占领后的城市
After occupying a city, choose its fate before giving other orders. Keeping an undisputed city halves its population, rounded down to at least one. Retaking a disputed city preserves its population and land. Every transfer starts at 1 HP and pauses healing for three owner harvests. From the fourth harvest, the city repairs up to 20 HP each harvest.|占领后，先决定城市去留。保留一座稳定城市会使人口减半，向下取整且至少保留 1 人；在争夺期夺回城市则保留其现有人口和领土。每次易主后，城市从 1 生命开始，接下来三次所属方收获暂停回血，第四次起每次最多恢复 20 生命。
Read a resource tile|查看资源地块
Select a surveyed resource on the map. Its improvement preview shows the food, production or gold supplied each harvest, plus the stored resource. A connected improvement supplies the city without a citizen. A citizen assigned to that tile also earns its terrain yields.|在地图上选择已勘测的资源，可查看改良后每次收获的食物、生产力或金币，以及入库的资源。接入城市的改良无需分配市民即可供给城市，分配到此的市民还会产出地形收益。
Pillage and repair|掠夺与修复
Move a combat unit onto an enemy installation during war to pillage it for gold. This spends its remaining movement and stops the site’s benefits. The owning city can repair the site with production or pay gold immediately. First clear any hostile unit from the site.|交战期间，将作战单位移到敌方设施上即可掠夺并获得金币。掠夺会用尽剩余移动力，并使设施停止提供收益。清除地块上的敌军后，所属城市可投入生产力修复，或支付金币立即修复。
Site repair|地块修复
This site is already pillaged.|此处已遭掠夺。
You must be at war with the owner to pillage this site.|必须与地块所属文明交战才能掠夺。
This unit must be ready to pillage.|单位需要处于可行动状态才能掠夺。
Choose an enemy site beneath your unit.|请选择单位脚下的敌方设施。
Clear hostile units from the site before repairing it.|请先清除地块上的敌军，再进行修复。
This repair is already in production.|该地块已在修复中。
Your treasury cannot cover this repair.|金币不足，无法支付本次修复。
Choose a pillaged site belonging to this city.|请选择属于这座城市且已遭掠夺的地块。
The repair price changed. Review the new quote.|修复费用已变化，请核对最新报价。
Repair the required building before supplying this project.|请先修复所需建筑，再向该项目运送材料。
Confirm switching the current city project to repairs.|请确认将当前城市项目切换为地块修复。
Finish or switch the current city project before starting repairs.|请先处理当前生产项目，再开始修复。
Take a city|占领城市
Recover|恢复战力
Units regain movement at the start of their faction’s turn. A unit in a friendly city heals up to 12 health.|每当己方回合开始，单位恢复移动力。驻扎在己方城市的单位最多恢复 12 点生命值。
Research & victory|科技与胜利
Choose a specialization|选择研究方向
Agronomy adds 2 food per city. Industrial Engineering adds 2 production per city. Field Tactics adds 7 military attack damage and 3 retaliation damage. Civic Administration adds 2 capital and 1 influence per city.|农学使每座城市增加 2 粮食；工业工程增加 2 生产力；野战战术使军事单位的攻击伤害增加 7，反击伤害增加 3；市政管理使每座城市增加 2 资金和 1 影响力。
Build up science|积累科研点
At the end of your turn, gain 2 science, plus 1 per city and 1 for every 3 residents across your cities. You can switch projects and keep your accumulated science. Reaching the cost completes the discovery and leaves any surplus for the next project.|结束回合时获得 2 个基础科研点，每座城市再加 1 点，每 3 名居民再加 1 点。更换项目不会损失积累的科研点。达到成本即完成研究，余量可用于下一项目。
Win by domination|征服胜利
Control every participating faction’s original capital to win immediately.|控制所有参战阵营的初始首府即可立即获胜。
Win on civic points|积分胜利
If a faction reaches 100 civic points, finish the current round and compare scores. The same scoring applies after round 30. The highest score wins, and a tie shares victory.|当任一阵营达到 100 分，在当前轮结束后比较积分。第 30 轮结束后也按此规则结算。最高分获胜，同分者共享胜利。
Count civic points|积分计算
Score 2 per district and 2 per landmark. A city earns 3 points and its center adds 1. Each resident adds 1, each finished building adds 2 and each land improvement adds 1. Older districts keep the settlement points they have earned.|每块领地和每处地标各得 2 分。每座城市得 3 分，市中心另加 1 分。每名居民加 1 分，每座竣工建筑加 2 分，每项土地改良加 1 分。旧地块保留已有的定居分数。
`);

// The same place names are used in map labels, order hints and campaign history.
section(`
PACIFIC|太平
OCEAN|洋
Pacific Ocean|太平洋
Santa Monica Mtns|圣莫尼卡山脉
Santa Monica Mountains|圣莫尼卡山脉
Malibu|马利布
Topanga|托潘加
Topanga Canyon|托潘加峡谷
Pacific Palisades|太平洋帕利塞兹
Palisades Park|帕利塞兹公园
Santa Monica|圣莫尼卡
Wilshire Montana|威尔希尔蒙大拿
Venice|威尼斯海滩
Marina del Rey|玛丽安德尔湾
Playa del Rey|普拉亚德尔雷
El Segundo|埃尔塞贡多
Manhattan Beach|曼哈顿海滩
Brentwood|布伦特伍德
Westwood|韦斯特伍德
Bel Air|贝莱尔
Century City|世纪城
Culver City|卡尔弗城
Beverly Hills|比佛利山庄
West Hollywood|西好莱坞
Pico-Robertson|皮科－罗伯逊
Baldwin Hills|鲍德温山
View Park|维尤公园
Playa Vista|普拉亚维斯塔
Westchester|韦斯特切斯特
Los Angeles International|洛杉矶国际机场
LAX|洛杉矶国际机场
Hawthorne|霍桑
Inglewood|英格尔伍德
West Adams|西亚当斯
Exposition Park|博览园
Fairfax|费尔法克斯
Koreatown|韩国城
Pico-Union|皮科－尤宁
Downtown LA|洛杉矶市中心
South Park|南园区
Boyle Heights|博伊尔高地
Arts District|艺术区
East Los Angeles|东洛杉矶
Echo Park|回声公园
Lincoln Heights|林肯高地
Silver Lake|银湖
Hollywood|好莱坞
Hollywood Hills|好莱坞山
Los Feliz|洛斯费利斯
Griffith Park|格里菲斯公园
Griffith Observatory|格里菲斯天文台
Verdugo Hills|韦尔杜戈山
Glendale|格伦代尔
Eagle Rock|鹰岩
Highland Park|高地公园
Mount Washington|华盛顿山
South Pasadena|南帕萨迪纳
Pasadena|帕萨迪纳
Rose Bowl|玫瑰碗球场
Arroyo Seco|阿罗约塞科
Altadena|阿尔塔迪纳
San Marino|圣马力诺
Alhambra|阿罕布拉
San Gabriel|圣盖博
North Hollywood|北好莱坞
Burbank|伯班克
Sun Valley|太阳谷
Studio City|影城
Sherman Oaks|谢尔曼奥克斯
Encino|恩西诺
Van Nuys|范奈斯
Woodland Hills|伍德兰希尔斯
Canoga Park|卡诺加公园
Calabasas|卡拉巴萨斯
Chatsworth|查茨沃思
La Cañada Flintridge|拉卡尼亚达弗林特里奇
Angeles National Forest|安吉利斯国家森林
Montebello|蒙特贝洛
Commerce|康默斯
Vernon|弗农
Huntington Park|亨廷顿公园
Downey|唐尼
Watts|沃茨
Gardena|加迪纳
Compton|康普顿
Lynwood|林伍德
California|加利福尼亚
San Francisco|旧金山
San Francisco Bay|旧金山湾
San Diego|圣迭戈
Frontier|拓荒时代
Industrial|工业时代
Modern|现代
Light Cavalry|轻骑兵
Mounted Scouts|轻骑兵
Cavalry unit|骑兵单位
Crossbow Company|弩兵连
Coastal Corvette|近海护卫舰
Tank Destroyer|坦克歼击车
Ranged infantry unit|远程步兵单位
Patrol ship|巡逻舰艇
Anti-armor unit|反装甲单位
Produce Exchange|农产品交易所
Research Laboratory|研究实验室
Fires from two hexes away. Deals 8 extra damage to infantry formations.|可攻击两格内的目标，对步兵额外造成 8 点伤害。
A fast coastal warship with five movement points. Deals 10 extra damage to armed ships. Requires a shipyard.|近海护卫舰有 5 点移动力，对武装舰艇额外造成 10 点伤害。需要船厂。
Mobile anti-armor fire from two hexes away. Deals 20 extra damage to Armored Columns and Tank Destroyers.|可机动攻击两格内的目标，对装甲纵队和坦克歼击车额外造成 20 点伤害。
A wholesale market that supplies 1 food and 4 gold per turn. Requires a Shop.|每回合提供 1 点食物和 4 金币。需要商店。
Generates 6 science per harvest. Requires an Academy to build.|每次收获提供 6 点科研。建造前须先有学院。
Crossbows against infantry · +8 damage|弩兵攻击步兵 · 伤害 +8
Corvette against a warship · +10 damage|护卫舰攻击军舰 · 伤害 +10
Anti-armor fire · +20 damage|反装甲射击 · 伤害 +20
Scouts have 3 movement points and can survey resources or attack units outside cities. They cannot attack cities, upgrade or choose combat drills.|侦察兵有 3 点移动力，可以勘探资源，也可以攻击城外单位。侦察兵无法攻城、升级兵种或接受战斗训练。
Rifle Company|步枪连
Cannon Company|加农炮连
Self-Propelled Artillery|自行火炮
Armored Column|装甲纵队
Tech tree|科技树
Civics tree|市政树
Civics|市政
Technology|科技
Technologies|科技
Science|科研点
Culture|文化
Navigation|航海术
Harbor|港口
Shipyard|船厂
`);
section(`
Online|联机
HP|生命值
Range|射程
Unit|单位
Frontier Era|拓荒时代
Industrial Era|工业时代
Modern Era|现代
Port and fleet|港口与舰队
City projects|城市项目
Tactical map|战役地图
Campaign atlas|战役地图集
Choose a civic|选择市政
All civics complete|所有市政均已完成
Complete|已完成
Locked|未解锁
Ready|就绪
Mounted unit|骑兵单位
Infantry unit|步兵单位
Siege unit|攻城单位
Armored unit|装甲单位
Naval crew|海上作业单位
Patrol ship|巡逻舰
Warship|战舰
Fishing crew|渔船队
Revenue cutter|海岸巡逻舰
Steam frigate|蒸汽护卫舰
Fishery|渔场
Build fishery|建设渔场
Earns 2 capital per turn. A city can reserve a water berth from its center or a connected shore parcel of its own within two hexes.|港口每回合提供 2 资金。本城可从市中心或两格内连通的本城海岸预留一格港池。
Adds 2 production per turn to this harbor city and equips it for larger vessels.|该港口城市每回合生产力增加 2，并能建造大型舰船。
Builds two fisheries within two connected water steps at sea or three on a charted river or lake. Can bring a catch back to your harbor.|可建设两座渔场。海上须在港口两格连通水路内，已探明的河流或湖泊可达三格。也可将渔获运回己方港口。
A fast sailing vessel for fighting nearby ships and bombarding the shoreline.|快速帆船，适合迎击近处舰船和炮击海岸。
A shipyard warship that bombards targets up to two hexes away.|由造船厂建造的战舰，可炮击两格内的目标。
Settle on the shore or claim a shore district connected to this city within two hexes.|沿海建城，或取得与此城相连且距离不超过两格的海岸。
Build a harbor in this city first.|先在此城修建港口。
Build a shipyard in this city first.|先在此城建造船厂。
Complete the required building in this city first.|请先在本城建成所需的建筑。
Research Steam Power first.|请先研究蒸汽动力。
Build a fishery on open water within two water hexes of a friendly harbor.|在距己方港口两格水路以内的空水域建设渔场。
Establish a fishery in coastal water for +2 food and +1 capital.|在沿岸水域建设渔场，提供 2 粮食和 1 资金。
Your unit will capture this city.|你的单位将占领这座城市。
Choose a valid civic.|请选择可用的市政。
Choose an available civic.|请选择可用的市政。
Your faction has already completed this project.|你的阵营已完成此项目。
This is your current project.|这就是当前项目。
You have used all border orders this turn.|本回合的边境指令已用尽。
Workshop Engineering|工坊工程
Land Surveying|土地测绘
Coastal Navigation|近海航行
Coastal cities earn 2 extra capital per turn.|沿海城市每回合额外获得 2 资金。
Steam Power|蒸汽动力
Workshops supply 2 extra production per turn.|工坊每回合额外提供 2 生产力。
Ballistics|弹道学
Ranged attacks deal 5 extra damage.|远程攻击额外造成 5 点伤害。
Radio Networks|无线电网络
Each city generates 2 more science per turn.|每座城市每回合额外获得 2 科研点。
Motorization|机械化
Municipal Charter|市政宪章
Each city generates 1 extra culture per turn.|每座城市每回合额外获得 1 文化。
Each city generates 1 extra culture per turn and can build a Theatre Square.|每座城市每回合额外获得 1 点文化，并可建造剧院广场。
Public Works|公共工程
Each city produces 1 more production per turn.|每座城市每回合额外获得 1 生产力。
Park Conservancies|公园保护区
Cities near an owned woodland or foothill gain 1 food and 1 culture per turn.|邻近己方林地或丘陵的城市每回合额外获得 1 粮食和 1 文化。
County Federation|郡县联邦
Each city adds 2 points per turn toward its next natural border expansion.|每座城市每回合额外获得 2 点自然扩地进度。
Public Broadcasting|公共广播
Civil Mobilization|全民动员
New military units enter service with 20 extra maximum health.|新训练的军事单位最大生命值增加 20。
Resume campaign|继续战役
An urban basin below the Santa Monica Mountains. Expand west to reach the Pacific.|圣莫尼卡山脚下的城市盆地。向西扩张，抵达太平洋沿岸。
Two shores face across a navigable bay. Build a port or expand around the southern wetlands.|两岸隔着可通航的海湾相望。可建港出海，也可绕过南方湿地扩张。
San Diego Bay|圣迭戈湾
Bay|湾
East Bay Hills|东湾丘陵
Peninsular Ranges|半岛山脉
San Pablo Bay|圣巴勃罗湾
San Rafael|圣拉斐尔
San Pedro|圣佩德罗
Mill Valley|米尔谷
Mount Tamalpais|塔玛尔派斯山
Sausalito|索萨利托
Marin Headlands|马林岬角
Golden Gate|金门
Presidio|普雷西迪奥
Ocean Beach|海洋海滩
Golden Gate Park|金门公园
Western Addition|西增区
Twin Peaks|双子峰
Mission District|教会区
Daly City|戴利城
Pacifica|帕西菲卡
South San Francisco|南旧金山
Burlingame|伯灵格姆
San Mateo|圣马特奥
Redwood City|红木城
Palo Alto|帕洛阿尔托
San Jose|圣何塞
Fremont|弗里蒙特
Hayward|海沃德
San Leandro|圣利安卓
Alameda|阿拉米达
Oakland|奥克兰
Fruitvale|弗鲁特韦尔
Emeryville|埃默里维尔
Berkeley|伯克利
Berkeley Hills|伯克利山
Albany|奥尔巴尼
Richmond|里士满
North Richmond|北里士满
El Cerrito|埃尔塞里托
Angel Island|天使岛
Angel Island ferry|天使岛渡轮
`);
section(`
Command the harbor from Point Loma to Chula Vista. The Silver Strand shelters the inner bay.|从洛马角到丘拉维斯塔，争夺港湾控制权。银色沙洲将内湾与太平洋隔开。
La Jolla Shores|拉霍亚海岸
La Jolla|拉霍亚
Mount Soledad|索莱达山
Pacific Beach|太平洋海滩
Crown Point|皇冠角
Mission Beach|米申海滩
Mission Bay Park|米申湾公园
Mission Bay|米申湾
Old Town|老城
Point Loma|洛马角
Loma Portal|洛马门户
Midway District|中途区
San Diego International|圣迭戈国际机场
Balboa Park|巴尔博亚公园
North Park|北园区
Little Italy|小意大利
Downtown San Diego|圣迭戈市中心
East Village|东村
Golden Hill|金丘
Barrio Logan|洛根街区
Cabrillo Point|卡布里约角
North Island|北岛
Coronado|科罗纳多
Glorietta Bay|格洛列塔湾
Silver Strand|银色沙洲
National City|纳雄耐尔城
Chula Vista Marina|丘拉维斯塔码头
Chula Vista|丘拉维斯塔
Otay Valley|奥泰谷
South Bay Salt Works|南湾盐场
Imperial Beach|帝国海滩
San Ysidro|圣伊西德罗
`);
section(`
Empire planning|势力规划
Council selection|选择议会
Close council|关闭议会
Change map|切换地图
No campaign started on this map.|此地图尚未开始战役。
Starting over replaces the saved campaign on the selected map. Your other regions keep their progress.|重新开始会替换所选地图的单人存档。其他地区的进度会保留。
Recon unit|侦察单位
Fast riders move four hexes and can occupy a weakened city.|轻骑兵可移动四格，并能占领防御薄弱的城市。
Durable infantry fight at close range and capture weakened cities.|耐久的步兵擅长近战，可以攻占防御薄弱的城市。
Fires up to two hexes away. A follow-up shot can take an undefended city at 0 HP.|射程为两格。无守军的城市降至 0 生命值后，再次攻击即可占领。
Fires up to three hexes away with a spotter. A follow-up shot can take an undefended city at 0 HP.|借助友方视野，射程可达三格。无守军的城市降至 0 生命值后，再次攻击即可占领。
Armored columns move four hexes, break defended positions and occupy cities.|装甲纵队可移动四格，突破防线并占领城市。
Move into your territory to upgrade.|进入己方领土后才能升级。
Your treasury cannot cover this upgrade.|金库中的资金不足以升级。
No field upgrade is available.|当前没有可用的战场升级。
Choose your map|选择地图
Open Change map for Los Angeles, San Francisco or San Diego. Each region has a separate solo save. For multiplayer, the host chooses the map when creating the room.|选择「切换地图」可前往洛杉矶、旧金山或圣迭戈。每个地区的单人进度独立保存。多人联机时由房主在建房时选择地图。
Open Technology and Civics beside the map. Choose a project in each council. Once you found your first city, your faction earns science and culture separately every turn.|打开地图旁的「科技」和「市政」，分别选择一项议程。建立首都后，你的文明每回合分别积累科研点和文化。
Each turn you have two border orders. Choose an unclaimed tile in sight, next to your land and within five hexes of one of your city centers. Its panel shows the price in gold and influence.|每回合有两次边境指令。选择紧邻己方领土、距任一己方市中心不超过五格的可见无主地块。地块面板会列出所需的金币和影响力。
This land is controlled by another civilization. Border orders require unclaimed land.|这块土地已由其他文明控制。边境指令只适用于无主地块。
Check the selected unit’s movement allowance. Land units spend one point on coast, lowlands or urban land and two in woodland or foothills. Ships travel on open water. Occupied hexes block movement.|先查看所选单位的移动力。陆地单位进入海岸、低地或城区耗一点，进入林地或丘陵耗两点。船只在水面航行。已被其他单位占据的地块无法通行。
Each tile holds one friendly combat unit and one civilian. Select either miniature or its name in the tile panel. To buy a combat unit, first move the military garrison out of the city center. Buying a combat ship also requires a free combat slot at the harbor. Training takes production and can deploy into an adjacent eligible tile.|每格可同时驻扎一支友方战斗单位和一支平民单位。点击模型，或在地块面板中选择名称，即可分别指挥。用金币购买战斗单位前，须先将驻军移出市中心。购买战舰还需留出港口的战斗单位位置。训练消耗城市生产力，可以部署到相邻的可用地块。
Upgrade in the field|战场升级
After the required discovery, select a veteran in your territory and pay the displayed capital cost to upgrade it. The unit recovers up to 50 HP and spends the rest of its movement.|研究所需科技后，在己方领土内选中部队，支付显示的资金即可升级。部队最多恢复 50 点生命，并消耗本回合剩余移动力。
Workshop Engineering opens Steam Power and then Radio Networks. Field Tactics leads to Ballistics. Learn both Steam Power and Ballistics to unlock Motorization and train an Armored Column.|工坊工程解锁蒸汽动力，随后可研究无线电网络。野战战术解锁弹道学。掌握蒸汽动力和弹道学后可研究机械化，训练装甲纵队。
Cities, population and discoveries contribute science. Culture funds a separate civic project at the same time. Switch projects without losing saved points. Surplus science and culture carry over.|城市、人口和已有的发现都能贡献科研点。文化同时推进独立的市政项目。切换项目不会损失已累积的点数，结余也会保留。
Choose a civic path|选择市政路线
Municipal Charter leads to County Federation for faster natural border growth, or Park Conservancies for terrain bonuses. Completing a project from a later era advances your faction.|通过市政宪章后，可选择郡县联邦，加快自然扩地；也可选择公园保护区，利用地形获得额外产出。完成较晚时代的项目即可进入该时代。
At sea|海上行动
Choose a harbor site|港口选址
Found on the shore or connect a city to your own coast within two hexes. Choose Harbor in city production. The harbor reserves an adjacent water hex and earns capital.|在海岸建城，或将城市与两格以内的己方海岸连接。打开城市生产，选择「港口」。港口会预留相邻水域，并带来资金收入。
Put a crew to work|派渔船出海
Train a Fishing crew at a harbor. Sail to open water within two water hexes of a friendly harbor and build a Fishery. Each crew has two charges.|在港口训练渔船队，驶入距己方港口两格水路内的空水域，再选择建设渔场。每支渔船队可施工两次。
Launch a fleet|组建舰队
A harbor trains Revenue cutters. Research Steam Power to unlock the Shipyard, then build one to train Steam frigates. Warships can occupy an undefended city at 0 HP by attacking again from the water.|港口可训练海岸巡逻舰。研究蒸汽动力可解锁船厂，在港口建好船厂即可训练蒸汽护卫舰。城市生命降为 0 且无作战驻军时，战舰可从水上再次攻击以占领城市。
`);
section(`
Harbor district|港区
Port production|港口生产
Ships launch here and repair in nearby water.|舰船在这里下水，并可在附近水域维修。
Build a fishery within two water hexes of a friendly harbor for +2 food and +1 capital.|在距己方港口两格水路以内建设渔场，增加 2 粮食和 1 资金。
`);
section(`
Golden Gate Bridge|金门大桥
Bridge crossing|跨桥通行
Routed crossings|桥梁通道
Choose a valid campaign map.|请选择有效的战役地图。
Civic assembly|市政议会
Close civics|关闭市政
`);
section(`
N|北
`);
section(`
Bay Bridge|海湾大桥
Coronado Bridge|科罗纳多大桥
`);

section(`
Sight radius|视野半径
hex|格
hexes|格
Awaiting production income|等待恢复生产力
Awaiting city income|等待城市产生收入
`);

section(`
Activity spotted in view.|在视野内发现动静。
Uncharted territory. Move closer to explore.|尚未探索。派单位靠近以揭开迷雾。
Uncharted territory|未知区域
Outside current sight|目前没有视野
Only the city owner can inspect its economy.|只有城市所属文明可以查看其经济情况。
Explore the fog|探索迷雾
Units normally see two hexes. Celestial Navigation gives ships and fishing crews a third ring of sight. Dark tiles are uncharted. Shaded tiles show remembered terrain and hide enemy units.|单位通常能看见周围 2 格。天文航海术将舰船和渔业船队的视野扩大至 3 格。深色地块尚未探索；阴影中只显示已知地形，敌方单位会隐藏。
Each unit sees two hexes in every direction. Dark tiles are uncharted. Shaded tiles keep the terrain you explored, but enemies there are hidden.|每个单位都能看见周围两格。深色地块尚未探索。阴影内保留已探索的地形，其中的敌人会隐藏。
Grain|谷物
Citrus|柑橘
Timber|木材
Stone|石料
Iron ore|铁矿
Fish shoal|鱼群
Resource|资源
Survey resources|勘探资源
1 movement|1 点移动力
Resource survey completed.|资源勘探已开启。
This unit cannot start a resource survey.|此单位无法开始资源勘探。
`);

section(`
In sight|视野内
Choose a tile within your current sight.|请选择当前视野内的地块。
Orchard|果园
Lumber camp|伐木场
Quarry|采石场
Build orchard|建造果园
Build lumber camp|建造伐木场
Build quarry|建造采石场
Build to harvest|所需设施
Supplying city|供应城市
Work an owned site connected to a city within two land steps.|在与己方城市相连、两格以内的领土上施工。
Barbarian camp|野蛮人营地
Barbarian lookout|野蛮人哨探
Neutral forces|中立部队
Send a close-combat unit to clear the camp for 12 capital.|派近战单位清剿营地，可获得 12 资金。
This lookout belongs to a nearby barbarian camp.|这名哨探来自附近的野蛮人营地。
Clearing the camp adds 12 capital to your treasury.|清剿营地后，国库将增加 12 资金。
Camp cleared. Your treasury gains 12 capital.|营地已清剿，国库增加 12 资金。
A barbarian patrol was dispersed.|已击溃野蛮人巡逻队。
Your unit engaged the barbarians.|你的部队与野蛮人交战。
Clear a camp|清剿营地
Watch for tan tents with a red pennant. A lookout marks an active camp nearby. Select a military unit and preview the attack. Ranged units weaken a camp; a surviving close-combat unit can clear it and earn 12 capital.|带红旗的帐篷是营地，遇到哨探意味着附近可能有营地。选中部队可预览攻击。远程单位可以削弱营地，幸存的近战单位可以清剿营地并获得 12 资金。
`);

section(`
Economy|经济
Supply ledger|物资账簿
Stored goods|库存物资
Destination city|接收城市
Stored|库存
Harvest|每回合采集
Sell for 5 capital|出售得 5 资金
Supply 4 food|补给 4 粮食
Supply 4 production|补给 4 生产力
Each worked deposit adds one good at the end of your turn. Dispatch two of the same good once per turn.|每处已开发的资源在回合结束时收获 1 份物资。每回合可将 2 份相同物资出售或运送给城市一次。
Shipment dispatched this turn.|本回合已发货。
Resource shipment dispatched.|物资已发运。
This shipment requires two stored goods.|本次装运需要 2 份同类物资。
Your shipment for this turn has already left.|本回合的物资已发运。
Select a city with an unfinished production project.|请选择正在生产且尚未完工的城市。
Choose one of your cities to receive goods.|请选择一座己方城市以接收物资。
Barbarian raiders|野蛮人劫掠队
Guard the city with a military unit or city walls to repel these raiders.|在城内或相邻地块驻军，或修建城墙，可以击退劫掠队。
A lookout spotted your city. Intercept it before it returns to camp.|野蛮人哨探发现了你的城市。趁它返回营地之前拦截它。
A lookout returned to camp. A raiding party is preparing.|哨探已经返回营地。野蛮人正在集结劫掠队。
The city defenses repelled the raid.|城市守军击退了劫掠队。
Raiders struck the city and looted up to 3 capital.|劫掠队袭击城市，掠走最多 3 资金。
Barbarian raiders clashed with your military unit.|野蛮人劫掠队与你的部队交战。
Repel a raid|抵御劫掠
A lookout near an established city may return to its camp. Intercept it before it reports, or attack the camp before the party leaves two rounds later. A military defender within one hex of the city, or city walls, repels the raid. Raiders leave civilian units alone.|哨探在已建立一段时间的城市附近侦察后，会返回营地。可以中途拦截它，或在两轮集结期内清剿营地。城内或邻格有军事单位、或城市修有城墙时，可击退袭击。劫掠队不会主动攻击平民单位。
University wonders|大学奇观
Unlocks university|解锁大学
UCLA|加州大学洛杉矶分校
Stanford University|斯坦福大学
UC Berkeley|加州大学伯克利分校
Caltech|加州理工学院
A public arts campus generating 3 culture and 1 science per turn.|公共艺术校园，每回合提供 3 点文化和 1 点科研。
An engineering quad generating 2 production and 2 science per turn.|工程学院，每回合提供 2 点生产力和 2 点科研。
A public research campus generating 4 science per turn.|公立研究校园，每回合提供 4 点科研。
A research observatory generating 5 science per turn.|科研天文台，每回合提供 5 点科研。
`);

section(`
Site bonus|选址加成
Standard campus yield|标准校园产出
Commission campus|在此建造校园
Back to production|返回生产菜单
Choose a campus site in this city’s territory.|请选择这座城市领土内的一块校园用地。
Claim an empty land tile within two hexes of the city.|请先控制距该城市两格以内的空闲陆地。
Choose a surveyed campus site.|请选择一处可用的校园地块。
`);

section(`
Charter fee|筹建费
Available worldwide.|尚未被建成
Under construction|正在筹建
Already opened|已建成
A rival charter is underway.|已有其他阵营在筹建这所大学。
A competing campus opened first. The charter fee was returned.|对手抢先建成了这所大学，筹建费已全额退还。
This university has already opened.|这所大学已在本局建成。
One of your cities already holds this charter.|己方已有城市正在筹建这所大学。
`);

section(`
University wonder|大学奇观
University opened|大学建成
Dismiss campus notice|关闭大学建成通知
Universities|大学奇观
Charter a university|解锁大学
Municipal Charter unlocks UCLA. Workshop Engineering unlocks Stanford University, Park Conservancies unlocks UC Berkeley, and Steam Power unlocks Caltech. Choose a city and open University wonders in its production menu.|采用市政宪章解锁加州大学洛杉矶分校，研究工坊工程解锁斯坦福大学，通过“公园保护区”市政解锁加州大学伯克利分校，研究蒸汽动力解锁加州理工学院。在城市生产菜单中选择大学奇观。
Survey the campus|选择校园地块
Choose an empty land tile in your territory within two hexes of the host city. Deposits, improvements, city centers and reserved sites are protected. A matching terrain grants one additional point in the listed specialty every turn.|在建设城市两格内选择一块己方空地。资源地块、改良设施、市中心和已预留地块均不能选。地形适宜时，该校每回合额外提供一点特色产出。
Compete for a charter|竞争世界奇观
Pay the charter fee and assign city production. The first campus of its kind to open wins the charter for this world. A competing city stops work and recovers its fee. Its spent production is lost.|支付筹建费并投入城市生产力。第一座建成的同名大学成为本局唯一的该校。竞争失败的城市会停工并收回筹建费；已投入的生产力不会返还。
Read the opening report|查看大学落成
A completed campus appears on the map. Select the campus tile to inspect its effect. Capturing its host city transfers the campus with the city.|建成后可在地图上选择校园地块，查看其效果。占领大学所属城市也会接管该校。
`);

section(`
Play solo|开始单人战役
Title screen|返回开始界面
Rejoin room|重新进入房间
Keep saved campaign|保留已有存档
Room code or invite link|房间代码或邀请链接
Explore California, settle its coast and lead your civilization through the ages.|探索加州海岸，选址建城，带领你的文明走过不同的时代。
`);

section(`
Founding expedition|建都远征
Choose a site for your first city. Surveying or founding can reveal local resources.|选择第一座城市的位置。勘探或建城后可发现附近的资源。
Locate settler|定位开拓者
`);

section(`
Trail Skirmishers|山径散兵
Pike Guard|长枪卫队
Light infantry unit|轻步兵
Defensive infantry unit|防御步兵
Light ranged infantry. Woodland and foothills cost only one movement point.|轻装远程步兵。进入林地或丘陵只消耗一点移动力。
Guards gain 14 attack damage against light cavalry and cut their incoming charge damage by 14.|攻击轻骑兵时额外造成 14 点伤害，抵御其冲锋时少受 14 点伤害。
Pikes against cavalry · +14 damage|长枪克制骑兵 · 伤害 +14
Defending pike line · −14 damage|长枪卫队防守 · 伤害 −14
`);

section(`
Siege Engineers|攻城工兵
Signal Corps|通信队
Siege infantry unit|攻城步兵
Communications unit|通信部队
Siege Engineers deal 18 extra damage to a walled city and can capture it.|攻城工兵对有城墙的城市额外造成 18 点伤害，并可占领该城。
Supports adjacent friendly formations. They deal 8 more damage against rival civilizations. Multiple signal units do not stack.|支援相邻友军。其攻击其他文明时多造成 8 点伤害，多支通信队的效果不会叠加。
Siege engineers at the walls · +18 damage|工兵攻城 · 伤害 +18
Adjacent signal corps · +8 damage|邻近通信队 · 伤害 +8
`);

section(`
Harbor Ironclad|港防铁甲舰
Escort Destroyer|护航驱逐舰
Coastal siege unit|近岸攻城舰
Fleet escort unit|舰队护航单位
An armored ship that deals 14 extra damage to cities. Requires a shipyard.|装甲舰，对城市额外造成 14 点伤害。需要船厂。
A fast escort with four movement points. It deals 18 extra damage to armed ships. Requires a shipyard.|高速护航舰，拥有四点移动力，对武装舰船额外造成 18 点伤害。需要船厂。
Coastal bombardment · +14 damage|近岸炮击 · 伤害 +14
Escort against a warship · +18 damage|护航舰对敌舰 · 伤害 +18
`);

section(`
Choose a frontier formation|挑选边疆兵种
Trail skirmishers cross woods and hills for one movement point. Pike Guards make poor targets for cavalry and gain a bonus when attacking light cavalry.|山径散兵穿过林地和丘陵只需一点移动力。长枪卫队能抵御骑兵冲锋，攻击轻骑兵时也有加成。
Support an assault|支援进攻
Siege Engineers attack city walls directly, including in garrisoned cities. An adjacent friendly Signal Corps adds 8 damage against rival civilizations.|攻城工兵直接攻击城墙，即使城里有驻军也能生效。邻格的友方通信兵可在与其他文明交战时增加 8 点伤害。
Choose a warship|选择作战舰船
An ironclad moves three hexes and excels at coastal sieges. An escort destroyer moves four hexes and deals extra damage to armed ships. Both launch from a shipyard.|港防铁甲舰可移动三格，擅长近岸攻城。护航驱逐舰可移动四格，攻击武装舰船时有额外伤害。两种船都需要船厂。
Unit handbook|兵种手册
Compare base movement, sight, attack range and production cost. Select a formation to see its role and requirements.|比较各兵种的基础移动力、视野、射程和生产成本。点开兵种可查看用途和训练条件。
Formation|兵种
Base unit statistics|兵种基础数值
Move|移动
Sight|视野
Range|射程
Cost|成本
Train with|训练条件
Upgrades to|可升级为
City center|城市中心
Founds a city on a legal settlement site.|在符合条件的地块建立城市。
Spends charges to improve land connected to a friendly city.|消耗建造次数，改良与己方城市相连的土地。
Captures a weakened city through an adjacent attack.|可从相邻地块进攻并占领被削弱的城市。
Can attack from two hexes away.|可以从两格外发动攻击。
`);

section(`
Natural wonder|自然奇观
Adjacent natural wonder|相邻自然奇观
La Brea Tar Pits|拉布雷亚沥青坑
South Bay Salt Marshes|南湾盐沼
Torrey Pines|托里松林
Cabrillo Tide Pools|卡布里洛潮池
Ballona Wetlands|巴洛纳湿地
Muir Woods|缪尔红杉林
Mission Gorge|米申峡谷
Near the mouth of Ballona Creek, salt marsh and coastal dunes shelter birds along Santa Monica Bay.|在巴洛纳溪入海口附近，盐沼和海岸沙丘为圣莫尼卡湾的鸟类提供栖息地。
Old-growth coast redwoods shade Redwood Creek in a sheltered canyon in Marin County.|在马林县一处背风的峡谷里，古老的海岸红杉为林下的红杉溪遮荫。
The San Diego River cuts through steep rock walls between the ridges of Mission Trails Regional Park.|圣迭戈河穿过米申步道地区公园的山脊，两岸是陡峭的岩壁。
Each adjacent worked district gains 2 science.|每块由市民工作的相邻地块增加 2 点科研。
Each adjacent worked district gains 1 production and 1 science.|每块由市民工作的相邻地块增加 1 点生产力和 1 点科研。
Each adjacent worked district gains 2 food.|每块由市民工作的相邻地块增加 2 点粮食。
Each adjacent worked district gains 1 food and 1 production.|每块由市民工作的相邻地块增加 1 点粮食和 1 点生产力。
Each adjacent worked district gains 1 food and 1 science.|每块由市民工作的相邻地块增加 1 点粮食和 1 点科研。
Dark asphalt seeps through the city floor, preserving the bones of Ice Age animals.|沥青从城市地下缓缓渗出，保存了冰河时代动物的骨骼。
Sandstone walls rise above a winding creek in the Santa Monica Mountains.|圣莫尼卡山脉中，蜿蜒的小溪穿行于砂岩峭壁之间。
From the summit in Marin, wooded ridges fall away toward the Pacific and the bay.|从马林县的山顶望去，林木覆盖的山脊一路蜿蜒向太平洋和海湾。
Tidal channels wind between salt-tolerant plants at the shallow southern end of the bay.|在海湾南端的浅滩，潮沟穿过成片的耐盐植物。
Wind-shaped pines cling to sandstone bluffs above the Pacific near La Jolla.|在拉霍亚附近，海风塑造的松树扎根于俯瞰太平洋的砂岩峭壁。
At the foot of Point Loma, receding water leaves small rock pools alive with intertidal creatures.|在洛马角的崖脚，潮水退去后，岩池中仍可看到丰富的潮间带生物。
This protected site cannot host a city, improvement or campus.|这里是受保护的自然奇观，无法建城、改良地块或建设大学。
Wonders|奇观
Show on map|在地图上查看
Start a new campaign to discover natural wonders. This save keeps its original terrain.|开始新战役即可探索自然奇观，这个存档保留了原来的地形。
Explore to record natural wonders here. Work a district next to a discovered site to gain its local bonus.|探索地图后，发现的自然奇观会记录在这里。让市民在奇观旁的地块工作，即可获得当地加成。
This save uses the original map. Start a new campaign here to play the regional coastline.|这个存档使用原来的地图。选择「开始新战役」即可体验本地区的新海岸线。
`);

section(`
Human seats to invite|需要邀请的真人席位
Only the host needs to join. Computer seats are filled automatically.|仅房主需入座。电脑席位会自动填满。
This server cannot create the requested roster. Reload the game and try again.|服务器无法创建所选席位。请刷新游戏后再试。
`);

section(`
Your team is playing|己方队伍行动中
Resume turn|继续本回合
This team turn can no longer be resumed.|本队回合已结束，无法继续行动。
Mark ready|完成我的行动
Ready for next team|已完成本轮行动
Waiting for allies…|等待队友…
`);

section(`
Use gold to buy eligible city projects, upgrade units or claim a neutral border tile.|金币可用于购买已开放的城市项目、升级单位或认领边境上的中立地块。
`);

section(`
Changing an enacted policy costs 3 influence. The first policy is free.|首次采用政策免费，之后每次更换需要 3 点影响力。
`);

section(`
Income per turn|每回合收入
`);

section(`
Taking orders|可下达指令
Waiting for team turn|等待本队回合
Allies act together. Mark ready when you finish. You can resume your turn while an ally is still playing. Once all allies are ready, the team collects its yields and play passes to the next team.|队友可同时行动。完成操作后点击「完成我的行动」。只要还有队友正在行动，就可以点击「继续本回合」。全队准备好后统一结算收益，再轮到下一队。
`);

section(`
Connection interrupted. Your order will be checked on reconnect.|连接中断。重连后将核实你的指令，避免重复执行。
`);

section(`
Allies share sight, discoveries and civic victory. Each player commands their own units and treasury.|队友共享视野、地图发现和积分胜利。每位玩家独立指挥自己的单位并管理资金。
Choose the number of seats, then set a player and team for each.|先选择人数，再为每个席位指定玩家类型和队伍。
`);

section(`
The combat forecast changed. Select the target again to review it.|战斗预测已改变。请重新选择目标，查看最新预测。
`);

section(`
Classic|经典
Grand|宏大
Epic|史诗
Classic campaign|经典地图战役
Resume classic map|继续经典地图
This room server opened a different chart size. Its map size is shown in the lobby.|此房间服务器创建了另一种尺寸的地图，实际尺寸显示在大厅中。
Westwood Hills|韦斯特伍德山丘
UCLA Hill|加大洛杉矶分校宿舍山
UCLA North Campus|加大洛杉矶分校北校区
UCLA South Campus|加大洛杉矶分校南校区
Westwood Village|韦斯特伍德村
Wilshire Corridor|威尔希尔走廊
Civic Center|市政中心
Bunker Hill|邦克山
Little Tokyo|小东京
Fashion District|时尚区
Ocean Avenue|海洋大道
Third Street Promenade|第三街步行街
Ocean Park|海洋公园区
Hollywood Bowl|好莱坞露天剧场
Hollywood Boulevard|好莱坞大道
Vine Street|藤街
Sunset Boulevard|日落大道
Northwest Pasadena|帕萨迪纳西北区
Old Pasadena|帕萨迪纳老城
Playhouse Village|剧院村
South Lake|南湖大道
Beverly Gardens|比佛利花园
Rodeo Drive|罗迪欧大道
City Hall|市政厅
Beverly Drive|比佛利大道
Venice Boardwalk|威尼斯海滩步道
Abbot Kinney Boulevard|阿博特金尼大道
Venice Canals|威尼斯运河
Chinatown|唐人街
Embarcadero|滨海大道
South of Market|市场街南区
Spreckels Lake|斯普雷克尔斯湖
Blue Heron Lake|蓝鹭湖
Music Concourse|音乐广场
Conservatory of Flowers|花卉温室
Jack London Square|杰克伦敦广场
Old Oakland|奥克兰老城
Uptown|上城区
Lake Merritt|梅里特湖
West Berkeley|伯克利西区
Downtown Berkeley|伯克利市中心
UC Berkeley|加州大学伯克利分校
Northside|伯克利北区
Baker Beach|贝克海滩
Fort Point|堡垒角
Crissy Field|克里西原野
Main Post|主军营
Alameda Point|阿拉米达角
Park Street|公园街
South Shore|南岸
San Diego Zoo|圣迭戈动物园
Spanish Village|西班牙村
El Prado|普拉多大道
The Palisades|帕利塞兹园区
Columbia|哥伦比亚区
Cortez Hill|科尔特斯山
Gaslamp Quarter|煤气灯街区
La Jolla Cove|拉霍亚海湾
Village of La Jolla|拉霍亚村
Windansea Beach|温丹西海滩
Ferry Landing|渡轮码头
Central Beach|中央海滩
Presidio Park|普雷西迪奥公园
San Diego Avenue|圣迭戈大道
Heritage Park|传统建筑公园
Bayfront|海湾前沿
Third Avenue|第三大道
Otay Ranch|奥泰牧场
`);

section(`
The combat forecast changed. Review the target again.|战斗预测已改变，请重新查看目标。
`);

section(`
Waterway chart|水道图
Waterway|水道
River channel|河道
Navigable shore|可通航岸地
Land and naval passage|陆地单位和舰船均可进入
Ships and land units can both enter navigable shores and river channels.|陆地单位和舰船都可以进入可通航岸地和河道。
Lake|湖泊
Sea or bay|海洋与海湾
Bridge|桥梁
Crossing|过河通道
Ships travel along connected water. Land units cross between bridgeheads.|舰船可沿连通的水域航行。陆地单位可从一侧桥头前往另一侧。
Explore inland water to chart its name and crossings.|探索内陆水域后，便可在这里查看水名与通道。
Locate on map|地图定位
Ships spend one movement per water hex.|舰船每航行一格水域消耗一点移动力。
Ballona Creek crossing|巴洛纳溪桥
Dominguez Channel crossing|多明格斯水道桥
Alameda Creek crossing|阿拉米达溪桥
Guadalupe River crossing|瓜达卢佩河桥
San Diego River crossing|圣迭戈河桥
Otay River crossing|奥泰河桥
Ballona Creek|巴洛纳溪
Ballona Basin Lake|巴洛纳盆地湖
Dominguez Channel|多明格斯水道
South Bay Lagoon|南湾潟湖
Alameda Creek|阿拉米达溪
Alameda Basin Lake|阿拉米达盆地湖
Guadalupe River|瓜达卢佩河
San Diego River|圣迭戈河
Mission Valley Lake|米申谷湖
Otay River|奥泰河
Otay Lake|奥泰湖
`);

section(`
Adds 50 maximum city health, reduces incoming damage by 7 and strengthens retaliation.|城市生命上限增加 50，受击伤害减少 7，并强化城市反击。
`);

section(`
Shop|商店
Academy|学院
Grain mill|磨坊
Foundry|铸造厂
Printing house|印刷所
Earns 3 gold per turn for the treasury.|每回合为国库增加 3 金币。
Generates 2 science per turn for research.|每回合为科技研究增加 2 点科研。
Supplies 2 food and 1 production per turn to this city.|本城每回合增加 2 粮食和 1 生产力。
Adds 4 production per harvest, or 6 with Regional Power Grids. Requires a Workshop to build.|每次收获增加 4 点生产力，研究「区域电网」后增至 6 点。建造前须先有工坊。
Generates 3 culture per turn for civics.|每回合为市政研究增加 3 点文化。
Build a workshop in this city first.|请先在这座城市建造工坊。
`);

section(`
Pay outstanding unit maintenance at harvest before recruiting or upgrading.|请在收获结算时偿清拖欠的单位维护费，再招募部队或提高维护费的兵种升级。
Choose a maintained unit you control.|请选择一支由你控制且需要维护费的单位。
Unit retired from service.|单位已退役。
`);

section(`
Choose an available council project.|请选择当前可研究的科技或可议定的市政。
Review the available wagon, cargo and charted trade route.|请重新核对可用的商队、货物和已探明的商路。
Choose an outgoing wagon with a friendly home city.|请选择尚未返程且出发城市仍属己方的商队。
Review the alternate destination and its two-gold diversion fee.|请重新确认改送的目的地。改送需支付 2 金币。
A wagon depot needs a local Shop, 18 gold and an unassigned depot charter.|本城须有商店，国库须有 18 金币。每个文明只能设立一座商队货栈。
Grading needs Public Works, the quoted gold and an ungraded corridor.|请先通过「公共工程」，选择尚未整修的商路，并备足整修所需的金币。
Choose a charted corridor and cancel any previous food line.|请选择已探明的商路。如果已有粮食救济线，请先取消。
There is no standing food line to cancel.|目前没有可取消的常设粮食救济线。
`);

section(`
Your unit will occupy the city. You will then choose whether to keep or raze it.|你的部队将占领这座城市。随后请选择保留或夷平。
Preview city attack|预览攻城
Choose a highlighted enemy target.|请选择红色高亮的敌方目标。
Bring the city into sight with a friendly unit or city.|请让己方单位或城市取得这座城市的视野。
This city belongs to your team.|这座城市属于己方阵营。
This city is awaiting an occupation decision.|占领方正在决定是否保留这座城市。
This unit has no attack.|该单位没有攻击能力。
Scouts can fight in the field but cannot attack cities.|侦察兵可以在野外作战，但无法攻城。
This bridge attack needs 2 movement points.|跨桥攻击需要 2 点移动力。
The city is outside this unit’s attack range.|这座城市超出了该单位的攻击范围。
Your unit takes the undefended city from its current position.|部队将在原地占领这座没有驻军的城市。
`);

section(`
Industrial bastions|工业棱堡
Integrated defense grid|一体化防御网
Upgrade from|原有城防
Three-hex range|射程三格
City center defenses: +50 maximum health, 7 less damage per hit and +9 melee retaliation.|市中心城防：城市生命上限 +50，每次受到的伤害减少 7，近战反击伤害 +9。
City center defenses: +70 maximum health, 11 less damage per hit and +13 melee retaliation.|市中心城防：城市生命上限 +70，每次受到的伤害减少 11，近战反击伤害 +13。
City center defenses: +85 maximum health, 16 less damage per hit and +18 melee retaliation. The battery fires once per round, dealing up to 32 damage within two hexes.|市中心城防：城市生命上限 +85，每次受到的伤害减少 16，近战反击伤害 +18。炮台每轮可开火一次，对两格内的目标最多造成 32 点伤害。
City center defenses: +120 maximum health, 23 less damage per hit and +24 melee retaliation. The battery fires once per round, dealing up to 48 damage within three hexes.|市中心城防：城市生命上限 +120，每次受到的伤害减少 23，近战反击伤害 +24。炮台每轮可开火一次，对三格内的目标最多造成 48 点伤害。
Each era unlocks its own city center defenses through research. Build the current defenses directly, or upgrade older walls for the difference in production. Modern fortifications fire once per round within two hexes. The integrated defense grid reaches three. Select Fire city battery and choose a highlighted field force.|每个时代都有科技可解锁当代城防。在市中心可直接新建，已有旧墙则只需补足生产力差额即可升级。现代防御工事和一体化防御网每轮可开火一次，射程分别为两格和三格。选择「城防炮击」，再点选高亮的野外部队即可预览射击。
`);
