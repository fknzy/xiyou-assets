export const commanderEquipment=Object.freeze({id:'commander-yuanlamp',name:'聚元灯',version:'1.0.0',stats:Object.freeze({summonAttackBonus:.06}),rules:Object.freeze({chargeCount:5,energyGain:20})});
export function createCommanderRuntime({host,ownerId,team,rules=commanderEquipment.rules}){
 if(typeof host?.gainInitialEnergy!=='function')throw new TypeError('gainInitialEnergy required');const r={...commanderEquipment.rules,...rules};if(!Number.isInteger(r.chargeCount)||r.chargeCount<1||!(r.energyGain>0))throw new RangeError('invalid rules');
 let count=0,procs=0,total=0,disposed=false;const seen=new Set(),events=[];
 const emit=(type,e,v)=>events.push({type,ownerId,time:e.time,unitId:e.unit.id,...v});
 function onSummon(e){
 if(disposed||!e||e.ownerId!==ownerId||e.team!==team||e.successful!==true||e.source!=='board'||e.copy!==false||e.summonId==null||e.summonId===''||seen.has(e.summonId)||!e.unit)return 0;
 seen.add(e.summonId);count=Math.min(r.chargeCount,count+1);
 if(count<r.chargeCount)return 0;
 const u=e.unit;if(u.hasEnergy===false||!Number.isFinite(u.maxEnergy)||u.maxEnergy<=0||!Number.isFinite(u.energy)||u.energy<0){emit('ready',e,{count,assetId:'yuanlamp-ready'});return 0}
 count=0;let a;try{a=host.gainInitialEnergy({unitId:u.id,amount:Math.min(r.energyGain,Math.max(0,u.maxEnergy-u.energy)),ownerId,summonId:e.summonId})}catch(err){count=r.chargeCount;throw err}
 const actual=Number.isFinite(a)?Math.max(0,Math.min(r.energyGain,a)):0;procs++;total+=actual;
 emit('grant',e,{count,actual,position:{x:u.x,y:u.y},assetId:'yuanlamp-grant',soundId:'yuanlamp-sfx'});return actual;
 }
 return{onSummon,modifiers:()=>disposed?{}:{summonAttackMultiplier:1.06},snapshot:()=>({count,ready:count===r.chargeCount,procs,total}),drainEvents:()=>events.splice(0),dispose(){disposed=true;count=0;seen.clear();events.length=0}};
}
