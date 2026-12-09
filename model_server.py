"""Read-only standalone resource server for the curated public starter data."""
import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import mimetypes
import re
import resource_contract as rc
import asset_io

ROOT=Path(__file__).resolve().parent
ID=re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')
VERSION=re.compile(r'\d{1,4}\.\d{1,4}\.\d{1,4}\Z')
def read(path): return json.loads(path.read_text(encoding='utf-8'))
def encoded(doc):return rc.encoded(doc)
def valid_id(key):return isinstance(key,str) and bool(ID.fullmatch(key))
def valid_version(key):return isinstance(key,str) and bool(VERSION.fullmatch(key))

class Data:
    def __init__(self,root):
        self.root=root.resolve()
        rc.ROOT=self.root
        asset_io.configure(self.root)
        self.files={}
        self.dynamic={}
        self.content=read(self.root/'content-store/catalog.json')
        self.models=read(self.root/'model-store/catalog.json')
        self.audio=read(self.root/'audio-store/catalog.json')
        self.value('/api/health',{'ok':True,'schemaVersion':1,'hotReload':False,'models':len(self.models),'contentHeroes':len(self.content)})
        self.value('/api/models',{'schemaVersion':1,'models':list(self.models.values())})
        self.value('/api/audio/manifest',{'schemaVersion':1,'heroes':list(self.audio.values())})
        self.file('/api/audio/player.js','audio-store/player.js')
        for key,e in self.models.items():
            self.check(key,e['version'])
            rev=Path('model-store')/key/e['version']
            base=f'/api/models/{key}/{e["version"]}'
            self.dynamic[base]=lambda k=key,v=e['version']:rc.model_manifest(k,v)
            self.value('/api/models/'+key,e)
            for url in (base,'/api/models/'+key):
                self.file(url+'/sprite.png',rev/'sprite.png')
                self.file(url+'/download',rev/'model.zip')
        for key,e in self.content.items():
            self.check(key,e['version'])
            base=f'/api/content/heroes/{key}/{e["version"]}'
            rev=Path('content-store')/key/e['version']
            doc=read(self.root/rev/'hero.json')
            for url in (base,'/api/content/heroes/'+key):
                self.file(url,rev/'hero.json')
                self.file(url+'/definition',rev/'hero.json')
                self.file(url+'/download',rev/'content.zip')
                self.dynamic[url+'/detail']=lambda k=key,v=e['version']:rc.hero_detail(k,v)
                for effect in doc.get('visualEffects',[]):
                    self.file(url+'/effects/'+effect['file'],rev/'effects'/effect['file'])
        for key,e in self.audio.items():
            self.check(key,e['version'])
            rev=Path('audio-store')/key/e['version']
            doc=read(self.root/rev/'audio.json')
            for url in (f'/api/audio/heroes/{key}/{e["version"]}',f'/api/audio/heroes/{key}'):
                self.file(url,rev/'audio.json')
                self.file(url+'/download',rev/(key+'-audio.zip'))
                for track in doc['tracks']:self.file(url+'/tracks/'+track['file'],rev/track['file'])
        for kind,store,listkey,defname in [('equipment','equipment-store','equipment','equipment.json'),
            ('commander-equipment','commander-equipment-store','equipment','equipment.json'),
            ('reinforcements','reinforcement-store','reinforcements','skill.json')]:
            cat=read(self.root/store/'catalog.json')
            self.value(f'/api/{kind}',cat)
            self.value(f'/api/{kind}/manifest',cat)
            for e in cat[listkey]:
                key,version=e['id'],e['version'];self.check(key,version)
                rev=Path(store)/key/version
                doc=read(self.root/rev/defname)
                for url in (f'/api/{kind}/{key}/{version}',f'/api/{kind}/{key}'):
                    self.file(url,rev/defname)
                    self.file(url+'/download',rev/('skill.zip' if listkey=='reinforcements' else 'equipment.zip'))
                    for suffix,f in [('docs','README.md'),('implementation','implementation.mjs'),('demo','demo.json')]:
                        if (self.root/rev/f).is_file():self.file(url+'/'+suffix,rev/f)
                    for segment,items in [('effects',doc.get('visualEffects',[])),('sounds',doc.get('audioTracks',[])),('icons',[doc['icon']] if doc.get('icon') else [])]:
                        for item in items:self.file(url+'/'+segment+'/'+item['file'],rev/item['file'])
                    if asset_io.exists(self.root/rev/'icon.png'):self.file(url+'/icons/icon.png',rev/'icon.png')
        bg=read(self.root/'background-store/catalog.json')
        self.value('/api/backgrounds',bg);self.value('/api/backgrounds/manifest',bg)
        for e in bg['backgrounds']+bg.get('landscapeBackgrounds',[]):
            key,v=e['id'],e['version'];self.check(key,v)
            rev=Path('background-store')/key/v
            for url in (f'/api/backgrounds/{key}/{v}',f'/api/backgrounds/{key}'):
                self.file(url,rev/'background.json');self.file(url+'/image.png',rev/(key+'.png'));self.file(url+'/thumb.webp',rev/'thumb.webp')
        aug=read(self.root/'augment-effects-store/catalog.json')
        self.value('/api/augment-effects',aug);self.value('/api/augment-effects/manifest',aug)
        for e in aug['effects']:
            k,v=e['id'],e['version'];self.check(k,v)
            rev=Path('augment-effects-store')/k/v
            url=f'/api/augment-effects/{k}/{v}'
            self.file(url,rev/'effect.json')
            if (self.root/rev/'effect.zip').is_file():self.file(url+'/download',rev/'effect.zip')
        for kind in ('core-sdk','commander-sdk'):
            v='1.0.0';rev=Path(kind)/v
            base=f'/api/{kind}/{v}'
            self.file('/api/'+kind+'/manifest',rev/'manifest.json')
            for suffix,f in [('manifest','manifest.json'),('download','sdk.zip'),('docs','CODEX接入.md'),('assets','assets.json')]:
                if (self.root/rev/f).is_file():self.file(base+'/'+suffix,rev/f)
        release=read(self.root/'skill-content/latest.json')['version']
        if not valid_version(release):raise ValueError('invalid release')
        rev=Path('skill-content')/release
        base=f'/api/skill-content/{release}'
        man=read(self.root/rev/'manifest.json')
        self.file('/api/skill-content/manifest',rev/'manifest.json')
        for suffix,f in [('manifest','manifest.json'),('hero-routes','hero-routes.json'),('assets','assets.json')]:
            self.file(base+'/'+suffix,rev/f)
        routes=read(self.root/rev/'hero-routes.json')
        for key,r in routes['heroes'].items():
            v=r['version'];self.check(key,v)
            self.file(f'{base}/heroes/{key}/{v}/route',rev/'heroes'/key/v/'route.json')
        for m in man['modules']:
            k,v,c=m['id'],m['version'],m['category'];self.check(k,v)
            if c not in ('hero','equipment','reinforcement'):raise ValueError('invalid module category')
            mod=Path('skill-modules/modules')/c/k/v
            url=f'/api/skill-content/modules/{c}/{k}/{v}'
            self.file(url+'/manifest',mod/'manifest.json')
            self.file(url+'/download',mod/'package.zip')
    @staticmethod
    def check(key,v):
        if not valid_id(key) or not valid_version(v):raise ValueError('invalid id or version')
    def file(self,url,path):
        p=(self.root/path).resolve()
        if not p.is_relative_to(self.root) or not asset_io.exists(p):raise ValueError('missing or outside curated data: '+str(path))
        self.files[url]=p
    def value(self,url,value):self.dynamic[url]=lambda v=value:v

class Handler(BaseHTTPRequestHandler):
    server_version='XiyouAssets/1'
    def send_body(self,status,body,ctype='application/json; charset=utf-8',cache='no-cache'):
        etag='"'+rc.digest(body)+'"'
        same=status==200 and self.headers.get('If-None-Match')==etag
        self.send_response(304 if same else status)
        self.send_header('Access-Control-Allow-Origin','*')
        self.send_header('Access-Control-Allow-Methods','GET, HEAD, OPTIONS')
        self.send_header('Access-Control-Allow-Headers','If-None-Match')
        self.send_header('Access-Control-Expose-Headers','ETag, Content-Length')
        self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(0 if same else len(body)))
        self.send_header('ETag',etag);self.send_header('Cache-Control',cache)
        self.end_headers()
        if self.command!='HEAD' and not same:self.wfile.write(body)
    def do_OPTIONS(self):self.send_body(204,b'')
    def do_HEAD(self):self.do_GET()
    def do_GET(self):
        url=urlsplit(self.path); path=url.path.rstrip('/') or '/'
        data=self.server.data
        try:
            if path in ('/api/content/manifest','/api/content/heroes'):
                result=rc.directory(data.content,data.models,parse_qs(url.query,keep_blank_values=True))
                return self.send_body(200,encoded(result))
            if path in data.files:
                p=data.files[path];mime=mimetypes.guess_type(str(p))[0] or 'application/octet-stream'
                if p.suffix=='.mjs':mime='application/javascript; charset=utf-8'
                return self.send_body(200,asset_io.read_bytes(p),mime,
                                      'public, max-age=31536000, immutable' if re.search(r'/\d+\.\d+\.\d+(?:/|$)',path) else 'no-cache')
            if path in data.dynamic:return self.send_body(200,encoded(data.dynamic[path]()))
            if path=='/api/ai-allstars/manifest':return self.send_body(200,encoded({'schemaVersion':1,'models':[]}))
            if path in ('/','/index.html','/backgrounds','/equipment','/reinforcements','/commander-equipment','/script-heroes','/resource-contract-check') or path.startswith(('/equipment/','/reinforcements/','/commander-equipment/')):
                # A small public overview, rather than private art/authoring labs.
                return self.send_body(200,(ROOT/'index.html').read_bytes(),'text/html; charset=utf-8')
            return self.send_body(404,encoded({'error':'not_found'}))
        except ValueError:return self.send_body(400,encoded({'error':'invalid_query'}))
        except (FileNotFoundError,KeyError):return self.send_body(404,encoded({'error':'missing_asset'}))
    def do_POST(self):self.send_body(405,encoded({'error':'read_only'}))
class Server(ThreadingHTTPServer):
    request_queue_size=128
    daemon_threads=True

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--host',default='127.0.0.1');p.add_argument('--port',type=int,default=8765)
    p.add_argument('--data-root',type=Path,default=ROOT)
    args=p.parse_args()
    data=Data(args.data_root)
    with Server((args.host,args.port),Handler) as server:
        server.data=data
        print(f"Xiyou assets: http://{args.host}:{server.server_port} ({len(data.content)} heroes)",flush=True)
        server.serve_forever()
