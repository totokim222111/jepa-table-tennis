"""Export the exact CPU predictor, excluding the teacher. Input is normalized by stroke-model.js."""
from pathlib import Path
import base64, json
import numpy as np
from onnx import helper as H, TensorProto as T, numpy_helper, checker, save
import onnxruntime as ort

def f(text):
    return np.frombuffer(base64.b64decode(text),dtype='<f4')

weights=json.loads(Path('src/stroke-jepa.json').read_text())
nodes,values=[],[]
x='input'
for i,layer in enumerate(weights['layers']):
    n=layer['n']
    name='dense'+str(i)
    w,b=name+'_w',name+'_b'
    values.extend([numpy_helper.from_array(f(layer['w']).reshape(n,-1),w),numpy_helper.from_array(f(layer['b']),b)])
    nodes.append(H.make_node('Gemm',[x,w,b],[name],transB=1))
    x=name
    if i%2==0:
        x=name+'_relu'
        nodes.append(H.make_node('Relu',[name],[x]))
    elif i in (1,3):
        x=name+'_norm'
        values.append(numpy_helper.from_array(np.ones(n,np.float32),name+'_scale'))
        nodes.append(H.make_node('LayerNormalization',[name,name+'_scale'],[x],epsilon=1e-5))
graph=H.make_graph(nodes,'SpinShiftJEPA',[H.make_tensor_value_info('input',T.FLOAT,[1,54])],
    [H.make_tensor_value_info(x,T.FLOAT,[1,4]),H.make_tensor_value_info('dense1_norm',T.FLOAT,[1,32])],values)
model=H.make_model(graph,opset_imports=[H.make_opsetid('',17)],ir_version=9)
checker.check_model(model)
path='src/stroke-jepa.onnx'
save(model,path)
sess=ort.InferenceSession(path,providers=['CPUExecutionProvider'])
example=json.loads(Path('tests/jepa-vector.json').read_text())
frames=np.array(example['features']).reshape(6,9)
x=np.concatenate([(frames[-1]-weights['offset'])*weights['scale'],(np.diff(frames,axis=0)*weights['gain']).ravel()])
y=sess.run(None,{'input':x[None].astype('f')})[0][0]
y[1]=.04+np.logaddexp(0,y[1])
expected=np.array([example[k] for k in ('x','uncertainty','depth','eta')])
print('bytes',Path(path).stat().st_size,'max error',max(abs(y-expected)))
assert np.allclose(y,expected,atol=1e-5)
