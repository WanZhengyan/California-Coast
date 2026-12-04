// The northern islands run west to east across the Santa Barbara Channel.
// Anacapa and Santa Barbara are enlarged to leave room for a coast settlement.
// Ferry passages below are campaign routes and do not depict passenger service.
const islands=[
  {id:'san-miguel',label:'4,4',origin:[2,2],land:['..cc.','.cphc','.chpc','ccpc.']},
  {id:'santa-rosa',label:'10,4',origin:[8,3],land:['.ccc..','cphhcc','chfffc','.cpffc','.cpc..']},
  {id:'santa-cruz',label:'18,5',origin:[15,3],land:['..cc....','.chffhc.','cphhmhpc','.chhpc..','..ccc...']},
  {id:'anacapa',label:'25,6',origin:[24,5],land:['.cc..','cphcc','.ccc.']},
  {id:'santa-barbara',label:'18,10',origin:[17,9],land:['.cc.','chpc','.phc','..c.']},
  {id:'san-nicolas',label:'9,13',origin:[7,12],land:['.ccc...','cphhpc.','.chphcc','..cppc.','...cc..']},
  {id:'santa-catalina',label:'25,12',origin:[22,10],land:['cc......','chpc....','.chhpc..','..cpmhpc','...cfhuc','.....cc.']},
  {id:'san-clemente',label:'22,18',origin:[19,16],land:['ccc.....','.chpc...','.cphhc..','..chhpc.','...cpcc.','.....c..']}
];
const rows=Array.from({length:24},()=>Array(32).fill('~'));
const islandByTile=Object.create(null);
for(const {id,origin,land} of islands){
  for(const [row,strip] of land.entries())for(const [column,terrain] of [...strip].entries()){
    if(terrain==='.')continue;
    const q=origin[0]+column,r=origin[1]+row;
    rows[r][q]=terrain;
    islandByTile[q+','+r]=id;
  }
}
export const CHANNEL_ISLAND_LABELS=Object.freeze(Object.fromEntries(islands.map(island=>[island.id,island.label])));

export const CHANNEL_ISLANDS={
  id:'channel-islands',name:'Channel Islands of California',shortName:'Channel Islands of California',
  coordinates:'33°45′ N   119°45′ W',
  description:'Settle eight islands in two chains. Sail the Santa Barbara Channel and scout the sea passages leading south to Catalina and San Clemente.',
  islandStarts:true,islandByTile,islandLabels:CHANNEL_ISLAND_LABELS,
  rows:rows.map(row=>row.join('')),
  oceanLabel:[10,9,'Pacific Ocean'],ridgeLabel:[18,5,'Santa Cruz Island'],bayLabel:[15,1,'Santa Barbara Channel'],
  districts:['Cuyler Harbor','Bechers Bay','Scorpion Anchorage','East Anacapa','Landing Cove','Dutch Harbor','Avalon','Wilson Cove'],
  starts:[
    ['5,2','5,3','4,3'],['12,4','11,4','12,5'],['21,4','20,4','21,5'],['27,6','26,6','27,7'],
    ['20,10','19,10','19,11'],['12,15','11,15','12,14'],['29,13','28,13','28,14'],['23,17','22,17','23,18']
  ],
  places:{
    '4,4':['San Miguel Island'],'5,2':['Cuyler Harbor'],'2,5':['Point Bennett'],'5,3':['San Miguel Hill'],
    '10,4':['Santa Rosa Island'],'12,4':['Bechers Bay'],'12,5':['Torrey Pines Grove'],'9,6':['Arlington Canyon'],
    '18,5':['Santa Cruz Island'],'17,3':['Painted Cave'],'19,4':['Prisoners Harbor'],'21,4':['Scorpion Anchorage'],'20,5':['Smugglers Cove'],
    '25,6':['Anacapa Island'],'24,6':['West Anacapa'],'26,6':['Middle Anacapa'],'27,6':['East Anacapa'],
    '18,10':['Santa Barbara Island'],'20,10':['Landing Cove'],'19,11':['Signal Peak'],'18,9':['Arch Point'],
    '9,13':['San Nicolas Island'],'12,15':['Dutch Harbor'],'8,13':['Thousand Springs'],'13,14':['Sea Elephant Beach'],
    '25,12':['Santa Catalina Island'],'29,13':['Avalon'],'24,11':['Two Harbors'],'25,14':['Little Harbor'],'26,13':['Mount Orizaba'],'22,10':['Parsons Landing'],
    '22,18':['San Clemente Island'],'23,17':['Wilson Cove'],'19,16':['Northwest Harbor'],'24,21':['Pyramid Head'],'21,19':['Seal Cove']
  },
  routes:[[[22,10],[24,11],[25,12]],[[25,14],[26,13],[28,14],[29,13]]],
  crossings:[
    {name:'San Miguel Passage',kind:'ferry',a:'6,4',b:'8,4'},
    {name:'Santa Cruz Channel crossing',kind:'ferry',a:'13,5',b:'15,5'},
    {name:'Anacapa Passage',kind:'ferry',a:'22,5',b:'24,6'},
    {name:'Santa Barbara island passage',kind:'ferry',a:'18,7',b:'18,9'},
    {name:'San Nicolas passage',kind:'ferry',a:'17,10',b:'12,13'},
    {name:'Catalina passage',kind:'ferry',a:'20,10',b:'22,10'},
    {name:'San Clemente passage',kind:'ferry',a:'27,15',b:'23,17'},
    {name:'Outer islands passage',kind:'ferry',a:'12,15',b:'19,16'}
  ],
  oceanName(q,r){
    if(r<3 || (r<5 && q>=23))return 'Santa Barbara Channel';
    if(r>=9 && r<=14 && q>=27)return 'San Pedro Channel';
    if(r>=14 && r<=18 && q>=20)return 'San Clemente Channel';
    return 'Pacific Ocean';
  }
};

export const channelIslandsCopy=`
Channel Islands of California|加州海峡群岛
Settle eight islands in two chains. Sail the Santa Barbara Channel and scout the sea passages leading south to Catalina and San Clemente.|在南北两列共八座岛屿上建城。穿过圣巴巴拉海峡，向南侦察通往卡塔利娜岛和圣克利门蒂岛的航路。
San Miguel Island|圣米格尔岛
Santa Rosa Island|圣罗莎岛
Santa Cruz Island|圣克鲁斯岛
Anacapa Island|阿纳卡帕岛
Santa Barbara Channel|圣巴巴拉海峡
Cuyler Harbor|凯勒港
Point Bennett|贝内特角
San Miguel Hill|圣米格尔山
Bechers Bay|比彻斯湾
Torrey Pines Grove|托里松林
Arlington Canyon|阿灵顿峡谷
Painted Cave|彩绘海蚀洞
Prisoners Harbor|普里兹纳斯港
Scorpion Anchorage|蝎子锚地
Smugglers Cove|走私者湾
West Anacapa|西阿纳卡帕
Middle Anacapa|中阿纳卡帕
East Anacapa|东阿纳卡帕
San Miguel Passage|圣米格尔水道
Santa Cruz Channel crossing|圣克鲁斯海峡渡线
Anacapa Passage|阿纳卡帕水道
Santa Barbara island passage|圣巴巴拉岛渡线
Catalina passage|卡塔利娜水道
Outer islands passage|外岛渡线
`;
