"""Normalize static hardware in Blender, preserving the node hierarchy."""
import bpy, json, sys, math
from mathutils import Vector, Matrix, Euler
source, config, output = sys.argv[sys.argv.index("--")+1:]
p = json.load(open(config, encoding="utf-8"))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
scene=bpy.context.scene
objects=list(scene.objects)
meshes=[o for o in objects if o.type=="MESH"]
if not meshes: raise ValueError("No mesh geometry")
# World transforms are Blender Z-up. The GLB exporter maps (x,y,z) to (x,z,-y).
basis=Matrix.Rotation(math.pi/2,4,"X")
r=Euler(tuple(math.radians(v) for v in p.get("rotationDeg",[0,0,0])),"XYZ").to_matrix().to_4x4()
rotation=basis@r@basis.inverted()
root=bpy.data.objects.new("PART_"+p["category"],None)
scene.collection.objects.link(root)
for obj in objects:
    if obj.parent is None: obj.parent=root
root.matrix_world=rotation
bpy.context.view_layer.update()
lo=Vector((math.inf,)*3)
hi=-lo
for obj in meshes:
    mat=obj.matrix_world
    for v in obj.data.vertices:
        point=mat@v.co
        for j in range(3):
            lo[j]=min(lo[j],point[j])
            hi[j]=max(hi[j],point[j])
extent=hi-lo
if min(extent)<1e-10: raise ValueError("Degenerate geometry")
dx,dy,dz=p["size"]
if p.get("autoOrient"):
    # Match the three axis lengths without reflecting product lettering.
    from itertools import permutations
    target=(dx,dz,dy)
    def distortion(order):
        scales=[target[i]/extent[order[i]] for i in range(3)]
        return max(scales)/min(scales)
    order=min(permutations(range(3)),key=distortion)
    axes=Matrix([tuple(int(j==i) for j in range(3)) for i in order])
    if axes.determinant()<0:
        axes[next(i for i,j in enumerate(order) if i!=j)] *= -1
    root.matrix_world=axes.to_4x4()@rotation
    center=axes@((hi+lo)*.5)
    extent=Vector(tuple(extent[i] for i in order))
    lo,hi=center-extent*.5,center+extent*.5
x,y,z=p["pivot"]
scale=Matrix.Diagonal(Vector((dx/extent.x,dz/extent.y,dy/extent.z,1)))
# Nested nodes avoid decomposing a nonuniform scale and rotation into a sheared TRS.
outer=bpy.data.objects.new("PIVOT",None)
scene.collection.objects.link(outer)
root.parent=outer
outer.matrix_world=Matrix.Translation(Vector((-x,z,-y)))@scale@Matrix.Translation(-(lo+hi)*.5)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=output,export_format="GLB",export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_image_format="AUTO")

