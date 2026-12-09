export type UnitId = string | number;
export interface Point { x:number; y:number }
export interface Unit extends Point { id:UnitId; team:number|string; hp:number; maxHp:number; attack:number; attackSpeed:number; range:number; critChance?:number; bodyRadius?:number; targetId?:UnitId; hero?:boolean; isSummon?:boolean; isOrdinary?:boolean; boss?:boolean; banished?:boolean; waitingForSpace?:boolean; captured?:boolean; vx?:number; vy?:number; [key:string]:unknown }
export interface Debuff { id:UnitId; end:number; dispellable:boolean; active?:boolean; [key:string]:unknown }
export interface DamagePacket { id?:string; sourceId?:UnitId; targetId:UnitId; amount:number; kind?:string; damageType?:string; skillId?:string; instanceId?:UnitId; criticalPolicy?:'never'|'inherited'; critical?:boolean; attackId?:UnitId|null; triggerBasicAttack?:false; transferred?:boolean; excludeVulnerability?:boolean; time?:number; [key:string]:unknown }
export interface HealPacket { healId:UnitId; sourceId?:UnitId; targetId:UnitId; amount:number; fromRuntime?:boolean; [key:string]:unknown }
export interface Projectile { id:UnitId; sourceId:UnitId; team?:number|string; kind:'projectile'|string; piercing?:boolean; area?:boolean; damageOverTime?:boolean; cancelled?:boolean; [key:string]:unknown }
export interface BasicAttackEvent { kind:'basic'; attackId:UnitId; attackerId:UnitId; targetId:UnitId; successful:boolean; critical:boolean; criticalMultiplier:number; facing?:number; attackSnapshot?:number; targetHpBefore?:number; actualHealthDamage?:number }
export interface Modifiers { moveSpeedMultiplier:number; attackSpeedBonus:number; attackSpeedMultiplier:number; criticalChanceBonus:number; damageTakenMultiplier:number; modelScale:number; canAct:boolean; frozen:boolean; rooted:boolean; forcedMotion:boolean; attackMultiplier:number; canBasicAttack:boolean; canCast:boolean }
export interface Cue { kind:'fx'|'sound'|'actorGhost'; assetId?:string; assetNamespace?:'hero'|'equipment'; equipmentId?:string; heroId?:string; version?:string; gain?:number; audioPack?:unknown; key?:string; position?:Point; from?:Point; to?:Point; fit?:'segment'; angle?:number; duration?:number; loop?:boolean; opacity?:number; scaleX?:number; charges?:number; progress?:number; ownerId?:UnitId; layer?:string }
export interface SkillEvent { id:number; time:number; instanceId:UnitId; skillId:string; ownerId:UnitId; name:string; payload:unknown; cues:Cue[] }
export interface SkillSnapshot { protocolVersion:string; time:number; instances:{instanceId:UnitId; skillId:string; ownerId:UnitId; readyAt:number; active:boolean; details:unknown; visuals:Cue[]}[] }
export interface Host {
 units():Unit[]; isHero(unit:Unit):boolean; canCast?(unit:Unit,skillId:string,target?:Unit):boolean; currentTargetId?(unit:Unit):UnitId|undefined; cooldownMultiplier?(unit:Unit|undefined,now:number):number;
 dealDamage(packet:DamagePacket):unknown; heal(packet:HealPacket):number|void; applyHpDamage(packet:DamagePacket):number|void;
 inBounds(point:Point):boolean; canOccupy(point:Point,unit:Unit,units:Unit[]):boolean; nearestLegalPosition?(point:Point,unit:Unit,radius:number):Point|null;
 moveForced(unit:Unit,point:Point,meta:unknown):void; relocate(unit:Unit,point:Point,meta:unknown):void;
 canSwap(a:Unit,b:Unit,toA:Point,toB:Point):boolean; swapPositions(a:Unit,b:Unit,toA:Point,toB:Point):boolean; clampPosition(point:Point):Point;
 getEnergy?(unit:Unit):number; spendEnergy?(unit:Unit,amount:number):boolean; gainEnergy?(unit:Unit,amount:number):number; isRanged?(unit:Unit):boolean; controlImmune?(unit:Unit):boolean; currentMoveSpeed?(unit:Unit):number;
 getDebuffs(unit:Unit,now:number):Debuff[]; removeDebuff(unit:Unit,debuff:Debuff,now:number):boolean;
 cancelProjectile(projectile:Projectile,detail:unknown):void; onEvent?(event:SkillEvent):void;
}
export interface Runtime {
 add(params:{instanceId:UnitId;skillId:string;ownerId:UnitId;rules?:Record<string,unknown>;automatic?:boolean}):UnitId;
 remove(instanceId:UnitId):boolean; cast(instanceId:UnitId,targetId?:UnitId):boolean; tick(now:number,dt?:number):void;
 onBasicAttack(event:BasicAttackEvent):void; basicAttackCriticalOverride(event:{attackerId:UnitId;targetId:UnitId;attackId:UnitId}):boolean; onSkillDamage(event:{kind:'skill';successful:boolean;hitId:UnitId;sourceId:UnitId;targetId:UnitId;actualHealthDamage:number;attackSnapshot:number;skillId?:string;sourceNamespace?:'hero'|'reinforcement'|'equipment';fromRuntime?:boolean}):void; onSkillComplete(event:{kind:'active';successful:boolean;castId:UnitId;ownerId:UnitId;skillId?:string;energySpent:number;fromRuntime?:boolean}):void; onCriticalHit(event:{kind:'skill';successful:boolean;critical:boolean;hitId:UnitId;sourceId:UnitId;targetId:UnitId;attackSnapshot:number}):void; onMove(event:{ownerId:UnitId;from:Point;to:Point;reason?:string}):void; notifyHeal(targetId:UnitId,event:{kind?:'heal';healId:UnitId;effectiveHealing:number;sourceId?:UnitId}):void; onDeath(id:UnitId):boolean;
 interceptProjectile(projectile:Projectile,from:Point,to:Point):boolean; modifiers(id:UnitId):Modifiers;
 modifyPostDefenseDamage(packet:DamagePacket):number; settleAfterNativeShields(packet:DamagePacket):{healthDamage:number;absorbed:number;transferred:number};
 absorbBeforeNativeShields(packet:DamagePacket):{remaining:number;absorbed:number;shieldInstanceIds:UnitId[]}; scriptDebuffs(id:UnitId):Debuff[]; removeScriptDebuff(id:UnitId,statusId:UnitId):boolean;
 attachEquipment(params:{definition:{id:string;version:string;[key:string]:unknown};ownerId:UnitId}):{instanceId:string;stats:Record<string,number>;definition:unknown};
 attachHero(params:{definition:HeroDefinition;ownerId:UnitId;instancePrefix?:string;plan?:HeroPlan}):HeroExecutionPlan;
 drainEvents():SkillEvent[]; snapshot():SkillSnapshot;
}
export const PROTOCOL_VERSION:string;
export const hostCapabilities:readonly string[];
export type Registry=Readonly<Record<string,{id:string;version:string;manifest:unknown;damageType:string;create(rules:Record<string,unknown>):unknown}>>;
export function validateHost(host:Host):Host;
export function createRuntime(options:{host:Host;registry?:Registry;heroPlans?:Readonly<Record<string,HeroPlan>>;autoCast?:boolean;retryInterval?:number}):Runtime;

export interface HeroDefinition { id:string; version:string; skills:{id:string;name:string;[key:string]:unknown}[]; [key:string]:unknown }
export interface HeroPlan { heroId:string; name:string; version:string; definitionSha256?:string; manifestUrl?:string; mode:'json'|'script'|'mixed'; skills:{id:string;name:string;execution:{mode:'json'|'script';moduleId?:string;entrypoint?:string}}[]; hostRequirements?:unknown[] }
export interface HeroExecutionPlan { displayDefinition:HeroDefinition; nativeDefinition:HeroDefinition; scriptGroups:{moduleId:string;enabledSkillIds:string[]}[];plan:HeroPlan }
export function planHeroDefinition(definition:HeroDefinition, options?:{plan?:HeroPlan;modules?:Registry}):HeroExecutionPlan;

export function validateRegistry(registry:Registry):Registry;
