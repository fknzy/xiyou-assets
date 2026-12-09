// 玄武盾：仅在宿主的防御后伤害修改阶段生效，先于护盾扣减。
const EPS=1e-9,alive=u=>!!u&&u.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const point=u=>({x:u.x,y:u.y});
export function createTurtleshieldDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const cue=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:point(u),...more});
 const snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  let readyAt=0,procs=0,savedDamage=0,lastReduced=0,announced=true;
  const seen=new Set();
  const emit=(e,n,c,extra)=>e.host.onEquipmentCue(c,n,extra);
  function modifyDamage(e,u,n,p={}){
   if(!alive(e.owner)||u?.id!==e.owner.id||!Number.isFinite(n)||n<=0||p.transferred||p.kind==='soul-bond-transfer')return n;
   const packetId=p.id??p.damageId??p.packetId;
   if(packetId!=null){if(seen.has(packetId))return n;seen.add(packetId)}
   if(e.now+EPS<readyAt)return n;
   const remaining=n*(1-r.damageReduction);lastReduced=n-remaining;savedDamage+=lastReduced;procs++;readyAt=e.now+r.cooldown;announced=false;
   emit(e,'turtleshield_guard',[cue('ward',u,{duration:.5,layer:'actor'}),cue('ripple',u,{duration:.6,layer:'ground'}),snd('block')],{ownerId:u.id,incoming:n,remaining,saved:lastReduced,readyAt});
   return remaining
  }
  function tick(e){
   if(!announced&&alive(e.owner)&&e.now+EPS>=readyAt){announced=true;emit(e,'turtleshield_ready',[cue('renew',e.owner,{duration:.5}),snd('ready')],{ownerId:e.owner.id})}
  }
  function onDeath(e,u){if(u?.id===e.owner?.id)announced=true}
  const visuals=e=>alive(e.owner)&&e.now+EPS>=readyAt?[cue('shell',e.owner,{loop:true,key:id+':'+e.owner.id,ownerId:e.owner.id,layer:'ground'})]:[];
  return{state:()=>({active:false,readyAt,details:{procs,savedDamage,lastReduced}}),cast:()=>false,tick,modifyDamage,onDeath,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
