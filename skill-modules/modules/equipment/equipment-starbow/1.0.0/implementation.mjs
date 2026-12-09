// 碎星弓 · deterministic equipment passive. Hit routing is entirely in game-world coordinates.
const EPS=1e-8,alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured,point=u=>({x:u.x,y:u.y});
const order=(a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0;
export function createStarbowDescriptor(def){
 const id=def.id, version=def.version,r=def.skill.rules;
 const cue=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:point(u),...more});
 const snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  let count=0,targetId=null,procs=0,seen=new Set();
  const emit=(e,n,c,extra)=>e.host.onEquipmentCue(c,n,extra);
  function onBasicAttack(e,c,t,b){
   if(!alive(e.owner)||c.id!==e.owner.id||!t||c.team===t.team||b.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId))return;
   seen.add(b.attackId);
   if(targetId!==t.id){targetId=t.id;count=0}
   count++;
   if(count<r.hitCount){emit(e,'charge',[cue(count===1?'charge-one':'charge-two',c,{duration:.4,layer:'actor'}),snd('charge')],{count,targetId});return}
   count=0;procs++;
   const origin=point(c),hit=point(t),dx=hit.x-origin.x,dy=hit.y-origin.y,len=Math.hypot(dx,dy),direction=len>EPS?{x:dx/len,y:dy/len}:Number.isFinite(b.facing)?{x:Math.cos(b.facing),y:Math.sin(b.facing)}:null;
   const atk=Number.isFinite(b.attackSnapshot)&&b.attackSnapshot>=0?b.attackSnapshot:c.attack;
   const end=direction?{x:hit.x+direction.x*r.pierceLength,y:hit.y+direction.y*r.pierceLength}:hit;
   let behind=direction?e.units.filter(v=>v.id!==t.id&&v.team!==c.team&&alive(v)).map(u=>{let x=u.x-hit.x,y=u.y-hit.y;return{u,depth:x*direction.x+y*direction.y,offset:Math.abs(x*direction.y-y*direction.x)}}).filter(v=>v.depth>EPS&&v.depth<=r.pierceLength+EPS&&v.offset<=r.pierceHalfWidth+EPS).sort((a,b)=>a.depth-b.depth||order(a.u.id,b.u.id)).map(v=>v.u):[];
   emit(e,'starbow_proc',[cue('launch',c,{duration:.34}),{...cue('beam',{x:(origin.x+end.x)/2,y:(origin.y+end.y)/2},{duration:.64,layer:'actor',from:origin,to:end,fit:'segment',angle:Math.atan2(end.y-origin.y,end.x-origin.x)}),worldWidth:.7},snd('launch')],{targetId,targets:behind.map(v=>v.id)});
   const meta={damageType:'physical',critical:false,triggerBasicAttack:false,sourceAttackId:b.attackId,kind:'equipment-starbow'};
   if(alive(t)){e.host.damage(t,atk*r.primaryMultiplier,meta);emit(e,'primary_hit',[cue('impact',t,{duration:.4}),snd('impact')],{targetId:t.id,amount:atk*r.primaryMultiplier})}
   for(let v of behind){if(!alive(v))continue;e.host.damage(v,atk*r.pierceMultiplier,meta);emit(e,'pierce_hit',[cue('pierce',v,{duration:.36}),snd('pierce')],{targetId:v.id,amount:atk*r.pierceMultiplier})}
  }
  function tick(e){if(!alive(e.owner)||(targetId!=null&&!alive(e.units.find(u=>u.id===targetId)))){count=0;targetId=null}}
  function onDeath(e,u){if(u.id===e.owner?.id){count=0;targetId=null}}
  const visuals=e=>alive(e.owner)&&count>0?[cue(count===1?'glow-one':'glow-two',e.owner,{loop:true,key:id+':'+e.owner.id,ownerId:e.owner.id,layer:'actor'})]:[];
  return{state:()=>({active:false,readyAt:0,details:{count,targetId,procs}}),cast:()=>false,tick,onBasicAttack,onDeath,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'physical',create}
}
