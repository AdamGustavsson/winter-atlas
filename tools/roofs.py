"""Bake the measured Chamonix roof planes into the shared village mesh."""
import numpy as np,json
from shapely import constrained_delaunay_triangles, Polygon, STRtree, union_all
def fit_houses(path,geo):
    outlines=[]
    for key,base,single,lum,parts in json.load(open(path)):
        if not parts: continue
        panels=[np.array(p).reshape(-1,3)*.1 for p in parts]
        outline=union_all([Polygon(p[:,:2]).buffer(0) for p in panels])
        if outline.area<1:continue
        outlines.append(outline)
        x,z=outline.centroid.coords[0]
        vec=geo[int(x//384),int(z//384)]
        seed=int((key%255)*.74+lum*.26)
        y0=base/10-.9
        eave=min(p[:,2].min() for p in panels)
        def v(point,y,u,h,style):
            return (point[0],y,point[1],u,h,style*256+seed)
        def wall(a,b,topA,topB,yA,yB,style,origin):
            w=np.linalg.norm(b-a)
            A=v(a,topA,0,origin-topA,style);B=v(b,topB,w,origin-topB,style)
            C=v(a,yA,0,origin-yA,style);D=v(b,yB,w,origin-yB,style)
            vec.extend([A,B,C,B,D,C])
        for panel in panels:
            pts=panel[:,:2];h=panel[:,2]
            slope=np.linalg.lstsq(pts-pts.mean(0),h-h.mean(),rcond=None)[0]
            if np.linalg.norm(slope)>1.6:slope*=0
            edges=np.roll(pts,-1,axis=0)-pts
            normals=edges[:,::-1]*[1,-1]/np.maximum(np.linalg.norm(edges,axis=1)[:,None],.01)
            sides=normals+np.roll(normals,1,axis=0)
            L=np.linalg.norm(sides,axis=1).clip(.01)
            move=sides*((.55 if single else .12)*np.minimum(1.4,2/L)/L)[:,None]
            if np.ptp(h)>.3 and np.linalg.norm(slope)>.02:
                uphill=slope/np.linalg.norm(slope)
                move-=np.maximum(move@uphill,0)[:,None]*uphill
            roof=pts+move
            alt=h+move@slope+.23
            poly=Polygon(roof)
            if not poly.is_valid:poly=poly.buffer(0)
            for tri in constrained_delaunay_triangles(poly).geoms:
                for q in list(tri.exterior.coords)[:3]:
                    vtx=np.asarray(q)
                    i=np.argmin(((roof-vtx)**2).sum(1))
                    vec.append(v(q,alt[i]+(vtx-roof[i])@slope,q[0]-x,q[1]-z,1))
            for i in range(len(pts)):
                wall(pts[i-1],pts[i],h[i-1],h[i],y0,y0,0,eave)
                wall(roof[i-1],roof[i],alt[i-1],alt[i],alt[i-1]-.46,alt[i]-.46,2,max(alt[i-1],alt[i]))
        if single and outline.area>73 and key%3!=1:
            biggest=max(panels,key=lambda p:Polygon(p[:,:2]).area)
            pt=Polygon(biggest[:,:2]).representative_point()
            center=np.array(pt.coords[0])
            center_y=biggest[:,2].mean()
            cap=min(biggest[:,2].max()+1.25,center_y+2)
            square=center+np.array([[-.43,-.38],[.43,-.38],[.43,.38],[-.43,.38]])
            for i in range(4):wall(square[i-1],square[i],cap,cap,center_y-1,center_y-1,3,cap)
            for i in [0,1,2,2,3,0]:vec.append(v(square[i],cap,0,0,1))
    print('Fitted buildings',len(outlines),flush=True)
    return STRtree(outlines),len(outlines)
