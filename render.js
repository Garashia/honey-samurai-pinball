import {W,H,LEFT,RIGHT,flipEnd,available,rng,PICKUP_DELAY,NET_Y} from './physics.js?v=10';
import {pen,layer,drum,grassTile,backdrop} from './art.js?v=7';
import {fieldArt} from './field-art.js?v=7';
import {createAtlas} from './sprites.js?v=7';

export const atlas=createAtlas();
export function icon(canvas,id){
  canvas.width=40;canvas.height=40;
  const c=canvas.getContext('2d'); c.imageSmoothingEnabled=false;
  atlas.draw(c,id,20,20,id==='coin'?3:id==='hive'?2.6:id==='heart'?4:2);
}
export function makeRenderer(canvas) {
  const c=canvas.getContext('2d',{alpha:false});
  c.imageSmoothingEnabled=false;
  const {box,line,oval,spark}=pen(c);
  const rand=rng(2884);
  const tiles=Array.from({length:6},(_,i)=>grassTile(i));
  const drums={}; for(const r of [15,20])drums[r]=[drum(r,false),drum(r,true)];
  let prev,base,straw=layer(W,H),dirty=true,ghosts=[],particles=[],pops=[],swipes=[],bolts=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx=fieldArt(c,atlas,label,reduced);
  const lowMotion=reduced ? .3 : 1;
  const ink=['#f7e572','#acd74b','#63cb54','#ddff93','#55c893'];
  function burst(x,y,palette,count,speed=1,dx=0){
    for(let i=0;i<count*lowMotion;i++){
      const life=.19+rand()*.28;
      particles.push({x,y,vx:(rand()-.5)*220*speed+dx,vy:(-35-rand()*155)*speed,
        col:palette[Math.floor(rand()*palette.length)],life,start:life});
    }
    if(particles.length>180)particles.splice(0,particles.length-180);
  }
  function pop(p,msg,color='#ffe47b'){
    pops.push({x:Math.max(36,Math.min(369,p.x)),y:p.y-16,msg,color,life:.62});
    if(pops.length>5)pops.shift();
  }
  function event(e,b) {
    fx.event(e);
    switch(e.type){
      case 'power':burst(e.x,e.y,['#fff6c0','#ffc632','#ff73ae'],21,1.5);break;
      case 'gather':
        if(e.loot.length)pop(e,'×'+(e.hives||e.loot.length)+'  +'+e.xp+' XP','#fff6b0');
        break;
      case 'grass':{
        dirty=true;
        const stride=Math.max(1,Math.ceil(e.blades.length/12));
        for(let i=0;i<e.blades.length;i+=stride){
          const t=e.blades[i]; burst(t.x,t.y,ink,3,.85,b.vx*.09);
        }
        break;
      }
      case 'grow':dirty=true;burst(e.x,e.y,ink,8,.6);break;
      case 'slash':swipes.push({...e,life:.145});break;
      case 'reveal':burst(e.x,e.y,['#ffe695','#ffb54e','#ffffff'],8,.72);break;
      case 'defeat':
        burst(e.x,e.y,['#ff7a53','#ffc353','#fff6cf'],14);pop(e,'+3 XP');
        if(!reduced)swipes.push({...e,life:.145});
        break;
      case 'clear':pop(e,'+2 XP','#bdffc7');break;
      case 'hive':
        pop(e,e.bonus?'+1000':(e.count>1?'×'+e.count+'  ':'')+'+'+e.amount+' XP',e.bonus?'#ffde61':'#a6ffe3');
        burst(e.x,e.y,['#f9ff9b','#f6c348','#ff7350'],e.bonus?5:e.count>1?22:10);break;
      case 'coin':pop(e,'+'+e.amount);break;
      case 'treasure':pop(e,'宝箱','#fff2be');burst(e.x,e.y,['#fc5','#fff','#ff9156'],18);break;
      case 'hit':burst(e.x,e.y,['#f64','#ffc'],6);break;
      case 'wind':case 'blast':if(!reduced)swipes.push({...e,life:.145});break;
      case 'gold':case 'lightning':bolts.push({...e,life:.22});break;
      case 'bump':burst(e.x,e.y,['#fff2ac','#ffae57'],4,.7);break;
      case 'netSave':burst(e.x,e.y,['#62eed6','#fff4a1','#c1ffff'],16,1.3);break;
      case 'used':
        if(e.id==='ice')pop(e,'凍結','#aef9ff');
        burst(e.x,e.y,['#89f4eb','#fdfffb'],7);break;
      case 'sting':pop(e,'−1 ♥','#ff9880');break;
      case 'bossHit':burst(e.x,e.y,['#ffe39a','#ff8862'],18,1.2);break;
      case 'bossDown':pop(e,'+15 XP','#ffdc78');break;
      case 'launch':ghosts=[];break;
    }
  }
  function refreshGrass(s){
    const q=straw;
    q.clearRect(0,0,W,H);
    const {box,oval}=pen(q);
    for(const p of s.patches) {
      for(const t of p.tufts){
        if(t.cut){
          box(t.x-4,t.y+3,8,2,'#0e382d');
          box(t.x-4,t.y,2,3,'#739347');box(t.x,t.y+1,2,3,'#96a847');
          box(t.x+3,t.y-1,1,4,'#598541');
        }else oval(t.x,t.y+3,13,8,'#183e2b');
      }
      for(const t of p.tufts)if(!t.cut)q.drawImage(tiles[t.style],t.x-14,t.y-15);
    }
    dirty=false;
  }
  function label(text,x,y,color,size=12){
    c.font='bold '+size+'px monospace';c.textAlign='center';c.lineJoin='round';
    c.lineWidth=3;c.strokeStyle='#14182b';c.strokeText(text,Math.round(x),Math.round(y));
    c.fillStyle=color;c.fillText(text,Math.round(x),Math.round(y));
  }
  function prop(p,angle){
    const [x,y]=flipEnd(p.x,p.y,angle);
    line(p.x,p.y+3,x,y+3,'#111429',15);
    line(p.x,p.y,x,y,'#763127',13);
    line(p.x,p.y,x,y,'#ffb860',11);
    line(p.x,p.y,x,y,'#e54232',8);
    line(p.x,p.y-2,x,y-2,'#ff9163',3);
    for(let i=1;i<=3;i++){
      const ax=p.x+(x-p.x)*i/5,ay=p.y+(y-p.y)*i/5;
      box(ax-1,ay-1,3,3,'#ffe5a4');
    }
    oval(p.x,p.y,9,9,'#231d31');oval(p.x,p.y,7,7,'#ffc36e');
    oval(p.x,p.y,5,5,'#a2482c');oval(p.x,p.y,3,3,'#fff0b0');
  }
  function draw(s,dt){
    if(prev!==s){
      fx.reset();prev=s;base=backdrop(s);dirty=true;ghosts=[];particles=[];swipes=[];pops=[];bolts=[];
    }
    if(dirty)refreshGrass(s);
    c.drawImage(base,0,0);
    c.drawImage(straw.canvas,0,0);
    fx.festival(s);
    const b=s.ball;
    if(!s.launching&&s.mode!=='ready')line(382,120,399,120,'#eb9d53',2);
    for(const p of s.patches){
      if(p.cut&&!p.revealed){
        const width=Math.min(22,Math.floor(p.cut*44/p.tufts.length));
        box(p.x-12,p.y+17,24,4,'#0b292a');box(p.x-11,p.y+18,width,2,'#ffe178');
      }
    }
    s.bumpers.forEach((o,i)=>{
      const hot=s.bumperFlash[i]>.09?1:0;
      c.drawImage(drums[o.r][hot],o.x-o.r-9,o.y-o.r-7);
    });
    for(const it of s.items){
      const x=it.x,y=it.y,age=s.elapsed-it.born,ready=available(s,it);
      if(it.bonus){fx.hive(it,s,ready);continue;}
      const t=Math.min(1,age/.36);
      const bob=reduced?0:Math.round(16*Math.sin(t*Math.PI)+Math.sin(s.time*5+x)*1.5);
      oval(x,y+6,12,5,'#0b2428');
      if(ready){
        oval(x,y,14,14,'#ffc84536');
        spark(x+11,y-8-bob,'#fff9a6',2+Math.floor((s.time*5+x)%3));
        if(it.type!=='coin')spark(x-12,y+4-bob,'#ffe572',2);
      }else{
        const barY=y+(it.type==='hive'&&it.amount>1?16:10);
        box(x-10,barY,20,3,'#1b202b');box(x-9,barY+1,Math.floor(18*Math.min(1,age/PICKUP_DELAY)),1,'#ffe889');
      }
      c.globalAlpha=ready?1:.78;
      if(it.type==='hive'&&it.amount>1){
        atlas.draw(c,'hivePack',x,y-bob-2,1.65);
        box(x-3,y-bob+1,20,14,'#ffdc71');
        box(x-2,y-bob+2,18,12,'#631c2a');
        label('×'+it.amount,x+7,y-bob+12,'#fffbd0',12);
      }else atlas.draw(c,it.type,x,y-bob,it.type==='chest'?1.9:it.type==='hive'?1.75:1.45);
      c.globalAlpha=1;
    }
    for(const e of s.enemies)if(e.alive){
      oval(e.x,e.y+9,9,3,'#092a31a0');
      if(s.ice||e.flash)oval(e.x,e.y,13,13,s.ice?'#45dbff9c':'#fffacc9c');
      if(e.hp>1)for(let j=0;j<e.hp;j++)box(e.x-6+5*j,e.y-13,4,3,'#ff8363');
      atlas.draw(c,'bee'+(Math.floor(s.time*13+e.phase)%2),e.x,e.y,1.65);
    }
    const queen=s.boss;
    if(queen&&queen.hp>0){
      const {x,y,hp}=queen;
      oval(x,y+14,18,6,'#0d2830');
      if(queen.flash>.28||s.ice)oval(x,y,22,22,s.ice?'#45dbff9c':'#fff8aa');
      atlas.draw(c,'queen',x,y,2.7);
      box(x-21,y-27,42,6,'#10192d');box(x-20,y-26,40,4,'#465266');
      box(x-20,y-26,Math.ceil(40*hp/queen.max),4,'#ff6a5c');
    }
    fx.orb(s);
    if(s.net||s.returning){
      const x=(LEFT.x+RIGHT.x)/2;
      const y=NET_Y,lit=s.returning?'#fff7b4':'#7affdf';
      line(x-68,y,x+68,y,'#073b47',9);
      for(let i=-64;i<64;i+=8){
        line(x+i,y-3,x+i+8,y+3,'#1cafa5',2);
        line(x+i,y+3,x+i+8,y-3,lit,2);
      }
      line(x-68,y-4,x+68,y-4,lit,2);
      for(const side of [-1,1]){
        const pin=x+side*68;
        box(pin-4,y-9,9,16,'#884a32');box(pin-3,y-8,7,12,'#ffb449');
        spark(pin,y-7,'#fff5c1',4);
      }
    }
    prop(LEFT,s.left);prop(RIGHT,s.right);
    const depth=s.mode==='ready'?s.charge*9:0;
    box(381,539+depth,21,6,'#714034');box(381,537+depth,21,4,'#ffc469');
    for(const p of s.projectiles){
      c.save();c.translate(Math.round(p.x),Math.round(p.y));
      if(p.id==='star')c.rotate(Math.floor(s.time*36)*Math.PI/4);
      else c.rotate(Math.PI/2);
      atlas.draw(c,p.id,0,0,p.id==='star'?1.5:p.r/13);c.restore();
    }
    for(const p of bolts){
      if(p.type==='gold'){
        const t=1-p.life/.22;
        atlas.draw(c,'coin',p.x+(p.end.x-p.x)*t,p.y+(p.end.y-p.y)*t,1.2);
        p.life-=dt;continue;
      }
      c.globalAlpha=Math.min(1,p.life*9);
      let x=p.x,y=p.y;
      for(let i=1;i<=9;i++){
        const xx=p.x+(p.end.x-p.x)*i/9+(i===9?0:(i%2?-9:9)),yy=p.y+(p.end.y-p.y)*i/9;
        line(x,y,xx,yy,'#45eacf',4);line(x,y,xx,yy,'#fff5ad',2);x=xx;y=yy;
      }
      p.life-=dt;
    }
    c.globalAlpha=1;
    bolts=bolts.filter(p=>p.life>0);
    for(const p of particles){
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=480*dt;p.life-=dt;
      const d=p.life/p.start,dx=Math.cos(p.x+d*8)*d*6,dy=Math.sin(p.y+d*7)*d*5;
      line(p.x,p.y,p.x+dx,p.y+dy,p.col,d>.5?3:2);
    }
    particles=particles.filter(p=>p.life>0);
    fx.badge(s);
    fx.effects(s,dt);
    if(s.mode!=='over'){
      if(dt&&s.mode==='play'&&!reduced){
        ghosts.unshift({x:b.x,y:b.y});if(ghosts.length>5)ghosts.pop();
      }
      if(s.motion==='fly'&&ghosts.length>1){
        for(let j=1;j<ghosts.length;j++){
          const a=ghosts[j-1],g=ghosts[j];
          line(a.x,a.y,g.x,g.y,['','#fff1b9ad','#fca143a3','#ff8f5e77','#ffbc5030'][j],10-j*2);
        }
      }
      for(const p of swipes){
        const t=1-p.life/.145;
        if(p.radius){
          const r=p.radius*(.25+.75*t);
          const col=p.type==='wind'?'#c4ff94':p.type==='blast'?'#ff7154':'#ffdf72';
          for(let a=0;a<6.28;a+=.18)box(p.x+r*Math.cos(a),p.y+r*Math.sin(a),3,3,col);
          p.life-=dt;continue;
        }
        const angle=p.angle-2.4+t*4.6;
        for(let i=0;i<33;i++){
          const a=angle-i*.1,dist=p.reach-5+t*12+i*.06;
          const px=p.x+dist*Math.cos(a),py=p.y+dist*Math.sin(a);
          box(px,py,i<19?4:2,i<19?4:2,i<14?'#fffce1':i<23?'#a5ffcc':'#42d894');
          if(i<22)box(px+4*Math.cos(a),py+4*Math.sin(a),2,2,'#dcff79');
        }
        p.life-=dt;
      }
      swipes=swipes.filter(p=>p.life>0);
      const pose=s.motion==='walk'?'walk'+Math.floor(s.walkPhase)%4:s.motion;
      const at=b.y+depth;
      oval(b.x,at+9,11,6,'#081725aa');
      if(s.invincible||(s.inventory.shell&&!s.cool.shell))oval(b.x,at,16,16,'#8eeeff44');
      if(s.invincible&&!reduced&&Math.floor(s.time*10)%2)c.globalAlpha=.65;
      atlas.draw(c,s.direction+'-'+pose,b.x,at,s.mode==='ready'?1.65:1.9);
      c.globalAlpha=1;
    }
    for(const p of pops){
      label(p.msg,p.x,p.y,p.color,12);p.y-=dt*29;p.life-=dt;
    }
    pops=pops.filter(p=>p.life>0);
    if(s.chain>=4&&s.chainLeft>0)label(s.chain+' 連斬',195,478,'#ffdf75',17);
    else if(s.saved>0)label('守 '+Math.ceil(s.saved),195,478,'#ffdf75');
    else if(s.mode==='ready'){
      const near=8*Math.cos(s.time*5)*lowMotion;
      for(let i=0;i<3;i++){
        const y=479-i*12+near;
        line(384,y,391,y-6,'#ffd574',3);line(391,y-6,398,y,'#ffd574',3);
      }
    }
  }
  return {draw,event};
}
