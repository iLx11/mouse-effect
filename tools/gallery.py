"""Side by side comparisons. The unretouched source frames are in this folder."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont

folder=Path('report/v1.3')
font=lambda size,bold=False:ImageFont.truetype('C:/Windows/Fonts/msyh'+('bd' if bold else '')+'.ttc',size)
base=Image.new('RGB',(1280,1782),'#101216')
draw=ImageDraw.Draw(base)
draw.text((32,21),'FLUX  TRAILS    /    1.3',fill='#f2f2f6',font=font(21,True))
draw.text((727,23),'移动轨迹',fill='#a3abbc',font=font(18))
draw.text((1148,23),'松开左键',fill='#a3abbc',font=font(18))
labels=[(9,'水刀','0'),(10,'花开','−'),(1,'雷电','2'),(12,'赤雷','R'),(11,'烟花','=')]
for j,(i,name,key) in enumerate(labels):
    y=71+338*j
    top=54 if i in (10,11) else 104
    crop=Image.open(folder/f'fx{i}.png').convert('RGB').crop((0,top,1100,top+440))
    base.paste(crop.resize((820,328),Image.Resampling.LANCZOS),(22,y))
    image=Image.open(folder/f'click-{i}-1.png').convert('RGB')
    if i==1: image=image.crop((34,46,446,374))
    if i==9: image=image.crop((0,19,480,401))
    if i==10: image=image.crop((0,0,480,382))
    if i in [11,12]: image=image.crop((0,19,480,401))
    base.paste(image.resize((412,328),Image.Resampling.LANCZOS),(850,y))
    draw.text((43,y+12),name,fill='#e6eaf1',font=font(23,True))
    draw.text((108,y+17),key,fill='#959bad',font=font(18))
base.save(folder/'new-effects.png')
