"use strict";
// Port of PRIME R11 canvas paint; no PRIME UI or narrative dependencies.
// Call burst(r,c) from NeonSession hooks.burst, paint() on each frame.
function createNeonPainter(canvas, game, sprites=[], PCOL=['#d7d7e0','#38ad8a','#4888de','#d44974','#d8a640','#9b60d2']){
 let hitsFx=[];
function paint(){
 if(!canvas||!game)return;const ctx=canvas.getContext('2d'),s=game.view(),now=performance.now();ctx.clearRect(0,0,800,800);
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){ctx.fillStyle=(r+c)%2?'#71488732':'#05001432';ctx.fillRect(c*100+1,r*100+1,98,98)}
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const b=s.grid[r][c];if(!b)continue;
  ctx.save();ctx.translate((c+b.offsetX+.5)*100,(r+b.offsetY+.5)*100);ctx.scale(b.scaleX,b.scaleY);
  const m=o=>o&&o.r===r&&o.c===c;
  if(m(s.selected)||s.hintPair?.some(m)){ctx.strokeStyle=m(s.selected)?'#ffdf89':'rgba(255,225,144,'+(.55+.4*Math.sin(now/180))+')';ctx.lineWidth=5;ctx.strokeRect(-47,-47,94,94)}
  if(b.special){ctx.shadowColor='#ffcf62';ctx.shadowBlur=18}
  const im=sprites[b.type];if(im&&im.naturalWidth)ctx.drawImage(im,-49,-49,98,98);else{ctx.fillStyle=PCOL[b.type];ctx.fillRect(-44,-44,88,88)}
  ctx.shadowBlur=0;
  if(b.special){ctx.strokeStyle='#ffe498';ctx.lineWidth=4;
   if(b.special.startsWith('striped')){if(b.special==='striped_v')ctx.rotate(Math.PI/2);for(const y of [-33,33])ctx.strokeRect(-44,y,88,3)}
   else{ctx.beginPath();ctx.arc(0,0,43,0,7);ctx.stroke();ctx.fillStyle='#200927';ctx.fillRect(-30,13,60,31);ctx.font='bold 21px sans-serif';ctx.fillStyle='#fff1b5';ctx.textAlign='center';ctx.fillText(({wrapped:'폭탄',district_bomb:'광역',color_bomb:'색상'})[b.special],0,37)}}
  ctx.restore()}
 hitsFx=hitsFx.filter(h=>now-h.t<270);
 for(const h of hitsFx){const t=(now-h.t)/270;ctx.strokeStyle='rgba(255,220,155,'+(1-t)+')';ctx.lineWidth=5;ctx.beginPath();ctx.arc(h.c*100+50,h.r*100+50,16+t*52,0,7);ctx.stroke()}
}
 return {paint,burst(r,c){hitsFx.push({r,c,t:performance.now()})},clear(){hitsFx=[]}};
}
