// Earlier saves persist English narrative text separately from their stable unit IDs.
export function formationLogText(text) {
  return (text || '').replace(/\bMounted Scouts\b/g,'Light Cavalry');
}

export const advancementGuide=['Upgrade in the field','Select your unit and open Upgrade paths. Each card shows the required era and council projects, location, gold cost, treasury and remaining movement. Land units upgrade on your own passable land. Armed ships refit in friendly or neutral water within one hex of your own working shipyard. An upgrade restores up to 50 HP and spends the listed gold and all remaining movement. A Modern refit costs 3 gold per point of base production difference. Upgrading directly from Frontier costs more than upgrading from Industrial. Compare the direct quote with two separate orders through a researched Industrial formation. The comparison lists strength, range, movement, health and upkeep. Veterans keep their combat drills and field specialties. Scouts remain explorers throughout the campaign.'];
export const recoveryGuide=['Recovery and rest','At the start of your own turn, units in your city and ships on or beside your harbor recover 12 HP. Field Medicine restores 6 HP to armed land units on your land. These bases do not stack. Rest this turn spends all remaining movement for 4 extra HP next turn. Land units can rest on your land or neutral land. Ships can rest at a friendly harbor. Recovery stops at full health. Select a wounded unit to see its exact forecast and locate care.'];
export const serviceTranslations=`
Upgrade paths|升级路线
HP restored on upgrade|升级恢复生命
Price in gold|所需金币
Gold short|还差金币
Gold after upgrade|升级后剩余金币
Two turns via|分两回合升级，先转为
Gold upkeep per turn|每回合金币维护费
Can capture cities|可以占领城市
Move into an empty city at 0 HP to capture it|移入生命为 0 的空城即可占领
Cannot capture cities|无法占领城市
Retained training|保留的专长
Survey resources, chart routes and record terrain.|勘探资源、规划侦察路线并记录地形。
With Topographic Mapping, foothills cost one movement point.|研究地形测绘后，进入丘陵仅需 1 点移动力。
Gain 14 attack and defense against light cavalry.|对抗轻骑兵时，增加 14 点攻击伤害并少受 14 点冲锋伤害。
Woodland and foothills cost one movement point.|进入森林与丘陵仅需 1 点移动力。
Gain 18 attack against walled cities.|攻击有城墙的城市时，额外造成 18 点伤害。
Gain 14 attack against cities.|对城市额外造成 14 点伤害。
Gain 18 attack against armed ships.|对武装舰船额外造成 18 点伤害。
Later upgrades|后续升级
Spends all remaining movement|消耗全部剩余移动力
Remaining movement|剩余移动力
Movement spent|消耗移动力
Own land|己方陆地
Own shipyard waters|己方船厂邻近海域
Strength|战力
Defense|防御
Vs cities|攻城
Strength is your attack against units. Defense reduces incoming base damage before flat bonuses. Attacks on city structures use the separate Vs cities rating.|战力用于攻击单位。防御按百分比减免基础伤害，随后结算固定加成。攻击城市本体时使用攻城数值。
Upgrade to|升级为
Full health|生命值已满
Military unit|军事单位
Next recovery|下次恢复
At the start of your next turn|在你的下回合开始时
City infirmary|城内救治
Harbor repair|港口维修
No automatic care|当前位置无自动恢复
Rest this turn|本回合休整
Rest order committed|已下达休整指令
Locate care|定位救治地点
Complete the required era and council projects.|推进至所需时代并完成指定科技或市政。
Refit on friendly or neutral water within one hex of your shipyard.|移至距己方船厂一格以内的己方或中立水域进行改装。
Choose a wounded unit with movement on a valid recovery site.|选择处于可休整地点、仍有移动力的受伤单位。
The unit is resting until its next turn.|该单位将休整至己方下回合开始。
${advancementGuide[1]}|选中己方单位并展开「升级路线」。每张卡片列明时代、科技与市政要求、位置、所需金币、国库余额和剩余移动力。陆军须在己方可通行陆地升级；军舰须在己方船厂一格以内的己方或中立水域改装。升级最多恢复 50 点生命，并消耗所示金币与全部剩余移动力，可比较战力、射程、移动力、生命值与每回合维护费。升级至现代兵种时，每点基础生产力差价需 3 金币。由拓荒时代直接升级比从工业时代升级更贵。若已解锁中间兵种，可以比较直接升级与分两回合升级的总价。老兵保留战斗训练及兵种专长。侦察兵在整场战役中始终负责探索。
${recoveryGuide[0]}|恢复与休整
${recoveryGuide[1]}|己方回合开始时，驻己方城市的单位、以及位于己方港口或相邻水域的船只恢复 12 点生命。研究战地医疗后，己方领土上的武装陆军恢复 6 点生命，两种基础恢复不叠加。「本回合休整」消耗全部剩余移动力，使下回合额外恢复 4 点。陆军可在己方或中立陆地休整，船只可在己方港口附近维修。恢复不会超出生命上限。选中受伤单位可查看准确的恢复量，并定位救治地点。
`;
