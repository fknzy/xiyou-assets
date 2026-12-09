export const defaults={castRange:5,radius:1.5,innerRadius:.6,telegraph:1.2,damageMultiplier:1.8,innerBonus:.7,cooldown:14};
const EPS=1e-8,live=u=>u&&u.hp>0,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),pt=u=>({x:u.x,y:u.y});
function circles(a,ra,b,rb){
 let d=dist(a,b);if(d<EPS||d>ra+rb+EPS||d<Math.abs(ra-rb)-EPS)return[];
 const h=(ra*ra-rb*rb+d*d)/(2*d),q=Math.sqrt(Math.max(0,ra*ra-h*h)),ux=(b.x-a.x)/d,uy=(b.y-a.y)/d;
 return [{x:a.x+ux*h-uy*q,y:a.y+uy*h+ux*q},{x:a.x+ux*h+uy*q,y:a.y+uy*h-ux*q}]
}
export function selectImpactCenter(caster,units,config={}){
 const r={...defaults,...config},enemies=units.filter(u=>live(u)&&u.team!==caster.team&&dist(u,caster)<=r.castRange+r.radius+EPS);
 if(!enemies.length)return null;
 const candidates=[pt(caster)];
 for(let a of enemies){let d=dist(a,caster);candidates.push(pt(a));if(d>r.castRange)candidates.push({x:caster.x+(a.x-caster.x)*r.castRange/d,y:caster.y+(a.y-caster.y)*r.castRange/d});candidates.push(...circles(a,r.radius,caster,r.castRange))}
 for(let i=0;i<enemies.length;i++)for(let j=i+1;j<enemies.length;j++){
  let a=enemies[i],b=enemies[j];candidates.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2},...circles(a,r.radius,b,r.radius));
  candidates.push(...circles(a,r.innerRadius,b,r.innerRadius));
 }
 // Evaluate candidate disk coverage; tie favors core coverage, then centrality.
 let best=null;
 for(const p of candidates){
  if(dist(p,caster)>r.castRange+EPS)continue;
  const ds=enemies.map(u=>dist(p,u)).filter(d=>d<=r.radius+EPS),n=ds.length,core=ds.filter(d=>d<=r.innerRadius+EPS).length,sum=ds.reduce((s,d)=>s+d*d,0);
  const s={point:p,count:n,core,sum};
  if(n&&(!best||n>best.count||n===best.count&&(core>best.core||core===best.core&&(sum<best.sum-EPS||Math.abs(sum-best.sum)<EPS&&(p.x<best.point.x-EPS||Math.abs(p.x-best.point.x)<EPS&&p.y<best.point.y)))))best=s;
 }
 return best
}
export function createStarfallOmen(config={}){
 const r={...defaults,...config},s={cast:null,readyAt:0};let seq=0;
 function cast(now,caster,units,h={}){
  if(s.cast||now+EPS<s.readyAt||!live(caster))return false;
  const picked=selectImpactCenter(caster,units,r);if(!picked)return false;
  s.cast={id:++seq,center:pt(picked.point),start:now,end:now+r.telegraph,team:caster.team,attack:caster.attack,predictedCount:picked.count,predictedCore:picked.core};
  h.onStart?.(s.cast,caster,now);return true;
 }
 function step(now,units,h={}){
  const c=s.cast;if(!c||now+EPS<c.end)return;
  const results=[];for(let u of units){
   if(!live(u)||u.team===c.team)continue;let d=dist(c.center,u);if(d>r.radius+EPS)continue;
   let core=d<=r.innerRadius+EPS,damage=c.attack*(r.damageMultiplier+(core?r.innerBonus:0)),e={unit:u,point:pt(u),core,damage};
   h.damage?.(u,damage,{type:'starfall-omen',castId:c.id,core});results.push(e)
  }
  s.cast=null;s.readyAt=c.end+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);
  h.onImpact?.(c,results,c.end);h.onEnd?.(c,c.end,s.readyAt);
 }
 return{rules:r,state:s,cast,step};
}
