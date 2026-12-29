from PIL import Image, ImageEnhance
from pathlib import Path
p = Path('public/swatches')
p.mkdir(exist_ok=True)
folder = Path('report/v1.3')
names = 'flame lightning wave ripple wind blade frost orrery morpho waterblade blossom fireworks redstorm'.split()
regions = {
    1:(586,126,1066,382), 6:(518,151,1080,451), 7:(684,126,1120,358), 8:(200,205,831,542),
    9:(539,145,1049,417), 12:(513,123,1083,427),
}
for i,name in enumerate(names):
    a = Image.open(folder/f'fx{i}.png').convert('RGB')
    if i == 10:
        a = Image.open('docs/effects/blossom.webp').convert('RGB').crop((968,39,1448,295))
    elif i == 11:
        a = Image.open(folder/f'click-{i}-1.png').convert('RGB')
        a = a.crop((0,82,480,338))
    else:
        a = a.crop(regions.get(i,(455,145,1060,472)))
    a=ImageEnhance.Brightness(a).enhance(1.4 if i in (1,10,11,12) else 1.65)
    a.resize((360,192),Image.Resampling.LANCZOS).save(p/(name+'.webp'),quality=94)
