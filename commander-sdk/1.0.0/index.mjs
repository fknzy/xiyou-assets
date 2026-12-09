import {registry} from './registry.mjs';
export {registry};
const MULTIPLIERS=new Set(['commanderMoveSpeedMultiplier','summonMaxHpMultiplier','summonAttackMultiplier','summonMoveSpeedMultiplier','attackSpeedMultiplier','moveSpeedMultiplier','damageTakenMultiplier']);
const ADDITIVE=new Set(['summonArmorFlat','summonAttackSpeedBonus','summonCriticalChanceBonus','attackSpeedBonus','criticalChanceBonus']);
function merge(dst,src){for(const [key,value] of Object.entries(src||{})){if(typeof value!=='number'||!Number.isFinite(value))continue;if(MULTIPLIERS.has(key))dst[key]=(dst[key]??1)*value;else if(ADDITIVE.has(key))dst[key]=(dst[key]??0)+value;else throw Error('unrecognized modifier: '+key);}return dst;}
export function createCommanderEquipmentRuntime({host,ownerId,team,startTime=0,equipment=[]}){
 if(!host||typeof host!=='object'||ownerId==null||team==null)throw TypeError('host, ownerId and team required');
 let now=startTime;const instances=new Map();const seen={summon:new Set(),step:new Set(),cycle:new Set()};
 const production=()=>host.isProductionActive?.(ownerId,team,now)!==false;
 const guardedHost=new Proxy(host,{get(target,key){const v=Reflect.get(target,key,target);if(typeof v!=='function')return v;return (...args)=>{if(['spawnCopy','addTileProgress','gainInitialEnergy'].includes(key)&&!production())return key==='gainInitialEnergy'?0:null;return v.apply(target,args);}}});
 function attach({id,version}){const entry=registry[id];if(!entry||version!==entry.version)throw new Error('unrecognized pinned commander equipment '+id+'@'+version);if(instances.has(id))throw new Error('uniquePerOwner: '+id);const runtime=entry.create({host:guardedHost,ownerId,team,startTime:now});instances.set(id,runtime);return runtime;}
 for(const entry of equipment)attach(entry);
 function tick(t){if(!Number.isFinite(t)||t<now)throw new RangeError('monotonic match time');now=t;for(const m of instances.values())m.tick?.(t);}
 function dispatch(kind,method,e,field){if(!production()||!e||e.ownerId!==ownerId||e.team!==team||e.source!=='board'||e.copy!==false||e.successful!==true||!e[field]||seen[kind].has(e[field]))return [];
 // Host emits committed events at the current simulation timestamp, not arbitrary browser time.
 if(Number.isFinite(e.time)&&e.time>=now)tick(e.time);
 if(!production())return [];
 seen[kind].add(e[field]);return [...instances].map(([id,m])=>({id,result:m[method]?.(e)})).filter(x=>x.result!=null);}
 return {attach,detach(id){const m=instances.get(id);if(m){m.dispose?.();instances.delete(id)}},tick,onSummon:e=>dispatch('summon','onSummon',e,'summonId'),onTileStep:e=>dispatch('step','onTileStep',e,'stepId'),onCycleCompleted:e=>dispatch('cycle','onCycleCompleted',e,'cycleId'),modifiers(){let r={};for(const m of instances.values())merge(r,m.modifiers?.());return r;},unitModifiers(id){let r={};for(const m of instances.values())merge(r,m.unitModifiers?.(id));return r;},removeDebuff(id,statusId){let result=false;for(const m of instances.values())result=Boolean(m.removeDebuff?.(id,statusId))||result;return result;},snapshot(){return {now,instances:[...instances].map(([id,m])=>({id,version:registry[id].version,...m.snapshot?.()}))};},drainEvents(){return [...instances].flatMap(([id,m])=>(m.drainEvents?.()??[]).map(e=>({...e,equipmentId:id,version:registry[id].version,assetNamespace:'commander-equipment'}))).sort((a,b)=>(a.time??0)-(b.time??0));},dispose(){for(const m of instances.values())m.dispose?.();instances.clear();for(const s of Object.values(seen))s.clear();}};
}
