import {GOAL,pick,reroll,nextXP,toolById,newState,launch,step,TOOLS,REROLL_PRICE} from './physics.js?v=4';
import {makeRenderer,icon} from './render.js?v=4';
import {scenery} from './art.js?v=4';
import {playSound,toggleSound} from './sound.js?v=4';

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
const storeKey='honey-samurai-harvest-best';
let s=newState(), best=0, dialog='', until=0, cooldown=0, cache='', freeze=0;
try{best=Number(localStorage.getItem(storeKey)||0)||0;}catch{}

function text(id,value){
  const el=$(id); if(el.textContent!==String(value))el.textContent=value;
}
function picture(id){
  const c=document.createElement('canvas');icon(c,id);c.setAttribute('aria-hidden','true');return c;
}
function clearInput(){
  for(const k of slots){
    held[k].clear();input[k]=false;$(k).classList.remove('active');
  }
  s.charge=0;
}
function show(msg,duration=1.45){
  text('notice',msg);until=s.time+duration;
}
function hud(){
  const hp='♥'.repeat(s.hp)+'♡'.repeat(3-s.hp);
  text('lives',s.lives+' / '+hp);text('coins',s.coins);
  text('score',String(s.score).padStart(6,'0'));
  text('hives',s.boss?s.honey+' 個':s.honey+' / '+GOAL);
  text('level','Lv. '+s.level);
  text('xp',s.xp+' / '+nextXP(s.level)+' XP');
  $('progress').style.width=Math.min(100,100*s.xp/nextXP(s.level))+'%';
  powerBar.style.width=Math.round(100*s.charge)+'%';
  if(s.score>best){
    best=s.score;
    try{localStorage.setItem(storeKey,String(best));}catch{}
  }
  text('best','最高 '+String(best).padStart(6,'0'));
  const key=Object.values(s.inventory).join(',');
  if(key!==cache){
    cache=key;$('belt').replaceChildren();
    for(const t of TOOLS){
      if(!s.inventory[t.id])continue;
      const tag=document.createElement('span');
      tag.title=t.name+'　'+t.desc;
      tag.ariaLabel=t.name+' 残り'+s.inventory[t.id]+'回';
      tag.append(picture(t.id),String(s.inventory[t.id]));$('belt').append(tag);
    }
  }
  if(dialog==='pick')text('notice','道具をひとつ拾う');
  else if(dialog==='pause')text('notice','一時停止中');
  else if(s.mode==='ready'&&input.launch)text('notice','離して発射　'+Math.round(s.charge*100)+'％');
  else if(s.time>=until){
    text('notice',s.mode==='ready'?'発射を長押しして離す':s.boss?'大蜂　'+'♥'.repeat(s.boss.hp):'あと '+(GOAL-s.honey)+' 巣で大蜂出現');
  }
  text('mission',s.boss?'大蜂から離れ、再び斬り込もう':'草を半分刈って、光った巣を拾おう');
}
function panelState(name,title,body,main,extra=''){
  clearInput();dialog=name;panel.hidden=false;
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
  clearInput();dialog='';panel.hidden=true;
  $('pause').disabled=false;$('newMap').disabled=false;
  text('pause','Ⅱ');$('pause').ariaLabel='一時停止';
  buttons.classList.remove('selecting');
  for(const [i,id] of slots.entries()){
    $(id).disabled=false;$(id).replaceChildren(...normal[i].nodes);$(id).ariaLabel=normal[i].label;
  }
  if(resuming&&s.mode==='play')freeze=.42;
  until=0;hud();
}
function drawChoices(){
  const canRoll=!s.rerolled&&s.coins>=REROLL_PRICE;
  panelState('pick','Lv. '+s.level+'　道具を拾う','ひとつ選ぶと、条件を満たした時に自動で使う。','',
    s.rerolled?'入れ替え済み':'候補を入れ替える　小判 '+REROLL_PRICE+' 枚');
  $('alternative').disabled=!canRoll;
  choices.replaceChildren();
  for(const [index,id] of s.choices.entries()){
    const t=toolById(id),btn=document.createElement('button');
    const name=document.createElement('b'),desc=document.createElement('span'),uses=document.createElement('small');
    name.textContent=t.name;desc.textContent=t.desc;uses.textContent=t.trigger+' × '+t.uses;
    btn.append(picture(id),name,uses,desc);
    btn.onclick=()=>choose(index);choices.append(btn);
    const action=$(slots[index]);
    action.replaceChildren(picture(id),t.name);
    action.ariaLabel=t.name+'を拾う';
  }
  // Never let a release from the flipper which earned this level choose a tool.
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
  panelState('pause','一時停止','蜂の巣を12個集め、大蜂を3回斬ろう。','再開','新しい地図');
  const lines=[
    '草を半分刈ると巣が出現。8割で小判も出る。',
    '一度離れて、光ったら戻って回収。',
    '蜂を倒すと、周りの草が円形に刈れる。',
    '巣で10 XP、蜂を斬ると3 XP、8割刈りで2 XP。',
    'レベルが上がると、使い切りの道具をひとつ拾える。',
    '小判5枚で候補を一度入れ替えられる。'
  ];
  for(const t of TOOLS)if(s.inventory[t.id])lines.push(t.name+' ×'+s.inventory[t.id]+'　'+t.desc);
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
  if(!input[k]&&k!=='launch')playSound({type:'flipper'});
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
  for(const e of s.events){
    renderer.event(e,s.ball);playSound(e);
    switch(e.type){
      case 'launch':show('いざ出陣！',.9);break;
      case 'reveal':if(e.kind==='hive')show('巣が出た！ 離れてから拾おう');break;
      case 'clear':show('八割刈り！ 小判が出た');break;
      case 'coin':show('小判 ＋'+e.amount);break;
      case 'hive':show('蜂の巣 ＋10 XP');break;
      case 'level':drawChoices();break;
      case 'pickup':show(toolById(e.id).name+'を拾った！');break;
      case 'used':show(toolById(e.id).name+' 発動！');break;
      case 'sting':show('蜂に刺された！');break;
      case 'save':case 'unstuck':show('残機そのまま。もう一度発射！');break;
      case 'drain':show('残機 −1　バネで再出陣');break;
      case 'boss':show('大蜂出現！ 3回斬り込もう',2.5);break;
      case 'win':case 'over':
        panelState(e.type,e.type==='win'?'大蜂、討ち取ったり！':'ゲームオーバー',
          '得点 '+s.score+'　蜂の巣 '+s.honey+' 個\n草 '+s.cutCount+' 株　最高 '+s.bestCut+' 連斬\n蜂 '+s.defeated+' 匹　Lv. '+s.level,'もう一度');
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
