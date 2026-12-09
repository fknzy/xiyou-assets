// 焚天冠: actual non-equipment skill HP damage only; third distinct hit detonates.
const EPS=1e-8,alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured,point=u=>({x:u.x,y:u.y}),cmp=(a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0;
export function createFlamecrownDescriptor(def){
 const r=def.skill.rules,id=def.id,version=def.version;
 const fx=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:point(u),...more});
 const snd=name=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,gain:.51});
 function create(){
  let seen=new Set(),marks=0,procs=0,readyAt=0,hits=0;
  const emit=(e,n,c,x)=>e.host.onEquipmentCue(c,n,x);
  function onSkillDamage(e,c,t,b){
   if(!alive(e.owner)||!c||c.id!==e.owner.id||!t||t.team===c.team||(b.sourceId!=null&&b.sourceId!==c.id)||b.kind!=='skill'||b.successful!==true||b.hitId==null||seen.has(b.hitId)||b.sourceType==='equipment'||b.isEquipment===true||!(b.actualHealthDamage>0)||!Number.isFinite(b.actualHealthDamage))return;
   seen.add(b.hitId);
   if(e.now+EPS<readyAt)return;
   const atk=Number.isFinite(b.attackSnapshot)&&b.attackSnapshot>=0?b.attackSnapshot:c.attack;
   if(!Number.isFinite(atk)||atk<0)return;
   marks++;
   if(marks<r.hitCount){
    emit(e,'crown_mark',[fx('mark-'+marks,c,{duration:.4}),snd('mark')],{marks,targetId:t.id});
    return;
   }
   marks=0;procs++;readyAt=e.now+r.cooldown;
   const foes=e.units.filter(u=>alive(u)&&u.team!==c.team&&Math.hypot(u.x-c.x,u.y-c.y)<=r.radius+EPS).sort((a,b)=>cmp(a.id,b.id));
   emit(e,'crown_detonate',[fx('eruption',c,{duration:.63,layer:'ground'}),fx('shock',c,{duration:.7,layer:'ground'}),snd('detonate')],{targets:foes.map(u=>u.id),readyAt});
   for(const u of foes){
    if(!alive(u))continue;
    const amount=atk*r.damageMultiplier;hits++;
    e.host.damage(u,amount,{damageType:'magic',critical:false,triggerBasicAttack:false,sourceAttackId:b.hitId,kind:'equipment-flamecrown'});
    emit(e,'crown_hit',[fx('impact',u,{duration:.4}),snd('impact')],{targetId:u.id,amount});
   }
  }
  function tick(e){if(!alive(e.owner))marks=0}
  function onDeath(e,u){if(u.id===e.owner?.id)marks=0}
  function visuals(e){return alive(e.owner)&&marks>0?[fx('glow-'+marks,e.owner,{key:id+':'+e.owner.id,loop:true,layer:'actor',ownerId:e.owner.id})]:[]}
  return{state:()=>({active:false,readyAt,details:{marks,procs,hits}}),cast:()=>false,tick,onDeath,onSkillDamage,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'magic',create}
}
