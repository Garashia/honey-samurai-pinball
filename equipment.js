// Weapon and amulet levels belong to a single run. The starting blade fills one slot.
export const SLOTS=6, REROLL_PRICE=5;
const amulet=(id,name,describe)=>({id,name,kind:'amulet',max:3,describe});
const weapon=(id,name,pair,awaken,describe,bonus)=>({id,name,pair,awaken,kind:'weapon',max:4,describe,bonus});
export const TOOLS=[
  weapon('blade','蜂斬丸','stone','月下蜂斬丸',l=>'斬撃の半径 '+(24+3*l)+'。威力 '+(l>=3?2:1)+'。','斬撃半径が42になり、威力が3に。'),
  weapon('star','風車手裏剣','tabi','八方手裏剣',l=>'斬ると進行方向へ貫通刃を'+l+'枚放つ。','全方向へ貫通刃を8枚放つ。'),
  weapon('bolt','雷のばち','bell','雷神太鼓',l=>'太鼓を打つと近くの蜂'+l+'匹に落雷。','盤面の蜂すべてに威力2の雷。'),
  weapon('fan','紅葉扇','cord','千里紅葉',l=>'半分刈ると半径'+(30+8*l)+'のつむじ風で追い刈り。','隣の草むらにも風が届く。'),
  weapon('moon','三日月刃','charm','満月乱舞',l=>'打ち返すと上空に月の刃を'+l+'枚放つ。','幅の広い月の刃を5枚放つ。'),
  weapon('fire','花火玉','pouch','菊花大輪',l=>'八割刈りで半径'+(40+12*l)+'の爆風。','広い爆風が蜂に3ダメージ。'),
  weapon('ice','氷柱','heart','白銀吹雪',l=>'巣を拾うと'+(1+l*.5)+'秒間、蜂の移動と針を封じる。','凍結が4秒続き、蜂にもダメージ。'),
  weapon('coinshot','銭投げ','shell','黄金吹雪',l=>'小判を拾うと近い蜂'+l+'匹に銭を飛ばす。','すべての蜂に威力2の銭を放つ。'),
  amulet('stone','砥石',l=>'対蜂の連撃間隔を'+(360-70*l)+'ミリ秒に短縮。'),
  amulet('tabi','飛び足袋',l=>'発射直後の落下救済を'+(5+l*2)+'秒に延長。'),
  amulet('bell','招き鈴',l=>'打ち返すと光った宝を回収。再使用 '+(24-5*l)+'秒。'),
  amulet('cord','組み紐',l=>'宝の回収半径を'+(20+5*l)+'に拡大。'),
  amulet('charm','身代わり札',l=>'落下を一度救う。再使用 '+(90-15*l)+'秒。'),
  amulet('pouch','蜜袋',l=>'巣ひとつの経験値を'+(10+2*l)+' XPに増やす。'),
  amulet('heart','薬玉',l=>'巣を'+(7-l)+'個拾うごとに体力を1回復。'),
  amulet('shell','返しの笠',l=>'蜂の針を防いで反撃。再使用 '+(32-7*l)+'秒。')
];
export const toolById=id=>TOOLS.find(t=>t.id===id);
export const owned=(s,kind)=>TOOLS.filter(t=>s.inventory[t.id]&&(!kind||t.kind===kind));
export const nameOf=(s,id)=>s.evolved[id]?toolById(id).awaken:toolById(id).name;
export const nextXP=level=>44+5*(level-1);
export const eligible=s=>TOOLS.filter(t=>s.inventory[t.id]<t.max&&
  (s.inventory[t.id]||owned(s,t.kind).length<SLOTS));
export const evolves=s=>owned(s,'weapon').filter(t=>!s.evolved[t.id]&&s.inventory[t.id]===t.max&&s.inventory[t.pair]>0);
export const partner=t=>t.pair?toolById(t.pair):TOOLS.find(w=>w.pair===t.id);
export function equipment(){
  return {
    inventory:Object.fromEntries(TOOLS.map(t=>[t.id,t.id==='blade'?1:0])),evolved:{},
    choices:[],rerolled:false,cool:{star:0,bolt:0,moon:0,fire:0,ice:0,coinshot:0,bell:0,shell:0,charm:0},
    herbs:0
  };
}
function draft(s,exclude=[]){
  const pool=eligible(s).filter(t=>!exclude.includes(t.id));
  s.choices=[];
  const choose=list=>{
    if(!list.length)return;
    const item=list[Math.floor(s.random()*list.length)];
    pool.splice(pool.indexOf(item),1);s.choices.push(item.id);
  };
  // Offer a path to level existing gear alongside new equipment.
  choose(pool.filter(t=>s.inventory[t.id]));
  const pair=pool.filter(t=>!s.inventory[t.id]&&s.inventory[partner(t).id]);
  if(pair.length&&s.random()<.6)choose(pair);
  while(s.choices.length<3&&pool.length)choose(pool);
}
export function checkLevel(s){
  while(s.mode==='play'&&s.xp>=nextXP(s.level)){
    s.xp-=nextXP(s.level);s.level++;
    draft(s);s.rerolled=false;
    if(!s.choices.length){
      s.coins+=10;s.hp=Math.min(3,s.hp+1);s.score+=500;
      s.events.push({type:'surplus'});continue;
    }
    s.mode='pick';s.events.push({type:'level'});
  }
}
export function canReroll(s){
  return s.mode==='pick'&&!s.rerolled&&s.coins>=REROLL_PRICE&&eligible(s).length>s.choices.length;
}
export function reroll(s){
  if(!canReroll(s))return false;
  const old=s.choices.slice();s.coins-=REROLL_PRICE;s.rerolled=true;
  draft(s,old);
  while(s.choices.length<3&&old.length)s.choices.push(old.shift());
  return true;
}
function upgrade(s,t){
  const level=++s.inventory[t.id];
  s.events.push({type:'pickup',id:t.id,level});
}
export function pick(s,index){
  if(s.mode!=='pick'||!Number.isInteger(index))return false;
  const t=eligible(s).find(t=>t.id===s.choices[index]);
  if(!t)return false;
  upgrade(s,t);s.mode='play';s.choices=[];checkLevel(s);return true;
}
export function chest(s){
  const ready=evolves(s);
  if(ready.length){
    const t=ready[0];s.evolved[t.id]=true;
    s.events.push({type:'evolve',id:t.id});
  }else{
    const pool=owned(s).filter(t=>s.inventory[t.id]<t.max);
    if(pool.length)upgrade(s,pool[Math.floor(s.random()*pool.length)]);
    else {s.coins+=15;s.score+=1000;s.events.push({type:'jackpot'});}
  }
}
