"""Regenerate the game's original merchant sign atlases (not third-party photographs).
Optional developer asset tool. Pillow + a CJK-capable font, e.g. Noto Sans/Serif CJK.
RASTER_FONT_SERIF / RASTER_FONT_SANS override local font paths.
"""
import math,os,random
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
BASE=Path(__file__).parent
SANS=os.environ.get("RASTER_FONT_SANS","/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc")
SERIF=os.environ.get("RASTER_FONT_SERIF","/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc")
CITIES={
 "tokyo":[("燕写真室","TSUBAME CAMERA","写真 ・ 現像",0),("喫茶 燈","KISSA AKARI","自家焙煎",1),("つばめ書房","TSUBAME BOOKSELLERS","古書 ・ 新刊",2),("花 と 葉","HANA TO HA","生花 ・ 草花",3),("珈琲工房","ROASTERY NO. 4","焙煎所",4),("山本文具","YAMAMOTO STATIONERY","紙 と 道具",5),("燕町","TSUBAME-CHO","12 − 4",6),("小路","KOJI","三丁目   18",7)],
 "shanghai":[("海棠書局","HAITANG BOOKS","弄堂書房",0),("浦江茶室","PUJIANG TEA ROOM","手工茗茶",1),("里弄照相","LANE PHOTO STUDIO","照相 · 冲印",2),("南門花店","SOUTH GATE FLORIST","鮮切花",3),("巷口麵館","LANE NOODLE HOUSE","湯麵 · 乾拌",4),("望江咖啡","RIVER COFFEE","豆 · 茶",5),("和安里","HE'AN LANE","二十八号",6),("石库门","STONE GATE","14 弄   6 号",7)],
 "seoul":[("골목책방","GOLMOK BOOKSHOP","책과 사람",0),("느린다방","SLOW TEAHOUSE","차와 다과",1),("빛 사진관","BIT PHOTO STUDIO","사진 · 인화",2),("초록화원","CHOROK FLOWERS","꽃과 잎",3),("기와공방","GIWA ATELIER","생활 도자기",4),("언덕커피","HILLSIDE COFFEE","로스터리",5),("기와길","Giwa-gil","31 − 8",6),("북촌로","Bukchon-ro","12 길  57",7)]}
colors=[('#ded4b4','#333e43'),('#3a423c','#e4d5af'),('#a54737','#eee4c7'),('#d9cfac','#445e4f'),('#544439','#ead9ba'),('#47616a','#ebe2ce'),('#405b66','#e7e6d7'),('#58685b','#f1e6cf')]
for city,items in CITIES.items():
 region={'tokyo':0,'shanghai':2,'seoul':1}[city];img=Image.new('RGB',(1024,1024));r=random.Random(144+region)
 def font(sz,kind=0):return ImageFont.truetype(SERIF if kind else SANS,sz,index=region)
 for k,(name,en,sub,style) in enumerate(items):
  bg,fg=colors[k];tile=Image.new('RGB',(512,256),bg);d=ImageDraw.Draw(tile)
  def line(x,y,w,h,c=fg,width=2):d.line((x,y,w,h),fill=c,width=width)
  def label(x,y,t,size,kind=0,anchor='mm'):d.text((x,y),t,font=font(size,kind),fill=fg,anchor=anchor,stroke_width=0)
  def rim(inset=8,width=2):d.rectangle((inset,inset,511-inset,255-inset),outline=fg,width=width)
  if k==0:
   line(30,42,482,42,width=2);line(30,216,482,216,width=4);label(258,122,name,66,1);label(255,190,en,20);label(256,25,sub,18)
  elif k==1:
   rim(11,2);rim(18,1);label(506//2,116,name,69,1);line(65,171,446,171,width=1);label(255,199,en,22)
  elif k==2:
   d.ellipse((30,83,116,169),outline=fg,width=4);label(73,125,name[0],48,1);label(315,108,name,55,1);label(316,176,en,18);line(144,153,483,153)
  elif k==3:
   label(253,121,name,70);label(252,194,en,22);line(12,13,497,13,width=5);line(12,241,497,241,width=5)
  elif k==4:
   label(255,45,en,24);label(253,134,name,68,1);line(151,190,360,190);label(253,216,sub,18,1)
  elif k==5:
   d.rounded_rectangle((10,10,502,246),radius=12,outline=fg,width=4);label(252,108,name,66);label(253,192,en,23)
  elif k==6:
   rim(8,6);line(200,26,200,227,width=3);label(109,122,sub,36);label(353,99,name,48);label(352,167,en,21)
  else:
   rim(9,3);label(252,64,sub,32);line(37,100,473,100);label(254,153,name,56,1);label(253,212,en,20)
  for x,y in ((7,7),(502,7),(7,246),(502,246)):d.ellipse((x-2,y-2,x+2,y+2), fill='#73766a')
  # Fine age from enamel and rain streaks: tiny, bounded to avoid distressed
  # text turning into visual noise as mip levels reduce at a distance.
  px=tile.load()
  for y in range(256):
   for x in range(512):
    e=min(x,511-x,y,255-y);shade=r.uniform(-.022,.022) - .075*math.exp(-e/3) + .010*math.sin(x*.049)+.008*math.cos(x*.013+y*.021)
    px[x,y]=tuple(max(0,min(255,round(v*(1+shade)))) for v in px[x,y])
  img.paste(tile,((k%2)*512,(k//2)*256))
 img.save(BASE/('signs-'+city+'.webp'),'WEBP',quality=88,method=6)
