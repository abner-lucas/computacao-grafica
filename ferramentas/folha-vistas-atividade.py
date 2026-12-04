# Gera a folha de vistas da atividade "Das vistas ao modelo 3D" (A4 paisagem, 200 dpi), em .png e .pdf.
# Medidas em mm. Se mudar o desenho, mude também FOLHA em atividade-blueprint-render/recortar.js.
#   - três quadros iguais de 90 mm (18 quadrados de 5 mm): Topo em cima da Frente, Lado à direita
#   - cruzamento vermelho no meio de cada quadro = origem do Blender; as linhas atravessam os quadros
#     e passam pela linha de 45°, para levar as medidas de uma vista à outra
#   - 4 bolinhas pretas nos cantos: o recortador da página usa as bolinhas para endireitar a foto
# Uso: python ferramentas/folha-vistas-atividade.py <pasta de saída>
import sys, os
from PIL import Image, ImageDraw, ImageFont

DPI = 200
MM = DPI / 25.4
W, H = 297, 210
MARCAS = [(12, 12), (285, 12), (285, 198), (12, 198)]
Q = 90                     # lado do quadro
QUADRADO = 5
QUADROS = {'TOPO': (22, 14), 'FRENTE': (22, 108), 'LADO DIREITO': (116, 108)}
TECLA = {'TOPO': 'Num 7', 'FRENTE': 'Num 1', 'LADO DIREITO': 'Num 3'}
TINTA, GRADE, GRADE_F, VERM = (24, 32, 64), (205, 214, 232), (160, 174, 205), (214, 36, 63)

px = lambda v: round(v * MM)
img = Image.new('RGB', (px(W), px(H)), 'white')
d = ImageDraw.Draw(img)
F = lambda t, b=False: ImageFont.truetype('C:/Windows/Fonts/' + ('arialbd.ttf' if b else 'arial.ttf'), px(t))

def linha(x0, y0, x1, y1, cor, esp, tracejado=None):
    if not tracejado:
        d.line([(px(x0), px(y0)), (px(x1), px(y1))], fill=cor, width=max(1, px(esp))); return
    import math
    comp = math.hypot(x1 - x0, y1 - y0); n = int(comp / tracejado)
    for i in range(0, n, 2):
        a, b = i / n, min(1, (i + 1) / n)
        linha(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, cor, esp)

for nome, (x, y) in QUADROS.items():
    for i in range(0, Q // QUADRADO + 1):
        t = i * QUADRADO
        forte = i % 3 == 0
        linha(x + t, y, x + t, y + Q, GRADE_F if forte else GRADE, 0.25 if forte else 0.15)
        linha(x, y + t, x + Q, y + t, GRADE_F if forte else GRADE, 0.25 if forte else 0.15)

# linhas de chamada: o meio de cada quadro, atravessando para os vizinhos
cx_f, cy_f = 22 + Q / 2, 108 + Q / 2          # meio da Frente
cx_l, cy_t = 116 + Q / 2, 14 + Q / 2          # meio do Lado (coluna) e do Topo (linha)
linha(22, cy_f, 116 + Q, cy_f, VERM, 0.35)     # altura: Frente ↔ Lado
linha(cx_f, 14, cx_f, 108 + Q, VERM, 0.35)     # largura: Topo ↔ Frente
linha(22, cy_t, 112, cy_t, VERM, 0.35)          # profundidade: Topo
linha(112, cy_t, cx_l, cy_t, VERM, 0.35, 1.6)  # → 45°
linha(cx_l, cy_t, cx_l, 108 + Q, VERM, 0.35)   # 45° → Lado
linha(116, 14 + Q, 116 + Q, 14, VERM, 0.3, 1.2)  # linha de 45°
d.text((px(166), px(72)), 'linha de 45°', font=F(3), fill=VERM)
d.text((px(166), px(76.5)), 'leva a profundidade', font=F(2.6), fill=VERM)
d.text((px(166), px(80.5)), 'do Topo para o Lado', font=F(2.6), fill=VERM)

for nome, (x, y) in QUADROS.items():
    d.rectangle([px(x), px(y), px(x + Q), px(y + Q)], outline=TINTA, width=px(0.8))
    r = 1.6
    cx, cy = x + Q / 2, y + Q / 2
    d.ellipse([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], outline=VERM, width=px(0.45))
    d.text((px(x + 2.5), px(y + Q - 6.5)), f'{nome}  ({TECLA[nome]})', font=F(3.2, True), fill=TINTA)

for (x, y) in MARCAS:
    r = 4
    d.ellipse([px(x - r), px(y - r), px(x + r), px(y + r)], fill=(0, 0, 0))

# carimbo
X = 212
d.text((px(X), px(16)), 'FOLHA DE VISTAS', font=F(5.2, True), fill=TINTA)
d.text((px(X), px(23)), 'Das vistas ao modelo 3D', font=F(3.4), fill=TINTA)
campos = ['Nome', 'Objeto', 'Maior medida do objeto:            cm', '1 quadrado =            cm', 'Tamanho no Blender = 18 ×          =            cm']
y = 36
for c in campos:
    d.text((px(X), px(y)), c, font=F(3.1), fill=TINTA)
    if c in ('Nome', 'Objeto'): linha(X + 13, y + 3.6, 282, y + 3.6, TINTA, 0.2)
    y += 10
linha(X, 88, 282, 88, TINTA, 0.3)
regras = [('1', 'O meio do objeto fica no', 'cruzamento vermelho.'),
          ('2', 'A mesma escala nos', 'três quadros.'),
          ('3', 'Siga as linhas vermelhas para', 'levar as medidas de um quadro', 'ao outro.'),
          ('4', 'Não cubra nem corte as', 'bolinhas pretas dos cantos.')]
y = 95
for n, *t in regras:
    d.ellipse([px(X), px(y), px(X + 6), px(y + 6)], fill=VERM)
    d.text((px(X + 3), px(y + 3)), n, font=F(3.6, True), fill='white', anchor='mm')
    for i, s in enumerate(t):
        d.text((px(X + 9), px(y + 0.6 + i * 4.6)), s, font=F(3.2), fill=TINTA)
    y += 8 + len(t) * 4.6
d.text((px(X), px(186)), '1 quadrado da folha = 5 mm', font=F(2.8), fill=(110, 118, 140))
d.text((px(X), px(190.5)), 'imprima em A4 paisagem, tamanho real', font=F(2.8), fill=(110, 118, 140))

saida = sys.argv[1] if len(sys.argv) > 1 else '.'
img.save(os.path.join(saida, 'folha_vistas.png'), dpi=(DPI, DPI))
img.save(os.path.join(saida, 'folha_vistas.pdf'), resolution=DPI)
print('ok', img.size)
