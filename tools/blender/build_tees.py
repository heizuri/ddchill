"""Construit les tees 3D de DDChill (renard rose, ours vert, renard gris).

Usage : blender --background --factory-startup --python tools/blender/build_tees.py
Produit assets/models/*.glb, tools/blender/tees.blend et des aperçus dans tools/blender/preview/.
"""
import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MODELS = os.path.join(ROOT, "assets", "models")
PREVIEW = os.path.join(HERE, "preview")
for folder in (MODELS, PREVIEW):
    os.makedirs(folder, exist_ok=True)

HIDDEN = ("Happy", "Angry", "Pain", "Surprise", "Wink")
# Couleurs relevées sur les captures du jeu : greyfox, Grizli2 et la planche du renard gris (capture assombrie).
# "eye" : intérieur des yeux surpris.
SKINS = {
    "renard": dict(kind="fox", base="#883a5a", light="#a04a6e", dark="#5e2740", feet="#3f2d55", inner="#a04a6e", eye="#d77a9f"),
    "ours": dict(kind="bear", base="#249f73", light="#2ccb8e", dark="#1a7354", feet="#1b4c38", inner="#1a6449", eye="#2ccb8e"),
    "renard-gris": dict(kind="fox", base="#5e5e60", light="#a2a2a4", dark="#2b2b2d", feet="#19191a", inner="#8c8c8e", eye="#d2d2d4"),
}

def linear(code):
    rgb = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Vector([c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb])


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def material(name, color=None, rough=0.55, outline=False):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = rough
    if color is None:
        attr = nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        links.new(attr.outputs["Color"], shader.inputs["Base Color"])
    else:
        shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Specular IOR Level"].default_value = 0 if outline else 0.12  # peu de reflets : la couleur du skin reste juste
    mat.use_backface_culling = outline
    return mat


def ball(name, loc, scale, rot=(0, 0, 0), segments=32, rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth()
    return obj


def spike(base, direction, length, radius):
    """Mèche de poils : un cône orienté."""
    direction = Vector(direction).normalized()
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=radius, radius2=0, depth=length,
                                    location=Vector(base) + direction * length * 0.35,
                                    rotation=direction.to_track_quat("Z", "Y").to_euler())
    return bpy.context.object


def fox_ear(side, size=1.0, shift=0.0):
    """Oreille pointue : sphère aplatie, étirée puis pincée vers la pointe."""
    obj = ball("ear", (0, 0, 0), (1, 1, 1), segments=24, rings=20)
    for v in obj.data.vertices:
        h = (v.co.z + 1) / 2
        width = (1 - h) ** 0.75 * 0.95 + 0.05
        ring = math.hypot(v.co.x, v.co.y) or 1
        v.co.x = v.co.x / ring * 0.40 * width * size * min(1, ring * 3)
        v.co.y = v.co.y / ring * 0.17 * width * size * min(1, ring * 3)
        v.co.z = h * 0.98 * size
    obj.matrix_world = Matrix.Translation((side * 0.60, shift, 0.52)) @ Euler((0, side * 0.36, 0)).to_matrix().to_4x4()
    return obj


def select(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def fuse(objs, name, voxel=0.035, ratio=0.16):
    """Fusionne les volumes en une seule peau lisse."""
    select(objs)
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for kind, values in (("REMESH", dict(mode="VOXEL", voxel_size=voxel)), ("SMOOTH", dict(factor=0.5, iterations=4)), ("DECIMATE", dict(ratio=ratio))):
        mod = obj.modifiers.new(kind, kind)
        for key, value in values.items():
            setattr(mod, key, value)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    return obj


def paint(obj, skin):
    """Couleurs du skin : dégradé, museau et ventre clairs, rayure sombre sur le front."""
    base, light, dark = (linear(skin[k]) for k in ("base", "light", "dark"))
    layer = obj.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(obj.data.vertices):
        x, y, z = v.co
        color = base.lerp(dark, 0.55 * smoothstep(0.1, 0.9, y))
        if skin["kind"] == "bear":
            patch = smoothstep(1.0, 0.72, math.hypot((x + 0.12) / 0.95, (z + 0.72) / 0.78)) * smoothstep(0.3, -0.1, y)
            color = color.lerp(light, 0.95 * patch)
        else:
            stripe = smoothstep(0.30, 0.20, abs(x) + 0.12 * (0.9 - z)) * smoothstep(0.35, 0.55, z) * smoothstep(0.4, 0.0, y)
            color = color.lerp(dark, 0.55 * stripe)
            rays = 0.5 + 0.5 * math.sin(math.atan2(z + 0.1, x) * 9)
            cheeks = smoothstep(0.35, 0.95, math.hypot(x, z)) * smoothstep(0.4, -0.2, y) * smoothstep(0.75, 0.3, z)
            color = color.lerp(light, 0.5 * cheeks * rays)
        color = color.lerp(dark, 0.35 * smoothstep(-0.55, -0.95, z))
        layer.data[i].color = (*color, 1)
    obj.data.color_attributes.active_color = layer
    obj.data.materials.clear()
    obj.data.materials.append(material(obj.name, None, 0.62))


def solid(obj, color, rough=0.5):
    obj.data.materials.clear()
    obj.data.materials.append(material(obj.name, linear(color), rough))
    return obj


def outline(objs, thickness):
    """Contour noir du skin : coque gonflée dont on ne voit que l'intérieur."""
    copies = []
    for o in objs:
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.collection.objects.link(c)
        copies.append(c)
    select(copies)
    if len(copies) > 1:
        bpy.ops.object.join()
    hull = bpy.context.object
    hull.name = "Outline"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    normals = [v.normal.copy() for v in hull.data.vertices]
    for v, n in zip(hull.data.vertices, normals):
        v.co += n * thickness
    hull.data.flip_normals()
    for attr in list(hull.data.color_attributes):
        hull.data.color_attributes.remove(attr)
    hull.data.materials.clear()
    hull.data.materials.append(material("Outline", Vector((0.004, 0.002, 0.01)), 1, outline=True))
    for poly in hull.data.polygons:
        poly.material_index = 0
    return hull


def arc(x, z, y, size, top=True, thick=0.045):
    """Demi-anneau : oeil joyeux (haut) ou sourire (bas)."""
    bpy.ops.mesh.primitive_torus_add(major_radius=size, minor_radius=thick, major_segments=20, minor_segments=6,
                                     location=(x, y, z), rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.y < -0.01 if top else v.co.y > 0.01)], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def bar(a, b, y, thick=0.045):
    """Trait entre deux points (x, z) du visage."""
    start, end = Vector((a[0], y, a[1])), Vector((b[0], y, b[1]))
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=thick, depth=(end - start).length, location=(start + end) / 2,
                                        rotation=(end - start).to_track_quat("Z", "Y").to_euler())
    return bpy.context.object


def faces(gap, width, height, z, tint):
    """Expressions du jeu, uniquement avec les yeux. Chacune est un objet que le site affiche ou cache."""
    ink, front = "#050308", -0.94

    def black(objs):
        return [solid(o, ink, 0.9) for o in objs]

    def eye(s, scale=1.0):
        return ball("eye", (s * gap, -0.86, z), (width * scale, 0.07, height * scale), segments=24, rings=20)

    def angry(s):
        # Haut de l'oeil coupé en biais, plus bas vers le nez.
        obj = eye(s)
        for v in obj.data.vertices:
            v.co.z = min(v.co.z, height * (0.18 + 0.62 * s * v.co.x / width))
        return obj

    def chevron(s):
        return [bar((s * (gap + 0.16), z + dz), (s * (gap - 0.12), z), front, 0.05) for dz in (0.17, -0.17)]

    result = {"Eyes": black([eye(-1), eye(1)])}
    result["Happy"] = black([arc(s * gap * 1.12, z - 0.04, front, 0.16, thick=0.05) for s in (-1, 1)])
    result["Angry"] = black([angry(-1), angry(1)])
    result["Pain"] = black(chevron(-1) + chevron(1))
    result["Surprise"] = (black([eye(s, 1.12) for s in (-1, 1)])
                          + [solid(ball("inside", (s * gap, -0.90, z), (width * 0.70, 0.07, height * 0.82), segments=20, rings=14), tint, 0.9) for s in (-1, 1)])
    result["Wink"] = black([eye(-1), bar((gap - 0.15, z), (gap + 0.17, z), front, 0.05)])
    return result

def pivot(objs, name, center):
    """Assemble des pièces et place leur point de rotation."""
    select(objs)
    if len(objs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.scene.cursor.location = center
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return obj

def build(name, skin):
    fox = skin["kind"] == "fox"
    body = ball("body", (0, 0, 0), (1, 1, 1), segments=48, rings=32)
    for v in body.data.vertices:
        # Un peu plus carré qu'une sphère, comme les tees.
        n = v.co.normalized()
        power = 2.5
        r = (abs(n.x) ** power + abs(n.y) ** power + abs(n.z) ** power) ** (-1 / power)
        v.co = Vector((n.x * r * (0.98 if fox else 1.06), n.y * r * 0.88, n.z * r * 0.88))
    parts = [body]
    for s in (-1, 1):
        if fox:
            parts.append(fox_ear(s))
            for base, way, length, radius in (((0.84, 0, -0.28), (1, 0, -0.35), 0.42, 0.17), ((0.80, 0, -0.50), (1, 0, -0.75), 0.40, 0.16), ((0.66, 0, -0.68), (0.8, 0, -1), 0.34, 0.15)):
                parts.append(spike((s * base[0], base[1], base[2]), (s * way[0], way[1], way[2]), length, radius))
        else:
            parts.append(ball("ear", (s * 0.78, 0.05, 0.70), (0.36, 0.2, 0.34)))
            for base, way in (((0.93, 0, -0.35), (1, 0, -0.4)), ((0.86, 0, -0.56), (1, 0, -0.8))):
                parts.append(spike((s * base[0], base[1], base[2]), (s * way[0], way[1], way[2]), 0.3, 0.14))
    if not fox:
        for x, lean in ((-0.2, -0.35), (0.0, 0.0), (0.2, 0.35)):
            parts.append(spike((x, -0.02, 0.84), (lean, 0, 1), 0.32, 0.13))
    skin_mesh = fuse(parts, "Body")
    paint(skin_mesh, skin)

    extras = []
    for s in (-1, 1):
        if fox:
            inner = fox_ear(s, 0.62, -0.115)
            inner.location.z += 0.17
            inner.location.x += s * 0.045
        else:
            inner = ball("inner", (s * 0.79, -0.10, 0.71), (0.225, 0.11, 0.21))
        inner.name = "EarInner"
        extras.append(solid(inner, skin["inner"], 0.7))
    if fox:  # Mèche noire entre les oreilles.
        tuft = [spike((x, -0.02, 0.83), (lean, -0.05, 1), length, 0.11) for x, lean, length in ((-0.24, -0.5, 0.34), (-0.08, -0.15, 0.42), (0.09, 0.2, 0.42), (0.25, 0.55, 0.34))]
        select(tuft)
        bpy.ops.object.join()
        hair = bpy.context.object
        hair.name = "Hair"
        bpy.ops.object.shade_flat()
        extras.append(solid(hair, "#0d0810", 0.8))

    hull = outline([skin_mesh], 0.06)
    # Pieds à part (avec leur contour) pour pouvoir marcher.
    feet = []
    for s, label in ((-1, "FootL"), (1, "FootR")):
        center = (s * 0.50, -0.20, -0.88)
        foot = solid(ball("foot", center, (0.44, 0.58, 0.25), segments=24, rings=14), skin["feet"], 0.45)
        feet.append(pivot([foot, outline([foot], 0.06)], label, center))
    gap, width, height, z = (0.21, 0.125, 0.27, 0.05) if fox else (0.25, 0.20, 0.25, 0.10)
    looks = [pivot(parts, label, (0, 0, z)) for label, parts in faces(gap, width, height, z, skin["eye"]).items()]
    objects = [skin_mesh, *extras, *feet, *looks, hull]
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    for o in objects:
        o.parent = root
    select([root, *objects])
    bpy.ops.export_scene.gltf(filepath=os.path.join(MODELS, name + ".glb"), export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
    return root, objects


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    built = {}
    for name, skin in SKINS.items():
        built[name] = build(name, skin)
        for o in built[name][1]:
            o.hide_render = True

    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    camera.data.lens = 60
    camera.location = (1.9, -6.2, 1.1)
    camera.rotation_euler = (Vector((0, 0, 0)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    for loc, power, size in (((-3, -5, 5), 420, 3), ((4, -3, 1), 120, 3), ((0, 4, 4), 300, 3)):
        light = bpy.data.objects.new("Light", bpy.data.lights.new("Light", "AREA"))
        light.data.energy, light.data.size, light.location = power, size, loc
        light.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(light)
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.color = (0.12, 0.08, 0.25)
    scene.render.engine = "BLENDER_EEVEE"  # gère le contour en coque inversée
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = scene.render.resolution_y = 420
    for name, (root, objects) in built.items():
        for o in objects:
            o.hide_render = o.name.startswith(HIDDEN)
        scene.render.filepath = os.path.join(PREVIEW, name + ".png")
        bpy.ops.render.render(write_still=True)
        for o in objects:
            o.hide_render = True
    for label in HIDDEN:
        for name in ("renard", "ours"):
            objects = built[name][1]
            for o in objects:
                o.hide_render = o.name.startswith(("Eyes", *HIDDEN)) and not o.name.startswith(label)
            scene.render.filepath = os.path.join(PREVIEW, f"{name}-{label.lower()}.png")
            bpy.ops.render.render(write_still=True)
            for o in objects:
                o.hide_render = True
    for i, (root, objects) in enumerate(built.values()):
        root.location.x = (i - 1) * 3
        for o in objects:
            o.hide_render = o.name.startswith(HIDDEN)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "tees.blend"))
    for name in SKINS:
        print("TEE", name, os.path.getsize(os.path.join(MODELS, name + ".glb")), "octets", sum(len(o.data.polygons) for o in built[name][1]), "faces")


main()
