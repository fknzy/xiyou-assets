/**
 * 万象归墟：独立、可复用的引力场机制参考。所有坐标使用世界格，非归一化。
 * 由宿主提供受伤结算、强制位移、单位集合、技能冷却倍率；不改游戏解析器。
 * 不以此模块冒充原游戏已经接入。宿主固定步进调用 update 与 slowdown。
 */
export const defaultRules={radius:1.5,castRange:5,slowPct:.30,tickInterval:.5,pullDistance:.2,damageMultiplier:.15,duration:5,cooldown:15,bossImmuneToPull:true};
const EPS=1e-7;
const alive=u=>u.hp>0&&!u.banished;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const within=(a,b,r)=>dist(a,b)<=r+EPS;
const finite=x=>Number.isFinite(x);
const enemy=(u,team)=>alive(u)&&u.team!==team;
export function selectDensestCenter(caster,units,rules=defaultRules,{inBounds=()=>true}={}){
 const a=units.filter(u=>enemy(u,caster.team)).sort((u,v)=>String(u.id).localeCompare(String(v.id)));
 const candidates=a.map(u=>({x:u.x,y:u.y})); const r=rules.radius;
 // Equal-radius pair intersections give the exact geometric densest coverage candidate set.
 // Also cover the boundary of the caster's cast range, and caster position itself.
 function intersections(a,b,ra,rb){
  let d=dist(a,b);if(d<=EPS||d>ra+rb+EPS||d<Math.abs(ra-rb)-EPS)return;
  let k=(ra*ra-rb*rb+d*d)/(2*d),h=Math.sqrt(Math.max(0,ra*ra-k*k)),dx=(b.x-a.x)/d,dy=(b.y-a.y)/d;
  const x=a.x+dx*k,y=a.y+dy*k;
  candidates.push({x:x-dy*h,y:y+dx*h},{x:x+dy*h,y:y-dx*h});
 }
 for(let i=0;i<a.length;i++){intersections(caster,a[i],rules.castRange,r);for(let j=i+1;j<a.length;j++)intersections(a[i],a[j],r,r);}
 candidates.push({x:caster.x,y:caster.y});
 let best=null;
 for(const p of candidates){if(!inBounds(p)||!within(p,caster,rules.castRange))continue;
  let covered=a.filter(u=>within(u,p,r));if(!covered.length)continue;
  let compact=covered.reduce((s,u)=>s+dist(u,p)**2,0),score=[-covered.length,compact,dist(caster,p),p.x,p.y];
  if(!best||score.some((v,i)=>v<best.score[i]-EPS&&score.slice(0,i).every((x,j)=>Math.abs(x-best.score[j])<=EPS))) best={p,score};
 }
 return best?.p??null;
}
export function createSingularity(rules=defaultRules){
 const cfg={...defaultRules,...rules};
 if(![cfg.radius,cfg.castRange,cfg.tickInterval,cfg.duration,cfg.cooldown].every(v=>finite(v)&&v>0)||!finite(cfg.pullDistance)||cfg.pullDistance<0||!finite(cfg.damageMultiplier)||cfg.damageMultiplier<0||cfg.slowPct<0||cfg.slowPct>1)throw Error('Invalid rules');
 const s={field:null,readyAt:0,rules:cfg,lastTime:-Infinity};
 function assertTime(t){if(!finite(t)||t+EPS<s.lastTime)throw Error('Clock must be monotonic');s.lastTime=t}
 function cast(now,caster,units,host={}){
  assertTime(now);if(s.field||now+EPS<s.readyAt||!alive(caster))return null;
  const center=selectDensestCenter(caster,units,cfg,host);if(!center)return null;
  const f={center,team:caster.team,casterId:caster.id,attack:caster.attack,startedAt:now,endsAt:now+cfg.duration,nextTick:now+cfg.tickInterval,ticks:0};s.field=f;
  host.onOpen?.(f);return f;
 }
 function slowdown(unit,now){const f=s.field;return f&&now+EPS>=f.startedAt&&now<f.endsAt-EPS&&enemy(unit,f.team)&&within(unit,f.center,cfg.radius)?1-cfg.slowPct:1}
 function update(now,units,host={}){
  assertTime(now);const f=s.field;if(!f)return;
  const move=host.moveForced??((u,point)=>{u.x=point.x;u.y=point.y});
  const damage=host.damage??((u,amount)=>{u.hp=Math.max(0,u.hp-amount)});
  while(f.nextTick<=Math.min(now,f.endsAt)+EPS){
   const tick=f.nextTick;f.ticks++;f.nextTick=f.startedAt+(f.ticks+1)*cfg.tickInterval;
   const occupants=units.filter(u=>enemy(u,f.team)&&within(u,f.center,cfg.radius));
   host.onPulse?.(f,tick,occupants);
   for(const u of occupants){
    const old={x:u.x,y:u.y};const distance=dist(u,f.center);let destination=old;
    if(distance>EPS&&!(cfg.bossImmuneToPull&&(u.boss||u.kind==='妖王'))){
     const length=Math.min(cfg.pullDistance,distance);destination={x:u.x+(f.center.x-u.x)*length/distance,y:u.y+(f.center.y-u.y)*length/distance};move(u,destination,f,tick);
    }
    damage(u,f.attack*cfg.damageMultiplier,f,tick);
    host.onHit?.(u,f,tick,old,{x:u.x,y:u.y});
   }
  }
  if(now>=f.endsAt-EPS){
   // multiplier is host-derived, 0.8 = 20% cooldown reduction. Start cooldown only after the final tick.
   let multiplier=host.cooldownMultiplier?.(f.casterId,f.endsAt)??1;
   if(!finite(multiplier)||multiplier<0)throw Error('Invalid cooldown multiplier');
   s.readyAt=f.endsAt+cfg.cooldown*multiplier;s.field=null;host.onClose?.(f,f.endsAt,s.readyAt);
  }
 }
 return {state:s,cast,update,slowdown};
}

