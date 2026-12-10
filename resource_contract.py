"""Version-pinned extensions; legacy representations remain byte-for-byte intact."""
from pathlib import Path
from functools import lru_cache
import hashlib,json,base64,re
import asset_io
ROOT=Path(__file__).resolve().parent
def read(p):return json.loads(p.read_bytes())
def digest(b):return hashlib.sha256(b).hexdigest()
def encoded(d):return json.dumps(d,ensure_ascii=False,indent=2).encode()
@lru_cache(maxsize=16384)
def _file_stat(path,size,mtime):
    return digest(path.read_bytes())
def file_hash(p):
    st=p.stat();return _file_stat(p,st.st_size,st.st_mtime_ns)
def ref(p,url,mime):
    packed=asset_io.packed_ref(p)
    if packed:return dict(url=url,bytes=packed[0],sha256=packed[1],contentType=mime)
    return dict(url=url,bytes=p.stat().st_size,sha256=file_hash(p),contentType=mime)
def model_manifest(key,version):
    p=ROOT/'model-store'/key/version
    d=read(p/'model.json');base=f'/api/models/{key}/{version}'
    image=ref(p/'sprite.png',base+'/sprite.png','image/png')
    pkg=ref(p/'model.zip',base+'/download','application/zip')
    return {**d,'imageUrl':image['url'],'imageSha256':image['sha256'],'manifestUrl':base,'downloadUrl':pkg['url'],'bytes':pkg['bytes'],'sha256':pkg['sha256'],'atlas':image,'assets':[image],'package':pkg}
def hero_detail(key,version):
    rev=ROOT/'content-store'/key/version; stock=rev/'hero.json';d=read(stock)
    base=f'/api/content/heroes/{key}/{version}'
    definition=ref(stock,base,'application/json')
    model_id=d['modelId'];model_version=d.get('modelVersion')
    fx=[{**e,**ref(rev/'effects'/e['file'],base+'/effects/'+e['file'],'image/png')} for e in d.get('visualEffects',[])]
    audio=d.get('audioPack');tracks=[]
    if audio:
        p=ROOT/'audio-store'/audio['id']/audio['version']; a=read(p/'audio.json')
        audio_url=f"/api/audio/heroes/{audio['id']}/{audio['version']}"
        tracks=[{**t,**ref(p/t['file'],audio_url+'/tracks/'+t['file'],'audio/mpeg')} for t in a['tracks']]
        audio={**audio,'manifest':ref(p/'audio.json',audio_url,'application/json'),'tracks':tracks}
    return {**d,'definition':definition,'definitionUrl':base,'definitionSha256':definition['sha256'],'modelManifestUrl':f'/api/models/{model_id}/{model_version}' if model_version else None,'visualEffects':fx,'audioPack':audio,'audioTracks':tracks}
@lru_cache(maxsize=4096)
def _hero_summary(path,size,mtime):
    data=path.read_bytes()
    try: role=json.loads(data).get('role')
    except (ValueError,AttributeError): role=None
    return digest(data),role if isinstance(role,str) and role else None
def hero_summary(path):
    st=path.stat()
    return _hero_summary(path,st.st_size,st.st_mtime_ns)
def directory(content,models,params):
    rows=[]
    for e in content.values():
        key=e['id'];version=e['version'];m=models[e['modelId']]
        base=f'/api/content/heroes/{key}/{version}'
        sha,role=hero_summary(ROOT/'content-store'/key/version/'hero.json')
        rows.append({**e,'manifestUrl':base,'definitionUrl':base,'detailUrl':base+'/detail','definitionSha256':sha,'modelVersion':m['version'],'modelManifestUrl':f"/api/models/{m['id']}/{m['version']}",**({'role':role} if role else {})})
    if not params:return {'schemaVersion':1,'heroes':rows}
    if any(len(v)!=1 for v in params.values()):raise ValueError('duplicate_query_parameter')
    q=params.get('q',params.get('search',['']))[0].strip().casefold()
    if len(q)>128:raise ValueError('search_too_long')
    if q:rows=[r for r in rows if q in r['name'].casefold() or q in r['id'].casefold()]
    # Cursor is an opaque continuation bound to the query and exact catalogue snapshot.
    rows.sort(key=lambda r:r['id'])
    snap=digest(encoded(rows));limit=int(params.get('limit',['50'])[0])
    if not 1<=limit<=200:raise ValueError('invalid_limit')
    offset=0;cursor=params.get('cursor',[''])[0]
    if cursor:
        if len(cursor)>512:raise ValueError('invalid_cursor')
        try:
            c=json.loads(base64.urlsafe_b64decode(cursor+'='*(-len(cursor)%4)))
            if c['snapshot']!=snap or c['q']!=q:raise ValueError('stale_cursor_restart')
            offset=c['offset']
            if type(offset)!=int or not 0<=offset<=len(rows):raise ValueError('invalid_cursor')
        except (KeyError,TypeError,ValueError) as e:raise ValueError(str(e))
    next_=offset+limit
    token=base64.urlsafe_b64encode(json.dumps({'snapshot':snap,'q':q,'offset':next_},separators=(',',':')).encode()).decode().rstrip('=') if next_<len(rows) else None
    return {'schemaVersion':1,'heroes':rows[offset:next_],'total':len(rows),'nextCursor':token,'snapshot':snap}
def snapshot(content,models,reinforcements,version):
    heroes=[]
    for row in directory(content,models,{})['heroes']:
        d=hero_detail(row['id'],row['version'])
        m=model_manifest(row['modelId'],row['modelVersion'])
        heroes.append({**{k:row[k] for k in ['id','name','version','modelId','modelVersion','modelManifestUrl','detailUrl','definitionSha256']},'definition':d['definition'],'modelManifest':ref_manifest(m),'modelAssets':m['assets'],'visualEffects':d['visualEffects'],'audioTracks':d['audioTracks']})
    skills=[]
    for e in reinforcements:
        k=e['id'];v=e['version'];p=ROOT/'reinforcement-store'/k/v;d=read(p/'skill.json');base=f'/api/reinforcements/{k}/{v}'
        skills.append(dict(id=k,version=v,definition=ref(p/'skill.json',base,'application/json'),visualEffects=[{**a,**ref(p/a['file'],base+'/effects/'+a['file'],'image/png')} for a in d['visualEffects']],audioTracks=[{**a,**ref(p/a['file'],base+'/sounds/'+a['file'],'audio/mpeg')} for a in d['audioTracks']]))
    return dict(schemaVersion=1,version=version,heroes=heroes,reinforcements=skills)
def ref_manifest(m):
    b=encoded(m);return dict(url=m['manifestUrl'],bytes=len(b),sha256=digest(b),contentType='application/json; charset=utf-8')
