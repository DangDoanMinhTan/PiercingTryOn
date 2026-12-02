# Builds the piercing jewelry pieces, lays them out in a row (visible in the viewport) and exports
# public/models/jewelry.glb for the try-on app. Run inside Blender; set OUT before running.
# Unit = ring radius. Ring plane is XZ, viewer at -Y, post/skin side +Y (glTF: XY plane, viewer +Z).
import bpy, bmesh, math
from mathutils import Matrix, Vector

TAU = math.tau
TUBE = 0.085    # wire radius
BEAD = 0.28     # captive / curved bead radius
GAP = 0.55      # horseshoe opening (rad)

if "OUT" not in globals():
    OUT = bpy.path.abspath("//jewelry.glb")

# ---------- helpers (angles use screen convention: y down, so z = -sin) ----------
def pt(a, R):
    return Vector((R * math.cos(a), 0.0, -R * math.sin(a)))

def mark(bm, start, mat, smooth):
    bm.faces.ensure_lookup_table()
    for f in bm.faces[start:]:
        f.material_index = mat
        f.smooth = smooth

def sphere(bm, c, r, mat=0):
    n = len(bm.faces)
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=r, matrix=Matrix.Translation(c))
    mark(bm, n, mat, True)

def arc_tube(bm, a0, a1, R, r, segs=64, sides=14, closed=False):
    n = len(bm.faces)
    steps = segs if closed else max(8, int(segs * (a1 - a0) / TAU))
    rings = []
    for i in range(steps + (0 if closed else 1)):
        a = a0 + (a1 - a0) * i / steps
        c, nrm = pt(a, R), pt(a, 1.0)
        rings.append([bm.verts.new(c + nrm * (r * math.cos(t)) + Vector((0, 1, 0)) * (r * math.sin(t)))
                      for t in (TAU * k / sides for k in range(sides))])
    for i in range(len(rings) if closed else len(rings) - 1):
        A, B = rings[i], rings[(i + 1) % len(rings)]
        for k in range(sides):
            bm.faces.new((A[k], A[(k + 1) % sides], B[(k + 1) % sides], B[k]))
    mark(bm, n, 0, True)

def cone(bm, r1, r2, depth, y_center, toward_viewer, mat):
    n = len(bm.faces)
    rot = Matrix.Rotation(math.radians(90 if toward_viewer else -90), 4, 'X')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=r1, radius2=r2, depth=depth,
                          matrix=Matrix.Translation((0, y_center, 0)) @ rot)
    mark(bm, n, mat, False)

def post(bm, length=0.9, r=0.08):
    n = len(bm.faces)
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12, radius1=r, radius2=r, depth=length,
                          matrix=Matrix.Translation((0, length / 2, 0)) @ Matrix.Rotation(math.radians(-90), 4, 'X'))
    mark(bm, n, 0, True)

def gem_head(bm):
    arc_tube(bm, 0, TAU, 0.43, 0.07, closed=True)          # bezel
    cone(bm, 0.40, 0.22, 0.14, -0.07, True, 1)              # crown + table
    cone(bm, 0.40, 0.0, 0.32, 0.16, False, 1)               # pavilion

# ---------- pieces ----------
def hoop(bm): arc_tube(bm, 0, TAU, 1, TUBE, closed=True)

def captive(bm):
    g = 0.31
    arc_tube(bm, math.pi / 2 + g, math.pi / 2 + TAU - g, 1, TUBE)
    sphere(bm, pt(math.pi / 2, 1), 0.32)

def clicker(bm):
    arc_tube(bm, 0, TAU, 1, TUBE, closed=True)
    arc_tube(bm, math.pi / 2 - 0.5, math.pi / 2 + 0.5, 1, TUBE * 1.9, segs=40)
    for a in (math.pi / 2 - 0.5, math.pi / 2 + 0.5): sphere(bm, pt(a, 1), TUBE * 1.9)

def curved(bm):
    a0, a1 = -math.pi / 2 + GAP, 3 * math.pi / 2 - GAP
    arc_tube(bm, a0, a1, 1, TUBE)
    for a in (a0, a1): sphere(bm, pt(a, 1), BEAD)

def stud(bm): sphere(bm, Vector(), 0.31); post(bm)
def bead(bm): sphere(bm, Vector(), 0.31)
def gem(bm): gem_head(bm); post(bm)

PIECES = [hoop, captive, clicker, curved, stud, bead, gem, gem_head]

# ---------- build ----------
def material(name, color, metallic, rough):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    return m

METAL = material("metal", (0.83, 0.63, 0.54, 1), 1.0, 0.22)
GEM = material("gem", (0.92, 0.96, 1.0, 1), 0.0, 0.03)

old = bpy.data.collections.get("Piercings")
if old:
    for o in list(old.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(old)
col = bpy.data.collections.new("Piercings")
bpy.context.scene.collection.children.link(col)

objs = []
for i, fn in enumerate(PIECES):
    bm = bmesh.new()
    fn(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(fn.__name__)
    bm.to_mesh(me); bm.free()
    me.materials.append(METAL); me.materials.append(GEM)
    ob = bpy.data.objects.new(fn.__name__, me)
    ob.location = (i * 3.2, 0, 4)  # above the default cube
    col.objects.link(ob)
    objs.append(ob)

bpy.ops.object.select_all(action='DESELECT')
for ob in objs: ob.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=False)

# show them in the viewport: material preview, framed
for win in bpy.context.window_manager.windows:
    for area in win.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces[0].shading.type = 'MATERIAL'
            region = next(r for r in area.regions if r.type == 'WINDOW')
            with bpy.context.temp_override(window=win, area=area, region=region):
                bpy.ops.view3d.view_axis(type='FRONT')
                bpy.ops.view3d.view_selected()
print("exported", OUT, [o.name for o in objs])
