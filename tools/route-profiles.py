"""Build the small drawer charts from the illustrated lines, offline.

Plan distance in the atlas metre grid, one-way. No lift rides or invented
exits. Sample every 10 m and smooth over 30 m to avoid counting the relief
of individual seracs as uphill travel. Store rounded values, not GPS data.
Run with the same Python environment as check.py and Node >= 22.
"""
import gzip, json, subprocess, sys
from scipy.ndimage import gaussian_filter1d, map_coordinates
from check import np, read, ground, root

def routes():
    lines, west, branch = read('lines'), read('west'), read('periades')
    classic, moyen, grand, _ = lines.values()
    def nearest(line, p):
        return int(np.argmin(np.linalg.norm(np.array(line)-p, axis=1)))
    # Envers overlays are just the different parts. Join them to the
    # same shared approach and tail that the animated groups follow.
    before = classic[:nearest(classic, moyen[0])+1]
    after = classic[nearest(classic, moyen[-1]):]
    assert moyen[0] == grand[0] == before[-1] and after[0] == moyen[-1]
    joint = nearest(moyen, grand[-1])
    assert grand[-1] == moyen[joint]
    mulets = []
    for leg in read('mulets-track'):
        pts = leg['points']
        mulets.extend(pts)
        if leg['end'] == 120: # go back from the refuge spur
            mulets.extend(pts[::-1])
    foot,road = [leg['points'] for leg in read('mottets')]
    assert foot[0]==classic[-1] and foot[-1]==road[0]
    result = {
        'Vallée Blanche classique': classic,
        'Moyen Envers du Plan': before + moyen + after,
        'Grand Envers du Plan → Chamonix': before + grand + moyen[joint:] + after + foot[1:] + road[1:],
        'Grands Mulets': mulets
    }
    for name in ['Couloir des Cosmiques','Glacier Rond']:
        result[name] = west['Approach'] + west[name] + west['Return']
    result['Tour des Périades'] = (classic[:branch['enter']] + branch['glacier'] +
        branch['crossing'] + branch['descent'] + classic[branch['rejoin']+1:])
    for tour in read('tours'):
        result[tour['name']] = [p for leg in tour['legs'] for p in leg['points']]
    for line in [*read('brevent-lines'),read('passon')]:
        result[line['name']] = [p for i, leg in enumerate(line['legs']) for p in leg['points'][bool(i):]]
    assert list(result) == list(read('routes'))
    return result

def sector_heights(points):
    # Reuse the production decoder for the streamed northern surveys.
    js = """
    import {readFileSync} from 'node:fs'
    import {gunzipSync} from 'node:zlib'
    import {decode} from './dist/ski/decode.js'
    import {localHeight} from './valley.js'
    import {installHotel} from './hotelRock.js'
    installHotel(gunzipSync(readFileSync('dist/hotel.dat')))
    const areas=['brevent','berard','balme','montets'].map(key=>{
      const bytes=gunzipSync(readFileSync('dist/ski/'+key+'.dat'))
      const data=decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
      return {data,x:data.x,z:data.z,w:data.w}
    })
    const heights=JSON.parse(readFileSync(0,'utf8')).map(([x,z])=>{
      const s=areas.find(a=>x>=a.x&&x<a.x+a.w&&z>=a.z&&z<a.z+a.w)
      if(!s)throw Error('Missing local survey')
      return localHeight(s,x,z)
    })
    process.stdout.write(JSON.stringify(heights))
    """
    raw = subprocess.check_output(['node','--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-e',js],
        cwd=root,input=json.dumps(points.tolist()),text=True)
    return np.array(json.loads(raw))

def samples(pts):
    path = np.asarray(pts)
    length = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
    d = np.linspace(0,length[-1],1+round(length[-1]/10))
    return length[-1],np.stack([np.interp(d,length,c) for c in path.T],axis=1)

def profiles():
    tracks = routes()
    distances, paths = zip(*(samples(p) for p in tracks.values()))
    pts = np.concatenate(paths)
    # Both Brévent descents lie entirely inside the fine ski survey.
    brevent = {line['name'] for line in read('brevent-lines')}
    fine = np.concatenate([(path[:,1] < -8000) | (name in brevent) | (name == "Col du Passon")
                           for name, path in zip(tracks, paths)])
    values = np.empty(len(pts))
    values[~fine] = ground(*pts[~fine].T)
    values[fine] = sector_heights(pts[fine])
    # Match the feathered forest shelf and the streamed Planards finish.
    grand = list(tracks).index('Grand Envers du Plan → Chamonix')
    start = sum(map(len,paths[:grand]))
    x,z = paths[grand].T
    track = values[start:start+len(x)]
    finish = (x<1100)&(z<-3300)
    track[finish] = sector_heights(paths[grand][finish])
    grid = np.frombuffer(gzip.decompress((root/'dist/mottets.dat').read_bytes()),np.uint8).reshape(1024,1024,4).astype(float)
    uv = [(z+5500)/2,(x-900)/3]
    blend = lambda grid: map_coordinates(grid,uv,order=1,mode='constant')
    track += (blend(grid[:,:,0]*25.6+grid[:,:,1]*.1)-track)*blend(grid[:,:,2])/255
    charts = {}
    for name, distance, raw in zip(tracks,distances,np.split(values,np.cumsum(list(map(len,paths)))[:-1])):
        smooth = gaussian_filter1d(raw,3,mode='nearest')
        delta = np.diff(smooth)
        gain = float(np.maximum(delta,0).sum())
        loss = float(np.maximum(-delta,0).sum())
        assert abs(gain-loss-(smooth[-1]-smooth[0])) < 0.1
        print(name, 'm', round(distance), 'start/finish', round(raw[0]), round(raw[-1]),
              'high', round(max(raw)), 'gain/loss', round(gain), round(loss))
        charts[name] = dict(metres=round(distance/100)*100,up=round(gain/10)*10,
            down=round(loss/10)*10,peak=round(max(raw)/10)*10,
            heights=[round(float(h)) for h in np.interp(np.linspace(0,len(raw)-1,101),np.arange(len(raw)),smooth)])
    return charts

def check_rappels():
    # Sample both walls perpendicular to each rope. Use the same height
    # sources as the renderer, and ignore the lip and the open snow apron.
    lines = [
        ('ENSA', read('brevent-lines')[0]['legs'][1]['points'], 6),
        ('Puiseux', read('periades')['crossing'][-2:], 10),
        ('Belvédère', next(l['points'] for l in read('tours')[1]['legs'] if l['mode']=='rope'), 10)
    ]
    for name, points, width in lines:
        # Sample along the actual rope, including bends in the gully.
        line = np.asarray(points)
        arc = np.r_[0,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]
        mid = np.column_stack([np.interp(np.linspace(0,arc[-1],31),arc,c) for c in line.T])
        dx, dz = np.gradient(mid,axis=0).T
        side = (np.array([-dz,dx])*width/np.hypot(dx,dz)).T
        pts = np.concatenate([mid,mid+side,mid-side])
        vals = ground(*pts.T) if name=='Puiseux' else sector_heights(pts)
        centre, left, right = np.split(vals,3)
        relief = [np.median((bank-centre)[4:-4]) for bank in (left,right)]
        print(name,'median bank heights above rope axis',np.round(relief,1))
        if name=='Belvédère':
            length=np.hypot(np.linalg.norm(np.diff(mid,axis=0),axis=1),np.diff(centre)).sum()
            print(name,'illustrated rope length',round(length,1),'m, drop',round(centre[0]-centre[-1],1),'m')
            assert 57 < length < 63
            # At the saddle, both sides of the ridge rise and both valleys fall.
            offsets=np.array([[4,-4],[-4,4],[4,4],[-4,-4]])
            around=sector_heights(line[0]+offsets)
            assert max(around[2:]) < centre[0] < min(around[:2]), 'Missed the saddle'
        assert np.diff(centre).max()<0, name+' rope climbs'
        assert min(relief)>0, name+' rope misses the gully'

if __name__ == '__main__':
    check_rappels()
    dest = root/'routeProfiles.json'
    content = json.dumps(profiles(),ensure_ascii=False,separators=(',',':'))+'\n'
    if '--check' in sys.argv:
        assert json.loads(content)==json.loads(dest.read_text()), 'Rebuild route profiles'
    else:
        dest.write_text(content)
