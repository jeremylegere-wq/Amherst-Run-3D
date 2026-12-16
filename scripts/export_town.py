#!/usr/bin/env python3
"""Reproduce the regional scene from the pinned, byte-verified Amherst Run data."""
import argparse, base64, hashlib, json, math, os, urllib.request, zlib
from pathlib import Path
from export_world import CENTER, SOURCE_SHA, read, avg, near, clip, unpack

SOURCES = {
    "amherst_map.json": "cba1f3799da0c67190649c2c5a792dc2fe7a4996",
    "building_heights.json": "3884b917a876d54f3e368cf11ce8f4097f14dc51",
    "elevation.json": "ea73718d1d8d3a4b8620932bb07821d62985b139",
    "lidar_trees.json": "62af0800c7d8b4d9deb0a2bbffbf28ac0ab8c130",
    "map_edits.json": "6cd7d1686a3d2a84345a96219aaa9e6e66945a25",
    "parking.json": "55011591019e1cbf7ca6c78dbdea7bea19866d9b",
    "landcover.json": "e95c03d7dcee08dad13671c517255e63c18bc39c",
}
def verify(raw, sha):
    return hashlib.sha1(f"blob {len(raw)}\0".encode()+raw).hexdigest()==sha

def acquire(root, download):
    root.mkdir(parents=True, exist_ok=True)
    for name,sha in SOURCES.items():
        p=root/name
        if p.exists() and verify(p.read_bytes(),sha):continue
        if not download:raise ValueError(f"{p} missing or not from pinned source {SOURCE_SHA}")
        print(f"Downloading pinned {name}",flush=True)
        url=f"https://raw.githubusercontent.com/jeremylegere-wq/amherst-run/{SOURCE_SHA}/data/{name}"
        with urllib.request.urlopen(url,timeout=60) as r: raw=r.read()
        if not verify(raw,sha):raise ValueError(f"Git blob mismatch: {name}")
        p.write_bytes(raw)

def polygon_clip(points,b):
    # Sutherland-Hodgman: clip footprints/surfaces only at outer coverage boundary.
    for axis,k,sign in [(0,b[0],1),(0,b[2],-1),(1,b[1],1),(1,b[3],-1)]:
        if not points:return []
        out=[]
        for a,c in zip(points[-1:]+points[:-1],points):
            ai=(a[axis]-k)*sign>=0; ci=(c[axis]-k)*sign>=0
            if ai!=ci:
                t=(k-a[axis])/(c[axis]-a[axis])
                out.append([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t])
            if ci:out.append(c)
        points=out
    return points

def export(root,out):
    m,h,e,t,ed,p,lc=(read(root,n) for n in SOURCES)
    cx,cz=CENTER
    b=(e["x0"],e["y0"],e["x0"]+(e["nx"]-1)*e["step"],e["y0"]+(e["ny"]-1)*e["step"])
    def inside(a):return b[0]<=a[0]<=b[2] and b[1]<=a[1]<=b[3]
    def local(a):return [round(a[0]-cx,3),round(a[1]-cz,3)]
    def lines(pts):
        out=[]
        for a,c in zip(pts,pts[1:]):
            s=clip(a,c,b)
            if not s or near(*s)<.01:continue
            a,c=map(local,s)
            if out and near(out[-1][-1],a)<.001:out[-1].append(c)
            else:out.append([a,c])
        return out
    def apply_edits(items,changes,tolerance):
        original=[avg(a["points"]) for a in items];removed=set()
        for op in ("delete","replace"):
            for action in changes.get(op,[]):
                at=action.get("at") if isinstance(action,dict) else action
                if not at:continue
                idx=min(range(len(items)),key=lambda i:near(original[i],at))
                if near(original[idx],at)<tolerance:
                    if op=="delete":removed.add(idx)
                    else:items[idx].update({k:v for k,v in action.items() if k not in ("at","_note")})
        return [a for i,a in enumerate(items) if i not in removed]+changes.get("add",[])
    roadsource=apply_edits(m["roads"],ed["roads"],7)
    roads=[{**{k:r[k] for k in ("type","width","name","surface","lanes","bridge") if k in r},"points":pts} for r in roadsource for pts in lines(r["points"])]
    heightgrid={}
    for row in h["buildings"]:heightgrid.setdefault((math.floor(row[0]/20),math.floor(row[1]/20)),[]).append(row)
    for a in m["buildings"]:
        x,y=avg(a["points"]);gx,gy=math.floor(x/20),math.floor(y/20)
        matches=[r for i in range(gx-1,gx+2) for j in range(gy-1,gy+2) for r in heightgrid.get((i,j),[]) if abs(r[0]-x)+abs(r[1]-y)<3]
        if matches:
            r=min(matches,key=lambda r:abs(r[0]-x)+abs(r[1]-y))
            a.update(height=r[2],roof=r[3],roof_height=r[4],ridge_across=bool(r[5]) if len(r)>5 else False,lidar=True)
    buildings=[]
    for a in apply_edits(m["buildings"],ed["buildings"],7):
        pts=a["points"]
        if len(pts)<3 or not all(inside(pt) for pt in pts):continue
        if pts[0]==pts[-1]:pts=pts[:-1]
        if len(pts)<3:continue
        height=round(max(2.5,min(35,float(a.get("height") or (9 if a.get("landmark") else 5.4)))),2)
        roof=a.get("roof","flat")
        rh=min(height*.75,max(0,float(a.get("roof_height") or 0))) if roof in ("hip","gable") and len(pts)==4 else 0
        buildings.append({"points":[local(pt) for pt in pts],"height":height,"roof":roof if rh else "flat","roofHeight":round(rh,2),"ridgeAcross":bool(a.get("ridge_across")),"material":a.get("material","siding"),"color":a.get("colour"),"roofColor":a.get("roof_colour"),"name":a.get("label",a.get("tags",{}).get("name","")),"landmark":a.get("landmark",""),"tower":bool(a.get("tower")),"steeple":a.get("steeple","none"),"storeys":a.get("storeys"),"lidar":bool(a.get("lidar")),"buildingType":a.get("tags",{}).get("building","yes"),"amenity":a.get("tags",{}).get("amenity",""),"sourceMaterial":a.get("material","")})
    chosen={}
    for x,y,hh in zip(unpack(t["x"]),unpack(t["y"]),unpack(t["h"])):
        a=(x*t["unit_xy"],y*t["unit_xy"]);ht=hh*t["unit_h"]
        if not inside(a) or ht<2.5:continue
        x,z=local(a);spacing=4 if max(abs(x),abs(z))<=650 else 9
        k=(spacing,math.floor(x/spacing),math.floor(z/spacing))
        if k not in chosen or chosen[k][2]<ht:chosen[k]=[x,z,round(min(ht,26),1)]
    def polygons(group):
        out=[]
        for a in group:
            pts=polygon_clip(a["points"],b)
            if len(pts)>=3:out.append({"name":a.get("name",""),"points":[local(pt) for pt in pts]})
        return out
    woods=[]
    for a in lc["woods"]:
        rings=[r for r in (polygon_clip(r,b) for r in a["rings"]) if len(r)>=3]
        if rings:woods.append({"points":[local(pt) for pt in rings[0]],"holes":[[local(pt) for pt in r] for r in rings[1:]]})
    # Rasterise polygon rings using even-odd scanlines at DEM vertices; holes are retained.
    mask=bytearray(e["nx"]*e["ny"])
    ox,oz=local(b[:2]);step=e["step"];nx=e["nx"];nz=e["ny"]
    for wood in woods:
        crossings={}
        for ring in [wood["points"],*wood["holes"]]:
            for (ax,az),(bx,bz) in zip(ring,ring[1:]+ring[:1]):
                if az==bz:continue
                if az>bz:ax,az,bx,bz=bx,bz,ax,az
                for j in range(max(0,math.ceil((az-oz)/step)),min(nz,math.ceil((bz-oz)/step))):
                    x=ax+(bx-ax)*(oz+j*step-az)/(bz-az)
                    crossings.setdefault(j,[]).append(x)
        for j,xs in crossings.items():
            xs.sort()
            for a,c in zip(xs[::2],xs[1::2]):
                lo=max(0,math.ceil((a-ox)/step));hi=min(nx,math.ceil((c-ox)/step))
                if hi>lo:mask[j*nx+lo:j*nx+hi]=b"\x01"*(hi-lo)
    landmarks=[{"name":a.get("label",""),"kind":a["kind"],"x":local([a["x"],a["y"]])[0],"z":local([a["x"],a["y"]])[1],**{k:a[k] for k in ("h","blade","phase","heading") if k in a}} for a in m["landmarks"] if inside((a["x"],a["y"]))]
    marks=[{"kind":a["kind"],"x":local([a["x"],a["y"]])[0],"z":local([a["x"],a["y"]])[1],**({"style":a["style"]} if "style" in a else {})} for a in m.get("marks",[]) if a.get("kind") in ("crossing","stop","signal","rail_crossing") and inside((a["x"],a["y"]))]
    terrain={"x":local(b[:2])[0],"z":local(b[:2])[1],"step":e["step"],"nx":e["nx"],"nz":e["ny"],"unit":e["unit"],"heights":[]}
    dem=zlib.decompress(base64.b64decode(e["h16z"]))
    assert len(dem)==terrain["nx"]*terrain["nz"]*2
    data={"version":2,"source":{"repository":"https://github.com/jeremylegere-wq/amherst-run","commit":SOURCE_SHA,"origin":[m["meta"]["origin_lat"],m["meta"]["origin_lon"]],"center":list(CENTER),"attribution":m["meta"]["attribution"],"elevation":e["attribution"],"trees":t["source"],"buildingHeights":h["source"],"licence":h["licence"],"blobs":SOURCES},"bounds":[*local(b[:2]),*local(b[2:])],"spawn":[0,0],"terrain":terrain,"roads":roads,"buildings":buildings,"parks":polygons(m["parks"]),"water":polygons(m["water"]),"parking":polygons(p["lots"]),"rails":[line for r in m["rails"] for line in lines(r["points"])],"trees":list(chosen.values()),"landmarks":landmarks,"marks":marks,"woodlandPolygons":len(woods)}
    out.mkdir(parents=True,exist_ok=True)
    (out/"town.json").write_text(json.dumps(data,separators=(",",":"),ensure_ascii=False),encoding="utf8")
    (out/"terrain-height.bin").write_bytes(dem)
    (out/"woodland.bin").write_bytes(mask)
    print(f"Town source: {len(roads)} road lines, {len(buildings)} buildings, {len(chosen)} tree candidates, {len(woods)} woodland polygons; {terrain['nx']}×{terrain['nz']} elevation samples")
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source",type=Path,default=Path(os.getenv("AMHERST_SOURCE_DIR",".cache/amherst-source")))
    parser.add_argument("--output",type=Path,default=Path(".cache/town"))
    parser.add_argument("--offline",action="store_true")
    args=parser.parse_args()
    acquire(args.source,not args.offline and not os.getenv("AMHERST_SOURCE_DIR"))
    export(args.source,args.output)
