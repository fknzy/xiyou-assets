// 回春玉 · deterministic five-second battle clock, no healing of dead units.
const EPS=1e-8,alive=u=>!!u&&u.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
export function createSpringjadeDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const cue=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:{x:u.x,y:u.y},...more});
 const snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  let nextAt=r.interval,procs=0,periods=0,totalHealing=0,lastHeal=0;
  function tick(e){
   if(!Number.isFinite(e.now)||e.now+EPS<nextAt)return;
   const due=Math.max(1,Math.floor((e.now+EPS-nextAt)/r.interval)+1);
   const first=nextAt;nextAt+=due*r.interval;periods+=due;
   let owner=e.owner;
   for(let i=0;i<due&&alive(owner)&&owner.hp<owner.maxHp;i++){
    const n=Math.min(owner.maxHp-owner.hp,Math.max(0,owner.maxHp*r.maxHpRatio));
    if(!(n>0))break;
    const before=owner.hp,v=e.host.heal(owner,n,{kind:'equipment-springjade',periodAt:first+i*r.interval,triggerBasicAttack:false});
    const actual=Math.max(0,Math.min(n,Number.isFinite(v)?v:owner.hp-before));
    if(!(actual>0))break;
    procs++;lastHeal=actual;totalHealing+=actual;
    e.host.onEquipmentCue([cue('bloom',owner,{duration:.7,layer:'ground'}),cue('restore',owner,{duration:.6}),snd('restore')],'springjade_heal',{amount:actual,targetId:owner.id,periodAt:first+i*r.interval});
   }
  }
  return{state:()=>({active:false,readyAt:nextAt,details:{nextAt,periods,procs,totalHealing,lastHeal}}),cast:()=>false,tick,onDeath:()=>{},visuals:()=>[],cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
