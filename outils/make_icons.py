# Génère les icônes de l'application (rapière + sabre laser croisés).
# Usage, depuis la racine du dépôt : python3 outils/make_icons.py   (nécessite Pillow)
import math
from PIL import Image, ImageDraw, ImageFilter

def make(size, maskable=False, flat_bg=False):
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = 0 if (maskable or flat_bg) else int(S * 0.22)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=(22, 40, 64, 255))
    m = S * (0.17 if maskable else 0.10)          # marge (zone sûre pour l'icône « maskable »)
    L = (S - 2 * m) * math.sqrt(2)

    def frame(start, direction):
        ux, uy = direction
        n = math.hypot(ux, uy); ux, uy = ux / n, uy / n
        vx, vy = -uy, ux
        P = lambda t, s=0: (start[0] + ux * t * L + vx * s * L, start[1] + uy * t * L + vy * s * L)
        return P

    def poly(draw, P, pts, fill, outline=None, width=1):
        draw.polygon([P(t, s) for t, s in pts], fill=fill, outline=outline, width=width)

    def segment(draw, P, t0, t1, w, fill):
        poly(draw, P, [(t0, -w), (t1, -w), (t1, w), (t0, w)], fill)

    # --- Sabre laser : du bas gauche vers le haut droit
    Ps = frame((m, S - m), (1, -1))
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    segment(g, Ps, 0.27, 0.97, 0.045, (60, 140, 255, 255))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.028))
    img.alpha_composite(glow); img.alpha_composite(glow)
    d = ImageDraw.Draw(img)
    segment(d, Ps, 0.27, 0.965, 0.017, (235, 245, 255, 255))          # lame (cœur blanc)
    tip = Ps(0.965); rr = 0.017 * L
    d.ellipse([tip[0] - rr, tip[1] - rr, tip[0] + rr, tip[1] + rr], fill=(235, 245, 255, 255))
    segment(d, Ps, 0.02, 0.27, 0.027, (150, 158, 168, 255))           # poignée métal
    for t in (0.07, 0.11, 0.15, 0.19):                                 # bagues de grip
        segment(d, Ps, t, t + 0.022, 0.029, (45, 50, 58, 255))
    segment(d, Ps, 0.235, 0.27, 0.034, (190, 196, 204, 255))           # émetteur
    segment(d, Ps, 0.0, 0.025, 0.031, (110, 116, 126, 255))            # pommeau

    # --- Rapière : du bas droit vers le haut gauche
    Pr = frame((S - m, S - m), (-1, -1))
    steel, steel_dark = (214, 220, 228, 255), (140, 150, 162, 255)
    gold, gold_dark = (214, 170, 72, 255), (150, 110, 40, 255)
    poly(d, Pr, [(0.20, -0.021), (0.985, -0.004), (0.985, 0.004), (0.20, 0.021)], steel)    # lame effilée
    poly(d, Pr, [(0.20, -0.006), (0.985, -0.001), (0.985, 0.0), (0.20, 0.0)], steel_dark)     # arête
    # coquille (garde en coupe), côté lame
    c = Pr(0.185); cr = 0.075 * L
    d.pieslice([c[0] - cr, c[1] - cr, c[0] + cr, c[1] + cr], start=0, end=360, fill=gold_dark)
    cr2 = cr * 0.82
    d.ellipse([c[0] - cr2, c[1] - cr2, c[0] + cr2, c[1] + cr2], fill=gold)
    # quillons
    poly(d, Pr, [(0.175, -0.15), (0.195, -0.15), (0.195, 0.15), (0.175, 0.15)], gold_dark)
    for s in (-0.155, 0.155):
        q = Pr(0.185, s); qr = 0.018 * L
        d.ellipse([q[0] - qr, q[1] - qr, q[0] + qr, q[1] + qr], fill=gold)
    # fusée (poignée) et pommeau
    segment(d, Pr, 0.05, 0.175, 0.021, (92, 58, 34, 255))
    for t in (0.075, 0.105, 0.135):
        segment(d, Pr, t, t + 0.008, 0.022, (60, 36, 20, 255))
    pm = Pr(0.035); pr_ = 0.035 * L
    d.ellipse([pm[0] - pr_, pm[1] - pr_, pm[0] + pr_, pm[1] + pr_], fill=gold, outline=gold_dark, width=max(2, S // 160))

    img = img.resize((size, size), Image.LANCZOS)
    if flat_bg:
        bg = Image.new("RGB", (size, size), (22, 40, 64)); bg.paste(img, mask=img.split()[3]); img = bg
    return img

make(192).save("icons/icon-192.png")
make(512).save("icons/icon-512.png")
make(512, maskable=True).save("icons/icon-maskable-512.png")
make(180, maskable=True, flat_bg=True).save("icons/apple-touch-icon.png")
