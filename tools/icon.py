from PIL import Image,ImageDraw
im=Image.new('RGBA',(1024,1024)); d=ImageDraw.Draw(im); d.rounded_rectangle((0,0,1023,1023),225,'#15161a');d.polygon([(143,640),(485,223),(923,124),(490,443)],fill='#ff7e4b');d.polygon([(150,827),(514,504),(782,384),(518,743),(410,885),(438,678)],fill='#ff592e'); im=im.resize((256,256),Image.Resampling.LANCZOS);im.save('src-tauri/icons/icon.ico');im.save('src-tauri/icons/icon.png');im.save('public/flux.png')
# A compact, high-contrast double streak at 16/20/24 px, distinct from the panel icon.
t=Image.new('RGBA',(256,256));d=ImageDraw.Draw(t)
d.polygon([(5,154),(86,48),(248,12),(112,99)],fill='#ffae57',outline='#5f2914',width=4)
d.polygon([(10,220),(111,117),(220,73),(122,230),(80,245),(106,179)],fill='#ff582b',outline='#701f0c',width=4)
t.resize((64,64),Image.Resampling.LANCZOS).save('src-tauri/icons/tray.png')
