// Original seven legacy definitions retain their exact JSON rules; this file realizes the missing mechanics.
const EPS=1e-8,alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),p=u=>({x:u.x,y:u.y}),cmp=(a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0;
const nth=(arr,op)=>arr.find(x=>x.op===op),boss=u=>!!u.boss||u.kind==='妖王';
const ratio=u=>u.hp/u.maxHp;
export function createLegacyHeroDescriptor(def){
 const id=def.id,version=def.version,act=def.skills.find(s=>s.type==='active'),pass=def.skills.find(s=>s.type==='passive');
 const fx=new Map(def.visualEffects.map(v=>[v.id,v]));
 const manifest={id:'hero-'+id,heroId:id,name:def.name,version,visualEffects:def.visualEffects,audioPack:def.audioPack,rules:def.skills};
 function create({enabledSkillIds=def.skills.map(s=>s.id)}={}){
  const enabled=new Set(enabledSkillIds),state={readyAt:0,active:false,statuses:new Map(),shields:new Map(),attacks:0,once:false,seen:new Set()};
  const statusKey=(c,u,s)=>'hero-script:'+id+':'+c.id+':'+u.id+':'+s;
  const status=(e,u,s)=>state.statuses.get(statusKey(e.owner,u,s));
  function at(name,point,more={}){let v=fx.get(name);return v&&point?{kind:'fx',assetNamespace:'hero',heroId:id,version,assetId:v.id,position:p(point),angle:0,duration:v.duration,layer:v.loop?'actor':'ground',...more}:null}
  function line(name,a,b){let v=fx.get(name);return v&&a&&b?{kind:'fx',assetNamespace:'hero',heroId:id,version,assetId:v.id,from:p(a),to:p(b),position:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},angle:Math.atan2(b.y-a.y,b.x-a.x),fit:'segment',duration:v.duration,layer:'actor'}:null}
  function sound(skill,event){let a=skill?.audioEvents?.find(x=>x.event===event);return a?.trackIds?.[0]?{kind:'sound',assetNamespace:'hero',heroId:id,version,assetId:a.trackIds[0],gain:a.gain,audioPack:def.audioPack}:null}
  function emit(e,name,...cues){e.host.onHeroCue(cues.filter(Boolean),name)}
  function setStatus(e,u,s,{debuff=false,visual}={}){
   let key=statusKey(e.owner,u,s.id),v={...s,id:key,statusId:s.id,sourceId:e.owner.id,targetId:u.id,end:e.now+s.duration,dispellable:s.dispellable===true,debuff,script:true,visual};state.statuses.set(key,v);return v;
  }
  function get(e,u,key){let v=status(e,u,key);return v&&v.end>e.now&&alive(u)?v:null}
  function clear(e,u,key){let v=status(e,u,key);return v?state.statuses.delete(v.id):false}
  function damage(e,u,mult,type){if(alive(u)&&mult>0)e.host.damage(u,e.owner.attack*mult,{type:'hero-script:'+id+':'+type,triggerBasicAttack:false})}
  function heal(e,u,mult){if(alive(u))return e.host.heal(u,e.owner.attack*mult,{kind:'hero-script:'+id});return 0}
  function spend(e){return enabled.has(act.id)&&e.host.getEnergy(e.owner)>=act.trigger.cost&&e.host.spendEnergy(e.owner,act.trigger.cost)}
  function nearby(e,r,team){return e.units.filter(u=>alive(u)&&u.team===team&&d(e.owner,u)<=r+EPS)}
  function enemyNear(e,r){return e.units.filter(u=>alive(u)&&u.team!==e.owner.team&&d(e.owner,u)<=r+EPS)}
  function temp(e,u,s,visual,amount){let old=state.shields.get(u.id);state.shields.set(u.id,{targetId:u.id,amount:Math.max(old?.end>e.now?old.amount:0,amount),end:e.now+s.duration,visual,used:false,sourceStatus:s.sourceStatus})}
  function tick(e){
   for(const [k,v] of state.statuses)if(e.now+EPS>=v.end||!alive(e.units.find(u=>u.id===v.targetId))){state.statuses.delete(k);if(v.statusId==='gold_seal'){emit(e,'status_end',at('brow-break',e.units.find(u=>u.id===v.targetId)))}}
   for(const [k,v] of state.shields)if(e.now+EPS>=v.end||!alive(e.units.find(u=>u.id===k)))state.shields.delete(k);
   if(id==='azure-lion'&&alive(e.owner)&&enabled.has(pass.id)&&!state.once&&ratio(e.owner)<pass.trigger.condition.hpRatioBelow){grantLion(e,e.owner)}
  }
  function grantLion(e,u){if(state.once||!alive(u)||!enabled.has(pass.id)||ratio(u)>=pass.trigger.condition.hpRatioBelow)return;state.once=true;let s=pass.effects[0];temp(e,u,s,'lion-shield',u.maxHp*s.maxHpMultiplier);emit(e,'passive_proc',sound(pass,'passive_proc'))}
  function cast(e,current){
   const c=e.owner;if(!alive(c)||!enabled.has(act.id)||e.host.getEnergy(c)<act.trigger.cost)return false;
   let s=act.selector,E=act.effects;
   if(id==='six-ear'){
    if(!spend(e))return false;setStatus(e,c,E[0].status,{visual:'echo-mark'});emit(e,'skill_cast',at('echo-cast',c),sound(act,'skill_cast'));return true;
   }
   if(id==='yellow-brow'){
    let t=enemyNear(e,s.radius).filter(u=>!boss(u)).sort((a,b)=>(b.armor??0)-(a.armor??0)||d(c,a)-d(c,b)||cmp(a,b))[0];if(!t||!spend(e))return false;
    setStatus(e,t,E[0].status,{debuff:true,visual:'brow-seal'});emit(e,'skill_cast',at('brow-cast',c),sound(act,'skill_cast'),sound(act,'skill_impact'));return true;
   }
   if(id==='golden-wing'){
    let t=enemyNear(e,s.radius).sort((a,b)=>d(c,b)-d(c,a)||cmp(a,b))[0],point=null;const origin=p(c),rule=E[0];
    if(t){let angle=Math.atan2(t.y-c.y,t.x-c.x);for(let i=0;i<12;i++){let a=angle+(i===0?0:Math.ceil(i/2)*(i%2?1:-1)*Math.PI/6);let q={x:t.x+Math.cos(a)*rule.offset,y:t.y+Math.sin(a)*rule.offset};if(e.host.inBounds(q)&&e.host.canOccupy(q,c,e.units)){point=q;break}}}
    const fallback=alive(current)&&current.team!==c.team&&d(c,current)<=c.range+EPS?current:null;if(!point&&!fallback)return false;if(!spend(e))return false;
    let moved=false;if(point){e.host.relocate(c,point);moved=d(c,origin)>EPS}
    if(moved){emit(e,'onRelocate',at('wing-takeoff',origin),line('wing-trail',origin,c));if(enabled.has(pass.id))setStatus(e,c,pass.effects[0].status,{visual:'wing-mark'})}else {t=fallback;if(!t){e.host.gainEnergy(c,act.trigger.cost);return false}}
    if(t)damage(e,t,E[1].multiplier,act.id);emit(e,'skill_cast',at('wing-impact',t??c),sound(act,'skill_cast'),sound(act,'skill_impact'));return true;
   }
   if(id==='azure-lion'){
    let list=enemyNear(e,s.radius).sort((a,b)=>d(c,a)-d(c,b)||cmp(a,b)).slice(0,s.limit);if(!list.length||!spend(e))return false;
    for(const t of list){damage(e,t,E[0].multiplier,act.id);if(alive(t)&&!boss(t))setStatus(e,t,E[1].status,{debuff:true,visual:'lion-fear'})}
    emit(e,'skill_cast',at('lion-roar',c),sound(act,'skill_cast'),sound(act,'skill_impact'));return true;
   }
   if(id==='white-elephant'){
    let t=enemyNear(e,s.radius).filter(e.host.isRanged).sort((a,b)=>d(c,a)-d(c,b)||cmp(a,b))[0];if(!t||!spend(e))return false;let origin=p(t),dis=d(c,t),r=E[0];
    if(dis>EPS&&!boss(t)&&!e.host.controlImmune(t)){
     const wanted=Math.min(dis,r.distance),q={x:t.x+(c.x-t.x)/dis*wanted,y:t.y+(c.y-t.y)/dis*wanted};
     if(e.host.inBounds(q)&&e.host.canOccupy(q,t,e.units))e.host.moveForced(t,q);
    }
    damage(e,t,E[1].multiplier,act.id);emit(e,'skill_cast',line('elephant-trunk',c,origin),d(t,origin)>EPS?at('elephant-mark',t):null,sound(act,'skill_cast'),sound(act,'skill_impact'));return true;
   }
   if(id==='nine-spirit'){
    let list=nearby(e,s.radius,c.team).filter(u=>u.hp<u.maxHp).sort((a,b)=>ratio(a)-ratio(b)||cmp(a,b)).slice(0,s.limit);
    if(!list.length||!spend(e))return false;for(const t of list)temp(e,t,E[0],'nine-ward',c.attack*E[0].multiplier);
    emit(e,'skill_cast',at('nine-cast',c),sound(act,'skill_cast'),sound(act,'skill_impact'));return true;
   }
   if(id==='hundred-eyes'){
    if(!alive(current)||current.team===c.team)return false;let center=p(current),list=e.units.filter(u=>alive(u)&&u.team!==c.team&&d(u,center)<=s.radius+EPS).sort((a,b)=>d(a,center)-d(b,center)||cmp(a,b)).slice(0,s.limit);
    if(!list.length||!spend(e))return false;
    for(const t of list){damage(e,t,E[0].multiplier,act.id);if(alive(t))setStatus(e,t,E[1].status,{debuff:true,visual:'eye-mark'})}
    emit(e,'skill_cast',at('eye-cast',c),at('eye-burst',center),sound(act,'skill_cast'),sound(act,'skill_impact'));return true;
   }
   return false;
  }
  function onBasicAttack(e,c,t,v){
   if(c.id!==e.owner?.id||!alive(c)||!v.successful||v.kind!=='basic'||state.seen.has(v.attackId))return;
   state.seen.add(v.attackId);state.attacks++;
   if(id==='six-ear'&&enabled.has(pass.id)&&get(e,c,'mirror_echo')){clear(e,c,'mirror_echo');damage(e,t,pass.effects[0].multiplier,pass.id);emit(e,'passive_proc',at('echo-strike',t),sound(pass,'passive_proc'))}
   if(id==='yellow-brow'&&enabled.has(pass.id)&&state.attacks%pass.trigger.every===0){
    let sealed=get(e,t,'gold_seal');damage(e,t,pass.effects[0].multiplier,pass.id);if(sealed)e.host.gainEnergy(c,pass.effects[1].amount);emit(e,'passive_proc',at('brow-sound',t),sound(pass,'passive_proc'));
   }
   if(id==='golden-wing'&&enabled.has(pass.id)&&get(e,c,'afterimage')){clear(e,c,'afterimage');damage(e,t,pass.effects[1].damageMultiplier,pass.id);emit(e,'passive_proc',at('wing-impact',t),sound(pass,'passive_proc'))}
   if(id==='white-elephant'&&enabled.has(pass.id)&&state.attacks%pass.trigger.every===0){
    damage(e,t,pass.effects[0].multiplier,pass.id);if(alive(t)&&!boss(t)&&!e.host.controlImmune(t)&&e.host.currentMoveSpeed(t)<def.stats.speed)setStatus(e,t,pass.effects[1].status,{debuff:true,visual:'elephant-stomp'});
    emit(e,'passive_proc',at('elephant-stomp',t),sound(pass,'passive_proc'));
   }
   if(id==='nine-spirit'&&enabled.has(pass.id)&&state.attacks%pass.trigger.every===0){let s=pass.selector,t=nearby(e,s.radius,c.team).filter(u=>u.hp<u.maxHp).sort((a,b)=>ratio(a)-ratio(b)||cmp(a,b))[0];if(t){heal(e,t,pass.effects[0].multiplier);emit(e,'passive_proc',at('nine-heal',t),sound(pass,'passive_proc'))}}
   if(id==='hundred-eyes'){
    if(enabled.has(act.id)&&get(e,t,'golden_eye_mark')){clear(e,t,'golden_eye_mark');damage(e,t,act.effects[2].damageMultiplier,'consume_mark');emit(e,'onConsume',at('eye-consume',t),sound(act,'skill_impact'))}
    if(enabled.has(pass.id)&&state.attacks%pass.trigger.every===0){let second=enemyNear(e,pass.selector.radius).filter(u=>u.id!==t.id).sort((a,b)=>ratio(a)-ratio(b)||cmp(a,b))[0];if(second){damage(e,second,pass.effects[0].multiplier,pass.id);emit(e,'passive_proc',at('eye-consume',second),sound(pass,'passive_proc'))}}
   }
  }
  function modifiers(e,u){
   let m={attackMultiplier:1,moveSpeedMultiplier:1,canBasicAttack:true,canCast:true};
   for(const v of state.statuses.values())if(v.targetId===u.id&&v.end>e.now){if(v.attackMultiplier!==undefined)m.attackMultiplier*=v.attackMultiplier;if(v.speedMultiplier!==undefined)m.moveSpeedMultiplier=Math.min(m.moveSpeedMultiplier,v.speedMultiplier);if(v.disableBasicAttack)m.canBasicAttack=false;if(v.disableCast)m.canCast=false}
   return m
  }
  function debuffs(e,u){return [...state.statuses.values()].filter(v=>v.targetId===u.id&&v.debuff&&v.dispellable&&v.end>e.now)}
  function removeDebuff(e,u,key){let v=state.statuses.get(key);if(!v||v.targetId!==u.id||!v.debuff||!v.dispellable)return false;state.statuses.delete(key);if(v.statusId==='gold_seal')emit(e,'status_end',at('brow-break',u));return true}
  function absorbHeroShield(e,u,n){let q=state.shields.get(u.id);if(!q||q.end<=e.now||q.amount<=0)return{remaining:n,absorbed:0,held:false};let used=Math.min(q.amount,n);q.amount-=used;return{remaining:n-used,absorbed:used,held:true}}
  function onHealthChanged(e,u,h){
   if(id==='azure-lion'&&u.id===e.owner?.id)grantLion(e,u);
   if(id==='nine-spirit'&&alive(u)&&h.packet?.heroShieldInstances?.includes(h.instanceId)&&!h.packet.transferred){let q=state.shields.get(u.id),rule=act.effects[1];if(q&&!q.used&&q.end>e.now&&h.before/u.maxHp>=rule.threshold&&h.after/u.maxHp<rule.threshold){q.used=true;heal(e,u,rule.multiplier);emit(e,'onThresholdHeal',at('nine-heal',u),sound(act,'skill_impact'))}}
  }
  function visuals(e){let out=[];for(const v of state.statuses.values()){let u=e.units.find(x=>x.id===v.targetId);if(v.visual&&alive(u)&&v.end>e.now)out.push(at(v.visual,u,{key:v.id,loop:true}))}
   for(const [id,v] of state.shields){let u=e.units.find(x=>x.id===id);if(v.amount>0&&v.end>e.now&&alive(u))out.push(at(v.visual,u,{key:'shield:'+id,loop:true,charges:v.amount}))}
   return out.filter(Boolean)
  }
  return{state:()=>({readyAt:0,active:false,details:state}),cast,tick,onBasicAttack,modifiers,debuffs,removeDebuff,absorbHeroShield,onHealthChanged,visuals,cues:(name,args)=>name==='onHeroCue'?args[0]:[]}
 }
 return Object.freeze({id:manifest.id,version,manifest,damageType:'skill',create});
}
