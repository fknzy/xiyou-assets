"""Deduplicate byte-identical loose media using original immutable ZIP packages.

Only run on a curated candidate, never the production data folder.
ZIP member paths remain as authored; no archive is modified.
"""
import json,hashlib,zipfile,argparse
from pathlib import Path
def digest(raw):return hashlib.sha256(raw).hexdigest()
def compact(root):
    root=root.resolve()
    index=root/'packed_assets.json'
    existing=json.loads(index.read_text()) if index.is_file() else {}
    total=0;count=0
    for zpath in sorted(root.rglob('*.zip')):
        if zpath.parent.parent.parent.name not in ('model-store','content-store','audio-store','equipment-store','reinforcement-store','commander-equipment-store'):continue
        with zipfile.ZipFile(zpath) as zip_:
            paths={n for n in zip_.namelist() if Path(n).suffix.lower() in ('.png','.mp3','.webp')}
            for member in sorted(paths):
                for relative in (member,Path(member).name):
                    p=zpath.parent/relative
                    if not p.is_file() or not p.resolve().is_relative_to(root):continue
                    data=p.read_bytes()
                    if data!=zip_.read(member):continue
                    key=p.relative_to(root).as_posix()
                    existing[key]={'archive':zpath.relative_to(root).as_posix(),'member':member,'bytes':len(data),'sha256':digest(data)}
                    total+=len(data);count+=1
                    index.write_text(json.dumps(existing,ensure_ascii=False,indent=2),encoding='utf-8')
                    p.unlink()
                    break
    print(f'{count} duplicate media files removed; saved {total/2**20:.1f} MiB; {len(existing)} packed media refs.')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('root',type=Path);a=p.parse_args();compact(a.root)
