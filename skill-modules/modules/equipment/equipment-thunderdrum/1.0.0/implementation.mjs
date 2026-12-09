// 惊雷鼓 · battle-open fixed snapshot, no cast or energy cost.
const EPS=1e-8,alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const point=u=>({x:u.x,y:u.y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const order=(a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0;
export function createThunderdrumDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const cue=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:point(u),...more});
 const snd=(name,gain=.45)=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,gain});
 function create(){
  let started=false,procs=0;const recipients=new Map(),end=r.duration;
  const emit=(e,name,cues,extra)=>e.host.onEquipmentCue(cues,name,extra);
  const target=(e,id)=>e.units.find(u=>u.id===id);
  const active=(e,u)=>alive(u)&&recipients.has(u.id)&&e.now+EPS<end;
  function tick(e){
   if(!started){
    started=true;
    if(alive(e.owner)&&e.now+EPS<end){
     const selected=[e.owner,...e.units.filter(u=>u.id!==e.owner.id&&alive(u)&&u.team===e.owner.team&&dist(u,e.owner)<=r.radius+EPS)].sort(order);
     for(let u of selected)recipients.set(u.id,{id:u.id,end});
     procs++;
     emit(e,'thunderdrum_start',[cue('drum',e.owner,{duration:.73,layer:'actor'}),cue('wave',e.owner,{duration:.7,layer:'ground'}),cue('lightning',e.owner,{duration:.7,layer:'actor'}),snd('drum'),snd('thunder',.42)],{ownerId:e.owner.id,targets:selected.map(u=>u.id),bonus:r.attackSpeedBonus,end});
     for(const u of selected)emit(e,'thunderdrum_grant',[cue('grant',u,{duration:.5,layer:'actor'})],{targetId:u.id,end});
    }
   }
   for(const k of recipients.keys()){
    const u=target(e,k);
    if(!alive(u)||e.now+EPS>=end){
     recipients.delete(k);
     if(alive(u))emit(e,'thunderdrum_end',[cue('fade',u,{duration:.45,layer:'actor'})],{targetId:k});
    }
   }
  }
  function modifiers(e,u){return active(e,u)?{attackSpeedBonus:r.attackSpeedBonus,attackSpeedBonusGroup:'thunderdrum'}:{}}
  function visuals(e){return [...recipients.keys()].flatMap(k=>{const u=target(e,k);return active(e,u)?[cue('aura',u,{loop:true,key:id+':'+e.owner.id+':'+k,ownerId:k,layer:'actor',duration:end-e.now})]:[]})}
  function onDeath(e,u){recipients.delete(u.id)}
  return{state:()=>({active:recipients.size>0,readyAt:0,details:{started,procs,end,recipients:[...recipients.values()]}}),cast:()=>false,tick,modifiers,visuals,onDeath,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]};
 }
 return{id,version,manifest:def,damageType:'none',create};
}
