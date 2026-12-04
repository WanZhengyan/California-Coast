// A schematic of the four southern Channel Islands. Land areas and the narrow
// passages are enlarged so each island can support cities and playable coasts.
export const CATALINA={
  id:'catalina',name:'Catalina Archipelago',shortName:'Catalina Archipelago',
  coordinates:'33°20′ N   118°25′ W',
  description:'Settle four islands around Santa Catalina. Sail ahead of your army to scout ferry landings across the channels.',
  oceanLabel:[6.8,6.8,'Pacific Ocean'],ridgeLabel:[11.8,4.8,'Santa Catalina Island'],
  bayLabel:[11,1.1,'San Pedro Channel'],
  districts:['Avalon','Two Harbors','Little Harbor','Landing Cove','Dutch Harbor','Wilson Cove','Parsons Landing','Northwest Harbor'],
  islandStarts:true,
  starts:[['14,5','13,5','14,6'],['6,2','5,2','6,3'],['4,8','4,7','5,7'],['11,8','10,8','11,9']],
  rows:[
    '~~~~~~~~~~~~~~~~~','~~~cccc~~~~~~~~~~','~~~chpc~~cc~~~~~~',
    '~~~cphc~chpuc~~~~','~~~~~~~~cpfhhpc~~','~~cpcc~~~cchmhuc~',
    '~cphhpc~~~~cphhpc','~cpphpc~~~~~~ccc~','~~~ccc~~cpcc~~~~~',
    '~~~~~~~cphhpc~~~~','~~~~~~~~cphhpc~~~','~~~~~~~~~~cpc~~~~',
    '~~~~~~~~~~~~~~~~~'
  ],
  places:{
    '3,1':['Arch Point'],'6,2':['Landing Cove'],'5,2':['Santa Barbara Island'],
    '5,3':['Signal Peak'],'3,3':['Webster Point'],
    '1,6':['San Nicolas Island'],'3,6':['Thousand Springs'],'4,8':['Dutch Harbor'],'5,7':['Sea Elephant Beach'],
    '8,3':['Parsons Landing'],'11,3':['Two Harbors'],'9,4':['Catalina Harbor'],'10,5':['Little Harbor'],
    '12,5':['Mount Orizaba'],'13,5':['Black Jack'],'14,5':['Avalon'],'15,6':['Pebbly Beach'],
    '13,7':['Silver Canyon'],'8,8':['Northwest Harbor'],'11,8':['Wilson Cove'],
    '10,9':['San Clemente Island'],'9,10':['Seal Cove'],'12,11':['Pyramid Head']
  },
  routes:[
    [[8,3],[9,3],[11,3]],[[10,5],[11,5],[13,5],[14,5],[15,6]]
  ],
  // Campaign passages, not published passenger services. The navy can scout
  // the far landing for land units and patrol every channel between the islands.
  crossings:[
    {name:'Santa Barbara passage',kind:'ferry',a:'6,2',b:'8,3'},
    {name:'San Nicolas passage',kind:'ferry',a:'5,7',b:'8,8'},
    {name:'San Clemente passage',kind:'ferry',a:'11,8',b:'13,7'}
  ],
  oceanName(q,r){return r<=3 && q>=10?'San Pedro Channel':r>=6 && r<=9 && q>=9?'San Clemente Channel':'Pacific Ocean';}
};

export const catalinaCopy=`
Catalina Archipelago|卡塔利娜群岛
Settle four islands around Santa Catalina. Sail ahead of your army to scout ferry landings across the channels.|在圣卡塔利娜岛周围的四座岛屿建城。派舰船先行侦察海峡对岸的渡口，再让陆军渡海。
Santa Catalina Island|圣卡塔利娜岛
Santa Barbara Island|圣巴巴拉岛
San Nicolas Island|圣尼古拉斯岛
San Clemente Island|圣克利门蒂岛
San Pedro Channel|圣佩德罗海峡
San Clemente Channel|圣克利门蒂海峡
Arch Point|拱门角
Landing Cove|登陆湾
Signal Peak|信号峰
Webster Point|韦伯斯特角
Thousand Springs|千泉
Dutch Harbor|荷兰港
Sea Elephant Beach|象海豹海滩
Parsons Landing|帕森斯登陆滩
Two Harbors|双港
Catalina Harbor|卡塔利娜港
Little Harbor|小港湾
Mount Orizaba|奥里萨巴山
Black Jack|黑杰克山
Avalon|阿瓦隆
Pebbly Beach|卵石滩
Silver Canyon|银峡谷
Northwest Harbor|西北港
Wilson Cove|威尔逊湾
Seal Cove|海豹湾
Pyramid Head|金字塔岬
Santa Barbara passage|圣巴巴拉水道
San Nicolas passage|圣尼古拉斯水道
San Clemente passage|圣克利门蒂水道
Avalon Bay|阿瓦隆湾
Descanso Beach|德斯坎索海滩
Avalon Canyon|阿瓦隆峡谷
Isthmus Cove|地峡湾
Banning House|班宁屋
A dry spine of chaparral rises above the coves of Santa Catalina Island.|低矮灌丛覆盖着干燥的山脊，俯瞰圣卡塔利娜岛的海湾。
Grassland crowns the sea cliffs at the summit of Santa Barbara Island.|圣巴巴拉岛的海崖向上延伸，草地覆盖着岛上的最高点。
Twin coves open onto the Pacific shore of Santa Catalina, sheltered by rocky headlands.|圣卡塔利娜岛朝向太平洋的海岸上，岩石岬角环护着两处小海湾。
Orizaba Survey Station|奥里萨巴测绘站
Map island ridges for 3 science and 1 production per turn.|测绘岛屿山脊，每回合获得 3 科研和 1 生产力。
Signal Peak Bird Blind|信号峰观鸟屋
Observe seabirds for 2 science and 2 culture per turn.|观测海鸟，每回合获得 2 科研和 2 文化。
Little Harbor Landing|小港湾栈桥
Receive coastal supplies for 2 food and 2 gold per turn.|接收沿海补给，每回合获得 2 粮食和 2 金币。
`;
