// Xiyou SFX runtime reference (no dependency; never modifies gameplay state).
export class XiyouSfxPlayer {
  constructor({baseUrl=location.origin, maxConcurrent=8, random=Math.random}={}) {
    this.base=new URL(baseUrl,location.href); this.maxConcurrent=maxConcurrent; this.random=random;
    this.heroes=new Map(); this.buffers=new Map(); this.playing=new Set(); this.last=new Map(); this.executions=new Map();
    this.pending=0; this.muted=false; this.volume=1; this.epoch=0; this.context=null;
  }
  resolve(path){return new URL(path,this.base).href}
  async unlock(){if(!this.context){
      this.context=new (window.AudioContext||window.webkitAudioContext)();
      this.master=this.context.createGain();this.master.gain.value=this.muted?0:this.volume;
      this.limit=this.context.createDynamicsCompressor();
      Object.assign(this.limit.threshold,{value:-4});this.limit.knee.value=0;this.limit.ratio.value=20;
      this.limit.attack.value=.003;this.limit.release.value=.12;
      this.master.connect(this.limit).connect(this.context.destination);
    }
    if(this.context.state!=='running')await this.context.resume();
  }
  setMuted(muted){this.muted=!!muted;if(this.master)this.master.gain.value=this.muted?0:this.volume}
  setVolume(volume){this.volume=Math.max(0,Math.min(1,volume));if(this.master)this.master.gain.value=this.muted?0:this.volume}
  async registerHero(heroDefinition){
    const ref=heroDefinition.audioPack;if(!ref)return false;
    const r=await fetch(this.resolve(ref.manifestUrl));if(!r.ok)throw Error('audio pack unavailable');
    const pack=await r.json();
    if(pack.heroId!==heroDefinition.id||pack.version!==ref.version)throw Error('audio pack version mismatch');
    this.heroes.set(heroDefinition.id,{definition:heroDefinition,ref,tracks:new Map(pack.tracks.map(t=>[t.id,t]))});
    return true;
  }
  async buffer(hero,track) {
    if(!this.buffers.has(track.sha256)){
      const pending=fetch(this.resolve(hero.ref.manifestUrl+'/tracks/'+encodeURIComponent(track.file)))
       .then(r=>{if(!r.ok)throw Error('audio unavailable');return r.arrayBuffer()})
       .then(bytes=>this.context.decodeAudioData(bytes));
      this.buffers.set(track.sha256,pending);
      pending.catch(()=>this.buffers.delete(track.sha256));
    }
    return this.buffers.get(track.sha256);
  }
  // Call for actual gameplay events, after success where relevant; not for render-loop frames.
  async play({heroId,event,skillId=null,actorId,executionId,priority=null}){
    if(this.muted||!this.context||this.context.state!=='running'||actorId==null)return false;
    priority??=({death:5,skill_impact:4,skill_cast:3,passive_proc:2,basic_attack_hit:1})[event]||0;
    const epoch=this.epoch;
    const hero=this.heroes.get(heroId);if(!hero)return false; const d=hero.definition;
    const list=skillId?d.skills.find(s=>s.id===skillId)?.audioEvents
      :event.startsWith('basic_attack_')?d.basicAttack.audioEvents:d.audioEvents;
    const spec=list?.find(e=>e.event===event);if(!spec?.trackIds.length)return false;
    const track=hero.tracks.get(spec.trackIds[Math.floor(this.random()*spec.trackIds.length)]);if(!track)return false;
    const now=performance.now()/1000,key=[heroId,actorId,skillId||'base',event].join('|');
    if(now-(this.last.get(key)??-Infinity)<(spec.cooldownSeconds||0))return false;
    const execution=executionId==null?null:key+'|'+executionId;
    if(execution&&this.executions.has(execution))return false;
    this.last.set(key,now);if(execution)this.executions.set(execution,now);
    if(this.executions.size>4096){for(const [k,t] of this.executions)if(now-t>15)this.executions.delete(k)}
    if(this.pending+this.playing.size>=this.maxConcurrent&&![...this.playing].some(v=>v.priority<priority))return false;
    if(this.pending>=this.maxConcurrent)return false;this.pending++;
    try{
      const buffer=await this.buffer(hero,track);
      if(epoch!==this.epoch||this.muted||this.context.state!=='running'||performance.now()/1000-now>.6)return false;
      if(this.playing.size>=this.maxConcurrent){const old=[...this.playing].sort((a,b)=>a.priority-b.priority||a.start-b.start)[0];if(!old||old.priority>=priority)return false;old.source.stop();this.playing.delete(old)}
      const source=this.context.createBufferSource(), gain=this.context.createGain();source.buffer=buffer;gain.gain.value=spec.gain??.12;
      source.connect(gain).connect(this.master);
      const entry={source,priority,start:now};source.onended=()=>{this.playing.delete(entry);source.disconnect();gain.disconnect()};
      this.playing.add(entry);source.start();return true;
    }catch(e){console.warn('SFX unavailable',e);return false}finally{this.pending--}
  }
  resetBattle(){this.epoch++;for(const p of this.playing){try{p.source.stop()}catch{}}this.playing.clear();this.last.clear();this.executions.clear()}
}
