// Source values are for Census Bureau geographies. The game board is schematic.
export const regions = {la:['Los Angeles','洛杉矶'],sf:['San Francisco Bay','旧金山湾'],sd:['San Diego','圣迭戈'],'channel-islands':['Channel Islands of California','加州海峡群岛'],catalina:['Catalina Archipelago','卡塔利娜群岛']};
export const counties = [
  {id:'la-county',region:'la',name:['Los Angeles County','洛杉矶县'],pop:10014009,slug:'losangelescountycalifornia',scope:['County of Los Angeles','洛杉矶县全境']},
  {id:'sf-county',region:'sf',name:['San Francisco County','旧金山县'],pop:873965,slug:'sanfranciscocountycalifornia',scope:['City and County of San Francisco. Oakland and the East Bay are outside its boundary.','旧金山市县范围。奥克兰与东湾位于县界外。']},
  {id:'sd-county',region:'sd',name:['San Diego County','圣迭戈县'],pop:3298634,slug:'sandiegocountycalifornia',scope:['County of San Diego, including its inland communities','圣迭戈县全境，包括内陆社区']}
];
export const sourceOf = place => 'https://www.census.gov/quickfacts/'+place.slug;

export const cities=[
  ['los-angeles','la','Los Angeles','洛杉矶',3898747,'Downtown LA'],
  ['pasadena','la','Pasadena','帕萨迪纳',138699,'Pasadena'],
  ['santa-monica','la','Santa Monica','圣莫尼卡',93076,'Santa Monica'],
  ['san-francisco','sf','San Francisco','旧金山',873965,'San Francisco'],
  ['oakland','sf','Oakland','奥克兰',440646,'Oakland'],
  ['berkeley','sf','Berkeley','伯克利',124321,'Berkeley'],
  ['san-diego','sd','San Diego','圣迭戈',1386932,'Downtown San Diego'],
  ['coronado','sd','Coronado','科罗纳多',20192,'Coronado'],
  ['chula-vista','sd','Chula Vista','丘拉维斯塔',275487,'Chula Vista']
].map(([id,region,en,zh,pop,anchor])=>({
  id,region,name:[en,zh],pop,anchor,slug:id.replaceAll('-','')+'citycalifornia',
  scope:['Incorporated city boundary','建制市行政范围']
}));
export const places=[...counties,...cities];

// April 1 counts from the 2010 decennial census, keyed to the same named geographies.
export const census2010={
  'la-county':9818605,'sf-county':805235,'sd-county':3095313,'los-angeles':3792621,pasadena:137122,
  'santa-monica':89736,'san-francisco':805235,oakland:390724,berkeley:112580,'san-diego':1307402,
  coronado:18912,'chula-vista':243916
};

// Square miles of land in the 2020 Census QuickFacts geography table.
export const landArea={
  'la-county':4059.28,'sf-county':46.91,'sd-county':4210.23,'los-angeles':469.49,pasadena:22.96,
  'santa-monica':8.41,'san-francisco':46.91,oakland:55.93,berkeley:10.43,'san-diego':325.88,
  coronado:7.81,'chula-vista':49.64
};

// Each island's mainland distance and field note come from its linked NPS profile.
const islandProfiles=[
  ['san-miguel','San Miguel Island','圣米格尔岛',26,
    'At the west end of San Miguel, seals and sea lions gather on the beaches of Point Bennett to breed.',
    '在圣米格尔岛西端，海豹与海狮聚集在贝内特角的沙滩上繁殖。'],
  ['santa-rosa','Santa Rosa Island','圣罗莎岛',26.5,
    'The pines above Bechers Bay belong to one of just two wild Torrey pine populations. The other grows near San Diego.',
    '比彻斯湾上方的托里松林是仅存的两处野生种群之一。另一处生长在圣迭戈附近。'],
  ['santa-cruz','Santa Cruz Island','圣克鲁斯岛',20,
    'Two mountain ranges cross Santa Cruz, the largest of the islands. Diablo Peak is the highest point in the archipelago.',
    '两列山脉横贯八岛中面积最大的圣克鲁斯岛。岛上的迪亚布洛峰是整个群岛的最高点。'],
  ['anacapa','Anacapa Island','阿纳卡帕岛',14,
    'A lighthouse built in 1932 guided ships past Anacapa. Coast Guard families lived on the island until the light was automated.',
    '1932 年建成的灯塔为经过阿纳卡帕岛的船只导航。灯塔实现自动化前，海岸警卫队员与家人就住在岛上。'],
  ['santa-barbara','Santa Barbara Island','圣巴巴拉岛',38,
    'This small island has its own subspecies of horned lark, orange-crowned warbler and house finch.',
    '角百灵、橙顶虫森莺和家朱雀在这座小岛上各有一个特有亚种。'],
  ['san-nicolas','San Nicolas Island','圣尼古拉斯岛',61,
    'San Nicolas lies farther offshore than any of its seven neighbors. The U.S. Navy manages the island.',
    '圣尼古拉斯岛是八座岛屿中距大陆最远的一座。该岛由美国海军管理。'],
  ['santa-catalina','Santa Catalina Island','圣卡塔利娜岛',22,
    'A film crew brought American bison to Catalina. Descendants of those animals still live on the island.',
    '一支电影摄制组曾将美洲野牛带到卡塔利娜岛。它们的后代至今仍生活在岛上。'],
  ['san-clemente','San Clemente Island','圣克利门蒂岛',41,
    'The island bears the name given by Sebastián Vizcaíno, who sighted it on the feast of Saint Clement.',
    '塞巴斯蒂安·比斯开诺在圣克莱门特纪念日望见此岛，并以这位圣人的名字为岛命名。']
].map(([slug,en,zh,miles,note,translation])=>({
  id:'isle-'+slug,region:'channel-islands',island:slug,anchor:en,name:[en,zh],measure:[miles+' miles',miles+' 英里'],
  date:['Distance from the California mainland','距加州大陆的距离'],context:[note,translation],
  publisher:['National Park Service','美国国家公园管理局'],url:'https://www.nps.gov/subjects/islandofthebluedolphins/'+slug+'.htm'
}));

export const landmarks=[
  {id:'orizaba',region:'catalina',anchor:'Mount Orizaba',name:['Mount Orizaba','奥里萨巴山'],
    measure:['2,102 feet','2,102 英尺'],date:['Summit elevation on the Conservancy trail map','保护协会步道图标注的山顶海拔'],
    context:['Santa Catalina rises inland from its harbors to Mount Orizaba. The trail map locates Black Jack Campground below the island summit.','从港湾往圣卡塔利娜岛内陆，地势向奥里萨巴山抬升。步道图标出了最高峰下方的黑杰克营地。'],
    publisher:['Catalina Island Conservancy · trail map','卡塔利娜岛保护协会 · 步道图'],url:'https://catalinaconservancy.org/wp-content/uploads/2024/04/trail-map.pdf'},
  {id:'little-harbor',region:'catalina',anchor:'Little Harbor',name:['Little Harbor','小港湾'],
    measure:['About 7 miles from Two Harbors','距双港约 7 英里'],date:['Distance reported by the Conservancy','保护协会标注的距离'],
    context:['This beachfront campsite opens onto the Pacific side of Santa Catalina. Its campaign landing looks south toward San Clemente.','这座滨海营地面向圣卡塔利娜岛的太平洋一侧。在战役中，可从此地向南望向圣克利门蒂岛。'],
    publisher:['Catalina Island Conservancy','卡塔利娜岛保护协会'],url:'https://catalinaconservancy.org/recreation/camping/'},
  {id:'signal-peak',region:'catalina',anchor:'Signal Peak',name:['Signal Peak','信号峰'],
    measure:['634 feet','634 英尺'],date:['Summit elevation reported by the National Park Service','国家公园管理局标注的山顶海拔'],
    context:['The summit overlooks Santa Barbara Island. Seabirds breed on the surrounding islands and offshore rocks.','从山顶可俯瞰圣巴巴拉岛。海鸟在周围的岛屿和近海礁石上繁殖。'],
    publisher:['National Park Service','美国国家公园管理局'],url:'https://www.nps.gov/places/000/signal-peak.htm'},
  {id:'topanga',region:'la',anchor:'Topanga Canyon',name:['Topanga State Park','托潘加州立公园'],
    measure:['36 miles of trails','36 英里步道'],context:['California State Parks reports the trail network for the whole park. A single campaign district represents the canyon area.','加州州立公园公布的是全园步道总长。战役地块代表峡谷一带。'],
    date:['Park facilities inventory · undated','公园设施资料 · 未标注年份'],publisher:['California State Parks','加州州立公园'],url:'https://parks.ca.gov/AccessibleFeatures/Details/629'},
  {id:'fort-point',region:'sf',anchor:'Presidio',name:['Fort Point','堡垒角要塞'],measure:['1853–1861','1853–1861 年'],
    context:['The fort was built at the entrance to San Francisco Bay. The campaign anchor is the surrounding Presidio district.','要塞建在旧金山湾的入口。战役中的对应地区是普雷西迪奥。'],
    date:['Construction period','建造时期'],publisher:['National Park Service','美国国家公园管理局'],url:'https://www.nps.gov/places/fort-point.htm'},
  {id:'lighthouse',region:'sd',anchor:'Cabrillo Point',name:['Old Point Loma Lighthouse','洛马角旧灯塔'],measure:['1855–1891','1855–1891 年'],
    context:['The original light guided ships approaching San Diego. Its campaign anchor is the Cabrillo headland.','这座旧灯塔曾为驶近圣迭戈的船只导航。在战役中对应卡布里约岬角。'],
    date:['Original light in service','原灯塔服役时期'],publisher:['National Park Service','美国国家公园管理局'],url:'https://www.nps.gov/articles/cabrillo.htm'},
  ...islandProfiles
];

export const coastalWorks=[
  {id:'municipal-pier',region:'la',anchor:'Santa Monica',name:['Santa Monica Municipal Pier','圣莫尼卡市政码头'],year:1909,
    context:['The city records construction in 1908–1909. The adjacent pleasure pier followed in 1916.','市政府记录的建造期为 1908–1909 年。毗邻的游乐码头于 1916 年建成。'],
    publisher:['City of Santa Monica · environmental impact report','圣莫尼卡市政府 · 环境影响报告'],url:'https://www.santamonica.gov/media/Housing-Element-Update-2021-to-2029/Housing%20Element%20EIR%20FINAL%20%28Reduced%29.pdf'},
  {id:'golden-gate',region:'sf',anchor:'Golden Gate Bridge',name:['Golden Gate Bridge','金门大桥'],year:1937,
    context:['Pedestrians crossed on May 27. Vehicle traffic began on May 28.','5 月 27 日先向行人开放，5 月 28 日开始通车。'],
    publisher:['Golden Gate Bridge, Highway and Transportation District','金门大桥公路与交通管理区'],url:'https://www.goldengate.org/bridge/history-research/statistics-data/faqs/'},
  {id:'coronado-bridge',region:'sd',anchor:'Coronado',name:['San Diego–Coronado Bridge','圣迭戈–科罗纳多大桥'],year:1969,
    context:['The 2.12-mile bridge opened on August 3. The corresponding campaign district is the Coronado end of the crossing.','这座 2.12 英里的桥梁于 8 月 3 日通车。在战役中对应科罗纳多一侧。'],
    publisher:['City of San Diego · Digital Archives','圣迭戈市政府 · 数字档案'],url:'https://www.sandiego.gov/digitalarchives/new-discoveries/bridging-the-Gap'}
];

// Columns follow the county array; reporting periods and units are part of each measure.
export const regionalEconomy={
  income:{label:['Median household income · 2020–2024 (2024 USD)','家庭收入中位数 · 2020–2024（2024 年美元）'],values:{'la-county':90112,'sf-county':140970,'sd-county':106268}},
  commute:{label:['Mean commute · workers aged 16+ · 2020–2024 (minutes)','平均通勤时间 · 16 岁及以上就业者 · 2020–2024（分钟）'],values:{'la-county':30.4,'sf-county':30.4,'sd-county':25.5}},
  jobs:{label:['Total employment · 2023 (jobs)','就业岗位总数 · 2023（个）'],values:{'la-county':3987736,'sf-county':740362,'sd-county':1391721}},
  retail:{label:['Retail sales per capita · 2022 (USD)','人均零售额 · 2022（美元）'],values:{'la-county':22010,'sf-county':36554,'sd-county':18777}}
};

export const fieldTrips={
  'channel-islands':{name:['Across the eight Channel Islands','寻访海峡八岛'],stops:[
    ['isle-san-miguel','Begin at the western end of the northern chain and find Point Bennett.','从北部岛链的西端出发，找到贝内特角。'],
    ['isle-santa-rosa','Look for the Torrey pine grove inland from Bechers Bay.','在比彻斯湾内陆寻找托里松林。'],
    ['isle-santa-cruz','Trace the north shore of the largest island to Painted Cave.','沿群岛中最大岛屿的北岸寻找彩绘海蚀洞。'],
    ['isle-anacapa','Continue east and compare the island’s mainland distance with San Miguel’s.','继续东行，比较此岛和圣米格尔岛各自距大陆多远。'],
    ['isle-santa-barbara','Cross to the southern group and read about this small island’s birds.','渡海进入南部岛群，了解这座小岛上的鸟类。'],
    ['isle-san-nicolas','Find the island farthest from the mainland.','找到距大陆最远的岛屿。'],
    ['isle-santa-catalina','Find Little Harbor on Catalina’s Pacific-facing shore.','在卡塔利娜岛面向太平洋的一侧找到小港湾。'],
    ['isle-san-clemente','Finish at the southernmost island and learn how it got its name.','在最南端的岛屿结束旅程，了解岛名的由来。']]},
  catalina:{name:['From the island ridge to the far shore','从岛上山脊到海峡对岸'],stops:[
    ['orizaba','Find Santa Catalina’s highest ridge on the trail map.','在步道图上找到圣卡塔利娜岛的最高山脊。'],
    ['little-harbor','Follow the trail down to the Pacific shore.','沿步道下行，到达太平洋岸边。'],
    ['signal-peak','Cross to Santa Barbara Island and find the grassland summit.','渡海前往圣巴巴拉岛，找到草地覆盖的山顶。']]},
  la:{name:['From canyon to city center','从峡谷走向市中心'],stops:[
    ['topanga','Read the park’s trail inventory. Locate the canyon district when charted.','查阅公园步道资料，再定位已探索的峡谷地区。'],
    ['municipal-pier','Read the pier construction dates and find the coastal district.','了解码头建设年代，寻找海岸地区。'],
    ['los-angeles','Compare the city’s population with the county that contains it.','将洛杉矶市人口与所在县人口比较。']]},
  sf:{name:['Through the Golden Gate','穿越金门海峡'],stops:[
    ['fort-point','Start with the fort that watched the bay entrance.','从守望海湾入口的要塞出发。'],
    ['golden-gate','Trace the bridge opening and its charted crossing district.','了解金门大桥通车历程，寻找对应的地区。'],
    ['oakland','Compare the East Bay city with San Francisco’s city-county.','将东湾城市奥克兰与旧金山市县比较。']]},
  sd:{name:['Navigating San Diego Bay','寻访圣迭戈湾'],stops:[
    ['lighthouse','Find the dates of the original navigation light.','了解旧灯塔的服役年代。'],
    ['coronado-bridge','Read about the bridge and locate its Coronado endpoint.','了解跨海大桥，寻找科罗纳多一侧。'],
    ['chula-vista','Check how this South Bay city grew between censuses.','比较两次人口普查，了解这座南湾城市的变化。']]}
};
