"""Run blender -b --factory-startup --python-exit-code 1 -P tools/sculpt_heads.py
Append -- /path/to/heads.blend to retain the editable modelling scene.
"""
import base64
import json
import struct
import sys
from math import cos, exp, pi, sin
from pathlib import Path

import bpy

GAME = Path(__file__).resolve().parents[1] / 'src/game'
QUARTER = 36
ROWS = 80
SIDES = 4 * QUARTER


def bell(x, width):
    return exp(-(x / width) ** 2)


def relief(x, y, p, female):
    """Facial planes in normalized head space, centred at the eyes."""
    u = abs(x)
    eye = .223 * p['eyes']
    lid = y + (.096 if female else .073) - (u - eye) * (.14 + p['tilt'] * .45)
    socket = bell(u - eye, .245)
    nose = p['nose']
    mouth = u / p['lips']
    seam = y + .557 - .051 * mouth
    # Brow ridge, socket, rounded eyelid, lid fold and lower orbital rim.
    depth = .047 * socket * bell(lid - .148, .091)
    depth -= .065 * socket * bell(lid, .153)
    depth += .062 * bell(u - eye, .155) * bell(lid, .084)
    depth -= .018 * socket * bell(lid - .088, .029)
    depth += .048 * bell(u - .52, .275) * bell(y + .26, .152)
    # Bridge, tip, alae and recessed nostrils.
    depth += nose * (.137 * bell(x, .117) * bell(y + .21, .29)
                     + .114 * bell(x, .108) * bell(y + .346, .081))
    depth += .055 * bell(u - .121, .058) * bell(y + .368, .048)
    depth -= .034 * bell(u - .085, .041) * bell(y + .398, .026)
    depth -= .014 * bell(x, .036) * bell(y + .462, .044)
    # Cupid's bow and separate upper/lower lip volumes.
    depth += .043 * bell(mouth, .21) * bell(seam - .032 - .014 * bell(mouth - .062, .037), .032)
    depth += .056 * bell(mouth, .166) * bell(seam + .035, .037)
    depth -= .012 * bell(mouth, .21) * bell(seam, .017)
    depth += .178 * bell(y + .772, .315) * bell(x, .59)
    return depth


def make_head(name, profile, female, column):
    points, faces = [], []
    for row in range(ROWS + 1):
        angle = pi * row / ROWS
        y, radius = cos(angle), sin(angle)
        width = radius * (1 - profile['jaw'] * max(0, -y) ** 1.48)
        width *= 1 + .026 * bell(y + .24, .2) - .018 * bell(y - .08, .135)
        for j in range(SIDES):
            azimuth = j * 2 * pi / SIDES
            x, z = radius * sin(azimuth), radius * cos(azimuth)
            fade = min(1, max(0, z / .58))
            z += fade * fade * (3 - 2 * fade) * relief(x, y, profile, female)
            points.append((width * sin(azimuth), -z, y))
            if row:
                i, k = row * SIDES + j, row * SIDES + (j + 1) % SIDES
                faces.append((i - SIDES, i, k, k - SIDES))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = (column * 2.7, 0, -2.7 * female)
    obj.scale = (.856 * profile['width'], .847, 1)
    for face in mesh.polygons:
        face.use_smooth = True
    smooth = obj.modifiers.new('Soften transitions', 'SMOOTH')
    smooth.factor = .31
    smooth.iterations = 2
    smooth.use_z = False
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (.8, .49, .36, 1)
    shader.inputs['Roughness'].default_value = .46
    shader.inputs['Subsurface Weight'].default_value = .075
    mesh.materials.append(mat)
    return obj


def export_surface(obj, depsgraph):
    # Mirror the face at runtime. Store each ring's width and forward depths.
    evaluated = obj.evaluated_get(depsgraph)
    vertices = evaluated.data.vertices
    data = bytearray()
    for row in range(ROWS + 1):
        start = row * SIDES
        samples = [vertices[start + QUARTER].co.x]
        samples.extend(-vertices[start + j].co.y for j in range(QUARTER + 1))
        for value in samples:
            data.extend(struct.pack('<h', round(value * 24000)))
    return base64.b64encode(data).decode('ascii')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    portraits = json.loads((GAME / 'portraits.json').read_text())
    heads = {}
    for column, (clan, pair) in enumerate(portraits.items()):
        for gender, profile in pair.items():
            heads[profile['style']] = make_head(f'{clan}_{gender}', profile, gender == 'female', column)
    graph = bpy.context.evaluated_depsgraph_get()
    surfaces = {key: export_surface(obj, graph) for key, obj in heads.items()}
    assert len(set(surfaces.values())) == 12
    payload = dict(quarter=QUARTER, rows=ROWS, surfaces=surfaces)
    (GAME / 'heads.json').write_text(json.dumps(payload, indent=2) + '\n')
    if '--' in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--') + 1])
    print('Baked', len(heads), 'unique head meshes')


if __name__ == '__main__':
    main()
