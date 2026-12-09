export const defaults={castRange:4,radius:1.6,duration:5,pulseInterval:1,healMultiplier:.35,maxStoredPetals:3,cooldown:16};
const epsilon=1e-8;
const alive=u=>!!u&&u.hp>0&&u.maxHp>0;
const ratio=u=>u.hp/u.maxHp;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function hero(u,h){return h.isHero?h.isHero(u):u.isHero===true}
export function selectHero(units,origin,range,team,host={},injuredOnly=false){
 return units.filter(u=>alive(u)&&hero(u,host)&&u.team===team&&distance(u,origin)<=range+epsilon&&(!injuredOnly||u.hp<u.maxHp-epsilon))
 .sort((a,b)=>ratio(a)-ratio(b)||distance(a,origin)-distance(b,origin)||String(a.id).localeCompare(String(b.id)))[0]??null;
}
export function createLotusSanctum(config={}){
 const r={...defaults,...config},state={lamp:null,readyAt:0};
 function cast(now,caster,units,host={}){
  if(state.lamp||now<state.readyAt||!alive(caster)||!hero(caster,host))return false;
  const pool=units.some(u=>u.id===caster.id)?units:[caster,...units],target=selectHero(pool,caster,r.castRange,caster.team,host);
  if(!target)return false;
  state.lamp={position:{x:target.x,y:target.y},casterId:caster.id,team:caster.team,attack:Math.max(0,caster.attack||0),start:now,end:now+r.duration,nextPulse:now+r.pulseInterval,stored:0,pulses:0};
  host.onStart?.(state.lamp,target,now);return true;
 }
 function step(now,units,host={}){
  const lamp=state.lamp;if(!lamp)return;
  while(lamp.nextPulse<=Math.min(now,lamp.end)+epsilon){
   const t=lamp.nextPulse;lamp.nextPulse+=r.pulseInterval;lamp.pulses++;
   let available=lamp.stored+1,used=0;
   // New emission is additional to the three banked petals. Re-evaluate after each heal.
   while(available>0){
    const target=selectHero(units,lamp.position,r.radius,lamp.team,host,true);if(!target)break;
    const amount=Math.min(lamp.attack*r.healMultiplier,target.maxHp-target.hp);if(amount<=epsilon)break;
    const oldHp=target.hp;
    if(host.heal) host.heal(target,amount,{type:'lotus-sanctum',casterId:lamp.casterId,time:t});
    else target.hp=Math.min(target.maxHp,target.hp+amount);
    const actual=Math.max(0,Math.min(amount,target.hp-oldHp));
    available--;used++;host.onPetal?.({from:{...lamp.position},to:{x:target.x,y:target.y},target,amount:actual,time:t},lamp);
    // A host that blocks healing still consumes a petal; no infinite loop.
   }
   const overflow=Math.max(0,available-r.maxStoredPetals);lamp.stored=Math.min(r.maxStoredPetals,available);
   host.onPulse?.({time:t,generated:1,used,stored:lamp.stored,overflow},lamp);
  }
  if(now+epsilon>=lamp.end){
   state.lamp=null;state.readyAt=lamp.end+r.cooldown*Math.max(0,host.cooldownMultiplier?.()??1);
   host.onEnd?.(lamp,lamp.end,state.readyAt);
  }
 }
 return{rules:r,state,cast,step};
}
