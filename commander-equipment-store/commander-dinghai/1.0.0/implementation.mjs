export const commanderEquipment = Object.freeze({
 id:'commander-dinghai',version:'1.0.0',name:'定海棍',stats:Object.freeze({commanderMoveSpeedBonus:.10}),
 rules:Object.freeze({cooldown:20,warning:.45,pushDistance:2,knockbackDuration:.45})
});
// Pure, deterministic game module. Host owns unit state and legal movement.
export function createCommanderRuntime({host,ownerId,team,startTime=0,rules=commanderEquipment.rules}){
 if(!host||typeof host.listBattleUnits!=='function'||typeof host.pushUnit!=='function'||typeof host.backDirection!=='function')throw new TypeError('invalid commander host');
 const r={...commanderEquipment.rules,...rules};
 if(!(r.cooldown>r.warning&&r.warning>=0&&r.pushDistance>0&&r.knockbackDuration>=0))throw new RangeError('invalid rules');
 let now=startTime,next=startTime+r.cooldown,cast=null,sequence=0,disposed=false;const events=[];
 const eligible=u=>u&&u.team!==team&&u.alive!==false&&u.hp>0&&u.kind!=='commander'&&u.kind!=='tile'&&u.kind!=='structure'&&u.inBattle!==false;
 const emit=(type,data={})=>events.push({type,ownerId,time:now,...data});
 function tick(t){if(disposed)return;if(!Number.isFinite(t)||t<now)throw new RangeError('monotonic time required');
 while(true){const due=cast?cast.hitAt:next;if(due>t)break; now=due;
 if(cast){const ids=new Set();const affected=[];const dir=host.backDirection(team);if(!dir||!Number.isFinite(dir.x)||!Number.isFinite(dir.y)||Math.abs(Math.hypot(dir.x,dir.y)-1)>.001)throw new Error('invalid enemy-board direction');
 for(const u of [...host.listBattleUnits()].filter(eligible).sort((a,b)=>String(a.id).localeCompare(String(b.id),'en'))){
 if(ids.has(u.id))continue;ids.add(u.id);if(u.immuneDisplacement)continue;
 const from={x:u.x,y:u.y};const to=host.pushUnit({unitId:u.id,from,direction:dir,distance:r.pushDistance,duration:r.knockbackDuration,sourceId:ownerId,castId:cast.id});
 if(to&&Number.isFinite(to.x)&&Number.isFinite(to.y)&&(Math.abs(to.x-from.x)+Math.abs(to.y-from.y)>1e-8)){affected.push({id:u.id,from,to});emit('impact',{castId:cast.id,unitId:u.id,from,to,assetId:'dinghai-impact'});}
 }emit('sweep',{castId:cast.id,direction:dir,affected,assetId:'dinghai-sweep',soundId:'dinghai-sweep-sfx'});cast=null;
 }else{next=due+r.cooldown;if(host.listBattleUnits().some(eligible)){cast={id:ownerId+':dinghai:'+ ++sequence,hitAt:due+r.warning};emit('warning',{castId:cast.id,hitAt:cast.hitAt,assetId:'dinghai-warning',soundId:'dinghai-warning-sfx'});}}
 }now=t;}
 return {tick,modifiers:()=>disposed?{}:{commanderMoveSpeedMultiplier:1+commanderEquipment.stats.commanderMoveSpeedBonus}, commanderSpeedMultiplier:()=>disposed?1:1.1,
 snapshot:()=>({now,nextCastAt:next,cast:cast?{...cast}:null,casts:sequence}),drainEvents:()=>events.splice(0),dispose(){disposed=true;cast=null;events.length=0;}};
}