import json, os
P=json.load(open('paths.json')); W,H=P['W'],P['H']; SR=P['sym_right']
VIOLET,MID,LILAC,SOFT,WHITE="#5200EB","#110C26","#BDA4FF","#F3EFFF","#FFFFFF"
def svg(w,h,body,vb=None,title="Remi"):
    vb=vb or f"0 0 {w} {h}"
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w}" height="{h}" role="img" aria-label="{title}"><title>{title}</title>{body}</svg>\n'
def lockup(sym,word,dot,bg=None,pad=0):
    w,h=W+2*pad,H+2*pad
    b=(f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else '')+f'<g transform="translate({pad} {pad})"><path fill-rule="evenodd" fill="{sym}" d="{P["symbol"]}"/><path fill-rule="evenodd" fill="{word}" d="{P["word"]}"/><path fill-rule="evenodd" fill="{dot}" d="{P["dot"]}"/></g>'
    return svg(w,h,b)
out='svg'; os.makedirs(out,exist_ok=True)
files={
 'remi-lockup-primary.svg':lockup(VIOLET,MID,VIOLET),
 'remi-lockup-reversed.svg':lockup(LILAC,WHITE,LILAC),
 'remi-lockup-mono.svg':lockup(MID,MID,MID),
 'remi-lockup-white.svg':lockup(WHITE,WHITE,WHITE),
}
# symbol only, square artboard with the X = 1/4 symbol height clear space rule
sh=257; X=sh/4; side=SR+2*X; offy=(side-H)/2
def symbol(fill,bg=None,radius=0,scale=1.0,title="Remi symbol"):
    s=side
    inner=f'<g transform="translate({s/2} {s/2}) scale({scale}) translate({-SR/2} {-H/2})"><path fill-rule="evenodd" fill="{fill}" d="{P["symbol"]}"/></g>'
    rect=f'<rect width="{s:.1f}" height="{s:.1f}" rx="{radius:.1f}" fill="{bg}"/>' if bg else ''
    return svg(round(s),round(s),rect+inner,vb=f"0 0 {s:.1f} {s:.1f}",title=title)
files.update({
 'remi-symbol-violet.svg':symbol(VIOLET),
 'remi-symbol-midnight.svg':symbol(MID),
 'remi-symbol-white.svg':symbol(WHITE),
 'remi-symbol-lilac.svg':symbol(LILAC),
 'remi-app-icon.svg':symbol(LILAC,bg=MID,radius=side*0.225,scale=0.62,title="Remi app icon"),
 'remi-social-avatar.svg':symbol(WHITE,bg=VIOLET,radius=side/2,scale=0.58,title="Remi avatar"),
 'remi-favicon.svg':symbol(WHITE,bg=VIOLET,radius=side*0.225,scale=0.66,title="Remi"),
})
for n,c in files.items(): open(f'{out}/{n}','w').write(c)
print(len(files),'files; symbol width',SR,'side',round(side))
