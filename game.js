import {W,H,walls,LEFT,RIGHT,LAUNCH,flipEnd,newState,step,launch,RUN_SECONDS,UPGRADES,upgradeCost,buy,closeShop} from './physics.js?v=3';
import {createAtlas,drawBatch} from './sprites.js?v=3';
const $=id=>document.getElementById(id),canvas=$('game'),screen=canvas.getContext('2d'),atlas=createAtlas();let c=screen;screen.imageSmoothingEnabled=false;
let s=newState(),paused=false,noticeTime=0,sound=false,ac,best=0;try{best=Number(localStorage.getItem('honey-samurai-best')||0)}catch{}
const input={left:false,right:false,launch:false},held={left:new Set(),right:new Set(),launch:new Set()};
function set(k,id,on){const was=input[k];if(on)held[k].add(id);else held[k].delete(id);input[k]=held[k].size>0;$(k).classList.toggle('active',input[k]);if(k==='launch'&&was&&!input[k]&&!paused)launch(s);}
function clear(){for(const k of Object.keys(held)){held[k].clear();input[k]=false;$(k).classList.remove('active')}s.charge=0;}
for(const k of Object.keys(input)){const b=$(k);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);set(k,e.pointerId,true)});b.addEventListener('pointerup',e=>set(k,e.pointerId,false));for(const ev of ['pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{if(held[k].has(e.pointerId)){held[k].delete(e.pointerId);input[k]=held[k].size>0;b.classList.toggle('active',input[k]);if(k==='launch')s.charge=0;}});b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('click',e=>{if(e.detail===0&&k==='launch'&&!paused)launch(s)})}
const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'launch'};
window.addEventListener('keydown',e=>{if(s.mode==='shop')return;if(keys[e.code]){e.preventDefault();if(!e.repeat)set(keys[e.code],e.code,true)}else if(e.code==='Escape')togglePause()});window.addEventListener('keyup',e=>{if(keys[e.code]){e.preventDefault();set(keys[e.code],e.code,false)}});window.addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(!paused&&s.mode==='play')togglePause()}});
function tone(f,d=.08){if(!sound)return;try{ac??=new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.setValueAtTime(f,ac.currentTime);g.gain.setValueAtTime(.035,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch{}}
$('sound').onclick=()=>{sound=!sound;$('sound').textContent='♪ 音 '+(sound?'ON':'OFF');$('sound').setAttribute('aria-pressed',sound);tone(440)};
function togglePause(){if(s.mode==='win'||s.mode==='over'||s.mode==='shop')return;paused=!paused;clear();$('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',paused?'再開':'一時停止');$('overlay').hidden=!paused;$('overlayTitle').textContent='休息中';$('overlayText').textContent='ひと休み。';$('restart').textContent='再開'}
$('pause').onclick=togglePause;$('restart').onclick=()=>{if(s.mode==='shop'){closeShop(s);$('overlay').hidden=true;$('shopItems').hidden=true;clear();return;}if(paused){togglePause();return;}resetMap()};
function resetMap(){s=newState();paused=false;clear();$('pause').textContent='Ⅱ';$('pause').setAttribute('aria-label','一時停止');$('overlay').hidden=true;$('shopItems').hidden=true;$('notice').textContent='バネを長押しして離せ！';noticeTime=0;updateHUD()}
$('newMap').onclick=resetMap;
function message(msg){$('notice').textContent=msg;noticeTime=2}
function updateHUD(){const score=Math.floor(s.score);$('motion').textContent=s.mode==='ready'?'待機':s.mode==='play'?(s.motion==='walk'?'歩行':'飛翔')+' '+Math.round(Math.hypot(s.ball.vx,s.ball.vy))+' px/s':s.mode==='shop'?'商店':s.mode==='win'?'達成':'終了';const remain=Math.ceil(Math.max(0,RUN_SECONDS-s.elapsed));$('timer').textContent=String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');$('mapSeed').textContent='波 '+s.wave;$('score').textContent=String(score).padStart(6,'0');$('hives').textContent=s.honey;$('coins').textContent=s.coins;$('lives').textContent=s.lives+' / '+'♥'.repeat(s.hp)+'♡'.repeat(3-s.hp);$('power').style.width=s.charge*100+'%';if(score>best){best=score;try{localStorage.setItem('honey-samurai-best',best)}catch{}}$('best').textContent='最高 '+String(best).padStart(6,'0')}
function shop(){clear();$('overlay').hidden=false;$('overlayTitle').textContent='旅の商人';$('overlayText').textContent='小判 '+s.coins+' ／ 選んで強化、時間は停止中';$('restart').textContent='旅に戻る';const list=$('shopItems');list.hidden=false;list.replaceChildren();for(const u of UPGRADES){const button=document.createElement('button'),text=document.createElement('div'),name=document.createElement('b'),desc=document.createElement('span'),cost=document.createElement('strong');const lvl=s.upgrades[u.id];name.textContent=u.name+' Lv.'+lvl;desc.textContent=u.desc;cost.textContent=lvl>=u.max?'MAX':upgradeCost(s,u)+' 両';button.disabled=lvl>=u.max||s.coins<upgradeCost(s,u)||(u.id==='guard'&&s.lives>=5&&s.hp===3);text.append(name,desc);button.append(text,cost);button.onclick=()=>{if(buy(s,u.id)){shop();updateHUD();tone(660)}};list.append(button)}}
function events(){for(const e of s.events){switch(e){case 'launch':message('いざ出陣！');tone(350);break;case 'bump':tone(220,.04);break;case 'flip':tone(140,.035);break;case 'hive':message('蜂の巣を獲得！ +500');tone(880,.15);break;case 'coin':message('小判を拾った！');tone(1100,.06);break;case 'slash':message('斬撃！ 光った宝は再通過で拾得');tone(550);break;case 'sting':message('蜂に刺された！');tone(110,.15);break;case 'save':message('救済！ もう一度発射');tone(330);break;case 'unstuck':message('挟まり救済・残機消費なし');tone(330);break;case 'wave':message('蜂の巣・草むらが増えた！');break;case 'shop':shop();tone(660,.15);break;case 'resume':message('旅を再開！');break;case 'drain':message('落下！ バネで再出陣');tone(100,.2);break;case 'win':case 'over':$('overlay').hidden=false;$('shopItems').hidden=true;$('overlayTitle').textContent=e==='win'?'三分間、生還！':'ゲームオーバー';$('overlayText').textContent='得点 '+s.score+' ／ 蜂の巣 '+s.honey+' ／ 小判 '+s.coins;$('restart').textContent='もう一度';tone(e==='win'?1000:110,.4);break;}}s.events.length=0}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
function line(ax,ay,bx,by,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.lineCap='square';c.beginPath();c.moveTo(Math.round(ax),Math.round(ay));c.lineTo(Math.round(bx),Math.round(by));c.stroke()}
function pixelCircle(x,y,r,color){x=Math.round(x);y=Math.round(y);for(let j=-r;j<=r;j++){let a=Math.floor(Math.sqrt(r*r-j*j));rect(x-a,y+j,a*2+1,1,color)}}
let background=null,backgroundSeed=null;
function makeBackground(){
 const bg=document.createElement('canvas');bg.width=W;bg.height=H;c=bg.getContext('2d');c.imageSmoothingEnabled=false;
 rect(0,0,W,H,'#242c3a');rect(6,7,W-12,H-15,'#142b31');rect(13,18,364,H-40,'#193c3d');
 for(let y=22;y<H-20;y+=14)for(let x=17;x<378;x+=14){if((x+y)%3===0)rect(x,y,2,2,'#28534b');if((x*3+y)%5===0)rect(x+4,y+5,4,1,'#224742');}
 // Fan guide markings are decorative (not collision surfaces).
 for(const [x,y] of [[55,100],[145,83],[247,83],[339,100]]){line(x,y,x-6,y+9,'#47736c',2);line(x,y,x+6,y+9,'#47736c',2);}
 const trees=[];for(let x=30;x<372;x+=38)trees.push({name:'tree',x,y:32,size:23});drawBatch(c,atlas,trees);
 for(let y=28;y<H-24;y+=22)rect(383,y,14,1,'#304c49');
 for(const [ax,ay,bx,by] of walls){line(ax,ay,bx,by,'#0d1b25',7);line(ax,ay,bx,by,'#9a6538',5);line(ax,ay,bx,by,'#e5ae56',2);}
 c.fillStyle='#c29d68';c.font='bold 9px monospace';c.textAlign='center';c.fillText('←  SAMURAI  →',197,514);
 rect(382,540,18,7,'#bc8c55');for(let i=0;i<5;i++)line(384,548+i*3,398,550+i*3,'#d7c7ad',2);
 c=screen;background=bg;backgroundSeed=s.seed;
}
function render(){
 if(!background||backgroundSeed!==s.seed)makeBackground();
 c.drawImage(background,0,0);const queue=[];
 for(let i=0;i<s.bumpers.length;i++){const o=s.bumpers[i];pixelCircle(o.x,o.y,o.r+3,'#132128');pixelCircle(o.x,o.y,o.r,s.bumperFlash[i]>0?'#fff2a3':'#b45b3f');pixelCircle(o.x,o.y,o.r-4,'#d5904e');pixelCircle(o.x,o.y,o.r-7,'#813b36');rect(o.x-6,o.y-2,13,4,'#f9d07b');rect(o.x-2,o.y-6,4,13,'#f9d07b');}
 for(const g of s.grass){pixelCircle(g.x,g.y,14,'#294a37');queue.push({name:'grass',x:g.x,y:g.y,size:35});}
 for(const it of s.items){const available=it.departed&&s.elapsed>=it.readyAt;const bob=available?Math.round(Math.sin(s.time*5+it.x)*2):Math.round(8*Math.max(0,1-(s.elapsed-it.born)/.6));pixelCircle(it.x,it.y,available?11:9,available?'#805d36':'#494a3d');if(available||Math.floor(s.time*10)%2===0)queue.push({name:it.type,x:it.x,y:it.y-bob,size:it.type==='coin'?28:32});if(!available){rect(it.x-7,it.y+10,14,2,'#5c634d');rect(it.x-7,it.y+10,Math.round(14*Math.min(1,(s.elapsed-it.born)/Math.max(.1,it.readyAt-it.born))),2,'#f2c266');}else{rect(it.x+10,it.y-10,2,2,'#ffe39a');}}
 for(let i=0;i<s.enemies.length;i++){const e=s.enemies[i];if(e.alive)queue.push({name:'bee'+Math.floor(s.time*12+i)%2,x:e.x,y:e.y});}
 for(const [x,y,a] of [[LEFT.x,LEFT.y,s.left],[RIGHT.x,RIGHT.y,s.right]]){const[ex,ey]=flipEnd(x,y,a);line(x,y,ex,ey,'#22202f',13);line(x,y,ex,ey,'#b44b41',10);line(x,y-2,ex,ey-2,'#f6aa74',4);pixelCircle(x,y,5,'#f9d789');}
 if(s.mode==='ready')rect(383,533+Math.round(s.charge*8),16,4,'#fbe3a4');
 if(s.mode==='ready'||s.mode==='play'||s.mode==='shop'){
   const b=s.ball,v=Math.hypot(b.vx,b.vy);pixelCircle(b.x+2,b.y+5,9,'#15252b');
   if(s.motion==='fly'&&v>210){for(let i=1;i<=3;i++){const x=b.x-b.vx/v*i*8,y=b.y-b.vy/v*i*8;rect(x,y,3,3,i===1?'#eebc6e':'#9b8659');}}
   let pose=s.motion==='walk'?'walk'+Math.floor(s.walkPhase)%4:s.motion==='fly'?'fly':'idle';
   if(s.invincible===0||Math.floor(s.time*14)%2===0)queue.push({name:s.direction+'-'+pose,x:b.x,y:b.y});drawBatch(c,atlas,queue);
   if(s.slash>0){const angle={right:0,down:Math.PI/2,left:Math.PI,up:-Math.PI/2}[s.direction];c.strokeStyle='#fff2a4';c.lineWidth=3;c.beginPath();c.arc(Math.round(b.x),Math.round(b.y),27+s.upgrades.blade*7,0,Math.PI*2);c.stroke();rect(b.x+Math.cos(angle)*20,b.y+Math.sin(angle)*20,4,4,'#fff9d1');}
 }else drawBatch(c,atlas,queue);
 if(s.saved>0&&s.mode==='play'){c.fillStyle='#e9bb55';c.font='8px monospace';c.fillText('SAVE '+Math.ceil(s.saved),197,567);}
}
let last=performance.now(),acc=0;function frame(now){const delta=Math.min(.05,(now-last)/1000);last=now;if(!paused){acc+=delta;while(acc>=1/240){step(s,input,1/240);acc-=1/240;}events();if(noticeTime>0){noticeTime-=delta;if(noticeTime<=0)$('notice').textContent=s.mode==='ready'?'バネを長押しして離せ！':'草むらを斬り、光った宝を拾おう！';}updateHUD();}render();requestAnimationFrame(frame)}updateHUD();requestAnimationFrame(frame);
