export const commanderEquipment=Object.freeze({id:'commander-juxing',version:'1.0.0',name:'聚星盘',stats:Object.freeze({summonAttackBonus:.08}),rules:Object.freeze({stepCount:6,extraProgress:1})});
export function createCommanderRuntime({host,ownerId,team,rules=commanderEquipment.rules}){
 if(typeof host?.addTileProgress!=='function')throw new TypeError('addTileProgress required');const r={...commanderEquipment.rules,...rules};if(!Number.isInteger(r.stepCount)||r.stepCount<1||r.extraProgress!==1)throw new RangeError('invalid rules');
 let count=0,steps=0,bonuses=0,disposed=false;const seen=new Set(),events=[];
 function onTileStep(e){
 if(disposed||!e||e.ownerId!==ownerId||e.team!==team||e.source!=='board'||e.copy!==false||e.successful!==true||e.legal!==true||e.stepId==null||e.tileId==null||seen.has(e.stepId)||!Number.isFinite(e.time))return null;
 seen.add(e.stepId);steps++;count++;if(count<r.stepCount)return null;count=0;
 const result=host.addTileProgress({ownerId,team,tileId:e.tileId,amount:r.extraProgress,source:'commander-equipment',sourceStepId:e.stepId,recursive:false});
 if(!result){events.push({type:'blocked',ownerId,time:e.time,tileId:e.tileId});return null}
 bonuses++;events.push({type:'extra_progress',ownerId,time:e.time,tileId:e.tileId,sourceStepId:e.stepId,amount:1,assetId:'juxing-star',soundId:'juxing-star-sfx'});return result
 }
 return{onTileStep,modifiers:()=>disposed?{}:{summonAttackMultiplier:1+commanderEquipment.stats.summonAttackBonus},snapshot:()=>({count,steps,bonuses,ready:false}),drainEvents:()=>events.splice(0),dispose(){disposed=true;count=0;seen.clear();events.length=0}}
}
