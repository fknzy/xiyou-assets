/** Read-only Node.js asset service. Shares immutable releases with model_server.py. */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, statSync, existsSync, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute, extname, sep, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import yauzl from 'yauzl';

const ROOT = dirname(fileURLToPath(import.meta.url));
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const VERSIONED = /\/\d+\.\d+\.\d+(?:\/|$)/;
const sha = b => createHash('sha256').update(b).digest('hex');
const json = d => Buffer.from(JSON.stringify(d, null, 2));
const JSON_TYPE = 'application/json; charset=utf-8';
const MIME = { '.json':'application/json', '.png':'image/png', '.webp':'image/webp',
  '.mp3':'audio/mpeg', '.zip':'application/zip', '.js':'text/javascript',
  '.mjs':'application/javascript; charset=utf-8', '.md':'text/markdown',
  '.txt':'text/plain', '.svg':'image/svg+xml', '.html':'text/html; charset=utf-8' };
const check = (id, version) => {
  if (!ID.test(id) || !VERSION.test(version)) throw Error('invalid id or version');
};
const isInside = (root, p) => {
  const rel = relative(root, p);
  return rel !== '..' && !rel.startsWith('..'+sep) && !isAbsolute(rel);
};

// Only extract the catalogued member. yauzl streams DEFLATE through native zlib.
function readZipMember(path,row){
  return new Promise((resolve,reject)=>{
    yauzl.open(path,{lazyEntries:true,autoClose:true,validateEntrySizes:true},(error,zip)=>{
      if(error)return reject(error);
      let matched=false;
      const fail=error=>{zip.close();reject(error)};
      zip.on('error',fail);
      zip.on('end',()=>{if(!matched)reject(Error('missing archive member'))});
      zip.on('entry',entry=>{
        if(entry.fileName!==row.member){zip.readEntry();return}
        matched=true;
        if(entry.uncompressedSize!==row.bytes)return fail(Error('archive size mismatch'));
        zip.openReadStream(entry,(error,stream)=>{
          if(error)return fail(error);
          let size=0; const chunks=[];
          stream.on('error',fail);
          stream.on('data',chunk=>{
            size+=chunk.length;
            if(size>row.bytes){stream.destroy(Error('archive size mismatch'));return}
            chunks.push(chunk);
          });
          stream.on('end',()=>{
            zip.close();
            const b=Buffer.concat(chunks,size);
            if(b.length!==row.bytes||sha(b)!==row.sha256)return reject(Error('packed asset integrity mismatch'));
            resolve(b);
          });
        });
      });
      zip.readEntry();
    });
  });
}

class Data {
  constructor(root) {
    this.root = realpathSync(root);
    this.files = new Map();
    this.dynamic = new Map();
    this.refs = new Map();
    this.packed = existsSync(join(this.root, 'packed_assets.json')) ? this.read('packed_assets.json') : {};
    for (const [name,row] of Object.entries(this.packed)) {
      this.path(name);
      if (!this.loose(row.archive)) throw Error('missing packed archive: '+name);
      if (!Number.isSafeInteger(row.bytes) || row.bytes < 0 || !/^[0-9a-f]{64}$/.test(row.sha256)) throw Error('invalid packed asset metadata');
    }
    this.content = this.read('content-store/catalog.json');
    this.models = this.read('model-store/catalog.json');
    this.audio = this.read('audio-store/catalog.json');
    this.value('/api/health', {ok:true,schemaVersion:1,hotReload:false,models:Object.keys(this.models).length,contentHeroes:Object.keys(this.content).length});
    this.value('/api/models', {schemaVersion:1,models:Object.values(this.models)});
    this.value('/api/audio/manifest', {schemaVersion:1,heroes:Object.values(this.audio)});
    this.file('/api/audio/player.js','audio-store/player.js');
    for (const [id,e] of Object.entries(this.models)) {
      check(id,e.version);
      const rev='model-store/'+id+'/'+e.version, base='/api/models/'+id+'/'+e.version;
      this.value(base,this.modelManifest(id,e.version));
      this.value('/api/models/'+id,e);
      for (const url of [base,'/api/models/'+id]) {
        this.file(url+'/sprite.png',rev+'/sprite.png');this.file(url+'/download',rev+'/model.zip');
      }
    }
    for (const [id,e] of Object.entries(this.content)) {
      check(id,e.version);
      const base='/api/content/heroes/'+id+'/'+e.version, rev='content-store/'+id+'/'+e.version;
      const doc=this.read(rev+'/hero.json'), detail=this.heroDetail(id,e.version);
      for (const url of [base,'/api/content/heroes/'+id]) {
        this.file(url,rev+'/hero.json');this.file(url+'/definition',rev+'/hero.json');this.file(url+'/download',rev+'/content.zip');
        this.value(url+'/detail',detail);
        for (const fx of doc.visualEffects??[]) this.file(url+'/effects/'+fx.file,rev+'/effects/'+fx.file);
      }
    }
    for (const [id,e] of Object.entries(this.audio)) {
      check(id,e.version);
      const rev='audio-store/'+id+'/'+e.version, doc=this.read(rev+'/audio.json');
      for (const url of ['/api/audio/heroes/'+id+'/'+e.version,'/api/audio/heroes/'+id]) {
        this.file(url,rev+'/audio.json');this.file(url+'/download',rev+'/'+id+'-audio.zip');
        for (const track of doc.tracks) this.file(url+'/tracks/'+track.file,rev+'/'+track.file);
      }
    }
    for (const [kind,store,key,def] of [
      ['equipment','equipment-store','equipment','equipment.json'],
      ['commander-equipment','commander-equipment-store','equipment','equipment.json'],
      ['reinforcements','reinforcement-store','reinforcements','skill.json']]) {
      const cat=this.read(store+'/catalog.json');
      this.value('/api/'+kind,cat);this.value('/api/'+kind+'/manifest',cat);
      for (const e of cat[key]) {
        check(e.id,e.version);
        const rev=store+'/'+e.id+'/'+e.version, doc=this.read(rev+'/'+def);
        for (const url of ['/api/'+kind+'/'+e.id+'/'+e.version,'/api/'+kind+'/'+e.id]) {
          this.file(url,rev+'/'+def);this.file(url+'/download',rev+'/'+(key==='reinforcements'?'skill.zip':'equipment.zip'));
          for (const [suffix,f] of [['docs','README.md'],['implementation','implementation.mjs'],['demo','demo.json']])
            if (this.loose(rev+'/'+f)) this.file(url+'/'+suffix,rev+'/'+f);
          for (const [segment,items] of [['effects',doc.visualEffects??[]],['sounds',doc.audioTracks??[]],['icons',doc.icon?[doc.icon]:[]]])
            for (const item of items) this.file(url+'/'+segment+'/'+item.file,rev+'/'+item.file);
          if (this.exists(rev+'/icon.png')) this.file(url+'/icons/icon.png',rev+'/icon.png');
        }
      }
    }
    const bg=this.read('background-store/catalog.json');
    this.value('/api/backgrounds',bg);this.value('/api/backgrounds/manifest',bg);
    for (const e of [...bg.backgrounds,...(bg.landscapeBackgrounds??[])]) {
      check(e.id,e.version);
      const rev='background-store/'+e.id+'/'+e.version;
      for (const url of ['/api/backgrounds/'+e.id+'/'+e.version,'/api/backgrounds/'+e.id]) {
        this.file(url,rev+'/background.json');this.file(url+'/image.png',rev+'/'+e.id+'.png');this.file(url+'/thumb.webp',rev+'/thumb.webp');
      }
    }
    const aug=this.read('augment-effects-store/catalog.json');
    this.value('/api/augment-effects',aug);this.value('/api/augment-effects/manifest',aug);
    for (const e of aug.effects) {
      check(e.id,e.version);
      const rev='augment-effects-store/'+e.id+'/'+e.version,url='/api/augment-effects/'+e.id+'/'+e.version;
      this.file(url,rev+'/effect.json');if(this.loose(rev+'/effect.zip'))this.file(url+'/download',rev+'/effect.zip');
    }
    for (const kind of ['core-sdk','commander-sdk']) {
      const v='1.0.0',rev=kind+'/'+v,base='/api/'+kind+'/'+v;
      this.file('/api/'+kind+'/manifest',rev+'/manifest.json');
      for(const [suffix,f] of [['manifest','manifest.json'],['download','sdk.zip'],['docs','CODEX接入.md'],['assets','assets.json']])
        if(this.loose(rev+'/'+f))this.file(base+'/'+suffix,rev+'/'+f);
    }
    const release=this.read('skill-content/latest.json').version;
    if(!VERSION.test(release))throw Error('invalid release');
    const rev='skill-content/'+release,base='/api/skill-content/'+release,manifest=this.read(rev+'/manifest.json');
    this.file('/api/skill-content/manifest',rev+'/manifest.json');
    for(const [suffix,f] of [['manifest','manifest.json'],['hero-routes','hero-routes.json'],['assets','assets.json']])this.file(base+'/'+suffix,rev+'/'+f);
    for(const [id,r] of Object.entries(this.read(rev+'/hero-routes.json').heroes)){
      check(id,r.version);this.file(base+'/heroes/'+id+'/'+r.version+'/route',rev+'/heroes/'+id+'/'+r.version+'/route.json');
    }
    for(const m of manifest.modules){
      check(m.id,m.version);if(!['hero','equipment','reinforcement'].includes(m.category))throw Error('invalid module category');
      const mod=m.category+'/'+m.id+'/'+m.version,url='/api/skill-content/modules/'+mod;
      this.file(url+'/manifest','skill-modules/modules/'+mod+'/manifest.json');this.file(url+'/download','skill-modules/modules/'+mod+'/package.zip');
    }
    this.value('/api/ai-allstars/manifest',{schemaVersion:1,models:[]});
    this.rows=Object.values(this.content).map(e=>{
      const m=this.models[e.modelId],base='/api/content/heroes/'+e.id+'/'+e.version;
      const role=this.read('content-store/'+e.id+'/'+e.version+'/hero.json').role;
      return {...e,manifestUrl:base,definitionUrl:base,detailUrl:base+'/detail',definitionSha256:this.ref('content-store/'+e.id+'/'+e.version+'/hero.json',base,'application/json').sha256,modelVersion:m.version,modelManifestUrl:'/api/models/'+m.id+'/'+m.version,...(typeof role==='string'&&role?{role}:{})};
    });
  }
  path(rel) {
    const p=resolve(this.root,rel);
    if(!isInside(this.root,p))throw Error('asset outside root');
    // Check each existing component, including symlinked parents, before access.
    let q=p;while(!existsSync(q)){const parent=dirname(q);if(parent===q)throw Error('missing root');q=parent}
    if(!isInside(this.root,realpathSync(q)))throw Error('asset outside root');
    return p;
  }
  loose(rel){const p=this.path(rel);return existsSync(p)&&statSync(p).isFile()}
  exists(rel){return this.loose(rel)||Object.hasOwn(this.packed,rel)}
  read(rel){return JSON.parse(readFileSync(this.path(rel),'utf8'))}
  ref(rel,url,mime){
    let info=this.refs.get(rel);
    if(!info){
      if(this.loose(rel)){const b=readFileSync(this.path(rel));info={bytes:b.length,sha256:sha(b)}}
      else {const row=this.packed[rel];if(!row)throw Error('missing asset: '+rel);info={bytes:row.bytes,sha256:row.sha256}}
      this.refs.set(rel,info);
    }
    return {url,...info,contentType:mime};
  }
  file(url,rel){if(!this.exists(rel))throw Error('missing asset: '+rel);this.files.set(url,rel)}
  value(url,doc){this.dynamic.set(url,json(doc))}
  async bytes(rel){
    if(this.loose(rel))return readFile(this.path(rel));
    const row=this.packed[rel];if(!row)throw Error('missing asset');
    return readZipMember(this.path(row.archive),row);
  }
  modelManifest(id,version){
    const rev='model-store/'+id+'/'+version,base='/api/models/'+id+'/'+version,d=this.read(rev+'/model.json');
    const image=this.ref(rev+'/sprite.png',base+'/sprite.png','image/png'),pkg=this.ref(rev+'/model.zip',base+'/download','application/zip');
    return {...d,imageUrl:image.url,imageSha256:image.sha256,manifestUrl:base,downloadUrl:pkg.url,bytes:pkg.bytes,sha256:pkg.sha256,atlas:image,assets:[image],package:pkg};
  }
  heroDetail(id,version){
    const rev='content-store/'+id+'/'+version,base='/api/content/heroes/'+id+'/'+version,d=this.read(rev+'/hero.json');
    const definition=this.ref(rev+'/hero.json',base,'application/json');
    const visualEffects=(d.visualEffects??[]).map(e=>({...e,...this.ref(rev+'/effects/'+e.file,base+'/effects/'+e.file,'image/png')}));
    let audio=d.audioPack??null,tracks=[];
    if(audio){
      const p='audio-store/'+audio.id+'/'+audio.version,a=this.read(p+'/audio.json'),url='/api/audio/heroes/'+audio.id+'/'+audio.version;
      tracks=a.tracks.map(t=>({...t,...this.ref(p+'/'+t.file,url+'/tracks/'+t.file,'audio/mpeg')}));
      audio={...audio,manifest:this.ref(p+'/audio.json',url,'application/json'),tracks};
    }
    return {...d,definition,definitionUrl:base,definitionSha256:definition.sha256,modelManifestUrl:d.modelVersion?'/api/models/'+d.modelId+'/'+d.modelVersion:null,visualEffects,audioPack:audio,audioTracks:tracks};
  }
  directory(params){
    let rows=this.rows;
    if(![...params].length)return {schemaVersion:1,heroes:rows};
    for(const k of params.keys())if(params.getAll(k).length!==1)throw Error('duplicate parameter');
    const q=(params.get('q')??params.get('search')??'').trim().toLowerCase();
    if([...q].length>128)throw Error('search too long');
    rows=rows.filter(r=>!q||r.name.toLowerCase().includes(q)||r.id.toLowerCase().includes(q)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    const snap=sha(json(rows)),rawLimit=params.get('limit')??'50',limit=Number(rawLimit);
    if(!/^\s*[+-]?\d+\s*$/.test(rawLimit)||!Number.isInteger(limit)||limit<1||limit>200)throw Error('invalid limit');
    let offset=0;const token=params.get('cursor');
    if(token){
      if(token.length>512)throw Error('invalid cursor');
      const c=JSON.parse(Buffer.from(token,'base64url').toString('utf8'));
      if(c.snapshot!==snap||c.q!==q||!Number.isInteger(c.offset)||c.offset<0||c.offset>rows.length)throw Error('invalid cursor');
      offset=c.offset;
    }
    const next=offset+limit;
    return {schemaVersion:1,heroes:rows.slice(offset,next),total:rows.length,nextCursor:next<rows.length?Buffer.from(JSON.stringify({snapshot:snap,q,offset:next})).toString('base64url'):null,snapshot:snap};
  }
}
export function createAssetServer({root=ROOT}={}){
  const data=new Data(root);
  const server=createServer(async(req,res)=>{
    const send=(status,body,type=JSON_TYPE,cache='no-cache')=>{
      const etag='"'+sha(body)+'"',same=status===200&&req.headers['if-none-match']===etag;
      res.writeHead(same?304:status,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Allow-Headers':'If-None-Match','Access-Control-Expose-Headers':'ETag, Content-Length','Content-Type':type,'Content-Length':same?0:body.length,ETag:etag,'Cache-Control':cache,'X-Content-Type-Options':'nosniff'});
      res.end(req.method==='HEAD'||same||status===204?undefined:body);
    };
    if(req.method==='OPTIONS')return send(204,Buffer.alloc(0));
    if(!['GET','HEAD'].includes(req.method))return send(405,json({error:'read_only'}));
    let url;
    try{url=new URL(req.url,'http://localhost')}catch{return send(400,json({error:'invalid_query'}))}
    const path=url.pathname.replace(/\/+$/,'')||'/';
    if(path==='/api/content/manifest'||path==='/api/content/heroes'){
      try{return send(200,json(data.directory(url.searchParams)))}catch{return send(400,json({error:'invalid_query'}))}
    }
    if(data.dynamic.has(path))return send(200,data.dynamic.get(path));
    if(data.files.has(path)){
      const rel=data.files.get(path);
      try{return send(200,await data.bytes(rel),MIME[extname(rel)]??'application/octet-stream',VERSIONED.test(path)?'public, max-age=31536000, immutable':'no-cache')}
      catch(error){console.error('Asset read failed:',rel,error.message);return send(404,json({error:'missing_asset'}))}
    }
    if(['/','/index.html','/backgrounds','/equipment','/reinforcements','/commander-equipment','/script-heroes','/resource-contract-check'].includes(path)||['/equipment/','/reinforcements/','/commander-equipment/'].some(p=>path.startsWith(p)))
      return send(200,await readFile(join(ROOT,'index.html')),'text/html; charset=utf-8');
    return send(404,json({error:'not_found'}));
  });
  return {server,data};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const {values}=parseArgs({options:{host:{type:'string',default:'127.0.0.1'},port:{type:'string',default:'8765'},'data-root':{type:'string',default:ROOT}}});
  const port=Number(values.port);
  if(!Number.isInteger(port)||port<0||port>65535)throw Error('invalid port');
  const {server,data}=createAssetServer({root:values['data-root']});
  server.listen(port,values.host,128,()=>console.log('Xiyou assets (Node.js): http://'+values.host+':'+server.address().port+' ('+Object.keys(data.content).length+' heroes)'));
}
