"""Bake a compact contact-relative trace from the Apache-2.0 HOPE pair.
Run with python tools/strokes.py [path to hope_training/motions/preprocessed].
Only this offline step needs numpy and scipy. No training code or pickles.
"""
from pathlib import Path
import sys, json, re, hashlib
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter1d

source = Path(sys.argv[1] if len(sys.argv)>1 else "qa/v3/data")
out = {}
for key in ("forehand", "backhand"):
    path = source/("hope_"+key+".npz")
    meta = path.with_suffix(".yaml").read_text(encoding="utf-8-sig")
    def field(name):
        return re.search(r"^"+name+r":\s*([^#\n]+)",meta,re.M)[1].strip()
    assert field("license")=="Apache-2.0" and field("body_schema")=="complete_articulation_v1"
    strike = int(field("strike_frame"))
    offset = json.loads(field("mount_offset_xyz"))
    with np.load(path,allow_pickle=False) as d:
        p,q=d["body_pos_w"].astype(float),d["body_quat_w"]
        assert len(p)==int(field("frame_count")) and d['fps'][0]==int(field("fps"))==50
    def rot(i):
        return Rotation.from_quat(q[:,i,[1,2,3,0]])
    def relative(v):
        return v[:,[1,2,0]]-p[:,0,[1,2,0]] # Isaac +X forward, +Z up
    def zero(v):
        return v-v[strike]
    pelvis=rot(0).as_euler('ZYX')
    torso=rot(9).as_euler('ZYX')
    blade=relative(p[:,31]+rot(31).apply(offset))
    normal=rot(31).apply([0.,1.,0.])
    elbow=relative(p[:,25])-relative(p[:,19])
    wrist=relative(p[:,31])-relative(p[:,19])
    pole=elbow-wrist*(elbow*wrist).sum(1,keepdims=True)/(wrist*wrist).sum(1,keepdims=True)
    pole/=np.maximum(.02,np.linalg.norm(pole,axis=1,keepdims=True))
    # Metres and radians. Preserve the non-symmetric upswing and deceleration.
    features=np.column_stack([blade,relative(p[:,30]),pelvis[:,0],torso[:,0]-pelvis[:,0],
        torso[:,1],torso[:,2], np.arcsin(normal[:,2]), pole])
    features=gaussian_filter1d(features,.8,axis=0)
    features[:,:11]=zero(features[:,:11])
    assert np.isfinite(features).all()
    out[key]=np.rint(features[strike-20:strike+31]*1000).astype(int).tolist()
    print(key,hashlib.sha256(path.read_bytes()).hexdigest(),strike, out[key][15:26:5])
Path("src/stroke-traces.json").write_text(json.dumps(out,separators=(",",":"))+'\n')
