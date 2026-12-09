import {makePresentation} from './presentation.mjs';
const own=(e,u)=>u&&e.owner?.id===u.id;
const is=(x)=>x!=null;
const neutral={};
const activeKeys={
 singularity:'field','spin-dash':'dash','returning-blade':'blade','time-rewind':'mark','titan-fury':'buff','star-mirror':'barrier','frost-path':'path','thunder-lattice':'chain','soul-bond':'bond','ember-mark':'chain','earth-bulwark':'shield','lotus-sanctum':'lamp','starfall-omen':'cast','purifying-chime':'pulse','mirror-echo':'active','snare-trap':'trap','war-drum':'buff','armor-break':'pending','shadow-exchange':'pending','soul-harvest':'cast','orbit-blades':'orbit','moon-resonance':'field'
};
export function adapt(slug,rt,manifest){
 const p=makePresentation(slug,rt,manifest);
 const state=()=>({readyAt:rt.state.readyAt,active:!!rt.state[activeKeys[slug]],details:rt.state});
 const a={state,visuals:p.visuals,cues:p.cues};
 const owner=(e)=>e.owner;
 const castDefs={
 'singularity':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'spin-dash':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'returning-blade':(e,t)=>rt.cast(e.now,owner(e),e.units,t?.id,e.host),
 'time-rewind':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'titan-fury':e=>rt.cast(e.now,owner(e),e.host),
 'star-mirror':e=>rt.cast(e.now,owner(e),e.host),
 'frost-path':(e,t)=>rt.cast(e.now,owner(e),t,e.host),
 'thunder-lattice':(e,t)=>rt.cast(e.now,owner(e),t,e.units,e.host),
 'soul-bond':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'ember-mark':(e,t)=>rt.cast(e.now,owner(e),t,e.host),
 'earth-bulwark':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'lotus-sanctum':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'starfall-omen':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'purifying-chime':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'mirror-echo':e=>rt.cast(e.now,owner(e),e.host),
 'snare-trap':(e,t)=>rt.cast(e.now,owner(e),t,e.host),
 'war-drum':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'armor-break':e=>rt.cast(e.now,owner(e),e.host),
 'shadow-exchange':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'soul-harvest':(e,t)=>rt.cast(e.now,owner(e),t,e.units,e.host),
 'orbit-blades':e=>rt.cast(e.now,owner(e),e.units,e.host),
 'moon-resonance':(e,t)=>rt.cast(e.now,owner(e),t,e.host)
 };
 const tickDefs={
 'singularity':e=>rt.update(e.now,e.units,e.host),'spin-dash':e=>rt.update(e.now,e.units,e.host),
 'returning-blade':e=>rt.update(e.now,e.units,e.host),'time-rewind':e=>rt.update(e.now,e.units,e.host),
 'titan-fury':e=>rt.update(e.now,e.units,e.host),
 'star-mirror':(e,dt)=>{rt.tick(e.now,owner(e),e.host);rt.advance(e.now,dt,e.host)},
 'frost-path':(e,dt)=>rt.step(e.now,dt,e.units,e.host),
 'thunder-lattice':e=>rt.step(e.now,e.units,e.host),
 'soul-bond':e=>rt.step(e.now,e.host),
 'ember-mark':e=>rt.step(e.now,e.units,e.host),
 'earth-bulwark':e=>rt.tick(e.now,owner(e),e.units,e.host),
 'lotus-sanctum':e=>rt.step(e.now,e.units,e.host),
 'starfall-omen':e=>rt.step(e.now,e.units,e.host),
 'purifying-chime':e=>rt.step(e.now,e.host),
 'mirror-echo':e=>rt.step(e.now,e.host),
 'snare-trap':e=>rt.tick(e.now,e.units,e.host),
 'war-drum':e=>rt.step(e.now,e.units,e.host),
 'armor-break':e=>rt.step(e.now,e.host),
 'shadow-exchange':e=>rt.step(e.now,e.host),
 'soul-harvest':e=>rt.step(e.now,e.host),
 'orbit-blades':e=>rt.step(e.now,owner(e),e.units,e.host),
 'moon-resonance':e=>rt.step(e.now,e.units,e.host)
 };
 a.cast=castDefs[slug];a.tick=tickDefs[slug];if(!a.cast||!a.tick)throw Error('No adapter '+slug);
 if(slug==='singularity')a.modifiers=(e,u)=>({moveSpeedMultiplier:rt.slowdown(u,e.now)});
 if(slug==='spin-dash')a.modifiers=(e,u)=>({damageTakenMultiplier:rt.damageMultiplier(u,e.now),forcedMotion:own(e,u)&&!!rt.state.dash,canAct:!(own(e,u)&&rt.state.dash)});
 if(slug==='titan-fury') {a.modifiers=(e,u)=>rt.modifiers(u,e.now);a.onBasicAttack=(e,c,t,v)=>own(e,c)?rt.onBasicAttack(e.now,c,t,e.units,v,e.host):null;}
 if(slug==='star-mirror')a.intercept=(e,p,from,to)=>rt.intercept(e.now,owner(e),p,from,to,e.host);
 if(['frost-path','earth-bulwark','snare-trap','shadow-exchange'].includes(slug))a.modifiers=(e,u)=>({...rt.modifiers(e.now,u),...(slug==='shadow-exchange'&&rt.state.pending&&[rt.state.pending.caster.id,rt.state.pending.target.id].includes(u.id)?{forcedMotion:true,canAct:false}:{})});
 if(slug==='soul-bond'){
  a.hasBond=(e,u)=>{rt.step(e.now,e.host);let b=rt.state.bond;return !!b&&[b.caster.id,b.partner.id].includes(u.id)};
  a.splitDamage=(e,u,n,packet)=>rt.resolveDamage(e.now,u,n,{...packet,source:packet.sourceId==null?undefined:e.units.find(x=>x.id===packet.sourceId)},e.host);
 }
 if(slug==='ember-mark')a.onDeath=(e,u)=>rt.onDeath(e.now,u,e.units,e.host);
 if(slug==='earth-bulwark')a.receiveDamage=(e,u,n,h)=>rt.receiveDamage(e.now,u,n,e.units,h);
 if(slug==='mirror-echo')a.onBasicAttack=(e,c,t,v)=>own(e,c)?rt.onBasicAttack(e.now,c,t,v,e.host):null;
 if(slug==='war-drum')a.onBasicAttack=(e,c,t,v)=>rt.onBasicAttack(e.now,c,t,v,e.units,e.host);
 if(slug==='armor-break'){a.onBasicAttack=(e,c,t,v)=>own(e,c)?rt.onBasicAttack(e.now,c,t,v,e.host):null;a.modifyDamage=(e,u,n,v)=>rt.modifyPhysicalDamage(e.now,u,n,v)}
 if(slug==='moon-resonance'){a.onHeal=(e,u,v)=>rt.onHeal(e.now,u,v,e.host);a.absorb=(e,u,n)=>rt.absorb(e.now,u,n,e.host)}
 return a;
}
