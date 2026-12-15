"""Reproduce training with one change to the objective, no shipping weights written."""
from pathlib import Path
import sys
root=Path('qa/v5/ablation')
root.mkdir(exist_ok=True)
code=Path('tools/jepa/train.py').read_text(encoding='utf-8-sig')
mode=sys.argv[1]
assert mode in ('supervised','variance','joint')
if '--feeds' in sys.argv:mode_prefix='mix-'
else:mode_prefix=''
term={'supervised':'0*latent + 0*variance','variance':'0*latent + .6*variance','joint':'latent + .6*variance'}[mode]
assert 'loss = latent + .6*variance' in code
code=code.replace('loss = latent + .6*variance', 'loss = '+term)
code=code.replace("root/'training.json'",f"root/'ablation/{mode_prefix}{mode}-training.json'")
code=code.replace('tests/jepa-vector.json',f'qa/v5/ablation/{mode_prefix}{mode}-vector.json')
code=code.replace('src/stroke-jepa.json',f'qa/v5/ablation/{mode_prefix}{mode}.json')
exec(compile(code,'ablation', 'exec'))
