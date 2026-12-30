"""Décor 3D du site : branche fleurie et pétale.

Usage : blender --background --factory-startup --python tools/blender/build_decor.py
Produit assets/models/decor.glb (un objet par nom, face tournée vers l'avant).
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
# Reprend les outils de build_tees.py (boules, fusion, couleurs) sans relancer la construction des tees.
with open(os.path.join(HERE, "build_tees.py"), encoding="utf-8") as f:
    exec(f.read().rsplit("\nmain()", 1)[0])

bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau


def petal(length=1.0, tip="#f6d0ff", base="#a65fe0"):
    """Pétale de cerisier : galbé, échancré au bout, dégradé du coeur vers la pointe. Pousse vers +Z, face vers -Y."""
    rows, cols, verts, quads = 12, 8, [], []
    for r in range(rows + 1):
        u = r / rows
        width = 0.36 * math.sin(math.pi * min(1, u * 0.80 + 0.045)) ** 0.8
        for c in range(cols + 1):
            v = c / cols * 2 - 1
            notch = 0.13 * smoothstep(0.75, 1.0, u) * (1 - abs(v)) ** 1.5
            verts.append((v * width * length, (-0.26 * u * u - 0.55 * (v * width) ** 2 * 2) * length, (u - notch - 0.05 * v * v * u) * length))
    for r in range(rows):
        for c in range(cols):
            a = r * (cols + 1) + c
            quads.append((a, a + 1, a + cols + 2, a + cols + 1))
    mesh = bpy.data.meshes.new("petal")
    mesh.from_pydata(verts, [], quads)
    obj = bpy.data.objects.new("petal", mesh)
    bpy.context.collection.objects.link(obj)
    select([obj])
    mod = obj.modifiers.new("Solidify", "SOLIDIFY")
    mod.thickness = 0.035 * length
    bpy.ops.object.modifier_apply(modifier=mod.name)
    layer = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(mesh.vertices):
        layer.data[i].color = (*linear(base).lerp(linear(tip), smoothstep(0.0, 0.65, v.co.z / length)), 1)
    mesh.materials.append(material("Petale", None, 0.5))
    bpy.ops.object.shade_smooth()
    return obj


def flower(at, size, turn, tilt):
    """Fleur à cinq pétales, avec son coeur et ses étamines."""
    parts = []
    for k in range(5):
        p = petal()
        p.data.transform(Euler((0, k * TAU / 5, 0)).to_matrix().to_4x4())
        parts.append(p)
    parts.append(solid(ball("heart", (0, -0.03, 0), (0.13, 0.10, 0.13), segments=14, rings=10), "#7a3fc0", 0.5))
    for k in range(7):
        a = k / 7 * TAU
        end = (math.cos(a) * 0.25, math.sin(a) * 0.25)
        parts.append(solid(bar((0, 0), end, -0.13, 0.012), "#c78df0", 0.5))
        parts.append(solid(ball("stamen", (end[0], -0.14, end[1]), (0.035, 0.035, 0.035), segments=8, rings=6), "#ffe2a8", 0.5))
    place = Matrix.Translation(at) @ Euler((tilt[0], 0, tilt[1])).to_matrix().to_4x4() @ Euler((0, turn, 0)).to_matrix().to_4x4() @ Matrix.Scale(size, 4)
    for p in parts:
        p.matrix_world = place @ p.matrix_world
    return parts


def twig(points, thick, thin):
    """Rameau : tube noueux qui s'affine, le long de points (x, y, z)."""
    verts, quads, sides, n = [], [], 10, len(points)
    for i, p in enumerate(points):
        way = (points[min(i + 1, n - 1)] - points[max(i - 1, 0)]).normalized()
        side = way.cross(Vector((0, 1, 0))).normalized()
        up = side.cross(way)
        knot = 1 + 0.16 * math.sin(i * 1.9) * math.sin(i * 0.7)
        radius = (thick + (thin - thick) * i / (n - 1)) * knot
        verts += [p + (side * math.cos(a) + up * math.sin(a)) * radius for a in (k / sides * TAU for k in range(sides))]
    for i in range(n - 1):
        for k in range(sides):
            quads.append((i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k))
    mesh = bpy.data.meshes.new("twig")
    mesh.from_pydata(verts, [], [*quads, tuple(range((n - 1) * sides, n * sides))])
    obj = bpy.data.objects.new("twig", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    select([obj])
    bpy.ops.object.shade_smooth()
    return solid(obj, "#7d5a9c", 0.7)


def branch():
    """La branche du tout premier fond, en volume. Origine : le coin en haut à droite ; 100 px du dessin = 1."""
    def at(x, y, depth=0.0):
        return Vector(((x - 350) / 100, depth, -y / 100))

    def bend(a, b, c, d0, d1, steps=14):
        a, b, c = at(*a, d0), at(*b, (d0 + d1) / 2), at(*c, d1)
        return [a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t for t in (i / steps for i in range(steps + 1))]

    main = bend((372, -6), (245, 64), (165, 94), 0, -0.10) + bend((165, 94), (85, 124), (30, 185), -0.10, -0.25)[1:]
    parts = [twig(main, 0.075, 0.022), twig(bend((260, 53), (205, 32), (157, 21), 0, 0.2), 0.036, 0.016), twig(bend((203, 82), (184, 123), (118, 153), -0.05, -0.3), 0.038, 0.016),
             twig(bend((130, 115), (80, 103), (44, 72), -0.1, 0.12), 0.034, 0.015), twig(bend((300, 31), (260, 102), (270, 145), 0, -0.25), 0.04, 0.016)]
    blooms = [(157, 23, 0.27, 0.15), (128, 156, 0.30, -0.34), (47, 74, 0.27, 0.06), (38, 188, 0.30, -0.32), (268, 144, 0.31, -0.32), (217, 82, 0.24, -0.16), (298, 32, 0.25, -0.12),
              (92, 118, 0.17, -0.22), (262, 98, 0.17, -0.18), (206, 36, 0.16, 0.0)]
    for i, (x, y, size, depth) in enumerate(blooms):
        parts += flower(at(x, y, depth - 0.05), size, i * 1.3, (0.35 * math.sin(i * 2.1), 0.45 * math.cos(i * 1.7)))
    for x, y in ((180, 26), (60, 90), (150, 143), (278, 74), (70, 150)):  # boutons
        parts.append(solid(ball("bud", at(x, y + 5, -0.1), (0.055, 0.055, 0.075), segments=12, rings=8), "#c274ea", 0.5))
    return parts


made = []
for name, make in (("Petale", lambda: [petal()]), ("Branche", branch)):
    made.append(pivot(make(), name, (0, 0, 0)))
select(made)
path = os.path.join(MODELS, "decor.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
print("OK", os.path.getsize(path), "octets", [(o.name, len(o.data.polygons)) for o in made])
