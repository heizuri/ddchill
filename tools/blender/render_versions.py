"""Images détourées des tees et des objets pour les pages de versions/.

Usage : blender --background --factory-startup --python tools/blender/render_versions.py
Lit tools/blender/tees.blend et écrit versions/img/*.webp (fond transparent).
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), "versions", "img")
os.makedirs(OUT, exist_ok=True)
# Reprend les outils de build_tees.py (boules, contour…) sans relancer la construction.
with open(os.path.join(HERE, "build_tees.py"), encoding="utf-8") as f:
    exec(f.read().rsplit("\nmain()", 1)[0])

bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "tees.blend"))
scene = bpy.context.scene
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 88
camera = scene.camera
camera.data.lens = 84
for light in bpy.data.lights:
    light.energy, light.use_shadow = light.energy * 1.5, False  # sinon le contour fait de l'ombre au tee


def shot(name, at=(1.5, -6.6, 0.7), aim=(0, 0, 0)):
    camera.location = at
    camera.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(OUT, name + ".webp")
    bpy.ops.render.render(write_still=True)


roots = {name: bpy.data.objects[name] for name in SKINS}
tee_parts = [o for r in roots.values() for o in r.children]
for name, root in roots.items():
    root.location = (0, 0, 0)
    for face in ("Eyes", "Happy", "Wink"):
        for o in tee_parts:
            o.hide_render = o.parent != root or (o.name.startswith(("Eyes", *HIDDEN)) and not o.name.startswith(face))
        shot(name if face == "Eyes" else f"{name}-{face.lower()}")
for o in tee_parts:
    o.hide_render = True


def cylinder(loc, radius, depth, rot=(0, 0, 0), top=None, vertices=48):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=radius if top is None else top, depth=depth, location=loc, rotation=rot)
    return bpy.context.object


def bevel(obj, width, segments=4):
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width, mod.segments, mod.limit_method = width, segments, "ANGLE"
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    return obj


def trophy():
    gold = [bevel(cylinder((0, 0, 0.28), 0.36, 1.05, top=0.80), 0.10), cylinder((0, 0, -0.45), 0.13, 0.5), bevel(cylinder((0, 0, -0.68), 0.42, 0.14, top=0.3), 0.04)]
    for s in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.32, minor_radius=0.075, location=(s * 0.74, 0, 0.36), rotation=(math.pi / 2, 0, 0))
        gold.append(bpy.context.object)
    for o in gold:
        solid(o, "#f0b429", 0.3)
    return gold + [solid(bevel(cylinder((0, 0, -0.90), 0.58, 0.32), 0.06), "#2b2959", 0.5)]


def flag():
    pole = solid(cylinder((-0.85, 0, -0.05), 0.06, 2.3), "#d9d6ea", 0.4)
    mesh = bpy.data.meshes.new("cloth")
    cols, rows = 24, 16
    verts = [(-0.8 + 1.7 * c / cols, -0.14 * math.sin(c / cols * 6.0), 1.0 - 1.13 * r / rows + 0.05 * math.sin(c / cols * 6)) for r in range(rows + 1) for c in range(cols + 1)]
    quads = [(r * (cols + 1) + c, (r + 1) * (cols + 1) + c, (r + 1) * (cols + 1) + c + 1, r * (cols + 1) + c + 1) for r in range(rows) for c in range(cols)]
    mesh.from_pydata(verts, [], quads)
    cloth = bpy.data.objects.new("cloth", mesh)
    bpy.context.collection.objects.link(cloth)
    mesh.materials.append(material("white", linear("#f3f2fa"), 0.7))
    mesh.materials.append(material("black", linear("#0b0a24"), 0.7))
    for i, poly in enumerate(mesh.polygons):
        poly.material_index = (i // cols // 4 + i % cols // 4) % 2
        poly.use_smooth = True
    select([cloth])
    mod = cloth.modifiers.new("Solidify", "SOLIDIFY")
    mod.thickness = 0.06
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return [pole, solid(ball("knob", (-0.85, 0, 1.12), (0.12, 0.12, 0.12)), "#f06cc9", 0.4), cloth]


def bubble():
    shape = ball("bubble", (0, 0, 0), (1, 1, 1), segments=48, rings=32)
    for v in shape.data.vertices:
        n = v.co.normalized()
        r = (abs(n.x) ** 4 + abs(n.y) ** 4 + abs(n.z) ** 4) ** -0.25
        v.co = Vector((n.x * r * 1.05, n.y * r * 0.36, n.z * r * 0.68 + 0.15))
    tail = spike((-0.45, 0, -0.35), (-0.35, 0, -1), 0.75, 0.26)
    dots = [solid(ball("dot", (x, -0.36, 0.15), (0.13, 0.08, 0.13)), "#0b0a24", 0.4) for x in (-0.45, 0, 0.45)]
    return [solid(fuse([shape, tail], "Bubble", 0.04, 0.4), "#8f86ff", 0.5)], dots


def crown():
    parts = [cylinder((0, 0, -0.42), 0.80, 0.42, top=0.84)]
    gems = []
    for i in range(6):
        a = i / 6 * math.tau - math.pi / 2
        x, y = math.cos(a), math.sin(a)
        parts.append(spike((x * 0.70, y * 0.70, -0.25), (x * 0.25, y * 0.25, 1), 1.15, 0.36))
        gems.append(solid(ball("gem", (x * 0.88, y * 0.88, 0.60), (0.12, 0.12, 0.12)), "#f06cc9", 0.3))
        gems.append(solid(ball("gem", (x * 0.84, y * 0.84, -0.42), (0.09, 0.09, 0.09)), "#8f86ff", 0.3))
    return [solid(fuse(parts, "Crown", 0.03, 0.4), "#f0b429", 0.3), *gems]


def keycap():
    key = bevel(cylinder((0, 0, 0), 1.30, 0.95, (0, 0, math.pi / 4), top=0.98, vertices=4), 0.16, 5)
    bpy.ops.object.text_add(location=(0, 0, 0.45))
    text = bpy.context.object
    text.data.body, text.data.size, text.data.extrude = "N", 1.0, 0.05
    text.data.align_x, text.data.align_y = "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    text = bpy.context.object
    turn = Euler((math.radians(52), 0, 0)).to_matrix().to_4x4()
    for o in (key, text):
        select([o])
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.data.transform(turn)
    return [solid(key, "#1e1c47", 0.45)], [solid(text, "#f3f2fa", 0.5)]


for name, make in (("trophee", trophy), ("drapeau", flag), ("bulle", bubble), ("couronne", crown), ("touche", keycap)):
    before = set(bpy.data.objects)
    made = make()
    body = made[0] if isinstance(made, tuple) else made
    outline(body, 0.05)
    shot(name)
    for o in set(bpy.data.objects) - before:
        bpy.data.objects.remove(o)
print("OK", sorted(os.listdir(OUT)))
