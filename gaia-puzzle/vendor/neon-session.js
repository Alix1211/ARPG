"use strict";
// Exact function extracted from GEMINI_PRIME 60de43d15541d98643694066a15d9ea168defde3 PRIME_R11.html
function NeonSession(config, hooks={}, restore=null){

const ROWS=8,COLS=8,ready=true,colors=()=>6,perk=()=>false,risk=()=>false,adv=()=>false,relax=()=>false;
const pick=a=>a[Math.floor(Math.random()*a.length)],rand=n=>Math.floor(Math.random()*n);
let phase,phaseTimer=0,grid,floorPaint,movesLeft,goalDone,goalTotal,conveyorRows,
 selected=null,pointerStart=null,armedBooster=null,swapAnim=null,comboChain=0,idleHintTimer=0,
 hintPair=null,belt=false,hitstopTimer=0,paused=false;
const stageNum=config.stage||1, toast=t=>hooks.notice?.(t),fx=(name,c)=>hooks.effect?.(name,c);
const buzz=()=>{},refreshHud=()=>{},syncTools=()=>{},persist=()=>hooks.stable?.(),burstFx=(r,c)=>hooks.burst?.(r,c);
const canAct=()=>!paused&&phase==='IDLE'&&!drag&&!freeWait&&!closing;
const skillNames=['매혹','정지','복제','정화','연금','폭주'],skillDesc=['중심 블록 선택','3수 정지','특수 블록 선택','정화','연금','폭주'];
  const FSM = {
    IDLE: "IDLE",
    SWAPPING: "SWAPPING",
    RESOLVING: "RESOLVING",
    GRAVITY: "GRAVITY",
    CONVEYOR: "CONVEYOR",
    END: "END"
  };
function stagePlan(n,d){
 const calm=n%5===0;
 const moves=Math.round((n<=10?25:n<=25?29:31)+(calm?3:0)-5*(d-1));
 let ice=0,cage=0,paint=0,belt=[],quota=0,target=-1;
 if(n<=10){
   quota=[0,18,24,30,9,8,11,12,13,14,10][n];
   if(n>=4)target=(n-4)%4;
 }else if(n<=15)paint=[3,4,5,6,4][n-11];
 else if(n<=20)ice=[3,4,5,6,4][n-16];
 else if(n<=25)cage=[2,3,4,5,3][n-21];
 else if(calm){quota=36+Math.min(30,Math.floor(n/10)*3)}
 else{
   const step=(n-1)%4, extra=Math.min(4,Math.floor((n-26)/10));
   if(step===0||step===2)paint=4+extra;
   if(step!==2)ice=3+extra;
   if(step!==0&&step!==3)cage=2+extra;
   if(step===3)paint=3+extra;
   if(n>=31&&(n===31||step===3||step===0))belt=[3];
   if(n>=41&&step===2)ice=3+extra;
   if(n>=51&&step===3){cage=3;belt.push(4)}
 }
 const scale=v=>v?Math.max(1,Math.round(v*d)):0;
 return {moves,quota:scale(quota),target,paint:scale(paint),ice:scale(ice),cage:scale(cage),belt,double:n>=41&&!calm&&(n%4===2||d>=1.4)};
}
function fresh(){return {charge:Array(6).fill(0),fever:0,time:0,turn:0,dir:0,stop:0,alchemy:0,rage:0,used:false,extra:0,best:0,free:1,mask:Array(64).fill(0),hp:0,attack:3,immune:-1,fog:[],seal:0,treasure:null,last:false,duplicate:false,played:false,bank:0}}
let run=fresh(),aim='',source=null,drag=null,feverSwap=false,freeWait=false,choice=null,closing=false;
const positions=()=>grid.flatMap((row,r)=>row.map((b,c)=>({r,c,b}))).filter(x=>x.b);
function putCopy(sp,except){
 let p=pick(positions().filter(x=>!x.b.special&&!x.b.ice&&!x.b.cage&&x.b!==except));
 if(p)Object.assign(p.b,{special:sp,xp:0,flash:1})
}
function onHits(set){
 const near=new Set(),cnt=[0,0,0,0,0,0];
 for(let k of set){
  const [r,c]=k.split(',').map(Number),b=grid[r][c];if(!b)continue;
  run.mask[r*8+c]=1;if(!b.ice&&!b.cage)cnt[b.type]++;
  if(!b.ice&&!b.cage){
   if(!run.magic&&colors()<6){for(let k=colors();k<6;k++)if(b.type===k%colors())run.charge[k]=Math.min(8,run.charge[k]+1)}if(!run.magic)run.charge[b.type]=Math.min(8,run.charge[b.type]+(perk(1)?1.5:1));
   if(run.alchemy>0)run.extra+=2;
   if(run.time>0)run.extra++;
   if(run.hp>0&&b.type!==run.immune)run.hp=Math.max(0,run.hp-1);
  }
  for(const [y,x] of [[r,c-1],[r,c+1],[r-1,c],[r+1,c]])if(grid[y]?.[x]?.special)near.add(grid[y][x]);
 }
 for(let b of near){b.xp=Math.min(4,(b.xp||0)+1);b.flash=.8}
 if(!run.time)run.fever=Math.min(100,run.fever+set.size+Math.max(0,comboChain-1)*2);
 run.best=Math.max(run.best,comboChain-1);
 hooks.hit?.(cnt,{chain:comboChain});buzz(set.size>7?45:12)
}
function evolve(r,c,b,sp,q){
 const level=Math.floor((b.xp||0)/2);b.xp=0;
 if(!run.time)run.fever=Math.min(100,run.fever+7);
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const dx=Math.abs(c-x),dy=Math.abs(r-y),radius=level+Number(perk(2));
  if(sp==='striped_h'&&dy<=level||sp==='striped_v'&&dx<=level||
     sp==='wrapped'&&Math.max(dx,dy)<=1+radius||
     sp==='district_bomb'&&(dx===0||dy===0||level>=1&&dx===dy||level===2&&Math.min(dx,dy)<=1||Math.max(dx,dy)<=2+radius)||
     sp==='color_bomb'&&(level===2||level===1&&grid[y][x]?.type===(b.type+1)%colors()))q.add(y+','+x)
 }
}
function gravity(){
 const axis=run.dir%2?'offsetX':'offsetY',sign=[1,-1,-1,1][run.dir];
 for(let a=0;a<8;a++){
  let xy=i=>run.dir%2?[a,i]:[i,a],line=[];
  for(let i=0;i<8;i++){let [r,c]=xy(i);if(grid[r][c])line.push([grid[r][c],i])}
  let missing=8-line.length;
  for(let i=0;i<8;i++){
   let [r,c]=xy(i),p=line[i-(sign===1?missing:0)],b=p?p[0]:makeBlock(rand(colors()));
   b.offsetY=b.offsetX=b.velY=0;b[axis]=p?p[1]-i:-sign*(missing+.6);grid[r][c]=b;
  }
 }
}
function fall(dt){
 let moving=false;
 for(let row of grid)for(let b of row){
   let axis=b.offsetX?'offsetX':'offsetY';
   if(!b[axis])continue;
   let v=b.velY+=46*dt;moving=true;
   b[axis]=Math.sign(b[axis])*Math.max(0,Math.abs(b[axis])-v*dt);
   if(!b[axis]){b.velY=0;b.scaleX=1.16;b.scaleY=.85}
 }
 if(!moving)phase=FSM.RESOLVING
}
function takeTurn(free=false){
 if(!free&&!relax()&&!run.stop)movesLeft=Math.max(0,movesLeft-1);
 run.played=true;run.turn++;belt=true;run.step=true;refreshHud()
}
function finishTurn(){
 run.step=false;
 for(let key of ['rage','alchemy','stop','seal'])if(run[key])run[key]--;
 run.fog=[];
}
function settleTurn(){run.magic=false;
 updateGoalProgress();refreshHud();
 if(goalDone>=goalTotal&&!run.hp){victory();return}
 if(belt&&conveyorRows.length){belt=false;phase=FSM.CONVEYOR;phaseTimer=.16;return}
 belt=false;if(run.step)finishTurn();
 if(!relax()&&movesLeft<=0&&!run.time){
   if(perk(4)&&!run.revived){run.revived=true;movesLeft=5;toast('불사조 · 5회 회복')}
   else if(!run.last&&!config.custom){run.last=true;phase=FSM.IDLE;persist();lastChance();return}
   else {lose();return}
 }
 if(!findFirstMove())shuffleBoard(true);
 phase=FSM.IDLE;refreshHud();persist()
}
function arm(s,msg){
 aim=aim===s?'':s;armedBooster=null;selected=pointerStart=source=null;
 if(aim)toast(msg);refreshHud()
}
function skill(i){
 if(!canAct())return;
 if(run.charge[i]<8)return toast(skillDesc[i]+' · '+Math.floor(run.charge[i])+'/8');
 if(i===0||i===2)return arm('s'+i,skillDesc[i]);
 use(i)
}
function use(i,r,c){
 if(i===2){
   let b=grid[r][c];
   if(!source){if(!b.special)return toast('특수 보석을 고르세요');source=b;selected={r,c};return toast('복사할 일반 보석을 고르세요')}
   if(b.special||b.ice||b.cage)return toast('일반 보석을 선택하세요');
   b.special=source.special;b.xp=source.xp||0;b.flash=1;
 }
 if(i===0){let t=grid[r][c].type;for(let o of positions())if(Math.abs(o.r-r)<=1&&Math.abs(o.c-c)<=1)o.b.type=t}
 if(i===3){for(let {b} of positions()){b.cage=false;b.ice=Math.max(0,b.ice-1)}fx('ice')}
 if(i===1)run.stop+=3;
 if(i===4)run.alchemy+=3;
 if(i===5)run.rage++;
 if(perk(9)&&!run.duplicate)run.duplicate=true;else run.charge[i]=0;
 run.magic=true;fx('color_bomb');aim='';source=selected=hintPair=null;comboChain=1;phase=FSM.RESOLVING;refreshHud()
}
function target(r,c){
 if(aim==='s0'||aim==='s2'){use(+aim[1],r,c);return true}
 if(aim==='free'||aim==='last'){
   if(grid[r][c].cage)return true;
   drag={r,c,t:5,last:aim==='last'};freeWait=false;selected={r,c};pointerStart=null;hintPair=null;return true
 }
 return false
}
function moveDrag(h){
 while(drag.r!==h.r||drag.c!==h.c){
   let {r,c}=drag,dy=h.r-r,dx=h.c-c,vert=Math.abs(dy)>Math.abs(dx);
   let y=r+(vert?Math.sign(dy):0),x=c+(vert?0:Math.sign(dx));
   if(grid[y][x].cage)break;
   swapRefs(r,c,y,x);drag.r=y;drag.c=x;selected={r:y,c:x};fx('swap')
 }
}
function releaseDrag(){
 if(!drag)return;
 if(!drag.last)run.free--;drag=selected=null;aim='';comboChain=1;takeTurn(true);phase=FSM.RESOLVING
}
function tick(dt){
 if(drag){drag.t-=dt;if(drag.t<=0)releaseDrag();syncTools()}
 if(run.time>0){run.time=Math.max(0,run.time-dt);if(!run.time){if(phase===FSM.IDLE&&!drag)phase=FSM.RESOLVING}syncTools()}
}
  function makeBlock(type, animY = 0) {
    return {
      type,
      special: null,
      ice: 0,
      cage: false,
      offsetX: 0,
      offsetY: animY,
      velY: 0,
      scaleX: 1,
      scaleY: 1,
      flash: 0.2
    };
  }

function startStage(){const d=1;
    const plan=config.custom?{moves:config.moves,ice:0,cage:0,paint:0,belt:[],quota:0,target:-1,double:false}:stagePlan(stageNum,d);
    movesLeft=Math.max(8,Math.round(plan.moves*(risk(2)?.7:1))-(perk(6)?5:0));
    const iceCnt=plan.ice,cageCnt=plan.cage+(risk(0)?8:0),paintCnt=plan.paint;
    run.quota=plan.quota;run.target=plan.target;run.collected=0;
    conveyorRows=plan.belt;

    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    floorPaint = Array.from({ length: ROWS }, () => Array(COLS).fill(0));

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        let ban = new Set();
        if (c >= 2 && grid[r][c-1].type === grid[r][c-2].type) ban.add(grid[r][c-1].type);
        if (r >= 2 && grid[r-1][c].type === grid[r-2][c].type) ban.add(grid[r-1][c].type);
        const choices = [0,1,2,3,4,5].slice(0,colors()).filter(t => !ban.has(t));
        const b = makeBlock(choices[Math.floor(Math.random() * choices.length)], -(ROWS - r) * 0.45);
        b.scaleX = 0.88; b.scaleY = 1.12;
        grid[r][c] = b;
      }
    }

    let pDone = 0;
    while (pDone < paintCnt) {
      const r = Math.floor(Math.random() * ROWS), c = Math.floor(Math.random() * COLS);
      if (!floorPaint[r][c]) { floorPaint[r][c] = 1; pDone++; }
    }
    let iDone = 0;
    while (iDone < iceCnt) {
      const r = Math.floor(Math.random() * ROWS), c = Math.floor(Math.random() * COLS);
      if (!grid[r][c].ice) { grid[r][c].ice = risk(1)||plan.double ? 2 : 1; iDone++; }
    }
    let cDone = 0;
    while (cDone < cageCnt) {
      const r = Math.floor(Math.random() * ROWS), c = Math.floor(Math.random() * COLS);
      if (!grid[r][c].cage && !grid[r][c].ice) { grid[r][c].cage = true; cDone++; }
    }

    goalTotal=run.quota+paintCnt+iceCnt*(risk(1)||plan.double?2:1)+cageCnt;if(config.custom)goalTotal=1000;
    goalDone = 0;
    if (!findFirstMove()) shuffleBoard(false);
    phase = FSM.GRAVITY;
    refreshHud();
  }

  function updateGoalProgress() {
    if(config.custom){goalDone=Math.min(1000,Math.round((hooks.progress?.()||0)*1000));return}
    let rem = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (floorPaint[r][c] > 0) rem++;
        if (grid[r][c]) {
        rem+=grid[r][c].ice;
          if (grid[r][c].cage) rem++;
        }
      }
    }
    goalDone = Math.max(0,goalTotal-rem-(run.quota?run.quota-run.collected:0));
  }

  function findMatches() {
    const lines = [];
    for (let r = 0; r < ROWS; r++) {
      let run = 1;
      for (let c = 1; c <= COLS; c++) {
        if (c < COLS && grid[r][c] && grid[r][c-1] && grid[r][c].type === grid[r][c-1].type) run++;
        else {
          if (run >= 3) {
            const pts = [];
            for (let k = c - run; k < c; k++) pts.push({ r, c: k });
            lines.push({ dir: "h", type: grid[r][c-1].type, pts });
          }
          run = 1;
        }
      }
    }
    for (let c = 0; c < COLS; c++) {
      let run = 1;
      for (let r = 1; r <= ROWS; r++) {
        if (r < ROWS && grid[r][c] && grid[r-1][c] && grid[r][c].type === grid[r-1][c].type) run++;
        else {
          if (run >= 3) {
            const pts = [];
            for (let k = r - run; k < r; k++) pts.push({ r: k, c });
            lines.push({ dir: "v", type: grid[r-1][c].type, pts });
          }
          run = 1;
        }
      }
    }
    if (!lines.length) return null;

    const marked = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const spawns = [];

    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[i].dir === lines[j].dir) continue;
        for (const a of lines[i].pts) {
          for (const b of lines[j].pts) {
            if (a.r === b.r && a.c === b.c) spawns.push({ r: a.r, c: a.c, type: lines[i].type, special: "wrapped" });
          }
        }
      }
    }

    for (const ln of lines) {
      for (const pt of ln.pts) marked[pt.r][pt.c] = true;
      const mid = ln.pts[Math.floor(ln.pts.length / 2)];
      if (!spawns.some(s => s.r === mid.r && s.c === mid.c)) {
        if(ln.pts.length>=6) spawns.push({...mid,type:ln.type,special:"district_bomb"}); else if (ln.pts.length === 5) spawns.push({ r: mid.r, c: mid.c, type: ln.type, special: "color_bomb" });
        else if (ln.pts.length === 4) spawns.push({ r: mid.r, c: mid.c, type: ln.type, special: ln.dir === "h" ? "striped_v" : "striped_h" });
      }
    }

 // Reserve one survivor per connected group. Fully matched squares must collapse.

if(spawns.length>1){
 const claimed=new Set(),strength={district_bomb:4,color_bomb:3,wrapped:2,striped_h:1,striped_v:1};
 spawns.sort((a,b)=>strength[b.special]-strength[a.special]);
 for(let i=0;i<spawns.length;i++){
  const {r,c,type}=spawns[i];
  if(claimed.has(8*r+c)){spawns.splice(i--,1);continue}
  const todo=[[r,c]];
  while(todo.length){
   const [y,x]=todo.pop(),id=8*y+x;
   if(claimed.has(id)||!marked[y]?.[x]||grid[y][x].type!==type)continue;
   claimed.add(id);todo.push([y+1,x],[y-1,x],[y,x+1],[y,x-1]);
  }
 }
}
if(run.time>0&&phase===FSM.RESOLVING&&comboChain===1)for(let l of lines)if(l.pts.length===3&&!spawns.some(s=>s.r===l.pts[1].r&&s.c===l.pts[1].c))spawns.push({...l.pts[1],type:l.type,special:l.dir==="h"?"striped_h":"striped_v"});
    return { marked, spawns };
  }

  function findFirstMove() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!grid[r][c] || grid[r][c].cage) continue;
        if (c + 1 < COLS && grid[r][c+1] && !grid[r][c+1].cage) {
          if (!run.seal && ((grid[r][c].special && grid[r][c+1].special) || grid[r][c].special === "color_bomb" || grid[r][c+1].special === "color_bomb")) return [{r,c},{r,c:c+1}];
          swapRefs(r, c, r, c+1);
          const ok = !!findMatches();
          swapRefs(r, c, r, c+1);
          if (ok) return [{r,c},{r,c:c+1}];
        }
        if (r + 1 < ROWS && grid[r+1][c] && !grid[r+1][c].cage) {
          if (!run.seal && ((grid[r][c].special && grid[r+1][c].special) || grid[r][c].special === "color_bomb" || grid[r+1][c].special === "color_bomb")) return [{r,c},{r:r+1,c}];
          swapRefs(r, c, r+1, c);
          const ok = !!findMatches();
          swapRefs(r, c, r+1, c);
          if (ok) return [{r,c},{r:r+1,c}];
        }
      }
    }
    return null;
  }

  function swapRefs(r1, c1, r2, c2) {
    const t = grid[r1][c1];
    grid[r1][c1] = grid[r2][c2];
    grid[r2][c2] = t;
  }

  function expandSpecial(r, c, queue) {
    const obj = grid[r][c];
    if (!obj || !obj.special) return;
if(run.seal&&!obj.boost)return;obj.boost=false;
    const sp = obj.special;fx(sp,c);
evolve(r,c,obj,sp,queue);
    obj.special = null;
    hitstopTimer = Math.max(hitstopTimer, 0.035);

    if (sp === "striped_h") {
      for (let cc = 0; cc < COLS; cc++) queue.add(`${r},${cc}`);
    } else if (sp === "striped_v") {
      for (let rr = 0; rr < ROWS; rr++) queue.add(`${rr},${c}`);
    } else if (sp === "wrapped") {
      for (let rr = Math.max(0, r - 1); rr <= Math.min(ROWS - 1, r + 1); rr++) {
        for (let cc = Math.max(0, c - 1); cc <= Math.min(COLS - 1, c + 1); cc++) queue.add(`${rr},${cc}`);
      }
    } else if (sp === "district_bomb") {
      for (let cc = 0; cc < COLS; cc++) queue.add(`${r},${cc}`);
      for (let rr = 0; rr < ROWS; rr++) queue.add(`${rr},${c}`);
      for (let rr = Math.max(0, r - 2); rr <= Math.min(ROWS - 1, r + 2); rr++) {
        for (let cc = Math.max(0, c - 2); cc <= Math.min(COLS - 1, c + 2); cc++) queue.add(`${rr},${cc}`);
      }
    } else if (sp === "color_bomb") {
      const tType = obj.type;
      for (let rr = 0; rr < ROWS; rr++) {
        for (let cc = 0; cc < COLS; cc++) {
          if (grid[rr][cc] && grid[rr][cc].type === tType) {
            queue.add(`${rr},${cc}`);
          }
        }
      }
    }
  }

  function triggerComboSpecials(r1, c1, r2, c2) {
    const a = grid[r1][c1], b = grid[r2][c2];
    if (!a || !b || !a.special || !b.special) return false;
    const set = new Set([`${r1},${c1}`, `${r2},${c2}`]);
    const types = [a.special, b.special];

    if (types.includes("color_bomb")) {
      const other = a.special === "color_bomb" ? b : a;
      const targetType = other.type;
      const spreadSpecial = other.special !== "color_bomb" ? other.special : "district_bomb";
      a.special = null; b.special = null;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (grid[r][c] && (grid[r][c].type === targetType || types.every(t=>t==="color_bomb"))) {
            grid[r][c].special = spreadSpecial;
            set.add(`${r},${c}`);
          }
        }
      }
    } else if (types.includes("wrapped") && (types.includes("striped_h") || types.includes("striped_v"))) {
      a.special = null; b.special = null;
      for (let dr = -1; dr <= 1; dr++) {
        const rr = r2 + dr;
        if (rr >= 0 && rr < ROWS) for (let cc = 0; cc < COLS; cc++) set.add(`${rr},${cc}`);
      }
      for (let dc = -1; dc <= 1; dc++) {
        const cc = c2 + dc;
        if (cc >= 0 && cc < COLS) for (let rr = 0; rr < ROWS; rr++) set.add(`${rr},${cc}`);
      }
    } else {
      expandSpecial(r1, c1, set);
      expandSpecial(r2, c2, set);
    }













    destroyCells(set);
    return true;
  }

  function destroyCells(set) {
    const open=new Set();
    for(const k of set){
      const [r,c]=k.split(',').map(Number);
      expandSpecial(r,c,set);
      for(const [y,x] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]])if(grid[y]?.[x]?.cage)open.add(grid[y][x]);
    }
onHits(set);
    for(const k of set){
      const [r, c] = k.split(",").map(Number);
      const cell = grid[r][c];
      if (!cell) continue;
      burstFx(r, c, null, set.size >= 8);

      if (cell.cage) {
        fx("cage",c);cell.cage = false;
        cell.scaleX = 1.25; cell.scaleY = 0.8; cell.flash = 0.8;
      } else if (cell.ice > 0) {
        fx("ice",c);cell.ice -= 1;
        cell.scaleX = 1.25; cell.scaleY = 0.8; cell.flash = 0.8;
      } else {
        if(run.quota&&(run.target===-1||run.target===cell.type))run.collected=Math.min(run.quota,run.collected+1);floorPaint[r][c]=0;grid[r][c]=null;
      }
    }
    if(open.size)fx("cage");for(const b of open){b.cage=false;b.flash=1} updateGoalProgress();refreshHud();
  }

function prepareGravity(){gravity()}
  function shuffleBoard(withFx = true) {if(withFx)fx("shuffle");
    const pool = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] && !grid[r][c].cage) pool.push(grid[r][c].type);
      }
    }
    selected=hintPair=pointerStart=null;idleHintTimer=0;for(let attempt=0;attempt<120;attempt++){
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let idx = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] && !grid[r][c].cage) {
          grid[r][c].type = pool[idx++];
          grid[r][c].scaleX = 1.22; grid[r][c].scaleY = 0.82; grid[r][c].flash = 0.5;

        }
      }
    }
    if(!findMatches()&&findFirstMove())break;
    if(attempt===119){
      for(let r=0;r<8;r++)for(let c=0;c<8;c++)grid[r][c].type=(r+c)%colors();
      for(let r=0;r<7;r++)for(let c=0;c<6;c++)if(!grid[r][c+1].cage&&!grid[r+1][c+1].cage){
        let v=(r+c)%colors();grid[r][c+2].type=grid[r+1][c+1].type=v;
        if(!findMatches()&&findFirstMove())return;
        grid[r][c+2].type=grid[r+1][c+1].type=(v+2)%colors();
      }
    }
    }
    if(withFx)toast("새 배치 완료");
  }

  function beginSwap(r1, c1, r2, c2) {
    if (!ready || phase !== FSM.IDLE || movesLeft <= 0) return;
    if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    if (grid[r1][c1]?.cage || grid[r2][c2]?.cage) {
      toast("창살 블럭은 이동할 수 없습니다");
      return;
    }
    selected = null;
    hintPair = null;
    idleHintTimer = 0;
    comboChain = 0;
    fx("swap");
feverSwap=run.time>0;
    swapAnim = { r1, c1, r2, c2, t: 0, dur: 0.14, revert: false };
    phase = FSM.SWAPPING;
  }

  function updateSimulation(dt) {
    if (hitstopTimer > 0) {
      hitstopTimer -= dt;
      return;
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const b = grid[r][c];
        if (!b) continue;
        b.scaleX += (1 - b.scaleX) * Math.min(1, dt * 16);
        b.scaleY += (1 - b.scaleY) * Math.min(1, dt * 16);
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 2.8);
      }
    }

    if (phase === FSM.IDLE) {
if(drag||freeWait)return;
      idleHintTimer += dt;
      if (idleHintTimer >= 3.2 && !hintPair) hintPair = findFirstMove();
      return;
    }

    if (phase === FSM.SWAPPING && swapAnim) {
      swapAnim.t += dt;
      const p = Math.min(1, swapAnim.t / swapAnim.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const { r1, c1, r2, c2, revert } = swapAnim;
      const dr = r2 - r1, dc = c2 - c1;
      const a = grid[r1][c1], b = grid[r2][c2];
      if (a) { a.offsetX = dc * ease; a.offsetY = dr * ease; }
      if (b) { b.offsetX = -dc * ease; b.offsetY = -dr * ease; }

      if (p >= 1) {
        if (a) { a.offsetX = 0; a.offsetY = 0; }
        if (b) { b.offsetX = 0; b.offsetY = 0; }
        swapRefs(r1, c1, r2, c2);

        if (revert) {
          swapAnim = null;
          phase = FSM.IDLE;
          return;
        }

        const na = grid[r1][c1], nb = grid[r2][c2];
        const dualSpecial = !run.seal&& na?.special && nb?.special;
const singleColorBomb=!run.seal&&(na?.special==="color_bomb"||nb?.special==="color_bomb");
        const matchRes = findMatches();

        if (!feverSwap && !dualSpecial && !singleColorBomb && !matchRes) {
          fx("back");
          swapAnim = { r1, c1, r2, c2, t: 0, dur: 0.13, revert: true };
          return;
        }

takeTurn(feverSwap);feverSwap=false;
        swapAnim = null;
        comboChain = 1;

        if (dualSpecial) {
          fx("color_bomb");
          triggerComboSpecials(r1, c1, r2, c2);
          prepareGravity();
          phase = FSM.GRAVITY;
          return;
        }

        if (singleColorBomb) {
          fx("color_bomb");
          const q = new Set();
          if (na?.special === "color_bomb") { na.type = nb ? nb.type : 0; expandSpecial(r1, c1, q); q.add(`${r1},${c1}`); }
          if (nb?.special === "color_bomb") { nb.type = na ? na.type : 0; expandSpecial(r2, c2, q); q.add(`${r2},${c2}`); }
          destroyCells(q);
          prepareGravity();
          phase = FSM.GRAVITY;
          return;
        }

        phase = FSM.RESOLVING;
        phaseTimer = 0;
      }
      return;
    }

    if (phase === FSM.RESOLVING) {
      const res = findMatches();
if(!res){settleTurn();return}
      fx("match");
      comboChain++;

      const set = new Set();
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (res.marked[r][c]) set.add(`${r},${c}`);
        }
      }
      destroyCells(set);
if(perk(8)&&res.spawns.some(s=>["district_bomb","color_bomb"].includes(s.special)))movesLeft++;
if(perk(3)&&comboChain>1&&(comboChain-1)%4===0)putCopy("wrapped");

      for (const sp of res.spawns) {
if(perk(7)&&sp.special.startsWith("striped")&&Math.random()<.25)sp.special="color_bomb";
        if (!grid[sp.r][sp.c]) {
          const nb = makeBlock(sp.type, 0);
          nb.special = sp.special;
          nb.scaleX = 1.38; nb.scaleY = 1.38; nb.flash = 0.95;
          grid[sp.r][sp.c] = nb;
        } else {
          grid[sp.r][sp.c].special = sp.special;
          grid[sp.r][sp.c].scaleX = 1.38; grid[sp.r][sp.c].scaleY = 1.38; grid[sp.r][sp.c].flash = 0.95;
        }
grid[sp.r][sp.c].xp=0;if(run.rage||perk(0)&&Math.random()<.25)putCopy(sp.special,grid[sp.r][sp.c]);
      }

      prepareGravity();
      phase = FSM.GRAVITY;
      return;
    }

if(phase===FSM.GRAVITY){fall(dt);return}
    if (phase === FSM.CONVEYOR) {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        for (const r of conveyorRows) {
          const last = grid[r][COLS - 1];
          for (let c = COLS - 1; c > 0; c--) grid[r][c] = grid[r][c - 1];
          grid[r][0] = last;
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c]) { grid[r][c].flash = 0.45; grid[r][c].scaleX = 1.1; }
          }
        }
        phase = FSM.RESOLVING;
      }
      return;
    }

  }
  function fireBoosterAt(r, c) {
    if (!grid[r][c]) return;
    const isDistrict = armedBooster === "district";
run.used=true;grid[r][c].boost=true;grid[r][c].xp=0;
    hintPair=selected=pointerStart=null;idleHintTimer=comboChain=0;
    grid[r][c].special = isDistrict ? "district_bomb" : "wrapped";
    const q = new Set([`${r},${c}`]);
    expandSpecial(r, c, q);
    destroyCells(q);
    armedBooster = null;
    
    prepareGravity();
    phase = FSM.GRAVITY;
    refreshHud();
  }
function lastChance(){freeWait=true;aim='last';toast('마지막 기회 · 블록 하나를 5초간 자유 이동');persist()}
function end(pass){
 if(closing)return;
 closing=true;phase=FSM.END;
 hooks.result?.({...config,pass,done:goalDone,total:goalTotal,left:movesLeft,turns:run.turn,chain:run.best,extra:run.extra})
}
function victory(){end(true)}
function lose(){end(false)}
function view(){return {config,grid,floorPaint,phase,phaseTimer,run,goalDone,goalTotal,movesLeft,conveyorRows,comboChain,swapAnim,belt,feverSwap,freeWait,aim,drag,armedBooster,selected,hintPair,closing,hitstopTimer,sourcePos:source?grid.flat().indexOf(source):-1}}
function snapshot(){return JSON.parse(JSON.stringify(view()))}
if(restore){
 ({grid,floorPaint,phase,phaseTimer,run,goalDone,goalTotal,movesLeft,conveyorRows,comboChain,swapAnim,belt,feverSwap,freeWait,aim,drag,armedBooster,selected,hintPair,closing,hitstopTimer}=restore);
 source=grid.flat()[restore.sourcePos]||null;
 if(drag){aim=drag.last?'last':'free';freeWait=drag.last;drag=null}
}else startStage()
function command(k){
 if(!canAct())return;
 if(k==='gravity'){run.dir=(run.dir+1)%4;persist()}
 else if(k==='fever'){if(run.fever<100||run.time)return toast('피버 100% 충전 필요');run.fever=0;run.time=10;aim='';armedBooster=null}
 else if(k==='free'){if(run.free)arm('free','블록을 잡고 5초간 자유 이동')}
 else if(k==='shuffle'){if(hooks.spend?.(100)){shuffleBoard();persist()}}
 else if(k==='district'||k==='bomb'){aim='';armedBooster=armedBooster===k?null:k;toast(armedBooster?'사용할 블록을 선택하세요':'취소')}
 else if(k==='hint')hintPair=findFirstMove();
 else if(+k>=0&&+k<6)skill(+k)
}
function press(r,c){
 if(paused||closing||phase!==FSM.IDLE||drag||!grid[r]?.[c])return;
 if(target(r,c))return;
 if(armedBooster){if(hooks.spend?.(armedBooster==='district'?250:150))fireBoosterAt(r,c);return}
 if(selected&&Math.abs(selected.r-r)+Math.abs(selected.c-c)===1)beginSwap(selected.r,selected.c,r,c);
 else selected={r,c}
}
return {view,snapshot,command,press,select(r,c){if(canAct()&&grid[r]?.[c])selected={r,c}},swap(r1,c1,r2,c2){if(canAct())beginSwap(r1,c1,r2,c2)},move(r,c){if(paused||!grid[r]?.[c])return;if(drag)moveDrag({r,c});else if(canAct()&&selected)beginSwap(selected.r,selected.c,r,c)},
 release(){if(!paused)releaseDrag()},step(dt){if(!paused&&!closing){tick(dt);updateSimulation(dt)}},
 pause(){paused=true},resume(){paused=false},cancel(){phase=FSM.END;closing=true},hint:findFirstMove}
}
