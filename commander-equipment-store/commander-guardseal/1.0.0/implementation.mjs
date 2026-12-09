export const commanderEquipment=Object.freeze({id:'commander-guardseal',version:'1.0.0',name:'护军印',stats:Object.freeze({summonArmorFlat:8}),rules:Object.freeze({shieldMaxHpRatio:.12,duration:4})});
export function createCommanderRuntime({host,ownerId,team,rules=commanderEquipment.rules}){
 if(typeof host?.grantShield!=='function')throw new TypeError('grantShield required');const r={...commanderEquipment.rules,...rules};if(!(r.shieldMaxHpRatio>0&&r.duration>0))throw new RangeError('invalid rules');
 let count=0,totalShield=0,disposed=false;const seen=new Set(),events=[];
 function onSummon(e){
 if(disposed||!e||e.ownerId!==ownerId||e.team!==team||e.successful!==true||e.source!=='board'||e.copy!==false||e.summonId==null||seen.has(e.summonId)||!e.unit||e.unit.hp<=0||e.unit.alive===false||!Number.isFinite(e.unit.maxHp)||e.unit.maxHp<=0)return null;
 seen.add(e.summonId);
 const shieldId=ownerId+':guardseal:'+e.summonId,amount=e.unit.maxHp*r.shieldMaxHpRatio,time=e.time;
 const result=host.grantShield({unitId:e.unit.id,amount,duration:r.duration,sourceId:ownerId,shieldId,time});
 const applied=Math.max(0,Math.min(amount,Number(typeof result==='object'?result?.amount:result)||0));if(!applied)return null;
 count++;totalShield+=applied;events.push({type:'shield',ownerId,time,unitId:e.unit.id,x:e.unit.x,y:e.unit.y,amount:applied,duration:r.duration,shieldId,assetId:'guardseal-shield',soundId:'guardseal-sfx'});return result;
 }
 return{onSummon,modifiers:()=>disposed?{}:{summonArmorFlat:8},snapshot:()=>({count,totalShield}),drainEvents:()=>events.splice(0),dispose(){disposed=true;events.length=0;seen.clear()}};
}
