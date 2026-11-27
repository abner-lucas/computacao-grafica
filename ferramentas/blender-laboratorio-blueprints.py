# Gera o kit real do Laboratório de Blueprints com o Blender (5.2):
#   - casinha de passarinho em 4 etapas (.glb para a página)
#   - blueprints 1:1 (Frente, Direita, Topo) em .png: 1000 × 1000 px = 5 m × 5 m, centro = origem do mundo
#   - prancha quadriculada para desenhar as próprias vistas (.png)
#   - .blend de referência com as 3 imagens empacotadas e posicionadas + .zip para os alunos
# Uso: blender -b --factory-startup --python blender-laboratorio-blueprints.py -- <pasta_kit>
import bpy, bmesh, math, os, sys, zipfile, json
from mathutils import Vector

KIT = os.path.abspath(sys.argv[-1])
os.makedirs(KIT, exist_ok=True)
TAM = 5.0          # metros cobertos por cada blueprint (= Tamanho padrão de uma imagem de referência)
PX = 1000          # pixels por lado → 200 px por metro

def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    v = bpy.context.preferences.view
    v.language = 'pt_BR'; v.use_translate_interface = True; v.use_translate_new_dataname = False

def obj_bm(bm, nome):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return o

def caixa(x0, x1, y0, y1, z0, z1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, z1 - z0), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    return bm

def prisma_casa(largura=1.6, prof=1.4, parede=1.3, cumeeira=2.0, z0=0.0):
    """Pentágono (frente da casinha) extrudado ao longo de Y."""
    bm = bmesh.new(); w = largura / 2; d = prof / 2
    perfil = [(-w, z0), (w, z0), (w, z0 + parede), (0, z0 + cumeeira), (-w, z0 + parede)]
    frente = [bm.verts.new((x, -d, z)) for x, z in perfil]
    tras = [bm.verts.new((x, d, z)) for x, z in perfil]
    bm.faces.new(frente[::-1]); bm.faces.new(tras)
    for i in range(5):
        j = (i + 1) % 5
        bm.faces.new((frente[i], frente[j], tras[j], tras[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def juntar(objs, nome):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); objs[0].name = nome; objs[0].data.name = nome
    return objs[0]

def aplicar_mods(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

BASE = 0.1  # espessura da base

def etapa(n):
    """Constrói a casinha até a etapa n (1 a 4) e devolve um único objeto."""
    if n == 1:  # bloco base: só o volume total
        return obj_bm(caixa(-0.8, 0.8, -0.7, 0.7, BASE, BASE + 2.0), 'Etapa1_Bloco')
    corpo = obj_bm(prisma_casa(z0=BASE), 'Corpo')
    partes = [corpo]
    if n >= 3:  # detalhe: entrada redonda (Booliana) e poleiro
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.24, depth=0.6, location=(0, -0.7, BASE + 0.9), rotation=(math.pi / 2, 0, 0))
        furo = bpy.context.object
        b = corpo.modifiers.new('Furo', 'BOOLEAN'); b.object = furo; b.operation = 'DIFFERENCE'
        aplicar_mods(corpo); bpy.data.objects.remove(furo)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.05, depth=0.45, location=(0, -0.7 - 0.2, BASE + 0.5), rotation=(math.pi / 2, 0, 0))
        partes.append(bpy.context.object)
    if n >= 4:  # final: telhado com beiral e base
        L = math.hypot(0.8, 0.7); incl = math.atan2(0.7, 0.8); esp = 0.08; beiral = 0.22
        for lado in (-1, 1):
            # água do telhado: placa ao longo da inclinação, com beiral sobrando na ponta de baixo
            o = obj_bm(caixa(-(L + beiral) / 2, (L + beiral) / 2, -0.85, 0.85, -esp / 2, esp / 2), 'Telhado')
            desce = Vector((lado * 0.8, 0, -0.7)) / L          # da cumeeira para o beiral
            normal = Vector((lado * 0.7, 0, 0.8)) / L          # para fora do telhado
            meio = Vector((lado * 0.4, 0, BASE + 1.3 + 0.35)) + desce * (beiral / 2) + normal * (esp / 2)
            o.location = meio
            o.rotation_euler = (0, lado * incl, 0)
            partes.append(o)
        partes.append(obj_bm(caixa(-1.0, 1.0, -0.95, 0.95, 0, BASE), 'Base'))
    else:
        partes.append(obj_bm(caixa(-1.0, 1.0, -0.95, 0.95, 0, BASE), 'Base')) if n >= 2 else None
    for o in partes:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    nome = {2: 'Etapa2_Silhueta', 3: 'Etapa3_Detalhes', 4: 'Etapa4_Final'}[n]
    o = juntar(partes, nome) if len(partes) > 1 else partes[0]
    o.name = nome
    return o

NOMES = {1: 'etapa1_bloco', 2: 'etapa2_silhueta', 3: 'etapa3_detalhes', 4: 'etapa4_final'}
info = {'versao': bpy.app.version_string, 'etapas': []}

# ---------------- 1. etapas em .glb ----------------
for n in range(1, 5):
    limpar()
    o = etapa(n)
    mat = bpy.data.materials.new('Madeira'); mat.use_nodes = True
    bsdf = next(x for x in mat.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (0.78, 0.6, 0.42, 1); bsdf.inputs['Roughness'].default_value = 0.7
    o.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    caminho = os.path.join(KIT, NOMES[n] + '.glb')
    bpy.ops.export_scene.gltf(filepath=caminho, export_format='GLB', use_selection=True, export_yup=True, export_apply=True)
    me = o.data
    dim = o.dimensions
    info['etapas'].append({'arquivo': NOMES[n] + '.glb', 'vertices': len(me.vertices), 'faces': len(me.polygons),
                           'dimensoes': [round(dim.x, 2), round(dim.y, 2), round(dim.z, 2)]})
    print('GLB', NOMES[n], len(me.vertices), len(me.polygons), [round(d, 2) for d in dim])

# ---------------- 2. blueprints 1:1 ----------------
VISTAS = [  # nome, posição da câmera, rotação (como Num 1, Num 3 e Num 7 do Blender), eixos (direita, cima), rótulo
    ('vista_frontal', (0, -20, 0), (math.pi / 2, 0, 0), 'X', 'Z', 'VISTA FRONTAL  (Num 1)'),
    ('vista_lateral_direita', (20, 0, 0), (math.pi / 2, 0, math.pi / 2), 'Y', 'Z', 'VISTA LATERAL DIREITA  (Num 3)'),
    ('vista_superior', (0, 0, 20), (0, 0, 0), 'X', 'Y', 'VISTA SUPERIOR  (Num 7)'),
]

def material_cor(nome, cor):
    m = bpy.data.materials.new(nome); m.diffuse_color = (*cor, 1); return m

def texto(corpo, loc, rot, tam, cor, nome='Texto'):
    cu = bpy.data.curves.new(nome, 'FONT'); cu.body = corpo; cu.size = tam; cu.align_x = 'LEFT'
    o = bpy.data.objects.new(nome, cu); o.location = loc; o.rotation_euler = rot
    bpy.context.scene.collection.objects.link(o); o.color = (*cor, 1); return o

def grade_plano(rot, desloc, cor, passo=0.25, forte=1.0):
    """Linhas da grade como caixas finas (a cada 0,25 m; mais forte a cada 1 m), num plano de frente para a câmera."""
    objs = []
    k = int(TAM / passo / 2)
    for i in range(-k, k + 1):
        t = i * passo
        larg = 0.012 if abs((t / forte) - round(t / forte)) < 1e-6 else 0.005
        for horizontal in (True, False):
            bm = caixa(-TAM / 2, TAM / 2, -larg / 2, larg / 2, 0, 0.001) if horizontal else caixa(-larg / 2, larg / 2, -TAM / 2, TAM / 2, 0, 0.001)
            bmesh.ops.translate(bm, vec=(0, t, 0) if horizontal else (t, 0, 0), verts=bm.verts)
            objs.append(obj_bm(bm, 'Grade'))
    g = juntar(objs, 'Grade'); g.rotation_euler = rot; g.location = desloc
    g.color = (*cor, 1)
    return g

def preparar_render(sc):
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'FLAT'; sh.color_type = 'OBJECT'; sh.show_object_outline = True; sh.object_outline_color = (0.06, 0.09, 0.2)
    sh.show_cavity = False; sh.show_shadows = False; sh.show_specular_highlight = False
    sc.render.resolution_x = sc.render.resolution_y = PX; sc.render.resolution_percentage = 100
    sc.display_settings.display_device = 'sRGB'; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('Fundo'); sc.world = w; w.color = (1, 1, 1)
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'

limpar()
sc = bpy.context.scene; preparar_render(sc)
modelo = etapa(4)
modelo.color = (0.86, 0.9, 0.97, 1)
# arestas visíveis do modelo: cópia com modificador Aramado
aresta = modelo.copy(); aresta.data = modelo.data.copy(); sc.collection.objects.link(aresta)
bm_a = bmesh.new(); bm_a.from_mesh(aresta.data)
bmesh.ops.dissolve_limit(bm_a, angle_limit=math.radians(1), verts=bm_a.verts, edges=bm_a.edges)  # só as arestas que formam a peça
bm_a.to_mesh(aresta.data); bm_a.free()
wf = aresta.modifiers.new('Aramado', 'WIREFRAME'); wf.thickness = 0.018; wf.use_even_offset = True
aresta.color = (0.06, 0.09, 0.2, 1)
cam_d = bpy.data.cameras.new('Cam'); cam_d.type = 'ORTHO'; cam_d.ortho_scale = TAM; cam_d.clip_end = 100
cam = bpy.data.objects.new('Cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
AZUL = (0.55, 0.72, 0.92); TINTA = (0.06, 0.09, 0.2); VERM = (0.85, 0.2, 0.25)

for nome, pos, rot, eixo_h, eixo_v, rotulo in VISTAS:
    extras = []
    cam.location = pos; cam.rotation_euler = rot
    # grade atrás do modelo, de frente para a câmera
    if nome == 'vista_frontal': extras.append(grade_plano((math.pi / 2, 0, 0), (0, 5, 0), AZUL))
    elif nome == 'vista_lateral_direita': extras.append(grade_plano((math.pi / 2, 0, math.pi / 2), (-5, 0, 0), AZUL))
    else: extras.append(grade_plano((0, 0, 0), (0, 0, -1), AZUL))
    # textos: rótulo, escala e eixos (no canto de cima, de frente para a câmera)
    def no_plano(u, v):  # coordenadas da imagem (u para a direita, v para cima, em metros) → mundo
        if nome == 'vista_frontal': return (u, -4, v)
        if nome == 'vista_lateral_direita': return (4, u, v)
        return (u, v, 4)
    extras.append(texto(rotulo, no_plano(-2.38, -1.72), rot, 0.17, TINTA))
    extras.append(texto('escala 1:1  ·  quadrado = 0,25 m  ·  centro da imagem = origem', no_plano(-2.38, -1.95), rot, 0.11, TINTA))
    extras.append(texto(f'{eixo_h} →', no_plano(1.95, -2.38), rot, 0.14, VERM))
    extras.append(texto(f'{eixo_v} ↑', no_plano(-2.38, -2.38), rot, 0.14, VERM))
    sc.render.filepath = os.path.join(KIT, nome + '.png')
    bpy.ops.render.render(write_still=True)
    for e in extras: bpy.data.objects.remove(e)
    print('PNG', nome)

# ---------------- 3. prancha quadriculada (A4 paisagem, 1 quadrado = 5 mm) ----------------
limpar(); sc = bpy.context.scene; preparar_render(sc)
sc.render.resolution_x, sc.render.resolution_y = 2339, 1654  # A4 a 200 dpi
cam_d = bpy.data.cameras.new('Cam'); cam_d.type = 'ORTHO'; cam_d.ortho_scale = 29.7; cam_d.clip_end = 100
cam = bpy.data.objects.new('Cam', cam_d); cam.location = (0, 0, 20); sc.collection.objects.link(cam); sc.camera = cam
# unidades: 1 = 1 cm na folha
objs = []
for i in range(-60, 61):
    x = i * 0.5
    forte = i % 2 == 0
    l = 0.03 if i % 10 == 0 else (0.012 if forte else 0.006)
    if abs(x) <= 14.85: objs.append(obj_bm(caixa(x - l / 2, x + l / 2, -10.5, 10.5, 0, 0.01), 'G'))
for j in range(-42, 43):
    y = j * 0.5
    l = 0.03 if j % 10 == 0 else (0.012 if j % 2 == 0 else 0.006)
    if abs(y) <= 10.5: objs.append(obj_bm(caixa(-14.85, 14.85, y - l / 2, y + l / 2, 0, 0.01), 'G'))
g = juntar(objs, 'Grade'); g.color = (*AZUL, 1)
def moldura(x0, y0, x1, y1, cor, nome):
    l = 0.06; partes = [obj_bm(caixa(x0, x1, y0, y0 + l, 0.02, 0.03), 'm'), obj_bm(caixa(x0, x1, y1 - l, y1, 0.02, 0.03), 'm'),
                        obj_bm(caixa(x0, x0 + l, y0, y1, 0.02, 0.03), 'm'), obj_bm(caixa(x1 - l, x1, y0, y1, 0.02, 0.03), 'm')]
    o = juntar(partes, nome); o.color = (*cor, 1); return o
# arranjo igual ao do Blender: Superior em cima da Frontal, Lateral direita à direita da Frontal
moldura(-14, -9.5, -1, 0.5, TINTA, 'Frontal')
moldura(-14, 1.5, -1, 9.5, TINTA, 'Superior')
moldura(0, -9.5, 14, 0.5, TINTA, 'Lateral')
def guia(x0, y0, x1, y1):
    o = obj_bm(caixa(min(x0, x1) - 0.02, max(x0, x1) + 0.02, min(y0, y1) - 0.02, max(y0, y1) + 0.02, 0.02, 0.03), 'Guia'); o.color = (*VERM, 1)
for y in (-8.5,):  # linha de chão comum à Frontal e à Lateral
    guia(-14, y, 14, y)
texto('VISTA FRONTAL  (Num 1)', (-13.6, -0.3, 0.05), (0, 0, 0), 0.42, TINTA)
texto('VISTA SUPERIOR  (Num 7)', (-13.6, 8.7, 0.05), (0, 0, 0), 0.42, TINTA)
texto('VISTA LATERAL DIREITA  (Num 3)', (0.4, -0.3, 0.05), (0, 0, 0), 0.42, TINTA)
texto('linha de base comum: Frente e Lado começam aqui', (-13.6, -9.2, 0.05), (0, 0, 0), 0.3, VERM)
texto('Prancha de vistas ortográficas · 1 quadrado = 5 mm · mesma escala nas três vistas', (0.4, 9.0, 0.05), (0, 0, 0), 0.36, TINTA)
texto('Objeto: ____________________   Nome: ____________________', (0.4, 8.2, 0.05), (0, 0, 0), 0.34, TINTA)
texto('Altura (Frente = Lado)  ·  Largura (Frente = Topo)  ·  Profundidade (Lado = Topo)', (0.4, 7.4, 0.05), (0, 0, 0), 0.3, TINTA)
sc.render.filepath = os.path.join(KIT, 'prancha_vistas_quadriculada.png')
bpy.ops.render.render(write_still=True)
print('PNG prancha')

# ---------------- 4. .blend de referência ----------------
limpar(); sc = bpy.context.scene
col_ref = bpy.data.collections.new('Blueprints'); sc.collection.children.link(col_ref)
col_mod = bpy.data.collections.new('Modelo pronto (para comparar)'); sc.collection.children.link(col_mod)
POS = {  # imagem: localização e rotação, para ficar de frente para a vista certa e atrás do modelo
    'vista_frontal': ((0, 3, 0), (math.pi / 2, 0, 0)),
    'vista_lateral_direita': ((-3, 0, 0), (math.pi / 2, 0, math.pi / 2)),
    'vista_superior': ((0, 0, -0.05), (0, 0, 0)),
}
for nome, (loc, rot) in POS.items():
    img = bpy.data.images.load(os.path.join(KIT, nome + '.png')); img.pack()
    o = bpy.data.objects.new('Ref_' + nome.replace('vista_', ''), None)
    o.empty_display_type = 'IMAGE'; o.data = img; o.empty_display_size = TAM
    o.location = loc; o.rotation_euler = rot
    o.empty_image_depth = 'BACK'; o.show_empty_image_perspective = False; o.show_empty_image_orthographic = True
    o.use_empty_image_alpha = True; o.color[3] = 0.5
    o.hide_select = True
    col_ref.objects.link(o)
modelo = etapa(4)
for c in modelo.users_collection: c.objects.unlink(modelo)
col_mod.objects.link(modelo)
col_mod.hide_viewport = False; bpy.context.view_layer.layer_collection.children[col_mod.name].hide_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(KIT, 'casinha_blueprints_referencia.blend'), compress=True)
print('BLEND ok')

# ---------------- 5. pacote .zip ----------------
with zipfile.ZipFile(os.path.join(KIT, 'kit_blueprints_casinha.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    for arq in ['vista_frontal.png', 'vista_lateral_direita.png', 'vista_superior.png', 'prancha_vistas_quadriculada.png', 'casinha_blueprints_referencia.blend']:
        z.write(os.path.join(KIT, arq), arq)
    z.writestr('LEIA-ME.txt', 'Kit do laboratório de blueprints (casinha de passarinho)\r\n\r\n'
               'vista_frontal.png, vista_lateral_direita.png, vista_superior.png:\r\n'
               '  1000 x 1000 px = 5 m x 5 m. O centro de cada imagem é a origem do mundo.\r\n'
               '  Insira cada uma com o Cursor 3D na origem e na vista certa (Num 1, Num 3, Num 7):\r\n'
               '  Adicionar > Imagem > Referência. Confira Tamanho = 5 m.\r\n\r\n'
               'casinha_blueprints_referencia.blend: as 3 imagens já posicionadas (coleção Blueprints)\r\n'
               '  e o modelo pronto escondido na coleção "Modelo pronto (para comparar)".\r\n\r\n'
               'prancha_vistas_quadriculada.png: imprima em A4 paisagem para desenhar suas vistas.\r\n')
info['blueprint'] = {'px': PX, 'metros': TAM}
json.dump(info, open(os.path.join(KIT, 'kit.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('KIT OK')
