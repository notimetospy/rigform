import sys,json,struct,array
sys.path.insert(0,'.qa/py')
from OCP.STEPControl import STEPControl_Reader
from OCP.TopoDS import TopoDS
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE,TopAbs_SOLID,TopAbs_REVERSED,TopAbs_SHELL
from OCP.TopLoc import TopLoc_Location
from OCP.BRep import BRep_Tool
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRepTools import BRepTools
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
base='.model-work/exact/'+sys.argv[1]
r=STEPControl_Reader()
print(r.ReadFile(base+'.stp'),flush=True)
r.TransferRoots()
shape=r.OneShape()
def iterate(shape,t):
 e=TopExp_Explorer(shape,t)
 while e.More():
  yield e.Current()
  e.Next()
solids=list(iterate(shape,TopAbs_SOLID))
shells=list(iterate(shape,TopAbs_SHELL))
print(len(solids),len(shells),flush=True)
items=[]
for i,part in enumerate(shells):
 b=Bnd_Box(); BRepBndLib.Add_s(part,b)
 p=b.CornerMin().Coord()+b.CornerMax().Coord()
 items.append(dict(i=i,p=[round(x,2) for x in p[:3]],q=[round(x,2) for x in p[3:]],dims=[round(p[a+3]-p[a],2) for a in range(3)]))
json.dump(items,open(base+'.bounds.json','w'))
out=open(base+'.mesh','wb')
for i,part in enumerate(shells):
 if i%60==0: print(i,flush=True)
 verts=array.array('f');idx=array.array('I')
 if max(items[i]['dims'])>0:
  BRepMesh_IncrementalMesh(part,.18,False,.62,True)
  for face in iterate(part,TopAbs_FACE):
   loc=TopLoc_Location()
   tri=BRep_Tool.Triangulation_s(TopoDS.Face(face),loc)
   if tri is None:continue
   off=len(verts)//3-1
   tr=loc.Transformation()
   for k in range(1,tri.NbNodes()+1):
    verts.extend(tri.Node(k).Transformed(tr).Coord())
   rev=face.Orientation()==TopAbs_REVERSED
   for k in range(1,tri.NbTriangles()+1):
    a,b,c=tri.Triangle(k).Get()
    idx.extend((a+off,(c if rev else b)+off,(b if rev else c)+off))
 items[i]['n']=len(idx)//3
 out.write(struct.pack('II',len(verts),len(idx)));verts.tofile(out);idx.tofile(out)
out.close()
json.dump(items,open(base+'.json','w'))


