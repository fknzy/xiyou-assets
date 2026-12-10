"""Verify catalogue references through a real temporary loopback HTTP server."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Thread
import hashlib,json,sys,urllib.request,urllib.error,zipfile,re
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from model_server import Data,Server,Handler
ROOT=Path(__file__).resolve().parents[1]
class Quiet(Handler):
    def log_message(self,*args):pass

def sha(raw):return hashlib.sha256(raw).hexdigest()
def check(root=ROOT):
    data=Data(root)
    with Server(('127.0.0.1',0),Quiet) as server:
        server.data=data
        th=Thread(target=server.serve_forever,daemon=True);th.start()
        base='http://127.0.0.1:'+str(server.server_port)
        def get(path):
            assert path.startswith('/'),path
            with urllib.request.urlopen(base+path,timeout=15) as r:return r.read()
        def js(path):return json.loads(get(path))
        assert js('/api/health')['contentHeroes']==29
        catalog=js('/api/content/manifest')['heroes'];assert len(catalog)==29
        pages=[];path='/api/content/manifest?limit=7'
        while path:
            p=js(path);pages.extend(p['heroes']);path='/api/content/manifest?limit=7&cursor='+p['nextCursor'] if p['nextCursor'] else None
        assert len(pages)==len(catalog)
        assert sorted(pages,key=lambda r:r['id'])==sorted(catalog,key=lambda r:r['id'])
        assert js('/api/content/heroes')['heroes']==catalog
        release=js('/api/skill-content/manifest')
        raw=get(release['heroRoutesUrl']);assert sha(raw)==release['heroRoutesSha256']
        raw=get(release['assetsUrl']);assert sha(raw)==release['assetsSha256']
        routes=json.loads(get(release['heroRoutesUrl']));assets=json.loads(raw)
        assert len(routes['heroes'])==len(assets['heroes'])==29
        docs=[release,assets,{'heroes':catalog},js('/api/audio/manifest'),js('/api/models'),js('/api/core-sdk/manifest'),js('/api/commander-sdk/manifest'),js('/api/commander-sdk/1.0.0/assets')]
        for h in catalog:
            raw=get(h['definitionUrl'])
            assert sha(raw)==h['definitionSha256']==routes['heroes'][h['id']]['definitionSha256'],h['id']
            assert isinstance(h['role'],str) and h['role']==json.loads(raw)['role'],h['id']
            docs.append(js(h['detailUrl']));docs.append(js(h['modelManifestUrl']))
        for m in release['modules']:
            raw=get(m['manifestUrl']);docs.append(json.loads(raw))
        for endpoint,key in [('equipment','equipment'),('commander-equipment','equipment'),('reinforcements','reinforcements'),('augment-effects','effects'),('backgrounds','backgrounds')]:
            cat=js(f'/api/{endpoint}/manifest');docs.append(cat)
            for entry in cat[key]+cat.get('landscapeBackgrounds',[]):
                url=entry.get('manifestUrl',entry.get('detailUrl'))
                raw=get(url)
                if entry.get('definitionSha256'):assert sha(raw)==entry['definitionSha256'],entry['id']
                docs.append(json.loads(raw))
        refs={}
        def walk(obj):
            if isinstance(obj,dict):
                if 'sha256' in obj and 'bytes' in obj and str(obj.get('url',obj.get('downloadUrl',''))).startswith('/api/'):
                    key=obj.get('url',obj.get('downloadUrl'));val=(obj['sha256'],obj['bytes']);assert key not in refs or refs[key]==val,(key,refs.get(key),val)
                    refs[key]=val
                for v in obj.values():walk(v)
            elif isinstance(obj,list):
                for v in obj:walk(v)
        for doc in docs:walk(doc)
        def verify_ref(item):
            url,(hash_,size)=item
            raw=get(url)
            assert len(raw)==size and sha(raw)==hash_,url
        with ThreadPoolExecutor(max_workers=6) as pool:list(pool.map(verify_ref,refs.items()))
        eg=catalog[0]['definitionUrl']
        with urllib.request.urlopen(base+eg) as r:etag=r.headers['ETag']
        try:urllib.request.urlopen(urllib.request.Request(base+eg,headers={'If-None-Match':etag}))
        except urllib.error.HTTPError as e:assert e.code==304
        else:raise AssertionError('ETag expected 304')
        server.shutdown();th.join()
        return len(refs),len(data.files),len(data.dynamic)
if __name__=='__main__':
    refs,files,dynamic=check();print(f'PASS: {refs} immutable file hashes/byte counts verified over HTTP, {files} file routes, {dynamic} dynamic routes.')
