"""Read versioned media stored once in a checked, immutable package."""
from pathlib import Path
from zipfile import ZipFile
from functools import lru_cache
from hashlib import sha256
import json
ROOT=Path(__file__).resolve().parent
PACKED={}
def configure(root):
    global ROOT,PACKED
    ROOT=Path(root).resolve()
    index=ROOT/'packed_assets.json'
    PACKED=json.loads(index.read_text()) if index.is_file() else {}
    for name,row in PACKED.items():
        _inside(name);_inside(row['archive'])
        if not _inside(row['archive']).is_file():raise ValueError('missing package: '+name)
def _inside(name):
    p=(ROOT/name).resolve()
    if not p.is_relative_to(ROOT):raise ValueError('asset path outside root')
    return p
def entry(path):
    p=Path(path).resolve()
    if not p.is_relative_to(ROOT):raise ValueError('asset path outside root')
    return PACKED.get(p.relative_to(ROOT).as_posix())
def exists(path):return Path(path).is_file() or entry(path) is not None
def _from_archive(row):
    with ZipFile(_inside(row['archive'])) as archive:
        blob=archive.read(row['member'])
    if len(blob)!=row['bytes'] or sha256(blob).hexdigest()!=row['sha256']:
        raise ValueError('packed asset integrity mismatch')
    return blob
def read_bytes(path):
    p=Path(path)
    row=entry(p)
    return p.read_bytes() if p.is_file() else _from_archive(row)
def packed_ref(path):
    p=Path(path)
    row=entry(p)
    if p.is_file() or row is None:return None
    return row['bytes'],row['sha256']
