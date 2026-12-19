import {rng,W,H,walls} from './field.js?v=5';

export function layer(width,height) {
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  const c=canvas.getContext('2d'); c.imageSmoothingEnabled=false;
  return c;
}
export function pen(ctx){
  function box(x,y,w,h,color){
    ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function line(x1,y1,x2,y2,color,size=1){
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(y2-y1),Math.abs(x2-x1))));
    const off=Math.floor(size/2);
    for(let i=0;i<=steps;i++)box(x1+(x2-x1)*i/steps-off,y1+(y2-y1)*i/steps-off,size,size,color);
  }
  function oval(x,y,rx,ry,color){
    for(let i=-ry;i<=ry;i++){
      const half=Math.floor(rx*Math.sqrt(Math.max(0,1-i*i/(ry*ry))));
      box(x-half,y+i,half*2+1,1,color);
    }
  }
  function spark(x,y,col='#fff4a7',size=3){
    box(x-size,y,2*size+1,1,col); box(x,y-size,1,2*size+1,col);box(x-1,y-1,3,3,col);
  }
  return {box,line,oval,spark};
}

// Render the valley once at a low resolution, then let CSS scale it in whole pixels.
export function scenery(canvas) {
  const w=canvas.width=Math.ceil(innerWidth/3),h=canvas.height=Math.ceil(innerHeight/3);
  const ctx=canvas.getContext('2d'),{box,line,oval,spark}=pen(ctx);
  const rand=rng(2026), N=t=>Math.floor(rand()*t);
  const sky=ctx.createLinearGradient(0,0,0,h);
  for(const [stop,color] of [[0,'#090f24'],[.38,'#263452'],[.58,'#65455d'],[.69,'#bf705b'],[1,'#101729']])sky.addColorStop(stop,color);
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  for(let i=0;i<w*.45;i++){
    const x=N(w),y=N(h*.5);
    if(i%23===0)spark(x,y,'#9a9cb0',2);
    else box(x,y,1,1,'#c0a7a0');
  }
  const moonX=Math.floor(w*.142),moonY=Math.floor(h*.24),moonR=Math.max(8,Math.floor(h*.065));
  oval(moonX,moonY,moonR+5,moonR+5,'#ffffff08');
  oval(moonX,moonY,moonR,moonR,'#efc78e');
  oval(moonX-2,moonY-2,moonR-2,moonR-2,'#ffe0ad');
  for(let i=0;i<32;i++){
    const x=N(w),y=h*.23+N(h*.4);
    box(x,y,6+N(45),1,'#e9b9b239');box(x+6,y-1,3+N(18),1,'#e9b9b21c');
  }
  const slopes=['#4b3e59','#2c3251','#1d283f','#121d32'];
  slopes.forEach((tone,i)=>{
    const avg=h*(.49+.095*i);
    let noise=0;
    for(let x=0;x<w;x++){
      noise=noise*.95+rand()*2-1;
      const y=avg+Math.sin(x/30+i*4)*h*.045+Math.sin(x/11+i*2)*h*.021+noise;
      box(x,y,1,h,tone);
      if(i>0&&rand()<.2){
        const len=N(6+i*4)+3;
        for(let j=0;j<len;j+=2)box(x-Math.floor(j/4),y-len+j,1+2*Math.floor(j/4),3,tone);
      }
    }
  });
  const x=Math.floor(.86*w),y=Math.floor(h*.6);
  line(x,y-37,x,y+45,'#141a31',2);
  for(let i=0;i<4;i++){
    const k=9+2*i,cy=y-23+i*10;
    box(x-k+5,cy-1,(k-5)*2,13,'#111b30');
    for(let n=-k+7;n<k-5;n+=4)box(x+n,cy+2,2,3,'#e49763');
    for(let j=-k;j<=k;j++){
      const t=Math.abs(j)/k;
      const top=cy-6+Math.floor(Math.sqrt(t)*6)-(t>.86?1:0);
      box(x+j,top,1,cy-top+2,'#10192d');box(x+j,top,1,1,'#805063');
    }
  }
  for(const side of [0,w]){
    const dir=side?-1:1;
    for(let i=0;i<7;i++){
      const start=side+dir*N(23),lean=dir*(N(19)-7),col=i<3?'#152339':'#0a1528';
      for(let j=0;j<18;j++){
        const bx=start+lean*j/16,by=h-j*22;
        line(bx,by,bx+lean/16,by-22,col,3);
        box(bx-2,by-20,5,1,col);
        const d=dir*(6+N(15));
        line(bx,by,bx+d,by-9,col);
        for(let mix=0;mix<4;mix++){
          const sx=bx+d*.8,sy=by-7;
          line(sx,sy,sx+dir*(N(15)+2),sy+N(17)-10,col,2);
        }
      }
    }
  }
  for(let i=0;i<70;i++){
    const x=N(w),y=h*.64+N(h*.34);
    if(i%4===0)oval(x,y,2,2,'#ffee9c14');
    box(x,y,1,1,i%2?'#f8c780':'#7c7870');
  }
}

// Three tones on every blade, a dark base and a few bright flowers. Neighbouring
// sprites overlap. The edge of a cut follows the individual blades, not a disc.
export function grassTile(id) {
  const c=layer(28,27),{box,line,oval}=pen(c),rand=rng(1009+id*297);
  const n=max=>Math.floor(rand()*max);
  oval(14,21,12,5,'#102d2c');oval(14,20,10,4,'#16412d');
  for(let i=0;i<15;i++){
    const x=6+n(17), y=19+n(4),len=6+n(10);
    const dx=(x-13)*.66+n(7)-3;
    const a=x+dx*.38,b=y-len*.68,ex=x+dx,ey=y-len;
    line(x,y,a,b,'#0b3a30',4);line(a,b,ex,ey,'#10352d',3);
    line(x,y,a,b,i%3?'#257641':'#438e3b',3);
    line(a,b,ex,ey,i%3?'#73b843':'#a1cd4a',2);
    box(ex,ey,1,2,i%2?'#c5e659':'#81c451');
  }
  for(let j=0;j<5;j++){
    const x=7+j*3,y=21+n(3),dx=n(6)-3;
    line(x,y,x+dx,y-4-n(4),'#175c3c',3);
    line(x+1,y-2,x+dx,y-6,'#529d3c',2);
    box(x+dx,y-6,2,1,'#92ce52');
  }
  if(id===1||id===4){
    const x=11+n(7),y=10+n(5);
    line(x,y,x-1,y+6,'#4c873d',1);
    box(x-2,y,5,2,id===1?'#ffae5b':'#fff4bc');box(x,y-1,2,4,'#fff3b0');box(x,y,2,2,'#f09626');
  }
  return c.canvas;
}
export function drum(r,hot) {
  const c=layer(2*r+18,2*r+18),{box,oval,line}=pen(c);
  const x=r+9,y=r+7;
  oval(x,y+5,r+3,r+2,'#10252a');
  for(const [dy,k,col] of [[3,2,'#382033'],[2,1,'#a0412a'],[0,1,'#ffe190'],[0,0,'#9e4023'],[-1,-2,'#491c23'],[-1,-3,hot?'#ffda65':'#ee5736'],[0,-5,hot?'#fff2a8':'#a72928']]){
    oval(x,y+dy,r+k,r+k,col);
  }
  for(let i=0;i<12;i++){
    const t=i*Math.PI/6,px=x+Math.cos(t)*(r-2),py=y-1+Math.sin(t)*(r-2);
    box(px-1,py-1,2,2,'#ffbc6d');
  }
  const k=r<18?5:7;
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5-Math.PI/2;
    const px=x+Math.cos(a)*k,py=y+Math.sin(a)*k;
    oval(px,py,k-3,k-3,hot?'#fff':'#ffc571');
    line(px,py,x,y,'#ffed9f',2);
  }
  oval(x,y,3,3,'#70212a');box(x-1,y-1,3,3,'#fff2b6');
  return c.canvas;
}
export function backdrop(s){
  const c=layer(W,H),{box,line,oval}=pen(c);
  const rand=rng(s.seed^0xebab),n=m=>Math.floor(rand()*m);
  box(0,0,W,H,'#121b2c');
  // Inlaid walnut surround
  for(let x=0;x<W;x+=7)box(x,0,6,H,['#4b2d30','#623b31','#593633'][n(3)]);
  for(let y=0;y<H;y+=37)box(0,y,W,2,'#2f2230');
  for(const x of [3,410]){
    box(x,5,2,H-11,'#b67540');
    for(let y=10;y<H;y+=44)box(x-1,y,4,3,'#edb65f');
  }
  // Deep green garden field, carved wave pattern and bank stones.
  const felt=c.createLinearGradient(0,16,0,H);
  for(const [k,col] of [[0,'#163a39'],[.4,'#175449'],[.75,'#12433e'],[1,'#132b30']])felt.addColorStop(k,col);
  c.save(); c.beginPath();
  c.moveTo(12,460);for(const edge of walls.slice(0,7))c.lineTo(edge[2],edge[3]);
  c.lineTo(378,552); c.lineTo(378,460);c.lineTo(261,516);c.lineTo(209,567);
  c.lineTo(181,567);c.lineTo(133,516);c.closePath();c.clip();
  box(0,0,W,H,felt);
  for(let row=0;row<50;row++)for(let i=0;i<17;i++){
    const x=i*26+row%2*13,y=row*12;
    for(const radius of [9,12])for(let j=-radius;j<=radius;j++){
      const h=Math.round(Math.sqrt(radius*radius-j*j)*.55);
      box(x+j,y-h,1,1,'#71b39612');
    }
  }
  for(let j=0;j<1400;j++)box(n(376),n(560),1+n(3),1,'#c2af6416');
  const stone=['#284d4b','#35544c','#354f49','#486254'];
  for(const x of [19,370])for(let y=60;y<464;y+=12){
    const r=4+n(3);oval(x,y,r,6,'#172f33');oval(x,y-1,r-1,5,stone[n(4)]);box(x-2,y-5,4,1,'#758066');
  }
  // Shrine along the top. Small alternating paper streamers frame the launch lane.
  for(const x of [151,239]){
    box(x-4,13,9,60,'#402233');box(x-3,15,6,53,'#963a2a');
    box(x-2,15,2,54,'#ec6a3b');box(x-4,67,9,7,'#282637');box(x-4,66,9,2,'#d29950');
  }
  box(132,37,127,6,'#592534');box(132,37,127,3,'#d64f2e');
  box(135,21,121,11,'#ce4a2f');box(132,18,127,8,'#242131');box(128,17,135,4,'#ffc367');
  box(186,25,18,20,'#d69445');box(188,26,14,18,'#352139');
  for(let k=0;k<3;k++)box(191,30+k*4,8,2,'#ffcc62');
  for(let x=154;x<=238;x++){
    const y=46+Math.round(Math.sin((x-154)*Math.PI/84)*8);
    box(x,y,1,2,'#db974f');
    if(x%12===0){box(x,y+2,2,4,'#ffd9a3');box(x-1,y+5,2,3,'#fde7c0');}
  }
  // Lighted lines echo the three approach lanes on the lower field.
  for(const dir of [-1,1]){
    for(const off of [0,5]){
      line(195+dir*(128+off),458,195+dir*(72+off),488,'#69956f',1);
      line(195+dir*(128+off),458,195+dir*(143+off),446,'#69956f',1);
    }
    for(const x of [50,69,88]){
      const y=430+x*.35;
      line(195+dir*(x-8),y+3,195+dir*x,y-3,'#83a166',2);
      line(195+dir*x,y-3,195+dir*(x-2),y+6,'#83a166',2);
    }
  }
  for(let i=0;i<3;i++){
    const y=409+i*12;
    line(185,y+5,195,y,'#8ca068',3);line(195,y,205,y+5,'#8ca068',3);
  }
  for(let x=383;x<402;x++)box(x,121,1,426,x%4?'#202739':'#172032');
  for(let y=160;y<500;y+=43){
    line(386,y+6,391,y,'#8a6238',2);line(391,y,397,y+6,'#8a6238',2);
  }
  c.restore();
  for(const [ax,ay,bx,by] of walls){
    for(const [off,size,col] of [[2,10,'#16172a'],[0,8,'#462430'],[0,6,'#c87135'],[-1,3,'#ffcf71'],[-2,1,'#fff4bd']]){
      line(ax,ay+off,bx,by+off,col,size);
    }
  }
  for(const [x,y] of [[76,404],[314,404],[378,120],[50,16],[350,16],[12,460],[378,460]]){
    oval(x,y,6,6,'#251e2b');oval(x,y,4,4,'#df8850');oval(x-1,y-1,2,2,'#ffe693');
  }
  for(const x of [40,350])for(const y of [488,529]){
    const top=y-15;
    box(x-7,top,15,3,'#152032');box(x-5,top+2,11,2,'#ffba65');
    oval(x,y-3,8,10,'#ac372b');oval(x,y-3,6,9,'#ed633d');oval(x,y-4,3,8,'#ffae4a');
    box(x-3,y-9,2,12,'#ffe094');
    for(let j=-1;j<=1;j++)box(x-7,y-3+j*5,15,1,'#953126');
    box(x-6,y+6,13,3,'#151b30');box(x-1,y+9,3,4,'#ed633d');
  }
  for(let i=0;i<5;i++){
    line(383,541+4*i,399,544+4*i,'#111727',4);
    line(383,541+4*i,399,544+4*i,'#a1aba7',2);
    box(385,541+4*i,5,1,'#fff3bb');
  }
  box(382,562,19,4,'#d49042');
  return c.canvas;
}
