import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createAssetServer } from '../model-server.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
test('Node resource API: pinned definitions, all references, paging and HTTP semantics', {timeout:180000},async()=>{
  const {server,data}=createAssetServer();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const fetcher=async(path,options)=>{assert(path.startsWith('/'));const r=await fetch(base+path,options);assert.equal(r.status,200,path);return r};
  const get=async p=>Buffer.from(await (await fetcher(p)).arrayBuffer());
  const js=async p=>JSON.parse(await get(p));
  try{
    const health=await js('/api/health'),catalog=(await js('/api/content/manifest')).heroes;
    assert.equal(health.contentHeroes,29);assert.equal(catalog.length,29);
    const pages=[];let path='/api/content/manifest?limit=7';
    while(path){const p=await js(path);pages.push(...p.heroes);path=p.nextCursor?'/api/content/manifest?limit=7&cursor='+p.nextCursor:null}
    assert.equal(pages.length,catalog.length);assert.deepEqual(pages.map(h=>h.id).sort(),catalog.map(h=>h.id).sort());
    assert.deepEqual(pages,[...catalog].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0));
    assert.deepEqual((await js('/api/content/heroes')).heroes,catalog);
    assert.equal((await js('/api/content/manifest?q=孙悟空')).heroes[0].id,'wukong');
    assert.equal((await fetch(base+'/api/content/manifest?limit=0')).status,400);
    assert.equal((await fetch(base+'/api/content/manifest?q=a&q=b')).status,400);
    const release=await js('/api/skill-content/manifest');
    let raw=await get(release.heroRoutesUrl);assert.equal(sha(raw),release.heroRoutesSha256);const routes=JSON.parse(raw);
    raw=await get(release.assetsUrl);assert.equal(sha(raw),release.assetsSha256);const assets=JSON.parse(raw);
    assert.equal(Object.keys(routes.heroes).length,29);assert.equal(assets.heroes.length,29);
    const docs=[release,assets,{heroes:catalog},await js('/api/audio/manifest'),await js('/api/models'),await js('/api/core-sdk/manifest'),await js('/api/commander-sdk/manifest'),await js('/api/commander-sdk/1.0.0/assets')];
    for(const h of catalog){
      const b=await get(h.definitionUrl);assert.equal(sha(b),h.definitionSha256,h.id);assert.equal(h.definitionSha256,routes.heroes[h.id].definitionSha256,h.id);
      assert.equal(typeof h.role,'string',h.id);assert.equal(h.role,JSON.parse(b).role,h.id);
      docs.push(await js(h.detailUrl),await js(h.modelManifestUrl));
    }
    for(const m of release.modules)docs.push(await js(m.manifestUrl));
    for(const [endpoint,key] of [['equipment','equipment'],['commander-equipment','equipment'],['reinforcements','reinforcements'],['augment-effects','effects'],['backgrounds','backgrounds']]){
      const cat=await js('/api/'+endpoint+'/manifest');docs.push(cat);
      for(const entry of [...cat[key],...(cat.landscapeBackgrounds??[])]){
        const b=await get(entry.manifestUrl??entry.detailUrl);if(entry.definitionSha256)assert.equal(sha(b),entry.definitionSha256,entry.id);
        docs.push(JSON.parse(b));
      }
    }
    const refs=new Map();
    const walk=obj=>{
      if(Array.isArray(obj)){obj.forEach(walk);return}
      if(!obj||typeof obj!=='object')return;
      const url=obj.url??obj.downloadUrl;
      if(obj.sha256&&Number.isInteger(obj.bytes)&&typeof url==='string'&&url.startsWith('/api/')){
        const val=[obj.sha256,obj.bytes];if(refs.has(url))assert.deepEqual(refs.get(url),val,url);refs.set(url,val);
      }
      Object.values(obj).forEach(walk);
    };
    docs.forEach(walk);
    const entries=[...refs];for(let i=0;i<entries.length;i+=6)await Promise.all(entries.slice(i,i+6).map(async([url,[hash,size]])=>{
      const b=await get(url);assert.equal(b.length,size,url);assert.equal(sha(b),hash,url);
    }));
    const eg=catalog[0].definitionUrl,r=await fetcher(eg),etag=r.headers.get('etag'),n=Number(r.headers.get('content-length'));
    await r.arrayBuffer();
    const head=await fetcher(eg,{method:'HEAD'});assert.equal(Number(head.headers.get('content-length')),n);assert.equal(head.headers.get('etag'),etag);assert.equal((await head.arrayBuffer()).byteLength,0);
    const same=await fetch(base+eg,{headers:{'If-None-Match':etag}});assert.equal(same.status,304);assert.equal((await same.arrayBuffer()).byteLength,0);
    assert.match(head.headers.get('cache-control'),/immutable/);assert.equal(head.headers.get('access-control-allow-origin'),'*');
    assert.equal((await fetch(base+eg,{method:'OPTIONS'})).status,204);
    assert.equal((await fetch(base+eg,{method:'POST'})).status,405);
    assert.equal((await fetch(base+'/api/does-not-exist')).status,404);
    console.log('PASS:',refs.size,'immutable HTTP references,',data.files.size,'file routes,',data.dynamic.size,'dynamic routes');
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
});
