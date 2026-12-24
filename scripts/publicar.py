"""Filtro clean de Git para exportar solo las capas redistribuibles de P03."""
from pathlib import Path
import hashlib
import json
import sys

def encode(data):
    return json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()

def public(name, data):
    if name == 'agua':
        data['dga'] = []
        data['riberas']['dga']['coordinates'] = []
        data.pop('comparacion', None)
    elif name == 'trazados':
        data['mop'] = []
    elif name == 'world-manifest':
        for entry in data['recursos']:
            key = entry['id']
            if key in ('agua', 'trazados'):
                raw = public(key, json.loads((folder / (key+'.json')).read_bytes()))
                entry.update(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest(), evidencia=['OSM'])
    else:
        raise ValueError(name)
    return encode(data)

if __name__ == '__main__':
    path = Path(sys.argv[1])
    folder = path.parent
    sys.stdout.buffer.write(public(path.stem, json.load(sys.stdin.buffer)))
