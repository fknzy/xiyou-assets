// Pure, client-consumable presentation commands. Coordinates in world-grid units.
const pt=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;
const TAU=Math.PI*2,polar=(p,r,a)=>p&&({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)});
const offset=(p,dx,dy)=>p&&({x:p.x+dx,y:p.y+dy});
export function makePresentation(slug,rt,m){
 const fx=new Map(m.visualEffects.map(e=>[e.id.slice(m.id.length+1),e])),audio=new Map(m.audioTracks.map(a=>[a.event,a]));
 function at(name,p,more={}){const e=fx.get(name);p=pt(p);return e&&p?{kind:'fx',assetId:e.id,position:p,angle:0,duration:e.duration,layer:e.layer,...more}:null}
 function line(name,a,b,more={}){a=pt(a);b=pt(b);const e=fx.get(name);return a&&b&&e?{kind:'fx',assetId:e.id,from:a,to:b,position:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},angle:Math.atan2(b.y-a.y,b.x-a.x),fit:'segment',duration:e.duration,layer:e.layer,...more}:null}
 function sound(name){let a=audio.get(name);return a?{kind:'sound',assetId:a.id}:null}
 const filtered=v=>v.flat(Infinity).filter(Boolean);
 function cues(event,args,e){
  const [a,b,c,d]=args??[],o=e.owner,lookup=id=>e.units.find(u=>u.id===id),p=a?.center??a?.position??a?.origin??a?.point??a?.snapshot??pt(a)??o;
  let out=[];
  const F=(n,v=p,more)=>out.push(at(n,v,more));const L=(n,u,v,more)=>out.push(line(n,u,v,more));const S=n=>out.push(sound(n));
  switch(slug){
   case 'singularity':
    if(event==='onOpen'){F('open',a.center);S('open');S('orbit')}
    if(event==='onPulse'){for(const u of c??[])L('pull',u,a.center);S('pull')}
    if(event==='onHit'){F('impact',a);S('impact')}
    if(event==='onClose'){F('collapse',a.center);S('collapse')}break;
   case 'spin-dash':
    if(event==='onStart'){F('takeoff',a.origin);S('takeoff');S('dash')}
    if(event==='onStep')L('trail',a.previous,c);
    if(event==='onLand'){F('land',c);S('land')}
    if(event==='onHit'){F('hit',a);S('hit')}
    if(event==='onBuff')S('guard');break;
   case 'returning-blade':
    if(event==='onLaunch'){F('launch',a.origin);S('launch');S('outbound')}
    if(event==='onTurn'){F('turn',a.pos);S('turn');S('return')}
    if(event==='onHit'){F('hit',a);S('hit')}
    if(event==='onCatch'||event==='onDissipate'){F('catch',a.pos);S('catch')}break;
   case 'time-rewind':
    if(event==='onMark'){F('anchor',b);S('mark');S('ticking')}
    if(event==='onRewind'){F('departure',a.from);L('trail',a.from,a.to);F('arrival',a.to);S('rewind');if(a.heal>0){F('heal',a.to);S('heal')}}
    if(event==='onCancel'){F('cancel',lookup(a.targetId)??a.snapshot);S('cancel')}break;
   case 'titan-fury':
    if(event==='onBuffStart'){F('transform',b);S('transform')}
    if(event==='onCone'){F(a.critical?'critical':'cleave',a.origin,{angle:a.angle});S(a.critical?'critical':'cleave')}
    if(event==='onSplash'){F('hit',a);S('hit')}
    if(event==='onBuffEnd'){F('restore',d??o);S('restore')}break;
   case 'star-mirror':
    if(event==='onStart'){F('open',b);S('open')}
    if(event==='onIntercept'){F('shatter',a.point);S('shatter')}
    if(event==='onReflect')S('reflect');
    if(event==='onHit'){F('hit',b);S('hit')}
    if(event==='onEnd'){F('close',c??o);S('close')}break;
   case 'frost-path':
    if(event==='onStart'){F('cast',b);S('cast')}
    if(event==='onTick'){F('hit',a);S('hit')}
    if(event==='onFreeze')S('freeze');
    if(event==='onThaw'){F('thaw',a);S('thaw')}
    if(event==='onEnd'){for(let i=0;i<5;i++)F('fade',polar(a.origin,i*.8+.4,a.angle),{angle:a.angle});S('fade')}break;
   case 'thunder-lattice':
    if(event==='onStart'){F('charge',b);S('cast')}
    if(event==='onHit'){L('bolt',a.source,a.target);F('impact',a.target);F('scorch',a.target);S(a.index?'jump':'hit');if(a.index){F('relay',a.source);S('relay')}}
    if(event==='onEnd'){F('end',a.lastPoint);S('end')}break;
   case 'soul-bond':
    if(event==='onStart'){F('cast',a.caster);F('cast',a.partner);S('cast')}
    if(event==='onTransfer'){L('transfer',a.from,a.to);F('impact',a.to);S('transfer');S('impact')}
    if(event==='onEnd'){L(d==='distance'||d==='death'?'snap':'close',a.caster,a.partner);S(d==='expired'?'close':'snap')}break;
   case 'ember-mark':
    if(event==='onMark'){F('ignite',a.target);S('ignite')}
    if(event==='onTick'){F('tick',a);S('tick')}
    if(event==='onBurst'){F('burst',a);S('burst')}
    if(event==='onBurstHit')F('tick',a);
    if(event==='onTransfer'){L('transfer',a,b);S('transfer')}
    if(event==='onFade'){F('fade',a.target);S('fade')}break;
   case 'earth-bulwark':
    if(event==='onStart'){F('cast',b);S('cast')}
    if(event==='onAbsorb'){F('impact',b);S('absorb')}
    if(event==='onEnd'){F('shatter',b);S(a.reason==='broken'?'shatter':'expire')}
    if(event==='onQuake'){F('quake',a.center);S('quake')}break;
   case 'lotus-sanctum':
    if(event==='onStart'){F('bloom',a.position);S('bloom')}
    if(event==='onPulse'){F('pulse',b.position);S('pulse')}
    if(event==='onPetal'){L('petal',a.from,a.to);F('heal',a.to);S('petal');S('heal')}
    if(event==='onEnd'){F('fade',a.position);S('fade')}break;
   case 'starfall-omen':
    if(event==='onStart'){F('cast',b);F('meteor',a.center,{duration:rt.rules.telegraph,startOffset:0});S('cast');S('warning');S('meteor')}
    if(event==='onImpact'){F('impact',a.center);F('crater',a.center);S('impact');for(const v of b??[])if(v.core){F('core',v.point);S('core')}}break;
   case 'purifying-chime':
    if(event==='onStart'){F('bell',o);F('wave',a.center);S('cast')}
    if(event==='onCleanse'){F('cleanse',a.target);F('notes',a.target);S('cleanse');if(a.healed>0){F('heal',a.target);S('heal')}}
    if(event==='onEnd')S('end');break;
   case 'mirror-echo':
    if(event==='onStart'){F('summon',o);S('summon')}
    if(event==='onQueue'){F('queue',a.target);S('queue')}
    if(event==='onStrike'){L(a.critical?'critical':'echo',offset(b.caster,-.5,-.3),a.target);S(a.critical?'critical':'echo')}
    if(event==='onMiss')F('shatter',a.target);
    if(event==='onEnd'){F('shatter',o);S('shatter')}break;
   case 'snare-trap':
    if(event==='onSetup'){F('setup',a.center);S('setup')}
    if(event==='onArm')S('arm');
    if(event==='onTrigger'){F('trigger',a.trap.center);S('trigger')}
    if(event==='onRoot')S('root');
    if(event==='onRootEnd'){F('release',a);S('release')}
    if(event==='onEnd'&&c==='expired'){F('expire',a.center);S('release')}break;
   case 'war-drum':
    if(event==='onStart'){F('cast',c);S('cast')}
    if(event==='onBeat'){F('beat',b);S('beat'+Math.min(3,a.count))}
    if(event==='onProc'){F('proc',c);S('proc')}
    if(event==='onMarkEnd'){F('fade',b);S('fade')}break;
   case 'armor-break':
    if(event==='onStart'){F('charge',b);S('charge')}
    if(event==='onStrike'){L('strike',a.caster,a.target);S('strike')}
    if(event==='onMark'){F('break',a.target);S('break')}
    if(event==='onMarkEnd'){F('expire',a.target);S('expire')}break;
   case 'shadow-exchange':
    if(event==='onStart'){F('depart',a.casterOrigin);F('depart',a.targetOrigin);L('trail',a.casterOrigin,a.targetOrigin);S('depart')}
    if(event==='onSwap'){F('arrive',a.caster);F('arrive',a.target);S('arrive');S('guard')}
    if(event==='onGuardEnd'){F('impact',a.unit);S('end')}break;
   case 'soul-harvest':
    if(event==='onCharge'){F('charge',a.caster);S('charge')}
    if(event==='onStrike'){L('strike',a.caster,a.target);S('strike')}
    if(event==='onKill'){L('soul',a.target,a.caster);F('release',a.caster);S('soul');S('release')}
    if(event==='onCancel'){F('cancel',a.target);S('cancel')}break;
   case 'orbit-blades':
    if(event==='onStart'){F('summon',b);S('summon');S('sweep')}
    if(event==='onHit'){F('slash',a.point);F('spark',a.target);S('hit');S('spark')}
    if(event==='onEnd'){F('recall',d??o);S('recall')}break;
   case 'moon-resonance':
    if(event==='onStart'){F('open',a.center);S('open')}
    if(event==='onShieldGain'){F('gain',a);S('gain')}
    if(event==='onAbsorb'){F('absorb',a);S(c>0?'absorb':'break')}
    if(event==='onShieldLost'){F('fade',a);S('break')}
    if(event==='onEnd'){F('fade',a.center);S('fade')}break;
  }
  return filtered(out)
 }
 function visuals(e){
  const s=rt.state,o=e.owner,by=id=>e.units.find(u=>u.id===id),out=[],now=e.now;
  const F=(key,n,p,more={})=>out.push(at(n,p,{key,loop:true,...more})),L=(key,n,a,b,more={})=>out.push(line(n,a,b,{key,loop:true,...more}));
  if(slug==='singularity'&&s.field)F('field','orbit',s.field.center);
  if(slug==='spin-dash'){if(s.dash){F('spin','spin',o,{angle:s.dash.progress*TAU*2});L('trail','trail',s.dash.origin,o)}if(now<s.buffUntil)F('guard','guard',o)}
  if(slug==='returning-blade'&&s.blade){let b=s.blade;F('blade',b.phase,b.pos,{angle:b.angle});L('trail',b.phase==='outbound'?'trailout':'trailreturn',polar(b.pos,.7,b.angle+Math.PI),b.pos)}
  if(slug==='time-rewind'&&s.mark){F('hourglass','hourglass',by(s.mark.targetId));F('anchor','anchor',s.mark.snapshot)}
  if(slug==='titan-fury'&&s.buff)F('aura','aura',o);
  if(slug==='star-mirror'){if(s.barrier){F('ring','ring',o);for(let j=0;j<s.barrier.remaining;j++)F('mirror'+j,'mirror',polar(o,rt.rules.radius,j*TAU/rt.rules.charges-Math.PI/6))}for(let q of s.reflections)F(q.id,'reflection',q,{angle:Math.atan2(q.target.y-q.y,q.target.x-q.x)})}
  if(slug==='frost-path'){if(s.path){let p=s.path,l=rt.lengthAt(now);for(let i=0;i<5;i++){let n=Math.min(.8,l-i*.8);if(n>0)F('tile'+i,n<.8?'grow':'path',polar(p.origin,i*.8+n/2,p.angle),{angle:p.angle,scaleX:n/.8})}}for(let [id,f] of s.freezes)if(now<f.until)F('freeze'+id,'freeze',offset(by(id),0,-.32))}
  if(slug==='soul-bond'&&s.bond){F('caster','seal',s.bond.caster);F('partner','seal',s.bond.partner);L('link','tether',s.bond.caster,s.bond.partner)}
  if(slug==='ember-mark'&&s.mark)F('mark','mark',s.mark.target);
  if(slug==='earth-bulwark'){if(s.shield)F('armor','armor',o,{opacity:.4+.6*s.shield.remaining/s.shield.capacity});for(let [id,v] of s.slows)if(now<v.until)F('slow'+id,'slow',v.unit)}
  if(slug==='lotus-sanctum'&&s.lamp)F('lamp','lamp',s.lamp.position,{charges:s.lamp.stored});
  if(slug==='starfall-omen'&&s.cast)F('warning','warning',s.cast.center,{progress:Math.min(1,(now-s.cast.start)/(s.cast.end-s.cast.start))});
  if(slug==='purifying-chime'&&s.pulse)F('notes','notes',s.pulse.center);
  if(slug==='mirror-echo'&&s.active){F('mirrorAura','aura',offset(o,-.5,-.3));out.push({kind:'actorGhost',key:'ghost',ownerId:o.id,position:offset(o,-.5,-.3),opacity:.5});for(let q of s.active.queue)F('queue'+q.attackId,'queue',q.target)}
  if(slug==='snare-trap'){if(s.trap)F('trap',s.trap.armed?'armed':'setup',s.trap.center);for(let [id,v] of s.roots)if(now<v.until)F('root'+id,'rooted',v.unit)}
  if(slug==='war-drum'&&s.buff)for(let [id,v] of s.buff.marks)if(!v.done)F('mark'+id,'mark'+Math.min(2,v.count),by(id),{charges:v.count});
  if(slug==='armor-break'){if(s.pending)F('charge','charge',o);for(let [id,v] of s.marks)F('mark'+id,'mark',v.target)}
  if(slug==='shadow-exchange'){if(s.pending){F('caster','shadow',s.pending.caster);F('target','rescued',s.pending.target);L('trail','trail',s.pending.caster,s.pending.target)}for(let [id,g] of s.guards)F('guard'+id,id===o?.id?'guardcaster':'guardtarget',g.unit)}
  if(slug==='soul-harvest'&&s.cast)F('warning','warning',s.cast.target,{progress:Math.min(1,(now-s.cast.start)/(s.cast.due-s.cast.start))});
  if(slug==='orbit-blades'&&s.orbit){for(let [j,b] of s.orbit.blades.entries()){F('sword'+j,'blade',b,{angle:b.angle});L('trail'+j,'trail',polar(b,.5,b.angle+Math.PI),b)}}
  if(slug==='moon-resonance'&&s.field){F('field','field',s.field.center);for(let [id,v] of s.field.shields)if(v>0)F('shield'+id,'shield',by(id),{charges:v})}
  return filtered(out);
 }
 return{cues,visuals}
}
