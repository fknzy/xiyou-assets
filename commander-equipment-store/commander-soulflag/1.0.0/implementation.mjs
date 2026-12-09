export const commanderEquipment=Object.freeze({id:'commander-soulflag',version:'1.0.0',name:'招魂幡',stats:Object.freeze({summonMaxHpBonus:.10}),rules:Object.freeze({chargeCount:8,copyHpMultiplier:.7,copyAttackMultiplier:.7})});
export function createCommanderRuntime({host,ownerId,team,rules=commanderEquipment.rules}){
 if(!host||typeof host.spawnCopy!=='function')throw new TypeError('spawnCopy required');
 const r={...commanderEquipment.rules,...rules};if(!Number.isInteger(r.chargeCount)||r.chargeCount<1||!(r.copyHpMultiplier>0&&r.copyAttackMultiplier>0))throw new RangeError('invalid rules');
 let count=0,clones=0,disposed=false;const seen=new Set(),events=[];
 const emit=(type,e,details={})=>events.push({type,ownerId,time:e.time,sourceUnitId:e.unit.id,...details});
 function onSummon(e){
 if(disposed||!e||e.ownerId!==ownerId||e.team!==team||!e.successful||e.source!=='board'||e.copy===true||!e.summonId||seen.has(e.summonId)||!e.unit||!Number.isFinite(e.unit.maxHp)||e.unit.maxHp<=0||!Number.isFinite(e.unit.attack)||e.unit.attack<0)return null;
 seen.add(e.summonId);
 if(count<r.chargeCount){count++;if(count===r.chargeCount)emit('ready',e,{assetId:'soulflag-ready',soundId:'soulflag-ready-sfx'});return null}
 // Reserve before calling host to prevent reentrant spawn events; on failure keep charge.
 count=0;
 const request={ownerId,team,sourceSummonId:e.summonId,sourceUnitId:e.unit.id,heroId:e.unit.heroId,copy:true,source:'commander-equipment',maxHp:e.unit.maxHp*r.copyHpMultiplier,hp:e.unit.maxHp*r.copyHpMultiplier,attack:e.unit.attack*r.copyAttackMultiplier,copyId:ownerId+':soulflag:'+e.summonId};
 let result;try{result=host.spawnCopy(request)}catch(err){count=r.chargeCount;throw err}if(!result){count=r.chargeCount;emit('blocked',e);return null}
 clones++;emit('duplicate',e,{copyId:result.id??request.copyId,source: e.unit,copy:result,assetId:'soulflag-portal',soundId:'soulflag-portal-sfx'});return result;
 }
 return {modifiers:()=>disposed?{}:{summonMaxHpMultiplier:1.1},onSummon,snapshot:()=>({count,ready:count===r.chargeCount,clones}),drainEvents:()=>events.splice(0),dispose(){disposed=true;events.length=0;seen.clear();count=0}};
}