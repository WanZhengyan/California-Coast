import {pos} from './hex-survey.js';
import {getLanguage,translate} from './i18n.js';
import {UNIT_TYPES} from './unit-types.js';

export const cityFont = scale => '650 '+(scale<.6?12:scale<1.25?13:15)+'px system-ui, sans-serif';

export function boxesOverlap(a,b,gap=0) {
  return a[0]<b[2]+gap && a[2]>b[0]-gap && a[1]<b[3]+gap && a[3]>b[1]-gap;
}

export function cityLabelAt(marks,x,y,underlying,model) {
  if(model.cityLabelPicking===false)return null;
  const contains=box=>box && x>=box[0] && x<=box[2] && y>=box[1] && y<=box[3];
  // The last plate was painted on top. A crowded overview may expose only
  // the city pin and the small health meter directly underneath it.
  const plate=marks.findLast(mark=>contains(mark.box || mark.hpBox));
  const mark=plate || marks.findLast(m=>
    (Math.abs(x-m.x)<=m.radius+1 && Math.abs(y-m.y)<=m.radius+1) ||
    (m.health && !m.box && !m.hpBox && Math.abs(x-m.x)<=10 && y>=m.y+m.radius+1 && y<=m.y+m.radius+6));
  const tile=mark?.city.tile;
  if(!mark || !model.cityTiles.has(tile) || (model.fog && !model.fog.visible.has(tile)))return null;
  if(!plate || model.attackTiles.includes(tile))return tile;
  return model.moveTiles.includes(underlying) || model.attackTiles.includes(underlying) ? null : tile;
}

// The combat and civilian slots both block entry. Never interpret missing
// unit information or a pending occupation decision as an empty city.
function breachBadge(city,units,lang) {
  const zh=lang==='zh-CN';
  if(city.occupiedBy!=null)return {text:zh?'占领中':'Occupied',short:zh?'占领中':'Occupied',ink:'#f6cf8d'};
  if(!units)return null;
  let civilian=false;
  for(const u of units){
    if(u.tile!==city.tile || !(u.hp>0))continue;
    if(UNIT_TYPES[u.type]?.strength>0)return {text:zh?'仍有驻军':'Garrison holds',short:zh?'有驻军':'Guarded',ink:'#96e4d5'};
    civilian=true;
  }
  if(civilian)return {text:zh?'平民阻挡':'Civilian blocks',short:zh?'有平民':'Civilian',ink:'#f6cf8d'};
  return {text:zh?'可进城占领':'Open to capture',short:zh?'可占领':'Open',ink:'#ffac98'};
}

// Measurements, collision distances and viewport insets are in CSS pixels,
// independent of the world transform or the physical screen's pixel ratio.
export function planCityLabels({cities,units,byId,visible,seat,forecasts,selectedTile,project,view,scale,unitBoxes,measure,localize=translate,lang=getLanguage()}) {
  const anchors=[];
  const right=view.left+view.width,bottom=view.top+view.height;
  for(const city of cities) {
    const tile=byId.get(city.tile);
    if(!tile || (visible && !visible.has(city.tile)))continue;
    const [x,y]=project(...pos(tile.q,tile.r));
    if(x<view.left || x>right || y<view.top || y>bottom)continue;
    const capital=city.originalSeat!=null,selected=city.tile===selectedTile;
    const name=city.name && city.name!==tile.name ? city.name : localize(tile.name);
    const hasHealth=Number.isFinite(city.hp) && city.maxHp>0;
    const priority=(selected?8:0)+(hasHealth && city.hp<=1?4:0)+(capital?2:0)+(city.seat===seat?1:0);
    const distance=(x-view.x)**2+(y-view.y)**2;
    const forecast=city.seat===seat ? forecasts?.get(city.id) : null;
    const border=forecast ? String(forecast.turns ?? '–') : '';
    const breach=hasHealth && (city.hp===0 || city.occupiedBy!=null) ? breachBadge(city,units,lang) : null;
    anchors.push({city,x,y,capital,selected,name,border,priority,distance,breach,health:hasHealth?city.hp+'/'+city.maxHp:'',radius:capital?6:3.5});
  }
  anchors.sort((a,b)=>b.priority-a.priority || a.distance-b.distance || a.city.tile.localeCompare(b.city.tile));
  const occupied=[...unitBoxes,...anchors.map(({x,y,radius:r})=>[x-r,y-r,x+r,y+r])];
  const compact=scale<.6, maxText=Math.min(scale<.6?135:210,view.width-24);
  for(const mark of anchors) {
    const numbered=!!mark.health && (!compact || mark.city.hp<=1 || mark.selected);
    const height=(compact?20:23)+(mark.health?(numbered?14:4):0);
    const badge=mark.border ? 17+measure(mark.border) : 0, nameLimit=maxText-badge;
    if(nameLimit<12 || view.height<height+4)continue;
    let text=mark.name;
    if(measure(text)>nameLimit) {
      const letters=Array.from(text);
      while(letters.length && measure(letters.join('')+'…')>nameLimit)letters.pop();
      text=letters.join('')+'…';
    }
    const lock=numbered && mark.city.occupationHarvests>0 ? mark.city.occupationHarvests : 0;
    let healthWidth=numbered?Math.ceil(measure(mark.health)*.88)+38+(lock?20:0):0;
    if(mark.breach){
      const fixed=measure(mark.health)+10+(lock?20:0);
      if(compact || fixed+measure(mark.breach.text)>maxText)mark.breach.text=mark.breach.short;
      healthWidth=fixed+measure(mark.breach.text);
    }
    const width=Math.ceil(Math.max(measure(text)+badge,healthWidth))+16,hw=width/2,hh=height/2;
    if(width+4>view.width)continue;
    mark.numbered=numbered;mark.lock=lock;
    const dx=hw+mark.radius+5,dy=hh+Math.min(32,Math.max(mark.radius+4,19*scale));
    const candidates=[[0,dy],[0,-dy],[-dx,0],[dx,0],[-hw*.7,dy],[hw*.7,dy],[-hw*.7,-dy],[hw*.7,-dy]];
    if(mark.selected || (mark.health && mark.city.hp<=1)){
      for(const offset of [20,40])for(const side of [-1,1])candidates.push([0,side*(dy+offset)],[hw*.5,side*(dy+offset)],[-hw*.5,side*(dy+offset)]);
    }
    for(const [dx0,dy0] of candidates) {
      const x=Math.max(view.left+hw+2,Math.min(right-hw-2,mark.x+dx0));
      const y=Math.max(view.top+hh+2,Math.min(bottom-hh-2,mark.y+dy0));
      const box=[x-hw,y-hh,x+hw,y+hh];
      if(occupied.some(other=>boxesOverlap(box,other,2)))continue;
      mark.box=box;mark.text=text;occupied.push(box);
      break;
    }
  }
  // A city surrounded by armies may have no clear space for its full name.
  // Retain a compact, tappable health plate at normal zoom in that case.
  for(const mark of anchors){
    if(mark.box || !mark.health || (compact && !mark.selected && mark.city.hp>1))continue;
    const statusWidth=mark.breach?measure(mark.breach.short)+6:0;
    const width=Math.min(view.width-4,Math.ceil(measure(mark.health)*.88+statusWidth)+22+(mark.lock?18:0)), height=17;
    if(width<26 || view.height<height+4)continue;
    const bound=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    const options=[[0,11],[0,-27],[22,9],[-22,9],[0,31],[0,-46],[0,51]];
    const boxes=options.map(([dx,dy])=>{
      const x=bound(mark.x+dx-width/2,view.left+2,right-width-2),y=bound(mark.y+dy,view.top+2,bottom-height-2);
      return [x,y,x+width,y+height];
    });
    mark.hpBox=boxes.find(b=>occupied.every(other=>!boxesOverlap(b,other,1))) || boxes[0];
    occupied.push(mark.hpBox);
  }
  return anchors;
}

function capitalCrown(g,x,y) {
  g.beginPath();g.moveTo(x-4,y-2);g.lineTo(x-2,y);g.lineTo(x,y-3.5);
  g.lineTo(x+2,y);g.lineTo(x+4,y-2);g.lineTo(x+3,y+2.5);g.lineTo(x-3,y+2.5);
  g.closePath();g.fillStyle='#ffe598';g.fill();
}

function healthMeter(g,city,left,top,width,height) {
  const ratio=Math.max(0,Math.min(1,city.hp/city.maxHp));
  g.fillStyle='#060e13';g.fillRect(left-1,top-1,width+2,height+2);
  g.fillStyle='#584743';g.fillRect(left,top,width,height);
  g.fillStyle=ratio>.6?'#8ed9a6':ratio>.25?'#ffd46e':'#ff8b77';
  if(ratio>0)g.fillRect(left,top,Math.min(width,Math.max(2,width*ratio)),height);
}

export function paintCityLabels(g,marks,scale,colorForSeat) {
  g.save();g.font=cityFont(scale);g.textBaseline='middle';g.textAlign='left';g.lineJoin='round';
  for(const {box,x,y} of marks) {
    if(!box)continue;
    const endX=Math.max(box[0],Math.min(box[2],x)),endY=Math.max(box[1],Math.min(box[3],y));
    g.beginPath();g.moveTo(x,y);g.lineTo(endX,endY);
    g.strokeStyle='#16232b';g.lineWidth=3.2;g.stroke();g.strokeStyle='#eadab0';g.lineWidth=1.25;g.stroke();
  }
  // Unlabelled cities still occupy their exact hex and retain capital status.
  for(const {city,x,y,radius,capital} of marks) {
    g.beginPath();
    if(capital)g.arc(x,y,radius,0,2*Math.PI);
    else g.rect(x-radius,y-radius,radius*2,radius*2);
    g.fillStyle='#172831';g.fill();g.strokeStyle='#132029';g.lineWidth=3.5;g.stroke();
    g.strokeStyle=colorForSeat(city.seat);g.lineWidth=1.7;g.stroke();
    if(capital)capitalCrown(g,x,y);
  }
  for(const {box,hpBox,text,border,city,selected,health,numbered,lock,breach,x,y,radius} of marks) {
    if(!box){
      if(hpBox){
        const [l,t,r,b]=hpBox;
        g.fillStyle='#14272e';g.fillRect(l,t,r-l,b-t);
        g.strokeStyle=selected?'#fff2c3':colorForSeat(city.seat);g.lineWidth=1;g.strokeRect(l,t,r-l,b-t);
        g.save();g.font='700 11px system-ui, sans-serif';g.textAlign='center';
        if(breach){
          const end=r-(lock?22:4),count=g.measureText(health).width;
          g.fillStyle=breach.ink;g.textAlign='left';
          g.fillText(breach.short,l+5,t+6.5,Math.max(1,end-l-count-10));
          g.textAlign='right';g.fillStyle='#ffac98';g.fillText(health,end,t+6.5);g.textAlign='center';
        }else{
          g.fillStyle=city.hp<=1?'#ffac98':'#e5eee8';g.fillText(health,(l+r)/2-(lock?8:0),t+6.5);
        }
        if(lock){
          g.strokeStyle='#ffd08a';g.lineWidth=1.3;g.beginPath();g.arc(r-14,t+5,2,Math.PI,0);g.stroke();
          g.fillStyle='#ffd08a';g.fillRect(r-17,t+5,6,5);g.fillText(String(lock),r-6,t+6.5);
        }
        g.restore();healthMeter(g,city,l+2,b-5,r-l-4,3);
      }else if(health)healthMeter(g,city,x-9,y+radius+2,18,3);
      continue;
    }
    const [left,top,right,bottom]=box;
    g.beginPath();g.roundRect(left,top,right-left,bottom-top,3);g.fillStyle='#172831';g.fill();
    g.strokeStyle=selected?'#fff2c3':'#c7c5aa';g.lineWidth=selected?1.8:1;g.stroke();
    g.fillStyle=colorForSeat(city.seat);g.fillRect(left+2,top+3,3,bottom-top-6);
    const nameY=(top+bottom-(health?(numbered?14:4):0))/2+.5;
    g.fillStyle='#fff5db';g.fillText(text,left+9,nameY);
    if(border) {
      const y=nameY, x=left+13+g.measureText(text).width;
      g.save();g.strokeStyle='#a8dfb4';g.fillStyle='#b8ebbe';g.lineWidth=1.25;
      g.beginPath();g.moveTo(x,y-2.5);g.lineTo(x+4,y-5);g.lineTo(x+8,y-2.5);
      g.lineTo(x+8,y+2.5);g.lineTo(x+4,y+5);g.lineTo(x,y+2.5);g.closePath();g.stroke();
      g.fillRect(x+2,y-.5,4,1);g.fillRect(x+3.5,y-2,1,4);
      g.fillText(border,x+11,y+.5);g.restore();
    }
    if(health){
      if(numbered){
        g.save();g.font='700 11px system-ui, sans-serif';g.textAlign='right';
        let meterX=left+9;
        if(lock){
          const y=bottom-13;
          g.strokeStyle='#ffd08a';g.lineWidth=1.5;g.beginPath();g.arc(meterX+3,y+2,2,Math.PI,0);g.stroke();
          g.fillStyle='#ffd08a';g.fillRect(meterX,y+2,6,5);g.fillText(String(lock),meterX+15,bottom-8);
          meterX+=20;
        }
        const width=right-meterX-15-g.measureText(health).width;
        if(breach){
          g.textAlign='left';g.fillStyle=breach.ink;g.fillText(breach.text,meterX,bottom-8,width);
          g.textAlign='right';
        }else healthMeter(g,city,meterX,bottom-11,width,5);
        g.fillStyle=city.hp<=1?'#ffac98':'#e5eee8';g.fillText(health,right-6,bottom-8);g.restore();
      }else healthMeter(g,city,left+7,bottom-6,right-left-13,3);
    }
  }
  g.restore();
}
