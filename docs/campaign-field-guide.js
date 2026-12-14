// Each chapter opens with an order a player can try on the map.
const chapters = {
  start: [
    ['Finish a turn', '完成一个回合',
      'Use the lower-right button to open each pending decision. After founding, choose research, a civic and production for each idle city. For a unit with movement left, move it or choose Skip this turn in Field command. Skipping keeps its movement. Choose Sleep to leave it in place across turns. Select it on the map or in the roster and choose Wake unit to resume reminders. Giving it another order also wakes it. When all prompts are resolved, choose End turn.',
      '点右下角的按钮，会直接打开下一项待办。建都后，依次选科技、市政，再给空闲城市安排生产。还有移动力的单位可以行动，也可以在「战场指挥」中选「跳过本回合」。跳过会保留移动力。选「休眠」可以让它跨回合待命。在地图或名册中选中它，点「唤醒单位」即可恢复行动提醒，直接下达新指令也会唤醒它。待办处理完后，点「结束回合」。'],
    ['Move a unit', '移动单位',
      'Select your unit on the map or in the roster. Choose a highlighted hex within its movement range. On touchscreens, tap the destination to preview the route, then confirm the move. The unit can move again if it has movement left.',
      '在地图或名册中选中己方单位，再选移动范围内高亮的地块。在触屏上，轻点目的地可先预览路线，确认后单位才出发。还有移动力时，可以继续移动。'],
    ['Travel with a scout', '派侦察兵出行',
      'Train a scout and select it at a trading post or trail lodge to choose an exchange. The same scout can also record three different terrains at least three hexes apart. Bring the notebook within one hex of one of your cities to publish your regional atlas.',
      '训练侦察兵，抵达商贸驿站或山径驿舍后可以选择一次交换。也可以让同一名侦察兵在三个不同类型的地形做记录，各点之间至少相隔三格。带着记录返回己方城市一格以内，即可出版地区图志。']
  ],
  influence: [
    ['Save or spend your first 6 influence', '开局的 6 点影响力怎么用',
      'Open Influence after founding. In the Frontier era, your first neutral parcel within two hexes costs 6 influence plus 4 gold and one border order. A first inner-ring charter costs 12 influence, takes the city’s next growth parcel immediately and preserves your gold and border orders. Check the highlighted parcel and the balance you would have left.',
      '建都后打开「影响力」。拓荒时代首次购买市中心两格内的无主地块，需要 6 点影响力、4 金币和一次边境指令。首次用特许提前取得内圈的下一块自然扩张地需 12 点影响力，保留金币和边境指令。先核对高亮地块和购买后的余额。'],
    ['Compare the land price with natural growth', '比较地价与自然扩张',
      'Waiting for natural growth is free. Across the Frontier, Industrial, Modern and Future eras, first inner-ring claims cost 6, 12, 20 and 30 influence. Charters start at 12, 24, 40 and 60. Each ring beyond two and each of the city’s first six previous land purchases adds an era surcharge of 3, 5, 8 or 12. Expansion stops five hexes from the city center.',
      '自然扩张免费。在拓荒、工业、现代、未来四个时代，内两圈首次购地分别需 6、12、20、30 点影响力。扩地特许起价分别为 12、24、40、60 点。超过两圈后每远一圈，加收 3、5、8 或 12 点；本城此前每次付费扩地也加收同额，最多计六次。城市扩张最远五格。'],
    ['Budget for intelligence', '为侦察情报做预算',
      'A delegation costs 16, 30, 48 or 72 influence by era. Its three-round report gives a contacted rival’s era and city count. Compare that information with the land the same influence could buy. The first government policy remains free.',
      '派遣使团在四个时代分别需 16、30、48、72 点影响力。使团会连续三轮报告已接触对手的时代与城市总数。决定前可以比较这笔预算能买到的地块。首次颁布政策免费。'],
    ['Mobilize before the first shot', '在开火前动员',
      'Open Diplomacy or Influence after meeting a rival. A first strike starts a war at −1 support. Mobilize first for 8, 12 or 16 influence to start at 0. During war, either team can pay to gain one point every two rounds. Each negative point reduces damage against that opponent by 5%, to a maximum of 15%.',
      '接触对手后打开「外交」或「影响力」。直接先攻会以 −1 支持度开战。先花 8、12 或 16 点影响力动员则以 0 开战。交战后，双方阵营每两轮可各花费一次，为己方提高 1 点支持度。每个负点数使对该阵营的伤害降低 5%，最多降低 15%。'],
    ['Read your income', '看懂收入',
      'Influence accumulates at the end of your turn. Territory contributes to income, and a monument adds 3 influence per turn. Treasury gold pays for purchases and upgrades. Culture advances the civic you are researching.',
      '影响力在你的回合结束时到账。领土会带来影响力收入，一座纪念碑每回合再增加 3 点。金库里的金币用来购买项目和升级单位。文化用来推进正在研究的市政。']
  ],
  city: [
    ['Give a city a specialty', '让城市发展专长',
      'Select your city and open City hall. A city with two residents can use its granary, workshop or monument to support one permanent charter for 18 gold. After Municipal Charter, the city can also spend 4 stored food and 8 gold on a three-harvest festival.',
      '选中己方城市，打开市政厅。至少有两位居民的城市可凭粮仓、工坊或纪念碑，花费 18 金币颁发一份永久特许状。解锁市政宪章后，还可花费本城的 4 储粮和 8 金币，举办持续三个收获回合的节庆。'],
    ['Compare your cities', '比较各座城市',
      'Open Cities in the Empire roster. Sort by production or filter for cities short of housing, then open production or citizen management for the city you want.',
      '从帝国名册打开城市总览。按生产力排序，或筛选住房受限的城市，再直接进入该城的生产或市民管理界面。']
  ],
  battle: [
    ['Defend a city', '驻军守城',
      'Station a combat unit in the center. Multiply its base strength by its remaining health fraction and 30%, then round to the nearest point. The strongest result adds to both city defense and melee retaliation. A Militia unit with 42 strength adds 13 at full health and 6 at half health. If the city loses 20 HP, every unit inside loses 5 HP, including civilians. Civilians add no defense.',
      '把战斗单位派进市中心。基础战力乘以剩余生命比例，再乘以 30%，四舍五入后取最高值，分别加到城防和近战反击上。基础战力 42 的民兵满血时加 13 点，半血时加 6 点。城市损失 20 点生命时，城内每个单位各损失 5 点。平民也会受伤，但不提供防御。'],
    ['Decide the fate of a captured city', '决定陷落城市的去留',
      'After your unit enters the city, choose whether to keep it or raze it. Keeping the city uses one city slot and retains half its population, rounded down to at least one. Each lost resident can release one naturally grown parcel. Razing clears the city and costs 4 gold and 3 influence per harvest for three harvests.',
      '部队进城占领后，选择保留或夷平城市。保留需一个城市名额，人口减半并向下取整，至少留一人。每失去一人最多失去一块自然扩张地。夷平会清除城市，之后三次收获各扣 4 金币、3 影响力。'],
    ['Hold a ridge', '坚守山脊',
      'With full movement, an armed land unit can fortify. While it holds, fieldworks absorb 4 additional damage in the open, 8 in woodland or 10 in foothills.',
      '移动力全满时，武装陆地单位可以构筑工事。保持防守时，开阔地额外减伤 4 点，林地 8 点，丘陵 10 点。'],
    ['Promote a veteran', '晋升军衔',
      'The badge beside the health bar shows rank. At 3, 8, 16 and 28 total XP, choose Promote in Field command for 2 extra attack damage and up to 50 HP. You can wait. Promotion is free and uses all remaining movement, even if only 1 is left. From 3 XP, a separate order spends movement on one permanent assault or guard drill. Barbarians provide only the first 3 XP.',
      '血条旁的数字表示军衔。累计达到 3、8、16、28 点经验后，可在战场指挥中点「免费晋升」，增加 2 点攻击伤害并恢复最多 50 点生命。只剩 1 点移动力也能晋升，会耗尽剩余移动力。也可以留到以后再晋升。达到 3 点经验后，还可单独花费剩余移动力选择永久突击或防护训练。与蛮族交战最多练到 3 点经验。'],
    ['Compare upgrade costs', '比较兵种升级费用',
      'Open Upgrade paths. Militia can become an Armored Column for 102 gold in one turn. If Rifle Company is unlocked, spend 10 gold to form one, then 78 gold on a later turn. Both routes preserve rank, XP and drills.',
      '打开「升级路线」。民兵直接升为装甲纵队需要 102 金币。若已解锁步枪连，可先花 10 金币升为步枪连，下回合再花 78 金币升为装甲纵队。两条路线都保留军衔、经验和训练。']
  ],
  coast: [
    ['Embark a land unit', '让陆地单位登船',
      'After Coastal Navigation, research Celestial Navigation. Move a soldier or civilian from shore onto an adjacent open sea hex to embark. No harbor is needed. Boarding and landing each end movement. A unit that starts its turn at sea can sail up to two hexes. Move onto adjacent land to disembark. A transport can come under fire but cannot attack, so consider a naval escort. Marked ferries work even before research. Both ships and land units can enter river channels and the shallow blue strip on a sea or lake shore from the start. A ship must follow connected water, so a narrow strip of dry land can separate two fleets.',
      '完成「近海航行」后研究「天文航海术」。让士兵或平民从岸边移到相邻海洋格即可登船，无需港口。登船和登上相邻陆地都会耗尽本回合剩余移动力。在海上开始回合的单位最多可航行两格。运输船可能遭到攻击，船上的单位无法进攻，可派军舰护航。研究前就能使用地图上标出的渡线。开局时，舰船和陆地单位都能进入河道，以及海岸或湖岸上画有浅蓝色水带的地块。舰船只能沿相连的水面航行，即使两片水域之间只隔一道狭窄的陆地，也无法直接穿过。'],
    ['Carry freight between harbors', '在港口之间运粮',
      'At your harbor, a fishing crew can load 4 stored food once it knows a water route to another friendly port. Sail to the destination berth and unload for food and gold. For a longer voyage, provision a ship at your berth for 6 gold. Its next sailing turn gains two movement points.',
      '己方港口与另一座友方港口之间的水路探明后，渔船队可在本港装载 4 储粮，驶到另一港的泊位卸货并获得金币。需要远航时，可在本港花 6 金币补给；船只在下一个航行回合多出 2 点移动力。']
  ],
  research: [
    ['Open another city slot', '增加城市名额',
      'Complete a technology or civic in a later era to reach its base limit. Frontier, Industrial, Modern and Future support 5, 7, 9 and 11 cities. One technology and one civic in each era each grant a permanent extra slot. For example, Land Surveying and Municipal Charter together raise the Frontier limit to seven. You may found and keep more cities. Each extra city cuts production, gold, influence, science and culture across the empire by 10%, up to 100%. Food and upkeep stay at their usual rates.',
      '完成较晚时代的科技或市政，就能获得该时代的基础城市上限。拓荒、工业、现代、未来分别为 5、7、9、11 座。每个时代各有一项科技和一项市政，可以各永久增加一个名额。例如，同时完成土地测绘与市政宪章，拓荒时代的上限便是 7 座。超额仍可建城或保留占领的城市。每超出一座，全境生产力、金币、影响力、科研和文化减产 10%，最多减至零。粮食与维护费照常结算。'],
    ['Choose a coastal research path', '规划海上科研路线',
      'Coastal Navigation leads to Celestial Navigation. With that discovery, land units can embark on open sea and ships can see three hexes away. Research Steam Power as well to unlock Naval Architecture. A city with a Shipyard can then train Coastal Corvettes.',
      '完成「近海航行」后可研究「天文航海术」，让陆地单位能登船出海，舰船视野扩大至三格。再研究「蒸汽动力」即可解锁「舰船设计」，设有船厂的城市随后可训练近海护卫舰。'],
    ['Invest in trade, housing or science', '选择商业、住房或科研投资',
      'Land Registry opens Market Charters for 2 extra gold per Shop each turn. Public Libraries lead to Public Sanitation for 1 more housing space in every city. Regional Planning opens Research Endowments for 3 science per university each turn.',
      '土地登记通向市场特许，让每座商店每回合多产 2 金币。公共图书馆通向公共卫生，让每座城市增加 1 个住房名额。区域规划解锁科研基金，让每座大学每回合多产 3 科研点。'],
    ['Invest while a council is working', '在研究期间投资',
      'Choose a goal in either council. Open the investment comparison to see how a research building such as an Academy, or a cultural building such as a Printing house, would change your income and time to the goal. Review the building site and cost before placing the order.',
      '在科技或市政议会选定目标，展开投资比较，查看可建的学院等科研建筑或印刷所等文化建筑能增加多少收入，以及目标能提早几回合完成。选址并核对成本后，再确认建造。']
  ]
};

export function fieldGuideOrders(chapter, language) {
  return (chapters[chapter] || []).map(([enTitle, zhTitle, enText, zhText]) =>
    language === 'zh-CN' ? [zhTitle, zhText] : [enTitle, enText]);
}
