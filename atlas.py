"""Slice the original transparent sprite atlases into runtime textures."""
from pathlib import Path
from PIL import Image
import cv2,numpy as np
out=Path('game/assets')
def slice_sheet(name,prefix,rows,cols):
    im=Image.open('art/'+name+'.png')
    n=0
    for j,(y,b) in enumerate(zip(rows,rows[1:])):
        for x,a in zip(cols[j],cols[j][1:]):
            data=np.array(im.crop((x,y,a,b)))
            alpha=data[:,:,3]
            count,labels,stats,_=cv2.connectedComponentsWithStats((alpha>28).astype(np.uint8))
            keep=stats[:,4]>max(stats[1:,4])*.002
            keep[0]=False
            mask=cv2.dilate(keep[labels].astype(np.uint8),np.ones((5,5),np.uint8))
            alpha[:]=alpha*mask
            img=Image.fromarray(data)
            img=img.crop(img.getbbox())
            img.save(out/f'{prefix}{n}.webp',quality=92,method=5)
            n+=1
slice_sheet('hero','h',[0,392,887],[[0,510,1080,1774],[0,503,1088,1774]])
slice_sheet('hunt','m',[0,320,609,885,1246],[[0,316,632,946,1263]]*4)
for name in ('title','sea'):
    Image.open('art/'+name+'.png').save(out/(name+'.webp'),quality=90,method=5)

slice_sheet('parts','o',[0,420,769,1246],[[0,375,840,1263],[0,371,794,1263],[0,433,836,1263]])
slice_sheet('rare','r',[0,415,816,1254],[[0,405,837,1254],[0,410,835,1254],[0,420,859,1254]])
boss=Image.open('art/boss.png')
boss.thumbnail((1100,700),Image.Resampling.LANCZOS)
boss.save(out/'m15.webp',quality=91,method=5)
ui=Image.open('art/ornaments.png')
for name,t,b in [('phoenix',0,468),('crest',465,837),('jade',832,1254)]:
    crop=ui.crop((0,t,1254,b))
    crop.thumbnail((820,340),Image.Resampling.LANCZOS)
    crop.save(out/(name+'.webp'),quality=92)
