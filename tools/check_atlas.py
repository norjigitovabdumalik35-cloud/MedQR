"""Check the published catalog against the original geometry and QR identifiers."""
import argparse
import base64
import hashlib
import json
import math
from pathlib import Path
import struct


def accessor_value(scene, binary, accessor_id, index):
    accessor = scene['accessors'][accessor_id]
    view = scene['bufferViews'][accessor['bufferView']]
    formats = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}
    count = {'SCALAR': 1, 'VEC3': 3}[accessor['type']]
    fmt = '<' + count * formats[accessor['componentType']]
    assert 0 <= index < accessor['count']
    offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    return struct.unpack_from(fmt, binary, offset + index * view.get('byteStride', struct.calcsize(fmt)))


def world_point(scene, parent_of, node_id, point):
    while node_id is not None:
        node = scene['nodes'][node_id]
        if 'matrix' in node:
            matrix = node['matrix']
            v = [*point, 1]
            point = [sum(matrix[c * 4 + r] * v[c] for c in range(4)) for r in range(3)]
        else:
            assert not {'scale', 'rotation', 'translation'} & node.keys(), 'Unhandled transformation in source model'
        node_id = parent_of.get(node_id)
    return point


def validate(site, key, catalog):
    raw = (site / catalog['url']).read_bytes()
    magic, version, length, size, kind = struct.unpack_from('<4s4I', raw)
    assert (magic, version, length, kind) == (b'glTF', 2, len(raw), 0x4e4f534a)
    baked = json.loads(raw[20:20+size])['asset']['extras']['atlasV2']
    original = baked['original']
    original_json = base64.b64decode(original['jsonChunkB64'])
    binary = memoryview(raw)[28+size:28+size+original['binLength']]
    digest = hashlib.sha256(struct.pack('<4s4I', magic, 2, 28+len(original_json)+len(binary), len(original_json), kind))
    digest.update(original_json)
    digest.update(struct.pack('<II', len(binary), 0x004e4942))
    digest.update(binary)
    assert digest.hexdigest() == original['sha256'] == baked['sourceSHA256']
    scene = json.loads(original_json)
    parents = {child: i for i, node in enumerate(scene['nodes']) for child in node.get('children', [])}
    items = catalog['items']
    by_id = {i['id']: i for i in items}
    assert baked['organ'] == key and len(baked['items']) == len(by_id) == len(items)
    assert sorted(i['n'] for i in items) == list(range(1, len(items)+1))
    for i, geometry in zip(items, baked['items']):
        assert all(geometry.get(k) == v for k, v in i.items()), (key, i['id'], 'catalog metadata')
        ancestors = {i['id']}
        parent = i.get('parent')
        while parent is not None:
            assert parent not in ancestors
            ancestors.add(parent)
            parent = by_id[parent].get('parent')
        assert all(i.get(k) for k in ('la', 'uz', 'en', 'sources', 'sections'))
        assert all(section.get('uz') and section.get('en') for section in i['sections'].values())
        primitive = scene['meshes'][scene['nodes'][i['node']]['mesh']]['primitives'][i['primitive']]
        index_accessor = primitive['indices']
        faces = scene['accessors'][index_accessor]['count'] // 3
        assert 0 <= i['triangle'] < faces and math.isclose(sum(i['bary']), 1, abs_tol=1e-6)
        assert all(-1e-6 <= v <= 1+1e-6 for v in i['bary'])
        triangle = [accessor_value(scene, binary, index_accessor, 3*i['triangle'] + vertex)[0] for vertex in range(3)]
        positions = [accessor_value(scene, binary, primitive['attributes']['POSITION'], vertex) for vertex in triangle]
        point = [sum(p[axis]*weight for p, weight in zip(positions, i['bary'])) for axis in range(3)]
        world = world_point(scene, parents, i['node'], point)
        assert math.dist(world, i['point']) < 2e-5, (key, i['id'], world, i['point'])
        region = geometry['region']
        assert region['node'] == i['node'] and region['primitive'] == i['primitive']
        for start, count in region['triangles'] + region.get('pickTriangles', []):
            assert start >= 0 and count > 0 and start + count <= faces
    print(f"{key}: {len(items)} annotations, source SHA-256, marker positions, triangle ranges and bilingual records verified")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path)
    parser.add_argument('--write-index', action='store_true')
    args = parser.parse_args()
    source = (args.site / 'js/model-data.js').read_text()
    data = json.loads(source.split('export const modelData = ', 1)[1].strip().removesuffix(';'))
    index = {}
    for key, model in data.items():
        validate(args.site, key, model)
        index[key] = {'names': model['names'], 'items': [
            {field: i[field] for field in ('id','n','uz','en','la','latinSynonym') if i.get(field)} for i in model['items']
        ]}
    payload = json.dumps(index, ensure_ascii=False, separators=(',', ':'))
    expected = '// Catalog and QR lookup fields. Rebuild with tools/check_atlas.py --write-index.\nexport const modelIndex = ' + payload + ';\n'
    dest = args.site / 'js/model-index.js'
    if args.write_index:
        dest.write_text(expected)
    assert dest.read_text() == expected, 'Search index is stale'


if __name__ == '__main__':
    main()
