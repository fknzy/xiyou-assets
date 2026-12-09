export const defaults={selectRadius:4,pulseRadius:1.8,maxPerHero:2,healPerCleanseMultiplier:.25,duration:.6,cooldown:14};
const alive=u=>!!u&&u.hp>0,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const active=(u,now,h)=>Array.from(h.getDebuffs?.(u)??u.debuffs??[]).filter(d=>d&&d.active!==false&&(!Number.isFinite(d.end)||d.end>now));
const removable=d=>d.dispellable===true;
const hero=(u,h)=>h.isHero?.(u)??u.kind==='hero';
function candidates(c,units,now,h){return Array.from(new Map(units.concat(c).filter(u=>alive(u)&&u.team===c.team&&hero(u,h)).map(u=>[u.id,u])).values())}
export function selectCenter(now,c,units,rules=defaults,h={}){
 const r={...defaults,...rules},friends=candidates(c,units,now,h);
 return friends.filter(u=>dist(c,u)<=r.selectRadius&&friends.some(v=>dist(u,v)<=r.pulseRadius&&active(v,now,h).some(removable)))
 .sort((a,b)=>active(b,now,h).length-active(a,now,h).length||a.hp/a.maxHp-b.hp/b.maxHp||dist(c,a)-dist(c,b)||String(a.id).localeCompare(String(b.id)))[0]??null
}
export function createPurifyingChime(config={}){
 const r={...defaults,...config},state={pulse:null,readyAt:0};
 function step(now,h={}){const p=state.pulse;if(p&&now+1e-9>=p.end){state.pulse=null;state.readyAt=p.end+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);h.onEnd?.(p,p.end,state.readyAt)}}
 function cast(now,c,units,h={}){
  step(now,h);if(state.pulse||now<state.readyAt||!alive(c))return false;
  const center=selectCenter(now,c,units,r,h);if(!center)return false;
  const targets=candidates(c,units,now,h).filter(u=>dist(center,u)<=r.pulseRadius);
  let events=[];
  const remove=h.removeDebuff??((u,d)=>{const i=u.debuffs.indexOf(d);if(i<0)return false;u.debuffs.splice(i,1);return true});
  const heal=h.heal??((u,x)=>{const v=Math.max(0,Math.min(x,u.maxHp-u.hp));u.hp+=v;return v});
  for(const u of targets){
   const debuffs=active(u,now,h).filter(removable).sort((a,b)=>(a.end??Infinity)-(b.end??Infinity)||String(a.id).localeCompare(String(b.id)));
   let removed=[],healed=0;
   for(const d of debuffs){if(removed.length>=r.maxPerHero)break;if(remove(u,d)===true){removed.push(d);healed+=heal(u,Math.max(0,Math.min(c.attack*r.healPerCleanseMultiplier,u.maxHp-u.hp)),{kind:'purifying-chime',debuff:d,source:c})??0}}
   if(removed.length)events.push({target:u,removed,healed});
  }
  if(!events.length)return false;
  state.pulse={center:{x:center.x,y:center.y},centerUnit:center,start:now,end:now+r.duration,events};
  h.onStart?.(state.pulse,now);for(const e of events)h.onCleanse?.(e,now);return true;
 }
 return{rules:r,state,cast,step};
}
