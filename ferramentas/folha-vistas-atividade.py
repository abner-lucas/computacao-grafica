# Gera a folha de vistas do laboratório "Das vistas ao modelo 3D": A4 paisagem (297 × 210 mm), 200 dpi, em .png e .pdf,
# e a mesma folha preenchida com o exemplo do pote com tampa (folha_vistas_exemplo.png).
# Medidas em mm. Se mudar o desenho, mude também FOLHA em 04-laboratorio-vistas-ao-modelo-3d/recortar.js
# Escala fixa: 1 quadrado = 10 cm no Blender, então cada quadro (20 quadrados) entra com Tamanho 200 cm.
#   - três quadros quadrados iguais de 100 mm (20 quadrados de 5 mm), o máximo que a altura do A4 permite
#     deixando ~4,5 mm de margem para a impressora
#   - quadrados contados a partir do cruzamento vermelho, que é o meio do quadro e a origem no Blender
#   - linha de 45° no canto livre: leva a profundidade do Topo para o Lado
#   - marcas de registro: 4 bolinhas grandes nos cantos (o aluno clica nelas), 4 pequenas nas bordas
#     (o recortador acha sozinho e usa para corrigir a foto torta) e 1 pontinho abaixo da bolinha do canto
#     superior esquerdo, que diz qual lado da foto é o de cima
# Uso: python ferramentas/folha-vistas-atividade.py <pasta de saída>
import sys, os, math
from PIL import Image, ImageDraw, ImageFont

DPI = 200
MM = DPI / 25.4
W, H = 297, 210
CANTOS = [(8, 8), (289, 8), (289, 202), (8, 202)]   # bolinhas grandes, r = 3.2
BORDAS = [(8, 105), (289, 105), (140, 8), (247, 202)]        # bolinhas pequenas, r = 2
ORIENTA = (8, 18.5)                                                  # pontinho de orientação, r = 1.5
Q = 100
QUADROS = {'TOPO': (14, 4.5), 'FRENTE': (14, 105.5), 'LADO DIREITO': (115, 105.5)}
CARIMBO = (219, 8, 66, 182)
TECLA = {'TOPO': 'Num 7', 'FRENTE': 'Num 1', 'LADO DIREITO': 'Num 3'}
PASSO = 5
TINTA, GRADE, GRADE_F, VERM, CINZA = (24, 32, 64), (210, 218, 234), (165, 178, 207), (214, 36, 63), (110, 118, 140)
LAPIS, CANETA = (52, 54, 66), (30, 60, 160)

px = lambda v: round(v * MM)
F = lambda t, nome='arial.ttf': ImageFont.truetype('C:/Windows/Fonts/' + nome, px(t))
NEGRITO = 'arialbd.ttf'


def folha(exemplo=False):
    img = Image.new('RGB', (px(W), px(H)), 'white')
    d = ImageDraw.Draw(img)

    def linha(x0, y0, x1, y1, cor, esp, tracejado=None):
        if not tracejado:
            d.line([(px(x0), px(y0)), (px(x1), px(y1))], fill=cor, width=max(1, px(esp))); return
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / tracejado))
        for i in range(0, n, 2):
            a, b = i / n, min(1, (i + 1) / n)
            linha(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, cor, esp)

    def bolinha(x, y, r):
        d.ellipse([px(x - r), px(y - r), px(x + r), px(y + r)], fill=(0, 0, 0))

    centros = {}
    for nome, (x, y) in QUADROS.items():
        cx, cy = x + Q / 2, y + Q / 2
        centros[nome] = (cx, cy)
        # grade contada a partir do meio: linha forte a cada 5 quadrados
        for k in range(-10, 11):  # 20 quadrados: o meio cai numa linha
            t = k * PASSO
            if abs(t) > Q / 2: continue
            cor, esp = (GRADE_F, 0.25) if k % 5 == 0 else (GRADE, 0.15)
            linha(cx + t, y, cx + t, y + Q, cor, esp)
            linha(x, cy + t, x + Q, cy + t, cor, esp)

    (fx, fy), (tx, ty), (lx, ly) = centros['FRENTE'], centros['TOPO'], centros['LADO DIREITO']
    # linhas vermelhas: levam as medidas de um quadro ao outro
    linha(14, fy, 215, fy, VERM, 0.35)                # altura: Frente ↔ Lado
    linha(fx, 4.5, fx, 205.5, VERM, 0.35)             # largura: Topo ↔ Frente
    linha(14, ty, 114, ty, VERM, 0.35)                # meio do Topo
    linha(114, ty, lx, ty, VERM, 0.35, 1.6)           # → linha de 45°
    linha(lx, ty, lx, 105.5, VERM, 0.35, 1.6)         # 45° → Lado
    linha(lx, 105.5, lx, 205.5, VERM, 0.35)           # meio do Lado
    linha(115, 104.5, 215, 4.5, VERM, 0.3, 1.2)       # linha de 45°: passa por (lx, ty)
    d.text((px(172), px(70)), 'linha de 45°', font=F(3), fill=VERM)
    d.text((px(172), px(74.5)), 'leva a profundidade', font=F(2.6), fill=VERM)
    d.text((px(172), px(78.5)), 'do Topo para o Lado', font=F(2.6), fill=VERM)

    for nome, (x, y) in QUADROS.items():
        d.rectangle([px(x), px(y), px(x + Q), px(y + Q)], outline=TINTA, width=px(0.7))
        cx, cy = centros[nome]
        d.ellipse([px(cx - 1.5), px(cy - 1.5), px(cx + 1.5), px(cy + 1.5)], outline=VERM, width=px(0.45))
        d.text((px(x + 2.5), px(y + Q - 6)), f'{nome}  ({TECLA[nome]})', font=F(3, NEGRITO), fill=TINTA)

    for (x, y) in CANTOS: bolinha(x, y, 3.2)
    for (x, y) in BORDAS: bolinha(x, y, 2)
    bolinha(*ORIENTA, 1.5)

    # carimbo
    cx0, cy0, cw, ch = CARIMBO
    # sem moldura: caixa só nas áreas de desenho
    X, DIR = cx0 + 2, cx0 + cw - 2
    d.text((px(X), px(cy0 + 4)), 'FOLHA DE VISTAS', font=F(4.6, NEGRITO), fill=TINTA)
    d.text((px(X), px(cy0 + 10.2)), 'Das vistas ao modelo 3D', font=F(3), fill=TINTA)

    vazios = []
    def campo(y, *partes, f=3.2):
        x = X
        for p in partes:
            if isinstance(p, str):
                d.text((px(x), px(y)), p, font=F(f), fill=TINTA)
                x += d.textlength(p, font=F(f)) / MM
            else:
                w = (DIR - x) if p == 0 else p
                linha(x + 0.6, y + f * 1.05, x + w - 0.6, y + f * 1.05, TINTA, 0.2)
                vazios.append((x + w / 2, y))
                x += w
    y = cy0 + 22
    for partes in [('Nome ', 0), ('Objeto ', 0)]:
        campo(y, *partes); y += 9
    y += 2
    d.text((px(X), px(y)), 'No Blender', font=F(3.2, NEGRITO), fill=TINTA); y += 5.5
    for t in ['1 quadrado = 10 cm', 'Tamanho de cada vista: 200 cm']:
        d.text((px(X), px(y)), t, font=F(3.2), fill=TINTA); y += 5
    y += 4
    linha(X, y, DIR, y, TINTA, 0.3); y += 4
    regras = [('1', 'O meio do objeto fica no', 'cruzamento vermelho.'),
              ('2', 'A mesma escala nos três', 'quadros.'),
              ('3', 'Siga as linhas vermelhas e a', 'de 45° para levar as medidas', 'de um quadro ao outro.'),
              ('4', 'Não cubra nem corte as', 'bolinhas pretas.')]
    for n, *t in regras:
        d.ellipse([px(X), px(y), px(X + 4.6), px(y + 4.6)], fill=VERM)
        d.text((px(X + 2.3), px(y + 2.3)), n, font=F(2.9, NEGRITO), fill='white', anchor='mm')
        for i, s in enumerate(t):
            d.text((px(X + 7), px(y + 0.5 + i * 4)), s, font=F(2.9), fill=TINTA)
        y += 3.5 + len(t) * 4
    d.text((px(X), px(cy0 + ch - 6)), '1 quadrado = 5 mm', font=F(2.5), fill=CINZA)

    if exemplo:
        # pote com tampa e duas alças, em quadrados (1 quadrado = 5 mm na folha):
        # corpo r 5 × altura 9, tampa r 5,6 × 1, pegador r 1,2 × 1,5, alças 2 × 1 × 3 dos dois lados
        k = 5
        def ret(c, x0, y0, x1, y1):
            cx, cy = c
            d.rectangle([px(cx + x0 * k), px(cy - y1 * k), px(cx + x1 * k), px(cy - y0 * k)], outline=LAPIS, width=px(0.55))
        def circ(c, r):
            cx, cy = c
            d.ellipse([px(cx - r * k), px(cy - r * k), px(cx + r * k), px(cy + r * k)], outline=LAPIS, width=px(0.55))
        def reta(c, a0, b0, a1, b1):
            cx, cy = c
            linha(cx + a0 * k, cy - b0 * k, cx + a1 * k, cy - b1 * k, LAPIS, 0.55)
        fr, tp, ld = centros['FRENTE'], centros['TOPO'], centros['LADO DIREITO']
        # Frente: corpo, tampa, pegador e as duas alças de perfil
        ret(fr, -5, -5.75, 5, 3.25); ret(fr, -5.6, 3.25, 5.6, 4.25); ret(fr, -1.2, 4.25, 1.2, 5.75)
        ret(fr, 5, 0, 7, 1); ret(fr, -7, 0, -5, 1)
        # Topo (frente embaixo): tampa e pegador redondos; das alças só aparece o que sai da tampa
        circ(tp, 5.6); circ(tp, 1.2)
        e = (5.6 ** 2 - 1.5 ** 2) ** 0.5
        for s_ in (1, -1):
            reta(tp, s_ * e, 1.5, s_ * 7, 1.5); reta(tp, s_ * e, -1.5, s_ * 7, -1.5); reta(tp, s_ * 7, -1.5, s_ * 7, 1.5)
        # Lado direito (frente à esquerda): mesmo contorno; a alça da direita aparece de frente, no meio do corpo
        ret(ld, -5, -5.75, 5, 3.25); ret(ld, -5.6, 3.25, 5.6, 4.25); ret(ld, -1.2, 4.25, 1.2, 5.75)
        ret(ld, -1.5, 0, 1.5, 1)
        mao = F(3.4, 'segoepr.ttf')
        for (x, y), txt in zip(vazios, ['Ana', 'Pote com tampa']):
            d.text((px(x), px(y + 2.6)), txt, font=mao, fill=CANETA, anchor='ms')
    return img


saida = sys.argv[1] if len(sys.argv) > 1 else '.'
base = folha()
base.save(os.path.join(saida, 'folha_vistas.png'), dpi=(DPI, DPI))
# resolução calculada para a página do PDF ter exatamente 297 mm de largura (A4)
base.save(os.path.join(saida, 'folha_vistas.pdf'), resolution=base.width * 25.4 / W)
ex = folha(exemplo=True)
ex.save(os.path.join(saida, 'folha_vistas_exemplo.png'), dpi=(DPI, DPI))
# cada quadro do exemplo recortado em 1000 px, para o pote em 3D da página (exemplo/*.png)
os.makedirs(os.path.join(saida, 'exemplo'), exist_ok=True)
for nome, arq in [('TOPO', 'topo'), ('FRENTE', 'frente'), ('LADO DIREITO', 'lado')]:
    x, y = QUADROS[nome]
    ex.crop((px(x), px(y), px(x + Q), px(y + Q))).resize((1000, 1000), Image.LANCZOS).save(os.path.join(saida, 'exemplo', arq + '.png'))
print('ok', base.size)
