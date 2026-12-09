"""Build a starter dataset from a separately supplied compatible asset source.
This is a curation tool, not an uploader. Existing versioned resource bytes are retained.
"""
import argparse, hashlib, json, shutil, zipfile
from pathlib import Path

HERO_IDS = """wukong bailong tangseng change guanyin wujing nezha houyi red-boy iron-fan scorpion yangjian bajie taibai white-bone zhenyuan bull-king gold-horn silver-horn yellow-wind spider six-ear green-bull yellow-brow golden-wing azure-lion white-elephant nine-spirit hundred-eyes""".split()
BACKGROUND_IDS = {"sky-water-stairs-portrait","beast-lantern-cavern-portrait","mist-temple-portrait","flaming-mountain-portrait","east-sea-palace-portrait","mist-temple","wukong-cloud-palace-portrait","moon-palace-portrait","nezha-lotus-flame-portrait","iron-fan-portrait","guanyin-portrait","white-bone-portrait","wukong-cloud-palace"}

ALLOW_RELEASED = {'equipment-store': ['equipment-breakhalberd', 'equipment-cloudboots', 'equipment-corrosionblade', 'equipment-demonrope', 'equipment-emberring', 'equipment-flamecrown', 'equipment-frostpendant', 'equipment-harmonybell', 'equipment-heavencharm', 'equipment-iceheart', 'equipment-moonmirror', 'equipment-mountainarmor', 'equipment-reboundarmor', 'equipment-soulblade', 'equipment-soulpendant', 'equipment-spiritorb', 'equipment-springjade', 'equipment-starbow', 'equipment-sunblade', 'equipment-thunderdrum', 'equipment-tidehalberd', 'equipment-turtleshield'], 'reinforcement-store': ['augment-armor-break', 'augment-earth-bulwark', 'augment-ember-mark', 'augment-frost-path', 'augment-lotus-sanctum', 'augment-mirror-echo', 'augment-moon-resonance', 'augment-orbit-blades', 'augment-purifying-chime', 'augment-returning-blade', 'augment-shadow-exchange', 'augment-shatterseal', 'augment-singularity', 'augment-snare-trap', 'augment-soul-bond', 'augment-soul-harvest', 'augment-spin-dash', 'augment-star-mirror', 'augment-starfall-omen', 'augment-thunder-lattice', 'augment-time-rewind', 'augment-titan-fury', 'augment-war-drum'], 'commander-equipment-store': ['commander-breakwardrum', 'commander-dinghai', 'commander-frostbell', 'commander-guardseal', 'commander-juxing', 'commander-lightwheel', 'commander-skyscreen', 'commander-soulflag', 'commander-springorder', 'commander-thunderorder', 'commander-xuntian', 'commander-yuanlamp'], 'augment-effects-store': ['emergency-supplies', 'formation-echo', 'light-cavalry', 'prepared-supplies', 'side-by-side']}
def read(p):return json.loads(p.read_text())
def write(p,v):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf-8')
def digest(data):return hashlib.sha256(data).hexdigest()

def main(source,dest,source_version,version):
    source=source.resolve();dest=dest.resolve()
    if source==dest or source in dest.parents:raise ValueError("Use a separate destination")
    def cp(relative):
        p=source/relative;d=dest/relative
        if not p.is_file() or p.is_symlink():raise FileNotFoundError(relative)
        d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d)
    def copy_tree(relative,allow):
        for p in (source/relative).rglob('*'):
            if p.is_file() and not p.is_symlink() and allow(p):
                cp(p.relative_to(source))
    contents=read(source/'content-store/catalog.json')
    models=read(source/'model-store/catalog.json')
    audio=read(source/'audio-store/catalog.json')
    selected={k:contents[k] for k in HERO_IDS}
    selected_models={v['modelId']:models[v['modelId']] for v in selected.values()}
    selected_audio={}
    def copy_model(k,v):
        rel=Path('model-store')/k/v
        for f in ('model.json','sprite.png','model.zip'):cp(rel/f)
    def copy_audio(k,v):
        rel=Path('audio-store')/k/v
        doc=read(source/rel/'audio.json')
        if any(t.get('kind','sfx')!='sfx' for t in doc['tracks']):
            raise ValueError("Unconfirmed non-SFX track: "+k)
        for f in ('audio.json',k+'-audio.zip',*(t['file'] for t in doc['tracks'])):cp(rel/f)
        selected_audio[k]=audio[k]
    def copy_hero(k,v):
        rel=Path('content-store')/k/v
        doc=read(source/rel/'hero.json')
        for f in ('hero.json','content.zip',*('effects/'+t['file'] for t in doc['visualEffects'])):cp(rel/f)
        copy_model(doc['modelId'],doc['modelVersion'])
        a=doc.get('audioPack')
        if a:copy_audio(a['id'],a['version'])
    for k,e in selected.items():copy_hero(k,e['version'])
    for k,e in selected_models.items():copy_model(k,e['version'])
    write(dest/'content-store/catalog.json',selected)
    write(dest/'model-store/catalog.json',selected_models)
    write(dest/'audio-store/catalog.json',selected_audio)
    cp(Path('audio-store/player.js'))
    # Fixed, explicitly selected released game resources only.
    for store,listkey,defname in [('equipment-store','equipment','equipment.json'),('reinforcement-store','reinforcements','skill.json'),('commander-equipment-store','equipment','equipment.json')]:
        cat=read(source/store/'catalog.json')
        cat[listkey]=[e for e in cat[listkey] if e['id'] in ALLOW_RELEASED[store]]
        assert {e['id'] for e in cat[listkey]}==set(ALLOW_RELEASED[store]),store
        for e in cat[listkey]:
            rel=Path(store)/e['id']/e['version']
            doc=read(source/rel/defname)
            files=[defname,'skill.zip' if defname=='skill.json' else 'equipment.zip']
            for t in [*doc.get('visualEffects',[]),*doc.get('audioTracks',[]),*([doc['icon']] if doc.get('icon') else [])]:
                files.append(t['file'])
            for f in ('implementation.mjs','README.md','README.txt','demo.json'):
                if (source/rel/f).is_file():files.append(f)
            for f in set(files):cp(rel/f)
        write(dest/store/'catalog.json',cat)
    bg=read(source/'background-store/catalog.json')
    for key in ('backgrounds','landscapeBackgrounds'):
        if key not in bg:continue
        bg[key]=[e for e in bg[key] if e['id'] in BACKGROUND_IDS]
        for e in bg[key]:
            rel=Path('background-store')/e['id']/e['version']
            for f in ('background.json',e['id']+'.png','thumb.webp'):cp(rel/f)
    write(dest/'background-store/catalog.json',bg)
    aug=read(source/'augment-effects-store/catalog.json')
    aug['effects']=[e for e in aug['effects'] if e['id'] in ALLOW_RELEASED['augment-effects-store']]
    for e in aug['effects']:
        rel=Path('augment-effects-store')/e['id']/e['version']
        for f in ('effect.json','effect.zip'):
            if (source/rel/f).is_file():cp(rel/f)
    write(dest/'augment-effects-store/catalog.json',aug)
    for sdk in ('core-sdk','commander-sdk'):
        cp(Path(sdk)/'1.0.0'/'manifest.json')
        for f in ('sdk.zip','CODEX接入.md','assets.json','index.mjs','index.d.ts','runtime.mjs','registry.mjs'):
            p=Path(sdk)/'1.0.0'/f
            if (source/p).exists():cp(p)
    write(dest/'core-sdk/latest.json',{'version':'1.0.0'})
    old=source/'skill-content'/source_version
    original=read(old/'manifest.json')
    routes=read(old/'hero-routes.json')
    routes['heroes']={k:routes['heroes'][k] for k in HERO_IDS}
    routes['heroCount']=len(routes['heroes'])
    scripts=sum(any(s['execution']['mode']=='script' for s in r['skills']) for r in routes['heroes'].values())
    routes['nativeHeroCount']=len(HERO_IDS)-scripts;routes['scriptHeroCount']=scripts
    routes['skillValidationCount']=len(HERO_IDS)
    routes.pop('legacyRecipeProjectionCount',None)
    routes['contentReleaseVersion']=version
    assets=read(old/'assets.json')
    assets['heroes' ]=[e for e in assets['heroes'] if e['id'] in selected]
    assets['version']=assets['contentReleaseVersion']=version
    rev=dest/'skill-content'/version
    write(rev/'hero-routes.json',routes)
    write(rev/'assets.json',assets)
    for key,e in selected.items():
        # Route instances are the same pinned bytes as the original.
        rel=Path('heroes')/key/e['version']/'route.json'
        d=rev/rel;d.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(old/rel,d)
    # Only modules used by this starter release. Do not include old script modules for current native heroes.
    required={s['execution']['moduleId'] for r in routes['heroes'].values() for s in r['skills'] if s['execution']['mode']=='script'}
    mods=[m for m in original['modules'] if m['category']!='hero' or m['id'] in required]
    for m in mods:
        rel=Path('skill-modules/modules')/m['category']/m['id']/m['version']
        module=read(source/rel/'manifest.json')
        for f in ('manifest.json','module.json','package.zip',*(item['path'] for item in module['files'])):
            if (source/rel/f).is_file():cp(rel/f)
    out={**original,'version':version,'heroCount':len(HERO_IDS),'scriptHeroCount':scripts,'modules':mods,
         'heroRoutesUrl':f'/api/skill-content/{version}/hero-routes','heroRoutesSha256':digest((rev/'hero-routes.json').read_bytes()),
         'assetsUrl':f'/api/skill-content/{version}/assets','assetsSha256':digest((rev/'assets.json').read_bytes())}
    write(rev/'manifest.json',out);write(dest/'skill-content/latest.json',{'version':version})
    print(f"Curated {len(HERO_IDS)} heroes, {scripts} scripted heroes, {len(mods)} modules.")

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',type=Path,required=True);p.add_argument('--dest',type=Path,required=True)
    p.add_argument('--source-version',default='1.0.14');p.add_argument('--version',default='1.0.15')
    a=p.parse_args();main(a.source,a.dest,a.source_version,a.version)
