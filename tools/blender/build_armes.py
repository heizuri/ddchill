"""Armes des tees (pistolet et marteau du jeu) et images de la roue avec les tees armés.

Usage : blender --background --factory-startup --python tools/blender/build_armes.py
À lancer après build_tees.py. Produit assets/models/armes.glb et assets/tees/*.webp (fond transparent).
Origine de chaque arme : la main. Le pistolet vise vers +X, le manche du marteau monte vers +Z.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
# Reprend les outils de build_tees.py (boules, contour, couleurs) sans relancer la construction.
with open(os.path.join(HERE, "build_tees.py"), encoding="utf-8") as f:
    exec(f.read().rsplit("\nmain()", 1)[0])

GREEN, DEEP, NIGHT, VEIN = "#14a872", "#0c6b4c", "#12483c", "#4fe0b8"
ARMS = {"renard": "Pistolet", "ours": "Marteau", "renard-gris": "Marteau"}  # sur la roue ; l'ours a le pack vert, les renards le pack à éclairs
# Pack à éclairs : corps, creux, manche, fibres du bois, éclairs. Le rouge reprend les couleurs du renard (SKINS).
BLACK = ("#2c2a36", "#17161d", "#34313f", "#4d495a", "#f1edff")
RED = ("#883a5a", "#5e2740", "#5e2740", "#a04a6e", "#ffe3ee")
ZOOM = 1.75  # cadre élargi pour les armes ; même valeur que --cadre dans css/planete.css


def slab(points, depth, bevel=0.05):
    """Plaque découpée selon un contour (x, z), bords arrondis."""
    n = len(points)
    mesh = bpy.data.meshes.new("slab")
    mesh.from_pydata([(x, y, z) for y in (-depth / 2, depth / 2) for x, z in points], [],
                     [tuple(range(n)), tuple(reversed(range(n, 2 * n))), *[(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]])
    obj = bpy.data.objects.new("slab", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    select([obj])
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width, mod.segments, mod.limit_method, mod.angle_limit = bevel, 3, "ANGLE", math.radians(25)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    return obj


def pistol():
    body = solid(slab([(-0.42, 0.24), (0.56, 0.32), (0.74, 0.60), (0.92, 0.62), (0.94, 0.34), (1.02, 0.08), (0.84, -0.16), (0.14, -0.22),
                       (0.02, -0.52), (-0.32, -0.52), (-0.24, -0.16), (-0.44, -0.12)], 0.36, 0.06), GREEN, 0.4)
    muzzle = solid(slab([(0.86, 0.38), (1.42, 0.44), (1.26, 0.14), (0.90, 0.06)], 0.24, 0.05), DEEP, 0.4)
    panel = solid(slab([(-0.26, 0.14), (0.58, 0.20), (0.72, 0.02), (0.62, -0.06), (-0.24, -0.04)], 0.44, 0.04), DEEP, 0.4)
    hull = outline([body, muzzle], 0.055)
    return [body, muzzle, panel, hull]


def hammer():
    # Tête aux coins pointus et aux côtés creusés, comme sur le skin.
    w, h, top = 1.08, 0.56, 2.3
    corners = [(-w, -h), (w, -h), (w, h), (-w, h)]
    outline_2d = []
    for i, (a, b) in enumerate(zip(corners, corners[1:] + corners[:1])):
        dip = 0.09 if i % 2 == 0 else 0.20
        for k in range(8):
            t = k / 8
            inward = dip * math.sin(t * math.pi) ** 0.7
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            outline_2d.append((x - math.copysign(inward, x) if i % 2 else x, top + (z if i % 2 else z - math.copysign(inward, z))))
    head = solid(slab(outline_2d, 0.62, 0.07), NIGHT, 0.4)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.11, depth=2.4, location=(0, 0, 0.7))
    stick = bpy.context.object
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    solid(stick, DEEP, 0.5)
    butt = solid(slab([(-0.24, -0.38), (0.24, -0.38), (0.30, -0.66), (0.04, -0.90), (-0.22, -0.70)], 0.34, 0.05), GREEN, 0.4)
    # Veines claires, sur les deux faces.
    veins = []
    for line in ([(-0.92, -0.26), (-0.62, -0.08), (-0.50, 0.16), (-0.22, 0.10), (-0.10, 0.40)], [(-0.22, 0.10), (0.06, -0.12), (0.10, -0.40)],
                 [(0.40, 0.40), (0.46, 0.12), (0.72, 0.0), (0.88, -0.28)], [(0.46, 0.12), (0.06, -0.12)]):
        for y in (-0.31, 0.31):
            for a, b in zip(line, line[1:]):
                veins.append(bar((a[0], top + a[1]), (b[0], top + b[1]), y, 0.022))
    veins = [solid(v, VEIN, 0.5) for v in veins]
    hull = outline([head, stick, butt], 0.055)
    return [head, stick, butt, *veins, hull]


def glow(obj, color):
    solid(obj, color, 0.5)
    inputs = obj.data.materials[0].node_tree.nodes["Principled BSDF"].inputs
    inputs["Emission Color"].default_value = (*linear(color), 1)
    inputs["Emission Strength"].default_value = 0.8
    return obj


def storm_pistol(pack):
    """Pack à éclairs : bloc anguleux, canon coupé en biais."""
    shape = [(328, 437), (512, 440), (518, 429), (546, 430), (552, 442), (578, 450), (548, 494), (536, 530), (396, 532), (366, 566), (308, 566), (320, 518), (304, 508), (314, 478)]
    body = solid(slab([((x - 365) / 150, (508 - z) / 150) for x, z in shape], 0.38, 0.06), pack[0], 0.3)
    panel = solid(slab([(-0.18, 0.30), (0.98, 0.30), (1.16, 0.10), (1.06, -0.02), (-0.22, -0.02)], 0.46, 0.04), pack[1], 0.3)
    bolt = [(-0.14, 0.12), (0.12, 0.20), (0.26, 0.08), (0.52, 0.18), (0.70, 0.09), (1.02, 0.20)]
    veins = [glow(bar(a, b, y, 0.018), pack[4]) for y in (-0.23, 0.23) for a, b in zip(bolt, bolt[1:])]
    return [body, panel, *veins, outline([body], 0.055)]


def storm_hammer(pack):
    """Pack à éclairs : tonneau de bois aux bords évasés, fendu d'éclairs blancs."""
    top = 2.25
    head = solid(slab([(x, top + z) for x, z in [(-1.0, -0.66), (-0.84, -0.54), (0.84, -0.54), (1.0, -0.66), (1.0, 0.66), (0.84, 0.56), (-0.84, 0.56), (-1.0, 0.66)]], 0.66, 0.07), pack[0], 0.45)
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.17, radius2=0.11, depth=2.7, location=(0, 0, 0.45))
    stick = bpy.context.object
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    solid(stick, pack[2], 0.5)
    lines = [([(-0.02, -0.60), (-0.12, -0.42), (0.03, -0.18), (-0.10, 0.12), (-0.13, 0.52)], 0.032),
             ([(-0.34, -0.52), (-0.66, -0.32), (-0.58, -0.08), (-0.74, 0.10), (-0.56, 0.28), (-0.80, 0.50)], 0.024),
             ([(0.46, -0.52), (0.58, -0.30), (0.56, -0.08), (0.74, 0.12), (0.80, 0.42)], 0.028), ([(0.56, -0.08), (0.52, 0.22), (0.62, 0.50)], 0.018)]
    parts = [glow(bar((a[0], top + a[1]), (b[0], top + b[1]), y, thick), pack[4]) for y in (-0.33, 0.33) for line, thick in lines for a, b in zip(line, line[1:])]
    # Fibres du bois.
    parts += [solid(bar((x, top - 0.44), (x + 0.03, top + 0.46), y, 0.012), pack[3], 0.6) for y in (-0.33, 0.33) for x in (-0.46, -0.30, 0.16, 0.30, 0.40)]
    crack = [(0.05, 0.75), (-0.06, 1.05), (0.06, 1.30), (-0.02, 1.66)]
    parts += [glow(bar(a, b, y, 0.022), pack[4]) for y in (-0.13, 0.13) for a, b in zip(crack, crack[1:])]
    return [head, stick, *parts, outline([head, stick], 0.055)]


def hand(skin):
    palm = solid(ball("palm", (-0.13, 0, -0.30), (0.25, 0.30, 0.25), segments=20, rings=14), skin["base"], 0.6)
    return [palm, outline([palm], 0.055)]


bpy.ops.wm.read_factory_settings(use_empty=True)
made = [pivot(make(), name, (0, 0, 0)) for name, make in (("Pistolet", pistol), ("Marteau", hammer), ("Pistolet-noir", lambda: storm_pistol(BLACK)), ("Marteau-noir", lambda: storm_hammer(BLACK)),
                                                             ("Pistolet-rouge", lambda: storm_pistol(RED)), ("Marteau-rouge", lambda: storm_hammer(RED)))]
made += [pivot(hand(skin), "Main_" + name, (0, 0, 0)) for name, skin in SKINS.items()]
select(made)
path = os.path.join(MODELS, "armes.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
print("OK", os.path.getsize(path), "octets", [(o.name, len(o.data.polygons)) for o in made])

# --- Images de la roue
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "tees.blend"))
OUT = os.path.join(ROOT, "assets", "tees")
scene = bpy.context.scene
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 960
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 88
camera = scene.camera
camera.data.lens = 84 / ZOOM
camera.location = (1.5, -6.6, 0.7)
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
for light in bpy.data.lights:
    light.energy, light.use_shadow = light.energy * 1.5, False  # sinon le contour fait de l'ombre au tee

roots = {name: bpy.data.objects[name] for name in SKINS}
tee_parts = [o for r in roots.values() for o in r.children]
for name, root in roots.items():
    root.location = (0, 0, 0)
    pack = RED if name == "renard" else BLACK
    # Ils regardent vers la gauche : l'arme est du même côté, le marteau repose derrière la tête.
    if ARMS[name] == "Pistolet":
        arms = [pivot((pistol() if name == "ours" else storm_pistol(pack)) + hand(SKINS[name]), "arme", (0, 0, 0))]
        place = Matrix.Translation((-1.10, -0.40, -0.14)) @ Euler((0, math.radians(8), math.pi)).to_matrix().to_4x4() @ Matrix.Scale(0.86, 4)
    else:
        arms = [pivot((hammer() if name == "ours" else storm_hammer(pack)), "arme", (0, 0, 0))]
        place = Matrix.Translation((-1.02, 1.15, -0.08)) @ Euler((0, math.radians(40), 0)).to_matrix().to_4x4()
    for o in arms:
        o.matrix_world = place @ o.matrix_world
    for face, suffix in (("Eyes", ""), ("Happy", "-happy")):
        for o in tee_parts:
            o.hide_render = o.parent != root or (o.name.startswith(("Eyes", *HIDDEN)) and not o.name.startswith(face))
        scene.render.filepath = os.path.join(OUT, name + suffix + ".webp")
        bpy.ops.render.render(write_still=True)
    for o in arms:
        bpy.data.objects.remove(o)
print("OK images")
