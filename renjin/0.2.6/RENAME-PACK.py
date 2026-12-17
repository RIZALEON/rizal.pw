#!/usr/bin/env python3
"""Rename the weights section inside the UNSIGNED web pack: .rzlw -> .rzl.

Usage: RENAME-PACK.py <web-pack-in.rzl> <web-pack-out.rzl>

Owner rule (Chase, 2026-11-19, applied 2026-12-17): .RZL is the only file
extension for the pure RZL model. The foundation weights section inside the
pack was named model/rzl-tx-0.1.0.rzlw. This pass renames the section to
model/rzl-tx-0.1.0.rzl and updates every in-pack reference. Weights BYTES
are unchanged (section sha256 stays 4a371ef3...). Every edit is asserted.
The signed original pack (9ea0f9cf...) is NOT touched by this script;
renaming inside it requires an owner re-sign.
"""
import sys, re, json, struct, hashlib

sh = lambda x: hashlib.sha256(x).hexdigest()
src, out = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read()
assert b[:8] == b'RZLPACK1'
ml = struct.unpack('>I', b[8:12])[0]
man = json.loads(b[12:12 + ml]); base = 12 + ml
secs = {}
for s in man['sections']:
    secs[s['name']] = b[base + s['offset']: base + s['offset'] + s['clen']]
orig_sha = sh(b)
OLD = 'model/rzl-tx-0.1.0.rzlw'
NEW = 'model/rzl-tx-0.1.0.rzl'
assert OLD in secs, 'weights section missing'
w_sha_before = sh(secs[OLD])

def sub(name, old, new, count):
    t = secs[name].decode('utf8')
    assert t.count(old) == count, (name, old, t.count(old), count)
    secs[name] = t.replace(old, new).encode('utf8')

# 1. in-pack references to the weights section name
sub('grow/rgrow.js', OLD, NEW, 2)
sub('rbuild/rbuild.js', "name: '" + OLD + "'", "name: '" + NEW + "'", 1)
sub('rbuild/rbuild.js', r"if (/\.rzlw$/.test(rel)) return 'weights';",
    r"if (/^model\/.*\.rzl$/.test(rel)) return 'weights';", 1)
sub('ros/ros-base.js', OLD, NEW, 4)
sub('window/R-SHELLwindow.html', 'rzl-tx-0.1.0.rzlw · 4a371ef3', 'rzl-tx-0.1.0.rzl · 4a371ef3', 1)
sub('doc/RZL-ENGINE-0.2.3.rzl', 'loaded rzlw', 'loaded rzl weights', 1)

# 2. rename the section itself (bytes unchanged)
secs[NEW] = secs.pop(OLD)
for s in man['sections']:
    if s['name'] == OLD:
        s['name'] = NEW
assert sh(secs[NEW]) == w_sha_before, 'weights bytes changed!'

# hard check: no rzw anywhere left
for n, d in secs.items():
    assert b'rzlw' not in d, n
assert 'rzlw' not in json.dumps(man), 'manifest still has rzw'

# rebuild manifest
off = 0
for s in man['sections']:
    d = secs[s['name']]
    s['offset'] = off; s['clen'] = len(d); s['size'] = len(d)
    s['sha256'] = sh(d); s['csha256'] = sh(d)
    off += len(d)
lines = sorted(s['name'] + ':' + s['sha256'] + ':' + str(s['size']) for s in man['sections'])
man['root'] = sh(('\n'.join(lines) + '\n').encode())
man['bytes'] = off
man['build'] = dict(man['build'],
                    derived_note=man['build'].get('derived_note', '') +
                    '; weights section renamed to .rzl extension 2026-12-17, weights bytes unchanged')
mj = json.dumps(man, separators=(',', ':')).encode('utf8')
blob = b'RZLPACK1' + struct.pack('>I', len(mj)) + mj + b''.join(secs[s['name']] for s in man['sections'])
assert b'rzlw' not in blob, 'rzlw still present in final pack'
open(out, 'wb').write(blob)
print(json.dumps({'out': out, 'bytes': len(blob), 'sha256': sh(blob), 'root': man['root'],
                  'orig_sha256': orig_sha, 'weights_section_sha256': sh(secs[NEW])}, indent=1))
