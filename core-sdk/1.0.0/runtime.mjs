// Host-neutral deterministic reinforcement execution contract, v1.0.0.
// Never import code from an HTTP response. Modules in this package are reviewed, version-pinned local files.
export const PROTOCOL_VERSION='1.4.0';
const EPS=1e-8,alive=u=>u&&u.hp>0&&!u.banished&&!u.waitingForSpace&& !u.captured;
const xy=u=>({x:u.x,y:u.y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cmp=(a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0;
const val=(n,d=0)=>Number.isFinite(n)?n:d,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const REQUIRED=['units','dealDamage','heal','applyHpDamage','isHero','inBounds','canOccupy','moveForced','relocate','canSwap','swapPositions','clampPosition','getDebuffs','removeDebuff','cancelProjectile'];
export const hostCapabilities=Object.freeze(REQUIRED);
export function validateHost(h){for(const k of REQUIRED)if(typeof h?.[k]!=='function')throw TypeError('Reinforcement host missing '+k);return h}
function serial(v,seen=new WeakSet(),depth=0){
 if(v==null||typeof v==='string'||typeof v==='boolean')return v;
 if(typeof v==='number')return Number.isFinite(v)?v:null;
 if(typeof v!=='object'||depth>7||seen.has(v))return undefined;
 seen.add(v);
 if(v instanceof Set)return [...v].map(x=>serial(x,seen,depth+1));
 if(v instanceof Map)return [...v].map(([k,x])=>[serial(k,seen,depth+1),serial(x,seen,depth+1)]);
 if(Array.isArray(v))return v.map(x=>serial(x,seen,depth+1));
 if(v.id!=null&&Number.isFinite(v.hp)&&Number.isFinite(v.x)&&Number.isFinite(v.y))return{id:v.id,x:v.x,y:v.y,hp:v.hp,maxHp:v.maxHp,team:v.team};
 return Object.fromEntries(Object.entries(v).filter(([k,x])=>typeof x!=='function').map(([k,x])=>[k,serial(x,seen,depth+1)]).filter(([,x])=>x!==undefined));
}
const standardMods=()=>({moveSpeedMultiplier:1,attackSpeedBonus:0,attackSpeedMultiplier:1,criticalChanceBonus:0,damageTakenMultiplier:1,modelScale:1,canAct:true,frozen:false,rooted:false,forcedMotion:false,attackMultiplier:1,canBasicAttack:true,canCast:true});
export function createRuntime({host,registry,autoCast=true,retryInterval=.15}){
 validateHost(host);if(!registry||typeof registry!=='object')throw TypeError('registry required');
 const instances=new Map(),events=[];let now=0,previous=0,sequence=0,depth=0,deathQueue=[],draining=false,healSeq=0;const deathSeen=new Set(),hpLedgers=[];
 const units=()=>host.units().slice().sort((a,b)=>cmp(a.id,b.id));
 const get=id=>units().find(u=>u.id===id);
 const sorted=()=>[...instances.values()].sort((a,b)=>cmp(a.key,b.key));
 const event=(i,name,payload)=>{const e={id:++sequence,time:now,instanceId:i.key,skillId:i.skillId,ownerId:i.ownerId,name,payload:serial(payload),cues:serial(i.adapter.cues?.(name,payload,env(i))??[])};events.push(e);host.onEvent?.(e);return e};
 const nearest=(c)=>units().filter(u=>alive(u)&&u.team!==c.team).sort((a,b)=>dist(a,c)-dist(b,c)||cmp(a.id,b.id))[0];
 const target=(c,requested)=>{const t=get(requested??host.currentTargetId?.(c)??c.targetId);return alive(t)&&t.team!==c.team?t:nearest(c)};
 const env=(i)=>({now,units:units().filter(u=>!u.banished&&!u.waitingForSpace&&!u.captured),owner:get(i.ownerId),host: i.callbacks});
 function transact(fn){depth++;try{return fn()}finally{depth--;if(!depth)flushDeaths()}}
 function flushDeaths(){if(draining)return;draining=true;try{let limit=0;while(deathQueue.length){if(++limit>4096)throw Error('death dispatch budget exceeded');let u=deathQueue.shift();for(const i of sorted())i.adapter.onDeath?.(env(i),u)}}finally{draining=false}}
 function onDeath(id){const u=typeof id==='object'?id:get(id);if(!u||u.hp>0||deathSeen.has(u.id))return false;deathSeen.add(u.id);deathQueue.push(u);if(!depth)flushDeaths();return true}
 function notifyHeal(target,eventData){const u=typeof target==='object'?target:get(target);if(!u||!Number.isFinite(eventData?.effectiveHealing)||eventData.effectiveHealing<=0||eventData.healId==null)return;transact(()=>{for(const i of sorted())i.adapter.onHeal?.(env(i),u,{...eventData,kind:'heal'})})}
 function onSkillComplete(e){
  if(e?.kind!=='active'||e.castId==null)return;
  let u=get(e.ownerId);if(!alive(u))return;
  return transact(()=>{for(const i of sorted())i.adapter.onSkillComplete?.(env(i),u,e)})
 }
 function onSkillDamage(e){
  if(e?.kind!=='skill'||e.successful!==true||e.hitId==null||!(e.actualHealthDamage>0)||e.sourceNamespace==='equipment')return;
  let c=get(e.sourceId),t=get(e.targetId);if(!alive(c)||!t||c.team===t.team)return;
  return transact(()=>{for(const i of sorted())i.adapter.onSkillDamage?.(env(i),c,t,e)})
 }
 function basicAttackCriticalOverride(e){
  if(e?.attackId==null||e.attackerId==null)return false;
  const c=get(e.attackerId),t=get(e.targetId);if(!alive(c)||!alive(t)||c.team===t.team)return false;
  return transact(()=>{let force=false;for(const i of sorted())if(i.ownerId===c.id&&i.adapter.basicAttackCriticalOverride?.(env(i),c,e)===true)force=true;return force})
 }
 function onCriticalHit(e){
  if(e?.kind!=='skill'||e.successful!==true||e.critical!==true||e.hitId==null)return;
  let c=get(e.sourceId),t=get(e.targetId);if(!alive(c)||!t||c.team===t.team)return;
  return transact(()=>{for(const i of sorted())i.adapter.onCriticalHit?.(env(i),c,t,e)})
 }
 function onMove(e){
  if(!e?.from||!e.to||![e.from.x,e.from.y,e.to.x,e.to.y].every(Number.isFinite)||dist(e.from,e.to)<=1e-6)return;
  let u=get(e.ownerId);if(!alive(u))return;
  return transact(()=>{for(const i of sorted())if(i.ownerId===u.id)i.adapter.onMove?.(env(i),u,e)})
 }
 function moved(u,from,reason){if(u)onMove({ownerId:u.id,from,to:xy(u),reason})}
 function callbacks(i){
  // Every legacy callback is adapted into one structured event. No game-specific callback is needed.
  const signals=new Proxy({}, {get(_,key){return typeof key==='string'&&key.startsWith('on')?(...args)=>event(i,key,args):undefined}});
  const exact={
   cooldownMultiplier:()=>clamp(val(host.cooldownMultiplier?.(get(i.ownerId),now),1),0,10),
   isHero:u=>host.isHero(u)===true&&!u.isSummon&&!u.isOrdinary&&!u.summoned,
   inBounds:p=>host.inBounds(p),canOccupy:(p,u,all)=>host.canOccupy(p,u,all??units()),nearestLegalPosition:(p,u,r)=>host.nearestLegalPosition?.(p,u,r),
   clampPosition:p=>host.clampPosition(p),clampEndpoint:(a,b)=>host.clampPosition(b),
   moveForced:(u,p)=>{const from=xy(u),r=host.moveForced(u,p,{skillId:i.skillId,ownerId:i.ownerId});moved(u,from,'forced');return r},
   relocate:(u,p)=>{const from=xy(u),r=host.relocate(u,p,{skillId:i.skillId,ownerId:i.ownerId});moved(u,from,'relocate');return r},
   canSwap:(a,b,at,bt)=>host.canSwap(a,b,at,bt),
   swapPositions:(a,b,at,bt)=>{const af=xy(a),bf=xy(b),r=host.swapPositions(a,b,at,bt);moved(a,af,'swap');moved(b,bf,'swap');return r},
   getDebuffs:u=>[...host.getDebuffs(u,now),...scriptDebuffs(u.id)],removeDebuff:(u,d)=>d?.script===true?removeScriptDebuff(u.id,d.id):host.removeDebuff(u,d,now),
   getEnergy:u=>host.getEnergy?.(u)??u?.energy??0,spendEnergy:(u,n)=>{const before=host.getEnergy?.(u)??u?.energy??0;const ok=host.spendEnergy?.(u,n)===true;const after=host.getEnergy?.(u)??u?.energy??before;if(ok&&i.castSpend!=null&&u?.id===i.ownerId)i.castSpend+=Math.max(0,before-after);return ok},gainEnergy:(u,n)=>host.gainEnergy?.(u,n)??0,
   isRanged:u=>host.isRanged?.(u)??u.range>2,controlImmune:u=>host.controlImmune?.(u)??!!u.controlImmune,currentMoveSpeed:u=>host.currentMoveSpeed?.(u)??u.moveSpeed??u.speed??0,
   cancelProjectile:(p,e)=>{host.cancelProjectile(p,e);p.cancelled=true},
   damage:(u,amount,meta={},...args)=>{
    if(!alive(u)||!(amount>0)||!Number.isFinite(amount))return 0;
    let source=get(i.ownerId);if(!source)return 0;
    // Critical value is precomputed by the ability when inherited. Do not roll a second time.
    const kind=meta?.damageType??i.descriptor.damageType??'skill';
    const packet={...serial(meta),id:'skill:'+i.key+':'+(++sequence),sourceId:source.id,targetId:u.id,amount,damageType:kind,kind:'reinforcement',fromRuntime:true,sourceNamespace:i.descriptor.manifest?.type==='equipment'?'equipment':i.descriptor.manifest?.heroId?'hero':'reinforcement',skillId:i.skillId,instanceId:i.key,triggerBasicAttack:false,criticalPolicy:meta?.critical===true?'inherited':'never',critical:meta?.critical===true,excludeVulnerability:!!meta?.excludeVulnerability,attackId:meta?.attackId??meta?.sourceAttackId??null,time:now};
    const before=u.hp,result=host.dealDamage(packet);if(u.hp<=0)onDeath(u);const actual=Math.max(0,Number.isFinite(result?.healthDamage)?result.healthDamage:before-u.hp);if(packet.sourceNamespace!=='equipment'&&actual>0)onSkillDamage({kind:'skill',successful:true,hitId:packet.id,sourceId:source.id,targetId:u.id,actualHealthDamage:actual,attackSnapshot:source.attack,skillId:i.skillId,sourceNamespace:packet.sourceNamespace,fromRuntime:true});return actual;
   },
   heal:(u,amount,meta={})=>{
    if(!alive(u)||!(amount>0)||!Number.isFinite(amount))return 0;
    const before=u.hp,healId='skill-heal:'+i.key+':'+(++healSeq);
    // Host must NOT separately notify this exact heal; runtime reports actual delta itself.
    host.heal({healId,sourceId:i.ownerId,targetId:u.id,amount,skillId:i.skillId,meta:serial(meta),time:now,fromRuntime:true});
    const effectiveHealing=Math.max(0,u.hp-before);if(effectiveHealing>0)notifyHeal(u,{healId,effectiveHealing,sourceId:i.ownerId});
    return effectiveHealing;
   },
   applyResolvedDamage:(u,n,meta={})=>applyHP(u,n,{...meta,skillId:i.skillId,sourceId:meta.sourceId??meta.source?.id??i.ownerId}),
   applyHpDamage:(u,n)=>applyHP(u,n,{skillId:i.skillId,sourceId:i.ownerId})
  };
  return new Proxy(exact,{get:(o,k)=>Object.hasOwn(o,k)?o[k]:signals[k]});
 }
 function add({instanceId,skillId,ownerId,rules={},automatic=autoCast}){
  if(instanceId==null||instances.has(instanceId))throw Error('unique instanceId required');if(ownerId==null)throw Error('ownerId required');
  const descriptor=registry[skillId];if(!descriptor)throw Error('Unknown skill '+skillId);
  const i={key:instanceId,skillId,ownerId,descriptor,automatic,nextAttempt:0};i.callbacks=callbacks(i);i.adapter=descriptor.create(rules);instances.set(instanceId,i);return i.key;
 }
 function remove(instanceId){const i=instances.get(instanceId);if(!i)return false;instances.delete(instanceId);event(i,'onDispose',{});return true}
 function cast(instanceId,targetId){const i=instances.get(instanceId),c=i&&get(i.ownerId);if(!i||!alive(c)||!modifiers(c.id).canAct||!modifiers(c.id).canCast)return false;const t=target(c,targetId);if(host.canCast?.(c,i.skillId,t)===false)return false;return transact(()=>{i.castSpend=0;let ok=false;
   try{ok=!!i.adapter.cast(env(i),t);if(ok&&(i.castSpend>0||i.descriptor.manifest?.heroId))onSkillComplete({kind:'active',successful:true,castId:'script-cast:'+i.key+':'+(++sequence),ownerId:i.ownerId,skillId:i.skillId,energySpent:i.castSpend,fromRuntime:true});return ok}
   finally{i.castSpend=null}
  })}
 function tick(t,dt=t-previous){
  if(!Number.isFinite(t)||t+EPS<now||!Number.isFinite(dt)||dt<0)throw Error('monotonic seconds and nonnegative dt required');
  previous=now=t;
  return transact(()=>{for(const i of sorted()){const e=env(i);i.adapter.tick?.(e,dt)}
   for(const i of sorted()){if(!i.automatic||t+EPS<i.nextAttempt)continue;const state=i.adapter.state();if(state.active||t+EPS<state.readyAt)continue;i.nextAttempt=t+retryInterval;cast(i.key)}})
 }
 function onBasicAttack(e){
  if(e?.kind!=='basic'||e.attackId==null)return;
  const c=get(e.attackerId),t=get(e.targetId);if(!c)return;
  transact(()=>{for(const i of sorted())if(i.ownerId===c.id)i.adapter.onBasicAttackResolved?.(env(i),c,t,e)});
  if(e.successful!==true||!t)return;
  if(e.critical===true&&(!Number.isFinite(e.criticalMultiplier)||e.criticalMultiplier<1))throw Error('actual criticalMultiplier required');
  const full={...e,success:true,successful:true,critical:e.critical===true,criticalMultiplier:e.critical?e.criticalMultiplier:1};
  return transact(()=>{for(const i of sorted())i.adapter.onBasicAttack?.(env(i),c,t,full)})
 }
 function interceptProjectile(projectile,from,to){
  if(!projectile||projectile.cancelled)return false;const source=get(projectile.sourceId)??projectile.source;
  if(!source)return false;const p={...projectile,source,team:projectile.team??source.team};
  return transact(()=>{for(const i of sorted()){const e=i.adapter.intercept?.(env(i),p,from,to);if(e){projectile.cancelled=true;return true}}return false})
 }
 function modifiers(id){const u=get(id),m=standardMods(),speedGroups=new Map(),bonusGroups=new Map();if(!u)return m;
  for(const i of sorted()){const v=i.adapter.modifiers?.(env(i),u)??{};m.moveSpeedMultiplier*=val(v.moveSpeedMultiplier,1);const bonus=val(v.attackSpeedBonus);if(v.attackSpeedBonusGroup)bonusGroups.set(v.attackSpeedBonusGroup,Math.max(bonusGroups.get(v.attackSpeedBonusGroup)??0,bonus));else m.attackSpeedBonus+=bonus;const speed=clamp(val(v.attackSpeedMultiplier,1),0,10);if(v.attackSpeedSlowGroup)speedGroups.set(v.attackSpeedSlowGroup,Math.min(speedGroups.get(v.attackSpeedSlowGroup)??1,speed));else m.attackSpeedMultiplier*=speed;m.criticalChanceBonus+=val(v.criticalChanceBonus);m.damageTakenMultiplier*=val(v.damageTakenMultiplier,1);m.modelScale=Math.max(m.modelScale,val(v.modelScale,1));m.canAct&&=v.canAct!==false;m.frozen||=!!v.frozen;m.rooted||=!!v.rooted;m.forcedMotion||=!!v.forcedMotion;m.attackMultiplier*=val(v.attackMultiplier,1);m.canBasicAttack&&=v.canBasicAttack!==false;m.canCast&&=v.canCast!==false}
  for(const v of bonusGroups.values())m.attackSpeedBonus+=v;for(const v of speedGroups.values())m.attackSpeedMultiplier*=v;if(!m.canAct){m.canBasicAttack=false;m.canCast=false}return m;
 }
 function modifyPostDefenseDamage(e){let u=get(e.targetId),n=Math.max(0,val(e.amount));if(!u)return 0;
  if(e.transferred||e.kind==='soul-bond-transfer')return n;
  n*=modifiers(u.id).damageTakenMultiplier;
  for(const i of sorted())n=i.adapter.modifyDamage?.(env(i),u,n,e)??n;
  return n;
 }
 function applyHP(u,n,meta){if(!alive(u)||n<=0)return 0;for(const i of sorted()){const v=i.adapter.beforeHpDamage?.(env(i),u,n,meta);if(Number.isFinite(v))n=clamp(v,0,n);if(n<=0)return 0}let before=u.hp;host.applyHpDamage({...meta,targetId:u.id,amount:n,alreadyResolved:true});let after=u.hp,actual=Math.max(0,before-after);const ledger=hpLedgers.at(-1);if(ledger?.targetId===u.id)ledger.actual+=actual;if(u.hp<=0)onDeath(u);if(actual>0)for(const i of sorted())i.adapter.onHealthChanged?.(env(i),u,{before,after,actual,packet:meta,instanceId:i.key});return actual}
 function scriptDebuffs(id){let u=get(id);if(!u)return[];return sorted().flatMap(i=>i.adapter.debuffs?.(env(i),u)??[])}
 function removeScriptDebuff(id,statusId){let u=get(id);if(!u)return false;return transact(()=>sorted().some(i=>i.adapter.removeDebuff?.(env(i),u,statusId)===true))}
 function absorbBeforeNativeShields(e){
  let u=get(e.targetId),n=Math.max(0,val(e.amount)),absorbed=0,shieldInstanceIds=[];
  if(!alive(u)||e.transferred)return{remaining:n,absorbed,shieldInstanceIds};
  return transact(()=>{for(const i of sorted()){if(!i.adapter.absorbHeroShield)continue;const r=i.adapter.absorbHeroShield(env(i),u,n);if(r?.held)shieldInstanceIds.push(i.key);if(r){absorbed+=r.absorbed;n=r.remaining}}return{remaining:n,absorbed,shieldInstanceIds}})
 }
 // Input is damage remaining after host native armor, vulnerability and native shields.
 // For the correct phase, host calls modifyPostDefenseDamage BEFORE native shields,
 // then calls settleAfterNativeShields with the remainder, exactly once per damage packet.
 function settleAfterNativeShields(e){
  const u=get(e.targetId);if(!alive(u)||!(e.amount>0))return {healthDamage:0,absorbed:0,transferred:0};
  return transact(()=>{
   let amount=e.amount,absorbed=0,transferred=0;const list=sorted(),ledger={targetId:u.id,actual:0};hpLedgers.push(ledger);try{
   if(e.transferred||e.kind==='soul-bond-transfer'){applyHP(u,amount,e);return{healthDamage:ledger.actual,absorbed:0,transferred:0}}
   const final=n=>{
    if(n<=0||!alive(u))return;
    // Choose the first active contract deterministically; transfer is terminal, not recursive.
    const bind=list.find(i=>i.adapter.hasBond?.(env(i),u));
    if(bind){const r=bind.adapter.splitDamage(env(bind),u,n,e);transferred+=r?.transferred??0}
    else applyHP(u,n,e);
   };
   const chain=(index,n)=>{
    if(n<=0||!alive(u))return;
    for(let j=index;j<list.length;j++){
     const i=list[j];
     if(i.adapter.absorb){const r=i.adapter.absorb(env(i),u,n);if(r){absorbed+=r.absorbed;n=r.remaining;if(n<=0)return}}
     if(i.adapter.receiveDamage&&i.ownerId===u.id&&i.adapter.state().active){
      const r=i.adapter.receiveDamage(env(i),u,n,new Proxy(i.callbacks,{get:(o,k)=>k==='applyHpDamage'?((_u,overflow)=>chain(j+1,overflow)):o[k]}));
      absorbed+=r?.absorbed??0;return;
     }
    }final(n);
   };
   chain(0,amount);return{healthDamage:ledger.actual,absorbed,transferred};}finally{hpLedgers.pop()}
  })
 }
 function drainEvents(){return events.splice(0)}
 function snapshot(){return {protocolVersion:PROTOCOL_VERSION,time:now,instances:sorted().map(i=>({instanceId:i.key,skillId:i.skillId,ownerId:i.ownerId,...serial(i.adapter.state()),visuals:serial(i.adapter.visuals?.(env(i))??[])}))}}
 return{add,remove,cast,tick,onBasicAttack,basicAttackCriticalOverride,onSkillDamage,onSkillComplete,onCriticalHit,onMove,notifyHeal,onDeath,interceptProjectile,modifiers,modifyPostDefenseDamage,settleAfterNativeShields,drainEvents,snapshot,absorbBeforeNativeShields,scriptDebuffs,removeScriptDebuff};
}
