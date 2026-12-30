"""Tee rouge assis au bord de la carte d'invitation : le corps et chaque pied à part, pour que les pieds balancent.

Usage : blender --background --factory-startup --python tools/blender/render_assis.py
À lancer après build_tees.py. Produit assets/tees/assis-corps.webp, assis-pied-g.webp et assis-pied-d.webp.
Les positions affichées à la fin (en % de l'image) servent dans css/invitation.css.
"""
import os

from bpy_extras.object_utils import world_to_camera_view

HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(HERE, "build_tees.py"), encoding="utf-8") as f:
    exec(f.read().rsplit("\nmain()", 1)[0])

bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "tees.blend"))
OUT = os.path.join(ROOT, "assets", "tees")
scene = bpy.context.scene
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 720
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 90
camera = scene.camera
camera.data.lens = 58
camera.location = (1.3, -6.6, 0.9)
camera.rotation_euler = (Vector((0, 0, -0.25)) - camera.location).to_track_quat("-Z", "Y").to_euler()
for light in bpy.data.lights:
    light.energy, light.use_shadow = light.energy * 1.1, False

root = bpy.data.objects["renard"]
root.location = (0, 0, 0)
parts = list(root.children)
feet = {o.name.split(".")[0]: o for o in parts if o.name.startswith("Foot")}
body = [o for o in parts if o not in feet.values() and not o.name.startswith(("Eyes", "Angry", "Pain", "Surprise", "Wink"))]
# Mains posées sur le bord, de chaque côté.
for s in (-1, 1):
    palm = solid(ball("palm", (s * 1.02, -0.42, -0.76), (0.27, 0.27, 0.21), segments=24, rings=16), SKINS["renard"]["base"], 0.6)
    body += [palm, outline([palm], 0.055)]
# Il se penche un peu en arrière ; les pieds pendent devant, pointe en bas.
lean = Matrix.Rotation(math.radians(-7), 4, "X")
for o in body[:]:
    if o.parent == root:
        o.matrix_world = lean @ o.matrix_world
for s, name in ((-1, "FootL"), (1, "FootR")):
    foot = feet[name]
    foot.matrix_world = Matrix.Translation((s * 0.42, -0.86, -1.12)) @ Euler((math.radians(62), 0, math.radians(s * 10))).to_matrix().to_4x4() @ Matrix.Scale(0.74, 4)

for name, shown in (("assis-corps", body), ("assis-pied-g", [feet["FootL"]]), ("assis-pied-d", [feet["FootR"]])):
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.hide_render = o not in shown
    scene.render.filepath = os.path.join(OUT, name + ".webp")
    bpy.ops.render.render(write_still=True)
bpy.context.view_layer.update()
for label, point in (("bord", (0, -0.75, -0.86)), ("cheville g", (-0.44, -0.80, -0.82)), ("cheville d", (0.44, -0.80, -0.82))):
    v = world_to_camera_view(scene, camera, Vector(point))
    print("OK", label, f"{v.x * 100:.1f}% {100 - v.y * 100:.1f}%")
