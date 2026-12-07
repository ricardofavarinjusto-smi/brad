"""Gera os ícones do app (PNG) — roda no GitHub, porque o envio de arquivos pelo Claude é só texto."""
import os
from PIL import Image, ImageDraw, ImageFont
os.makedirs('web/icones', exist_ok=True)
fontes = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']
for sz in (192, 512):
    im = Image.new('RGB', (sz, sz), '#0a5cff'); d = ImageDraw.Draw(im)
    f = next((ImageFont.truetype(p, int(sz * 0.62)) for p in fontes if os.path.exists(p)), ImageFont.load_default())
    d.text((sz / 2, sz * 0.47), 'B', fill='white', font=f, anchor='mm')
    d.rounded_rectangle((sz * 0.2, sz * 0.8, sz * 0.8, sz * 0.86), radius=sz * 0.03, fill='#ffb400')
    im.save(f'web/icones/icone-{sz}.png')
print('ícones gerados')
