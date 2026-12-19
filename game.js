import {POWERS,leftOf,SLOTS,clock,owned,partner,nameOf,eligible,evolves,canReroll,pick,reroll,nextXP,toolById,newState,launch,step,TOOLS,REROLL_PRICE} from './physics.js?v=10';
import {makeRenderer,icon} from './render.js?v=10';
import {scenery} from './art.js?v=7';
import {playSounds,toggleSound} from './sound.js?v=9';

const $=id=>document.getElementById(id);
const renderer=makeRenderer($('game'));
const updateSky=()=>scenery($('scenery'));
updateSky(); window.addEventListener('resize',updateSky);
document.querySelectorAll('[data-art]').forEach(c=>icon(c,c.dataset.art));
const slots=['left','launch','right'];
const powerBar=$('power');
const panel=$('overlay'),choices=$('choices'),buttons=document.querySelector('.controls');
const normal=slots.map(id=>({nodes:[...$(id).childNodes],label:$(id).ariaLabel}));
const input={left:false,right:false,launch:false};
const held={left:new Set(),right:new Set(),launch:new Set()};
const keys={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'launch'};
const storeKey='honey-samurai-ten-minutes-best';
let s=newState(), best=0, dialog='', until=0, cooldown=0, cache='', freeze=0;
try{best=Number(localStorage.getItem(storeKey)||0)||0;}catch{}

function text(id,value){
  const el=$(id); if(el.textContent!==String(value))el.textContent=value;
}
function picture(id){
  const c=document.createElement('canvas');icon(c,id);c.setAttribute('aria-hidden','true');return c;
}
function clearInput(keepBars=false){
  for(const k of slots){
    if(!keepBars||k==='launch')held[k].clear();
    input[k]=held[k].size>0;$(k).classList.remove('active');
  }
  s.charge=0;
}
let priority=0;
function show(msg,duration=1.45,weight=0){
  if(until>s.time&&priority>weight)return;
  priority=weight;
  text('notice',msg);until=s.time+duration;
}
function belt(){
  const key=Object.values(s.inventory).join(',')+':'+Object.keys(s.evolved).join(',');
  if(cache===key)return;
  cache=key;$('belt').replaceChildren();
  for(const kind of ['weapon','amulet']){
    const group=document.createElement('div'),gear=owned(s,kind);
    const tag=document.createElement('b');
    tag.textContent=(kind==='weapon'?'武器':'守り')+' '+gear.length+'/'+SLOTS;
    group.append(tag);
    for(let i=0;i<SLOTS;i++){
      const box=document.createElement('span'),t=gear[i];
      if(t){
        const l=s.inventory[t.id];
        box.title=nameOf(s,t.id)+' Lv.'+l+'　'+(s.evolved[t.id]?t.bonus:t.describe(l));
        box.ariaLabel=box.title;
        if(s.evolved[t.id])box.className='evolved';
        else if(l===t.max)box.className='max';
        const n=document.createElement('i');n.textContent=s.evolved[t.id]?'★':l;
        box.append(picture(t.id),n);
      }
      group.append(box);
    }
    $('belt').append(group);
  }
}
function hud(){
  const hp='♥'.repeat(s.hp)+'♡'.repeat(3-s.hp);
  text('lives',s.lives+' / '+hp);text('coins',s.coins);
  text('score',String(s.score).padStart(6,'0'));
  text('hives',s.honey);text('timer',clock(s));
  $('timer').classList.toggle('last',s.elapsed>=540);
  text('level','Lv. '+s.level);
  text('xp',s.xp+' / '+nextXP(s.level)+' XP');
  text('wave',s.boss?'大蜂 '+s.boss.hp+'/'+s.boss.max:'第 '+(s.wave+1)+' 波');
  $('progress').style.width=Math.min(100,100*s.xp/nextXP(s.level))+'%';
  powerBar.style.width=Math.round(100*s.charge)+'%';
  if(s.score>best){
    best=s.score;
    try{localStorage.setItem(storeKey,String(best));}catch{}
  }
  text('best','最高 '+String(best).padStart(6,'0'));
  belt();
  if(dialog==='pick')text('notice','選択中は時間停止　ひとつ選ぼう');
  else if(dialog==='pause')text('notice','一時停止中');
  else if(s.mode==='ready'&&input.launch)text('notice','離して発射　'+Math.round(s.charge*100)+'％');
  else if(s.mode==='play'&&s.cradle>1.2)text('notice','時間停止中　バーを離して再開');
  else if(s.time>=until){
    text('notice',s.mode==='ready'?'発射を長押しして離す':s.items.some(i=>i.type==='chest')?'光った宝箱を拾おう！':s.boss?'大蜂を倒すと宝箱！':'草を半分刈って、光った巣を回収');
  }
  const orb=s.field.orb,active=leftOf(s,'feast')?'feast':leftOf(s,'fury')?'fury':null;
  const mission=orb?POWERS[orb.id].name+'　'+({
    feast:'拾うと黄金の巣が出現！',magnet:'光った宝を一括回収！',
    flash:'光の線で蜂を全滅！',fury:'8秒間、巨大な斬撃！'
  })[orb.id]:active==='feast'?'黄金の巣　1個で1,000点！':active==='fury'?'鬼神の面　蜂の針を無効化！':
    s.boss?'大蜂を倒せば宝箱　生存で勝利':'10分生き残ろう！　巣12個で残機＋1';
  const guard=s.pendingPick?'救済網あり　打ち返すと装備選択':'救済網あり　落ちても一度だけ復帰';
  text('mission',s.net?guard:mission);
  $('mission').style.color=s.net?'#7affdf':orb?POWERS[orb.id].color:active?POWERS[active].color:'';
}
function panelState(name,title,body,main,extra=''){
  clearInput(name==='pick');dialog=name;until=0;panel.hidden=false;
  text('overlayTitle',title);text('overlayText',body);
  $('details').hidden=true;
  $('restart').hidden=!main;text('restart',main);
  $('alternative').hidden=!extra;text('alternative',extra);
  $('alternative').disabled=false;
  const picking=name==='pick';
  choices.hidden=!picking;
  buttons.classList.toggle('selecting',picking);
  for(const id of slots)$(id).disabled=!picking;
  $('pause').disabled=picking||name==='over'||name==='win';
  $('newMap').disabled=picking||name==='new';
  $('pause').textContent=name==='pause'?'▶':'Ⅱ';
  $('pause').ariaLabel=name==='pause'?'再開':'一時停止';
  panel.querySelector('.panel').scrollTop=0;
  if(!picking)$('restart').focus({preventScroll:true});
}
function closePanel(resuming=true){
  clearInput(dialog==='pick');dialog='';panel.hidden=true;
  $('pause').disabled=false;$('newMap').disabled=false;
  text('pause','Ⅱ');$('pause').ariaLabel='一時停止';
  buttons.classList.remove('selecting');
  for(const [i,id] of slots.entries()){
    $(id).disabled=false;$(id).replaceChildren(...normal[i].nodes);$(id).ariaLabel=normal[i].label;
    $(id).classList.toggle('active',input[id]);
  }
  if(resuming&&s.mode==='play')freeze=.42;
  until=0;hud();
}
function drawChoices(){
  const roll=canReroll(s);
  const room=eligible(s).length>s.choices.length;
  panelState('pick','Lv. '+s.level+'　装備を選ぶ','同じ品で強化。武器Lv.4 ＋ 対応するお守り ＋ 宝箱で進化。','',
    s.rerolled?'入れ替え済み':room?'候補を入れ替える　小判 '+REROLL_PRICE+' 枚':'');
  $('alternative').disabled=!roll;
  choices.replaceChildren();
  choices.style.setProperty('--count',s.choices.length);
  for(const [index,k] of slots.entries()){
    const action=$(k),id=s.choices[index];
    if(!id){
      action.disabled=true;action.replaceChildren('―');action.ariaLabel='候補なし';continue;
    }
    const t=toolById(id),level=s.inventory[id],next=level+1;
    const btn=document.createElement('button');
    const name=document.createElement('b'),desc=document.createElement('span'),rank=document.createElement('small');
    const type=document.createElement('em'),combo=document.createElement('small');
    type.textContent=(t.kind==='weapon'?'武器':'お守り')+(level?'・強化':'・新規');
    type.className=t.kind;
    name.textContent=t.name;desc.textContent=t.describe(next);
    rank.textContent='Lv.'+(level?level+' → ':'')+next+' / '+t.max;
    const other=partner(t);
    const match=s.inventory[other.id];
    combo.textContent=(match?'✓ ':'＋ ')+other.name;
    combo.className=match?'paired':'unpaired';
    btn.append(type,picture(id),name,rank,desc,combo);
    btn.onclick=()=>choose(index);choices.append(btn);
    action.replaceChildren(picture(id),t.name);
    action.ariaLabel=t.name+'を選ぶ';
  }
  cooldown=performance.now()+350;
  choices.firstElementChild.focus({preventScroll:true});
  hud();
}
function choose(index){
  if(dialog!=='pick'||performance.now()<cooldown||!pick(s,index))return;
  closePanel();pumpEvents();hud();
}
function pause(){
  if(dialog==='pause'||dialog==='new'){closePanel();return;}
  if(dialog)return;
  panelState('pause','一時停止　残り '+clock(s),'10分間生き残ると勝利。大蜂の討伐は任意。','再開','新しい地図');
  const lines=[
    '草を半分刈ると巣、8割で小判と2 XP。蜂を倒すと周囲の草も刈れて3 XP、蜂の巣×5パックが出現。',
    '宝は一度離れ、光ったら回収。巣は1個 '+(10+2*s.inventory.pouch)+' XP。12個ごとに残機＋1（上限5）。',
    'バー付近で宝を拾うと救済網が一度だけ落下を防ぎます。装備選択は侍が上に戻るまで待ちます。',
    '武器とお守りは各6枠。同じ装備を選ぶと強化。小判5枚で候補の入れ替えは1回まで。',
    '大蜂は巣×5と宝箱を落とす。宝箱は、Lv.4の武器と対応するお守りがそろえば進化。なければ手持ちを強化。',
    '【盤面のアイテム】触れると自動で発動。装備枠は使いません。',
    ...Object.values(POWERS).map(t=>t.name+'（'+(t.seconds?t.seconds+'秒':'即時')+'）'+t.hint),
    '黄金の巣は1個1,000点・2 XP。蜜祭りが終わると消えます。',
    '【現在の装備】'
  ];
  for(const t of owned(s)){
    const level=s.inventory[t.id],delay=Math.ceil(s.cool[t.id]||0);
    const part=s.evolved[t.id]?'★':'Lv.'+level+'/'+t.max;
    lines.push(nameOf(s,t.id)+' '+part+(delay?' （あと'+delay+'秒）':'')+'　'+(s.evolved[t.id]?t.bonus:t.describe(level)));
  }
  lines.push('【進化の組み合わせ】');
  for(const w of TOOLS.filter(t=>t.pair)){
    const a=toolById(w.pair);
    const tag=s.evolved[w.id]?'★':evolves(s).includes(w)?'宝箱待ち ':s.inventory[w.id]&&s.inventory[a.id]?'✓ ':'';
    lines.push(tag+w.name+' ＋ '+a.name+' → '+w.awaken+'\n'+w.bonus);
  }
  text('details',lines.join('\n'));$('details').hidden=false;hud();
}
function newGame(){
  s=newState();freeze=0;closePanel(false);
}
function askReset(){
  if(s.mode==='ready'&&!s.elapsed||s.mode==='win'||s.mode==='over'){newGame();return;}
  if(dialog==='pick')return;
  panelState('new','新しい地図にする？','今の得点と持ち物はリセットされます。','続ける','やり直す');
}
$('sound').onclick=()=>{
  const on=toggleSound();text('sound',on?'♪ ON':'♪ OFF');
  $('sound').setAttribute('aria-pressed',String(on));
};
$('newMap').onclick=askReset;$('pause').onclick=pause;
$('restart').onclick=()=>{
  if(dialog==='win'||dialog==='over'){newGame();return;}
  closePanel();
};
$('alternative').onclick=()=>{
  if(dialog==='pick'){if(reroll(s))drawChoices();}
  else if(dialog==='pause')askReset();else if(dialog==='new')newGame();
};

function down(k,id){
  if(dialog==='pick'){choose(slots.indexOf(k));return;}
  if(dialog)return;
  if(!input[k]&&k!=='launch')playSounds([{type:'flipper'}]);
  held[k].add(id);input[k]=true;$(k).classList.add('active');
}
function up(k,id,cancel=false){
  if(!held[k].delete(id))return;
  input[k]=held[k].size>0;$(k).classList.toggle('active',input[k]);
  if(k==='launch'&&!input[k]){
    if(cancel)s.charge=0;
    else if(!dialog)launch(s);
  }
}
for(const k of slots){
  const el=$(k);
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);down(k,e.pointerId);
  });
  el.addEventListener('pointerup',e=>up(k,e.pointerId));
  for(const ev of ['pointercancel','lostpointercapture'])el.addEventListener(ev,e=>up(k,e.pointerId,true));
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('click',e=>{
    if(e.detail===0){down(k,'assist');setTimeout(()=>up(k,'assist'),95);}
  });
}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Escape'&&!e.repeat){pause();return;}
  if(dialog&&dialog!=='pick')return;
  const k=keys[e.code];
  if(!k)return;
  e.preventDefault();if(!e.repeat)down(k,e.code);
});
window.addEventListener('keyup',e=>{if(keys[e.code])up(keys[e.code],e.code);});
function focusLost(){clearInput();if(!dialog&&s.mode==='play')pause();}
window.addEventListener('blur',focusLost);
document.addEventListener('visibilitychange',()=>{if(document.hidden)focusLost();});

function pumpEvents(){
  playSounds(s.events);
  for(const e of s.events){
    renderer.event(e,s.ball);
    switch(e.type){
      case 'orb':show(POWERS[e.id].name+' 出現！',1.6,2);break;
      case 'power':
        if(e.id==='feast')show('蜜祭り！ 黄金の巣を集めよう',2,3);
        if(e.id==='fury')show('鬼神の面！ 巨大斬撃と針無効',2,3);
        break;
      case 'shower':if(e.count&&s.field.feastTotal)show('黄金の巣を補充！',1.5,2);break;
      case 'feastEnd':show('蜜祭り終了　黄金の巣 '+e.total+' 個',2,2);break;
      case 'flashStrike':show('雷光一閃！ '+e.count+' 匹撃破',1.9,3);break;
      case 'gather':
        show(e.loot.length?(e.magnet?'大磁石':'招き鈴')+'！ '+(e.hives?'蜂の巣 ＋'+e.hives:e.loot.length+' 個を回収'):'大磁石！ 小判＋10',1.65,2);
        break;
      case 'launch':show('いざ出陣！',.9);break;
      case 'reveal':
        if(e.kind==='hive'&&e.amount>1)show('蜂の巣 ×5！ 光ったら回収',1.4,1);
        else if(e.kind==='hive')show('巣が出た！ 離れてから拾おう');
        break;
      case 'clear':show('八割刈り！ 小判が出た');break;
      case 'coin':show('小判 ＋'+e.amount);break;
      case 'hive':
        if(e.count>1)show('蜂の巣 ×'+e.count+'　＋'+e.amount+' XP',1.5,2);
        else if(!e.bonus)show('蜂の巣 ＋'+e.amount+' XP');
        break;
      case 'level':drawChoices();break;
      case 'pickup':show(toolById(e.id).name+' Lv.'+e.level+' 獲得！',1.8,2);break;
      case 'evolve':show('進化！ '+nameOf(s,e.id),3,3);break;
      case 'life':show('蜂の巣12個！ 残機＋1',2,2);break;
      case 'wave':show('第'+(s.wave+1)+'波　蜂が増えた！',2,2);break;
      case 'surplus':show('装備完成　体力＋1・小判＋10',2,2);break;
      case 'jackpot':show('宝箱！ 小判＋15',2,2);break;
      case 'used':if(['charm','bell','shell'].includes(e.id))show(nameOf(s,e.id)+' 発動！',1.3,1);break;
      case 'sting':show('蜂に刺された！');break;
      case 'netSave':show('救済網で復帰！ 残機そのまま',1.25,4);break;
      case 'save':case 'unstuck':show('残機そのまま。もう一度発射！');break;
      case 'drain':show('残機 −1　バネで再出陣');break;
      case 'boss':show('大蜂出現！ 倒すと宝箱',2.5,2);break;
      case 'bossDown':show('大蜂撃破！ 宝箱と蜂の巣 ×5',2.5,2);break;
      case 'win':case 'over':
        panelState(e.type,e.type==='win'?'10分生存！　勝利':'ゲームオーバー',
          '残り '+clock(s)+'　大蜂 '+s.bossKills+' 匹\n得点 '+s.score+'　蜂の巣 '+s.honey+' 個\n草 '+s.cutCount+' 株　最高 '+s.bestCut+' 連斬\n蜂 '+s.defeated+' 匹　Lv. '+s.level+'\n盤面アイテム '+s.field.picked+' 個　蜜祭り最高 '+Math.max(s.field.bestFeast,s.field.feastTotal)+' 巣','もう一度');
        break;
    }
  }
  s.events.length=0;
}

let last=performance.now(),acc=0;
const tick=1/240;
function frame(now){
  const dt=Math.min(.065,(now-last)/1000);last=now;
  if(!dialog&&freeze<=0){
    acc+=dt;
    while(acc>=tick){
      step(s,input,tick);acc-=tick;
      if(s.mode==='pick'||s.mode==='win'||s.mode==='over'){acc=0;break;}
    }
    pumpEvents();hud();
    renderer.draw(s,dt);
  }else{
    freeze=Math.max(0,freeze-dt);
    if(!dialog)renderer.draw(s,0);
  }
  requestAnimationFrame(frame);
}
hud();renderer.draw(s,0);requestAnimationFrame(frame);
