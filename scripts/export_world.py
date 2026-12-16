#!/usr/bin/env python3
"""Build a self-contained Amherst district from an unmodified Amherst Run data folder.
No third-party Python packages required. Source coordinates are east/south metres.
"""
from __future__ import annotations
import argparse, base64, json, math, struct, zlib
from pathlib import Path

CENTER = (394.6, -835.8)
DEFAULT_HALF = 650
SOURCE_SHA = "34720da800c454ff1cad3612447b27c8c79a8eac"

def read(root, name):
    with (root / name).open(encoding="utf8") as f:
        return json.load(f)

def avg(points):
    return tuple(sum(p[i] for p in points) / len(points) for i in (0,1))

def near(a,b):
    return math.dist(a,b)

def unpack(text):
    raw = zlib.decompress(base64.b64decode(text))
    return struct.unpack(f"<{len(raw)//2}h", raw)

def inside(pt, pts):
    x,y=pt
    odd=False
    for (a,b),(c,d) in zip(pts,pts[1:]+pts[:1]):
        if (b>y)!=(d>y) and x < (c-a)*(y-b)/(d-b)+a: odd=not odd
    return odd

def clip(a,b, bounds):
    """Clip a line segment against rectangular bounds."""
    x,y=a; dx,dy=b[0]-x,b[1]-y
    low,high=0.,1.
    for p,q in ((-dx,x-bounds[0]),(dx,bounds[2]-x),(-dy,y-bounds[1]),(dy,bounds[3]-y)):
        if p==0:
            if q<0:return None
        else:
            v=q/p
            if p<0:low=max(low,v)
            else:high=min(high,v)
            if low>high:return None
    return [[x+dx*low,y+dy*low],[x+dx*high,y+dy*high]]

def export(root, output, half=DEFAULT_HALF, center=CENTER, sha=SOURCE_SHA):
    m=read(root,"amherst_map.json")
    h=read(root,"building_heights.json")
    edits=read(root,"map_edits.json")
    e=read(root,"elevation.json")
    t=read(root,"lidar_trees.json")
    p=read(root,"parking.json")
    cx,cy=center
    b=(cx-half,cy-half,cx+half,cy+half)
    def in_bounds(pt): return b[0]<=pt[0]<=b[2] and b[1]<=pt[1]<=b[3]
    def local(pt): return [round(pt[0]-cx,2),round(pt[1]-cy,2)]
    def overlap(pts):
        return bool(pts) and min(a[0] for a in pts)<=b[2] and max(a[0] for a in pts)>=b[0] and min(a[1] for a in pts)<=b[3] and max(a[1] for a in pts)>=b[1]
    def crop_line(pts):
        out=[]
        for a,c in zip(pts,pts[1:]):
            s=clip(a,c,b)
            if not s or near(*s)<.1: continue
            ls,le=map(local,s)
            if out and near(out[-1][-1],ls)<.05:out[-1].append(le)
            else:out.append([ls,le])
        return out
    roads=[]
    for r in m["roads"]:
        for points in crop_line(r["points"]):
            roads.append({**{k:r[k] for k in ("type","width","name","surface","lanes","bridge","oneway") if k in r},"points":points})
    heightgrid={}
    for row in h["buildings"]:
        heightgrid.setdefault((math.floor(row[0]/20),math.floor(row[1]/20)),[]).append(row)
    raw=[dict(a) for a in m["buildings"] if overlap(a["points"])]
    for a in raw:
        x,y=avg(a["points"]);gx,gy=math.floor(x/20),math.floor(y/20)
        matches=[r for i in range(gx-1,gx+2) for j in range(gy-1,gy+2) for r in heightgrid.get((i,j),[]) if abs(r[0]-x)+abs(r[1]-y)<3]
        if matches:
            r=min(matches,key=lambda r:abs(r[0]-x)+abs(r[1]-y))
            a.update(height=r[2],roof=r[3] if len(a["points"])==4 else "flat",roof_height=r[4] if len(a["points"])==4 else 0,ridge_across=bool(r[5]) if len(r)>5 else False,lidar=True)
    # Match manual edits against original centroid; don't mutate source repository.
    original=[avg(a["points"]) for a in raw]
    removed=set()
    for action in edits.get("buildings",{}).get("delete",[]):
        at=action.get("at",[]) if isinstance(action,dict) else action
        if len(at)!=2:continue
        idx=min(range(len(raw)), key=lambda i:near(original[i],at))
        if near(original[idx],at)<7:removed.add(idx)
    for action in edits.get("buildings",{}).get("replace",[]):
        at=action.get("at")
        if not at:continue
        idx=min(range(len(raw)),key=lambda i:near(original[i],at))
        if near(original[idx],at)<7:
            raw[idx].update({k:v for k,v in action.items() if k not in ("at","_note")})
    buildings=[]
    for i,a in enumerate(raw):
        pts=a["points"]
        if i in removed or len(pts)<3 or not in_bounds(avg(pts)):continue
        if pts[0]==pts[-1]:pts=pts[:-1]
        if len(pts)<3:continue
        height=round(max(2.5,min(35,float(a.get("height") or (9 if a.get("landmark") else 5.4)))),2)
        roof=a.get("roof","flat")
        rh=min(height*.75,max(0,float(a.get("roof_height") or 0))) if roof in ("hip","gable") and len(pts)==4 else 0
        buildings.append({"points":[local(pt) for pt in pts],"height":height,"roof":roof if rh else "flat","roofHeight":round(rh,2),"ridgeAcross":bool(a.get("ridge_across")),"material":a.get("material","siding"),"color":a.get("colour"),"roofColor":a.get("roof_colour"),"name":a.get("label",""),"landmark":a.get("landmark",""),"tower":bool(a.get("tower")),"steeple":a.get("steeple","none"),"storeys":a.get("storeys"),"lidar":bool(a.get("lidar"))})
    grid=unpack(e["h16z"]); nx=e["nx"]; ny=e["ny"]; step=e["step"]
    i0=max(0,math.floor((b[0]-e["x0"])/step));j0=max(0,math.floor((b[1]-e["y0"])/step))
    i1=min(nx-1,math.ceil((b[2]-e["x0"])/step));j1=min(ny-1,math.ceil((b[3]-e["y0"])/step))
    terrain={"x":round(e["x0"]+i0*step-cx,3),"z":round(e["y0"]+j0*step-cy,3),"step":step,"nx":i1-i0+1,"nz":j1-j0+1,"heights":[round(grid[j*nx+i]*e["unit"],2) for j in range(j0,j1+1) for i in range(i0,i1+1)]}
    trees=[]
    for x,y,hh in zip(unpack(t["x"]),unpack(t["y"]),unpack(t["h"])):
        a=(x*t["unit_xy"],y*t["unit_xy"]);ht=hh*t["unit_h"]
        if in_bounds(a) and ht>=2.5:trees.append([*local(a),round(min(ht,26),1)])
    # Preserve survey locations but simplify tightly packed crowns at the initial rendering scale.
    chosen={}
    for tr in sorted(trees,key=lambda a:-a[2]):
        k=(math.floor(tr[0]/4),math.floor(tr[1]/4))
        if k not in chosen:chosen[k]=tr
    trees=list(chosen.values())
    def polygons(group):return [{"name":a.get("name",""),"points":[local(pt) for pt in a["points"]]} for a in group if len(a["points"])>=3 and overlap(a["points"])]
    data={"version":1,"source":{"repository":"https://github.com/jeremylegere-wq/amherst-run","commit":sha,"origin":[m["meta"]["origin_lat"],m["meta"]["origin_lon"]],"center":list(center),"attribution":m["meta"]["attribution"],"elevation":e["attribution"],"trees":t["source"],"buildingHeights":h["source"],"licence":h["licence"]},"bounds":[-half,-half,half,half],"spawn":[0,0],"terrain":terrain,"roads":roads,"buildings":buildings,"parks":polygons(m["parks"]),"water":polygons(m["water"]),"parking":polygons(p["lots"]),"rails":[line for r in m["rails"] for line in crop_line(r["points"])],"trees":trees,"landmarks":[{"name":a.get("label",""),"kind":a["kind"],"x":local([a["x"],a["y"]])[0],"z":local([a["x"],a["y"]])[1]} for a in m["landmarks"] if in_bounds((a["x"],a["y"]))]}
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(data,separators=(",",":"),ensure_ascii=False),encoding="utf8")
    print(f"{output}: {len(roads)} road segments, {len(buildings)} buildings ({sum(a['lidar'] for a in buildings)} LiDAR matched), {len(trees)} survey tree locations, {terrain['nx']}×{terrain['nz']} terrain samples")

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source",required=True,type=Path,help="Original Amherst Run data directory")
    ap.add_argument("--output",type=Path,default=Path("public/world/downtown.json"))
    ap.add_argument("--half",type=float,default=DEFAULT_HALF)
    ap.add_argument("--source-sha",default=SOURCE_SHA)
    a=ap.parse_args()
    export(a.source,a.output,a.half,sha=a.source_sha)
