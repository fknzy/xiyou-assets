import {createRuntime as create, PROTOCOL_VERSION, hostCapabilities,validateHost} from './runtime.mjs';
export {PROTOCOL_VERSION,hostCapabilities,validateHost};
export function validateRegistry(input){
 const out=Object.create(null);
 for(const [id,descriptor] of Object.entries(input)){
  if(!descriptor||id!==descriptor.id||descriptor.version!==descriptor.manifest?.version||typeof descriptor.create!=='function')throw TypeError('Invalid reviewed descriptor '+id);
  out[id]=descriptor;
 }
 return Object.freeze(out);
}
export function planHeroDefinition(definition,{plan,modules=Object.create(null)}={}){
 if(!plan||plan.heroId!==definition.id||plan.version!==definition.version)throw Error('Unreviewed hero definition/version '+definition?.id);
 const routes=new Map(plan.skills.map(s=>[s.id,s.execution]));if(routes.size!==plan.skills.length||new Set(definition.skills.map(s=>s.id)).size!==definition.skills.length||routes.size!==definition.skills.length||definition.skills.some(s=>!routes.has(s.id)))throw Error('Skill plan mismatch');
 const grouped=new Map(),native=[];
 for(const s of definition.skills){let route=routes.get(s.id);if(route.mode==='json'){native.push(s);continue}
  if(route.mode!=='script'||!Object.hasOwn(modules,route.moduleId)||modules[route.moduleId].manifest.heroId!==definition.id||modules[route.moduleId].version!==definition.version)throw Error('Unreviewed script module '+s.id);
  let entries=grouped.get(route.moduleId)??[];entries.push(s.id);grouped.set(route.moduleId,entries);
 }
 return{displayDefinition:definition,nativeDefinition:{...definition,skills:native},scriptGroups:[...grouped].map(([moduleId,enabledSkillIds])=>({moduleId,enabledSkillIds})),plan};
}
export function createRuntime(options){const modules=validateRegistry(options.registry??{}),plans=options.heroPlans??{},rt=create({...options,registry:modules});
 return Object.assign(rt,{attachEquipment({definition,ownerId}){
  const descriptor=modules[definition?.id];if(!descriptor||descriptor.manifest?.type!=='equipment'||descriptor.version!==definition.version)throw Error('Unreviewed equipment definition/version '+definition?.id);
  for(const k of descriptor.hostRequirements??[])if(typeof options.host[k]!=='function')throw Error('Equipment host missing '+k);
  const instanceId='equipment:'+ownerId+':'+definition.id;
  rt.add({instanceId,skillId:definition.id,ownerId,automatic:false});
  return {instanceId,stats:{...descriptor.manifest.stats},definition:descriptor.manifest};
 },attachHero({definition,ownerId,instancePrefix='hero:'+ownerId,plan}){
  const result=planHeroDefinition(definition,{plan:plan??plans[definition?.id],modules});
  if(result.scriptGroups.length)for(const k of ['getEnergy','spendEnergy','gainEnergy','isRanged','controlImmune','currentMoveSpeed'])if(typeof options.host[k]!=='function')throw Error('Hero script host missing '+k);
  for(const g of result.scriptGroups)rt.add({instanceId:instancePrefix+':'+g.moduleId,skillId:g.moduleId,ownerId,rules:{enabledSkillIds:g.enabledSkillIds},automatic:true});
  return result;
 }})
}
