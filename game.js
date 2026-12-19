import {W,H,walls,bumpers,flipEnd,newState,step,launch} from './physics.js';
const $=id=>document.getElementById(id),canvas=$('game'),c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
let s=newState(),paused=false,noticeTime=0,sound=false,ac,best=0;try{best=Number(localStorage.getItem('honey-samurai-best')||0)}catch{}
const input={left:false,right:false,launch:false},held={left:new Set(),right:new Set(),launch:new Set()};
function set(k,id,on){const was=input[k];if(on)held[k].add(id);else held[k].delete(id);input[k]=held[k].size>0;$(k).classList.toggle('active',input[k]);if(k==='launch'&&was&&!input[k]&&!paused)launch(s);}
function clear(){for(const k of Object.keys(held)){held[k].clear();input[k]=false;$(k).classList.remove('active')}s.charge=0;}
for(const k of Object.keys(input)){const b=$(k);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);set(k,e.pointerId,true)});b.addEventListener('pointerup',e=>set(k,e.pointerId,false));for(const ev of ['pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{if(held[k].has(e.pointerId)){held[k].delete(e.pointerId);input[k]=held[k].size>0;b.classList.toggle('active',input[k]);if(k==='launch')s.charge=0;}});b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('click',e=>{if(e.detail===0&&k==='launch'&&!paused)launch(s)})}
const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'launch'};
window.addEventListener('keydown',e=>{if(keys[e.code]){e.preventDefault();if(!e.repeat)set(keys[e.code],e.code,true)}else if(e.code==='Escape')togglePause()});window.addEventListener('keyup',e=>{if(keys[e.code]){e.preventDefault();set(keys[e.code],e.code,false)}});window.addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(!paused&&s.mode==='play')togglePause()}});
function tone(f,d=.08){if(!sound)return;try{ac??=new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.setValueAtTime(f,ac.currentTime);g.gain.setValueAtTime(.035,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch{}}
$('sound').onclick=()=>{sound=!sound;$('sound').textContent='♪ 音 '+(sound?'ON':'OFF');$('sound').setAttribute('aria-pressed',sound);tone(440)};
function togglePause(){if(s.mode==='win'||s.mode==='over')return;paused=!paused;clear();$('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',paused?'再開':'一時停止');$('overlay').hidden=!paused;$('overlayTitle').textContent='休息中';$('overlayText').textContent='ひと休み。';$('restart').textContent='再開'}
$('pause').onclick=togglePause;$('restart').onclick=()=>{if(paused){togglePause();return;}s=newState();clear();$('overlay').hidden=true;$('notice').textContent='バネを長押しして離せ！';noticeTime=0;updateHUD()};
function message(msg){$('notice').textContent=msg;noticeTime=2}
function updateHUD(){const score=Math.floor(s.score);$('score').textContent=String(score).padStart(6,'0');$('hives').textContent=s.hives.filter(h=>h.got).length+' / 6';$('lives').textContent=Array.from({length:3},(_,i)=>i<s.lives?'●':'○').join(' ');$('power').style.width=s.charge*100+'%';if(score>best){best=score;try{localStorage.setItem('honey-samurai-best',best)}catch{}}$('best').textContent='最高 '+String(best).padStart(6,'0')}
function events(){for(const e of s.events){switch(e){case 'launch':message('いざ出陣！');tone(350);break;case 'bump':tone(220,.04);break;case 'flip':tone(140,.035);break;case 'hive':message('蜂の巣を獲得！ +500');tone(880,.15);break;case 'slash':message('自動斬撃！ +200');tone(550);break;case 'save':message('救済！ もう一度発射');tone(330);break;case 'drain':message('落下！ バネで再出陣');tone(100,.2);break;case 'win':case 'over':$('overlay').hidden=false;$('overlayTitle').textContent=e==='win'?'任務達成！':'ゲームオーバー';$('overlayText').textContent='得点 '+s.score+' ／ 蜂の巣 '+s.hives.filter(h=>h.got).length+'/6';$('restart').textContent='もう一度';tone(e==='win'?1000:110,.4);break;}}s.events.length=0}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
function line(ax,ay,bx,by,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.lineCap='square';c.beginPath();c.moveTo(Math.round(ax),Math.round(ay));c.lineTo(Math.round(bx),Math.round(by));c.stroke()}
function pixelCircle(x,y,r,color){x=Math.round(x);y=Math.round(y);for(let j=-r;j<=r;j++){let a=Math.floor(Math.sqrt(r*r-j*j));rect(x-a,y+j,a*2+1,1,color)}}
function sprite(x,y,rows,palette,scale=2){let xx=Math.round(x-rows[0].length*scale/2),yy=Math.round(y-rows.length*scale/2);rows.forEach((row,j)=>[...row].forEach((ch,i)=>{if(palette[ch])rect(xx+i*scale,yy+j*scale,scale,scale,palette[ch])}))}
const samurai=['..KKKKK..','.KHHHHHK.','KKKKKKKKK','..FDFDF..','..FFFFF..','.BKKKKB..','BBBRBBBSS','.BBRBBSS.','..K.KS...','..K.K....'];
const bee=['..W.W..','.WW.WW.','..KKK..','.KYKYK.','KYKYKYK','.KKKKK.','..K.K..'];
const hive=['..HHH..','.HYYYH.','HYYYYYH','HKKKKKH','HYYYYYH','HKKKKKH','.HYYYH.','..HHH..'];
const trees=['..GGG..','.GGGGG.','GGGGGGG','..GGG..','.GGGGG.','GGGGGGG','...B...'];
const pal={K:'#16182a',H:'#b66a32',F:'#ffe0ad',D:'#34243a',B:'#5885a0',R:'#db5549',S:'#f4f5d0',Y:'#f9cc55',W:'#d6e7d9',G:'#385e53'};
function render(){rect(0,0,W,H,'#242c3a');rect(6,7,308,433,'#142b31');rect(13,18,268,407,'#193c3d');
 // Repeating wood grain and ornamental tiles, deliberately low-resolution.
 for(let y=22;y<420;y+=14)for(let x=17;x<282;x+=14){if((x+y)%3===0)rect(x,y,2,2,'#28534b');if((x*3+y)%5===0)rect(x+4,y+5,4,1,'#224742');}
 for(let x=24;x<275;x+=32)sprite(x,30,trees,{G:'#2d5547',B:'#896347'},1);
 for(let y=28;y<414;y+=22){rect(287,y,14,1,'#304c49');}
 for(const [ax,ay,bx,by] of walls){line(ax,ay,bx,by,'#0d1b25',7);line(ax,ay,bx,by,'#9a6538',5);line(ax,ay,bx,by,'#e5ae56',2);}
 // Bridges and crest
 c.fillStyle='#68958b';c.font='bold 9px monospace';c.textAlign='center';c.fillText('HONEY  DOJO',145,17);c.fillStyle='#c29d68';c.fillText('←  SAMURAI  →',145,389);
 for(let i=0;i<bumpers.length;i++){const o=bumpers[i];pixelCircle(o.x,o.y,o.r+3,'#132128');pixelCircle(o.x,o.y,o.r,s.bumperFlash[i]>0?'#fff2a3':'#b45b3f');pixelCircle(o.x,o.y,o.r-4,'#d5904e');pixelCircle(o.x,o.y,o.r-7,'#813b36');rect(o.x-6,o.y-2,13,4,'#f9d07b');rect(o.x-2,o.y-6,4,13,'#f9d07b');}
 for(const h of s.hives){if(h.got){pixelCircle(h.x,h.y,10,'#28534a');rect(h.x-3,h.y-1,6,2,'#628172');continue;}pixelCircle(h.x,h.y,12,'#644b31');sprite(h.x,h.y,hive,pal,2);}
 for(const e of s.enemies)if(e.alive)sprite(e.x,e.y,bee,pal,2);
 for(const [x,y,a] of [[91,400,s.left],[207,400,s.right]]){const[ex,ey]=flipEnd(x,y,a);line(x,y,ex,ey,'#22202f',13);line(x,y,ex,ey,'#b44b41',10);line(x,y-2,ex,ey-2,'#f6aa74',4);pixelCircle(x,y,5,'#f9d789');}
 rect(286,412,18,7,'#bc8c55');for(let i=0;i<5;i++)line(288,420+i*3,302,422+i*3,'#d7c7ad',2);if(s.mode==='ready'){rect(287,405+Math.round(s.charge*8),16,4,'#fbe3a4');}
 if(s.mode==='ready'||s.mode==='play'){const b=s.ball;pixelCircle(b.x+2,b.y+3,8,'#15252b');sprite(b.x,b.y,samurai,pal,2);if(s.slash>0){c.strokeStyle='#fff2a4';c.lineWidth=3;c.beginPath();c.arc(Math.round(b.x),Math.round(b.y),22,-1.2,2.4);c.stroke();rect(b.x+14,b.y-14,4,4,'#fff9d1');}}
 if(s.saved>0&&s.mode==='play'){c.fillStyle='#e9bb55';c.font='8px monospace';c.fillText('SAVE '+Math.ceil(s.saved),149,434);}
}
let last=performance.now(),acc=0;function frame(now){const delta=Math.min(.05,(now-last)/1000);last=now;if(!paused){acc+=delta;while(acc>=1/240){step(s,input,1/240);acc-=1/240;}events();if(noticeTime>0){noticeTime-=delta;if(noticeTime<=0)$('notice').textContent=s.mode==='ready'?'バネを長押しして離せ！':'蜂の巣を集めろ！';}updateHUD();}render();requestAnimationFrame(frame)}updateHUD();requestAnimationFrame(frame);
