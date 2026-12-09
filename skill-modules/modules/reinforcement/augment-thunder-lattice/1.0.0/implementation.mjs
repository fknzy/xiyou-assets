export const defaults={firstMultiplier:1,falloff:.8,maxJumps:4,jumpRadius:2,jumpInterval:.23,cooldown:12};
const live=u=>u&&u.hp>0;
const point=u=>({x:u.x,y:u.y});
export function selectNext(origin,units,team,visited,radius=2){
 return units.filter(u=>live(u)&&u.team!==team&&!visited.has(u.id)&&Math.hypot(u.x-origin.x,u.y-origin.y)<=radius+1e-8)
 .map(u=>({u,d:Math.hypot(u.x-origin.x,u.y-origin.y)}))
 .sort((a,b)=>a.d-b.d||String(a.u.id).localeCompare(String(b.u.id)))[0]?.u??null;
}
export function createThunderLattice(config={}){
 const rules={...defaults,...config},state={chain:null,readyAt:0};
 function finish(now,host){
  const c=state.chain;if(!c)return;
  state.chain=null;state.readyAt=now+rules.cooldown*Math.max(0,host.cooldownMultiplier?.()??1);
  host.onEnd?.(c,now,state.readyAt)
 }
 function hit(c,source,target,now,units,host){
  const idx=c.hits,damage=c.attack*rules.firstMultiplier*rules.falloff**idx,e={source:point(source),target:point(target),targetUnit:target,index:idx,damage,time:now,castId:c.id};
  c.visited.add(target.id);c.hits++;c.lastTarget=target;c.lastPoint=point(target);host.damage?.(target,damage,{type:'thunder-lattice',castId:c.id,index:idx});host.onHit?.(e);
  if(c.hits>=rules.maxJumps+1||!selectNext(c.lastPoint,units,c.team,c.visited,rules.jumpRadius)){finish(now,host);return}
  c.nextAt=now+rules.jumpInterval;
 }
 let seq=0;
 function cast(now,caster,target,units,host={}){
  if(state.chain||now+1e-8<state.readyAt||!live(caster)||!live(target)||target.team===caster.team||target.id==null)return false;
  const c={id:++seq,team:caster.team,attack:caster.attack,start:now,hits:0,visited:new Set(),lastPoint:point(caster),lastTarget:null,nextAt:now};
  state.chain=c;host.onStart?.(c,caster,now);hit(c,caster,target,now,units,host);return true;
 }
 function step(now,units,host={}){
  while(state.chain&&now+1e-8>=state.chain.nextAt){
   const c=state.chain,t=c.nextAt,source=live(c.lastTarget)?point(c.lastTarget):c.lastPoint,target=selectNext(source,units,c.team,c.visited,rules.jumpRadius);
   if(!target){finish(t,host);break}hit(c,source,target,t,units,host);
  }
 }
 return{rules,state,cast,step};
}
