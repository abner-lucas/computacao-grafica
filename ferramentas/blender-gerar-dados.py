# Gera, com o Blender real, as malhas (antes/depois) e os renders do tutorial.
# Uso: blender -b --factory-startup --python bl_gerar.py -- <pasta_saida>
import bpy, bmesh, json, sys, os, math
from mathutils import Vector

SAIDA = sys.argv[-1]
os.makedirs(os.path.join(SAIDA, 'renders'), exist_ok=True)

def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def malha_de_bm(bm):
    bm.normal_update()
    return {'v': [[round(c, 4) for c in v.co] for v in bm.verts],
            'f': [[v.index for v in f.verts] for f in bm.faces]}

def bm_cubo(t=2.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=t); bm.verts.index_update(); return bm

def copia(bm):
    b = bm.copy(); b.verts.index_update(); b.faces.index_update(); return b

def face_topo(bm):
    return max(bm.faces, key=lambda f: f.calc_center_median().z)

def info(m):
    arestas = set()
    for f in m['f']:
        for i in range(len(f)):
            a, b = f[i], f[(i + 1) % len(f)]
            arestas.add((min(a, b), max(a, b)))
    m['n'] = {'vertices': len(m['v']), 'arestas': len(arestas), 'faces': len(m['f'])}
    return m

def estado(rotulo, bm_ou_m, sel=None):
    m = malha_de_bm(bm_ou_m) if isinstance(bm_ou_m, bmesh.types.BMesh) else bm_ou_m
    m = info(m); m['rotulo'] = rotulo
    if sel is not None: m['sel'] = sel
    return m

D = {'versao': bpy.app.version_string, 'ferramentas': {}, 'modificadores': {}}

# ---------------- ferramentas do Modo de edição (bmesh = as mesmas operações do Blender) ----------------
# Extrusão (E): face de cima puxada 1 m para cima
bm = bm_cubo(); antes = copia(bm); top = face_topo(bm)
r = bmesh.ops.extrude_face_region(bm, geom=[top]); nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
bmesh.ops.translate(bm, verts=nv, vec=(0, 0, 1.2))
bmesh.ops.delete(bm, geom=[top], context='FACES_ONLY'); bm.verts.index_update()  # a face original some, como no Blender
D['ferramentas']['extrusao'] = [estado('antes: face de cima selecionada', antes, sel=[v.index for v in face_topo(antes).verts]), estado('depois: E e 1,2 m para cima', bm, sel=[v.index for v in nv])]

# Insertar faces (I)
bm = bm_cubo(); antes = copia(bm); top = face_topo(bm)
bmesh.ops.inset_region(bm, faces=[top], thickness=0.35, depth=0); bm.verts.index_update()
novo = face_topo(bm)
D['ferramentas']['inserir'] = [estado('antes', antes, sel=[v.index for v in face_topo(antes).verts]), estado('depois: I com espessura 0,35', bm, sel=[v.index for v in novo.verts])]

# Chanfro (Ctrl+B) nas arestas de cima
bm = bm_cubo(); antes = copia(bm)
topo_e = [e for e in bm.edges if all(v.co.z > 0.9 for v in e.verts)]
bmesh.ops.bevel(bm, geom=topo_e, offset=0.3, segments=3, profile=0.5, affect='EDGES'); bm.verts.index_update()
D['ferramentas']['chanfro'] = [estado('antes: 4 arestas de cima', antes, sel=[v.index for v in antes.verts if v.co.z > 0.9]), estado('depois: Ctrl+B, 3 segmentos', bm)]

# Cortar anéis (Ctrl+R): 2 cortes no anel vertical
bm = bm_cubo(); antes = copia(bm)
verticais = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1]
r = bmesh.ops.subdivide_edges(bm, edges=verticais, cuts=2, use_grid_fill=True); bm.verts.index_update()
D['ferramentas']['aneis'] = [estado('antes', antes), estado('depois: Ctrl+R com 2 cortes', bm, sel=[v.index for v in bm.verts if abs(v.co.z) < 0.9])]

# Faca (K): corte atravessando a face da frente
bm = bm_cubo(); antes = copia(bm)
frente = min(bm.faces, key=lambda f: f.calc_center_median().y)
ar = sorted([e for e in frente.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1], key=lambda e: e.verts[0].co.x)
r = bmesh.ops.subdivide_edges(bm, edges=ar, cuts=1)
novos = [g for g in r['geom_inner'] if isinstance(g, bmesh.types.BMVert)]
# desloca para a faca ficar inclinada
novos.sort(key=lambda v: v.co.x); novos[0].co.z = 0.5; novos[1].co.z = -0.4
bmesh.ops.connect_verts(bm, verts=novos); bm.verts.index_update()
D['ferramentas']['faca'] = [estado('antes', antes), estado('depois: K de um lado ao outro', bm, sel=[v.index for v in novos])]

# Preencher (F): buraco sem a face de cima
bm = bm_cubo(); bmesh.ops.delete(bm, geom=[face_topo(bm)], context='FACES_ONLY'); bm.verts.index_update(); antes = copia(bm)
borda = [e for e in bm.edges if e.is_boundary]; bmesh.ops.edgeloop_fill(bm, edges=borda); bm.verts.index_update()
D['ferramentas']['preencher'] = [estado('antes: buraco aberto, borda selecionada', antes, sel=[v.index for v in antes.verts if v.co.z > 0.9]), estado('depois: F cria a face', bm)]

# Fundir (M) no centro: os 4 vértices de cima viram 1 (pirâmide)
bm = bm_cubo(); antes = copia(bm)
tv = [v for v in bm.verts if v.co.z > 0.9]; bmesh.ops.pointmerge(bm, verts=tv, merge_co=Vector((0, 0, 1))); bm.verts.index_update()
D['ferramentas']['fundir'] = [estado('antes: 4 vértices de cima', antes, sel=[v.index for v in antes.verts if v.co.z > 0.9]), estado('depois: M → At Center', bm)]

# Separar (P): duas partes viram dois objetos
def caixa(c, s):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=s, verts=b.verts); bmesh.ops.translate(b, vec=c, verts=b.verts); return b
def juntar(lista):
    v, f = [], []
    for b in lista:
        m = malha_de_bm(b); off = len(v); v += m['v']; f += [[i + off for i in face] for face in m['f']]
    return {'v': v, 'f': f}
corpo, tampa = caixa((0, 0, -0.3), (2, 2, 1.4)), caixa((0, 0, 0.75), (2.1, 2.1, 0.35))
m1 = juntar([corpo, tampa]); m2 = juntar([corpo, caixa((0, 0, 1.6), (2.1, 2.1, 0.35))])
e1 = estado('antes: 1 objeto com 2 partes', m1); e2 = estado('depois: P → Seleção (2 objetos)', m2)
e2['objetos'] = [len(malha_de_bm(corpo)['f'])]  # faces do 1º objeto; o resto é o 2º
D['ferramentas']['separar'] = [e1, e2]

# Edição proporcional (O): grade 12×12, vértice do centro sobe
def grade():
    b = bmesh.new(); bmesh.ops.create_grid(b, x_segments=12, y_segments=12, size=2.2); b.verts.index_update(); return b
bm = grade(); antes = copia(bm); c = min(bm.verts, key=lambda v: v.co.length)
sem = copia(bm); min(sem.verts, key=lambda v: v.co.length).co.z = 1.4
raio = 1.5
for v in bm.verts:
    d = (v.co.xy - c.co.xy).length
    if d < raio:
        t = d / raio; v.co.z = 1.4 * (3 * (1 - t) ** 2 - 2 * (1 - t) ** 3)  # queda "Suave" do Blender (smoothstep)
D['ferramentas']['proporcional'] = [estado('antes: vértice do centro', antes, sel=[c.index]), estado('G Z sem edição proporcional', sem, sel=[c.index]), estado('G Z com O ligado (raio 1,5)', bm, sel=[c.index])]

# ---------------- modificadores: resultado avaliado pelo próprio Blender ----------------
limpar()
def obj_de_bm(bm, nome='Obj'):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return o
def avaliado(o):
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); me = ev.to_mesh()
    m = {'v': [[round(c, 4) for c in v.co] for v in me.vertices], 'f': [list(p.vertices) for p in me.polygons]}
    ev.to_mesh_clear(); return m
def sem_mods(o):
    me = o.data; return {'v': [[round(c, 4) for c in v.co] for v in me.vertices], 'f': [list(p.vertices) for p in me.polygons]}

# Espelhar: meia caixa com detalhe, espelhada em X
bm = bm_cubo(); bmesh.ops.translate(bm, verts=bm.verts, vec=(1, 0, 0))
lado = max(bm.faces, key=lambda f: f.calc_center_median().x)
bmesh.ops.inset_region(bm, faces=[lado], thickness=0.3); bmesh.ops.translate(bm, verts=list(lado.verts), vec=(0.6, 0, 0))
centro = [f for f in bm.faces if abs(f.calc_center_median().x) < 0.01]; bmesh.ops.delete(bm, geom=centro, context='FACES_ONLY')
o = obj_de_bm(bm, 'Metade'); md = o.modifiers.new('Espelhar', 'MIRROR'); md.use_clip = True
D['modificadores']['espelhar'] = [estado('antes: só a metade', sem_mods(o)), estado('depois: Espelhar no eixo X', avaliado(o))]

# Subdivisão de superfície: níveis 0 a 3
o = obj_de_bm(bm_cubo(), 'Cubo'); md = o.modifiers.new('Sub', 'SUBSURF')
estados = []
for n in range(4):
    md.levels = n; estados.append(estado(f'Níveis: {n}', avaliado(o)))
D['modificadores']['subdivisao'] = estados

# Solidificar: plano ondulado ganha espessura
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=10, y_segments=10, size=2)
for v in bm.verts: v.co.z = 0.35 * math.sin(v.co.x * 1.6)
o = obj_de_bm(bm, 'Folha'); md = o.modifiers.new('Sol', 'SOLIDIFY'); md.thickness = 0.3
D['modificadores']['solidificar'] = [estado('antes: superfície sem espessura', sem_mods(o)), estado('depois: Espessura 0,3 m', avaliado(o))]

# Chanfro (modificador)
o = obj_de_bm(bm_cubo(), 'CuboB'); md = o.modifiers.new('Ch', 'BEVEL'); md.width = 0.25; md.segments = 1
a = avaliado(o); md.segments = 4; b = avaliado(o)
D['modificadores']['chanfro'] = [estado('antes', sem_mods(o)), estado('Largura 0,25 · Segmentos 1', a), estado('Largura 0,25 · Segmentos 4', b)]

# Matriz: 1 → 5 cópias
o = obj_de_bm(caixa((0, 0, 0), (0.8, 0.8, 0.8)), 'Bloco'); md = o.modifiers.new('Mat', 'ARRAY'); md.relative_offset_displace = (1.3, 0, 0)
estados = []
for n in [1, 3, 5]:
    md.count = n; estados.append(estado(f'Contagem: {n}', avaliado(o)))
D['modificadores']['matriz'] = estados

# Ordem da pilha: Chanfro → Subdivisão × Subdivisão → Chanfro
o = obj_de_bm(bm_cubo(), 'CuboO'); b1 = o.modifiers.new('Chanfro', 'BEVEL'); b1.width = 0.3; b1.segments = 2
s1 = o.modifiers.new('Subdivisão', 'SUBSURF'); s1.levels = 2
a = avaliado(o)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o
o.modifiers.move(1, 0)
b = avaliado(o)
D['modificadores']['ordem'] = [estado('1º Chanfro, 2º Subdivisão: cantos firmes', a), estado('1º Subdivisão, 2º Chanfro: o Chanfro não acha arestas vivas', b)]

json.dump(D, open(os.path.join(SAIDA, 'malhas.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('MALHAS OK')

# ---------------- renders ----------------
def cena_base(motor='BLENDER_EEVEE', amostras=32):
    limpar()
    sc = bpy.context.scene
    sc.render.engine = motor
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 720, 450, 100
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 82
    if motor == 'CYCLES':
        sc.cycles.samples = amostras; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
    else:
        sc.eevee.taa_render_samples = amostras
    w = bpy.data.worlds.new('Mundo'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.035, 0.04, 0.07, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, -1))
    chao = bpy.context.object; mc = bpy.data.materials.new('Chao'); mc.use_nodes = True
    p = next(n for n in mc.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value = (0.55, 0.57, 0.62, 1); p.inputs['Roughness'].default_value = 0.6
    chao.data.materials.append(mc)
    bpy.ops.object.camera_add(location=(0, -8.6, 1.7), rotation=(math.radians(83), 0, 0)); sc.camera = bpy.context.object
    return sc

def material(nome, cor, rug=0.4, met=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*cor, 1); p.inputs['Roughness'].default_value = rug; p.inputs['Metallic'].default_value = met
    return m

def macaco(loc=(0, 0, 0.1), suave=False, sub=0):
    bpy.ops.mesh.primitive_monkey_add(location=loc, rotation=(0, 0, math.radians(-20)))
    o = bpy.context.object
    if sub: o.modifiers.new('s', 'SUBSURF').levels = sub
    if suave: bpy.ops.object.shade_smooth()
    o.data.materials.append(material('Macaco', (0.95, 0.24, 0.32), 0.35))
    return o

def luz_padrao():
    bpy.ops.object.light_add(type='AREA', location=(3, -3, 5)); l = bpy.context.object; l.data.energy = 900; l.data.size = 4
    l.rotation_euler = (math.radians(40), 0, math.radians(45))

def render(nome):
    bpy.context.scene.render.filepath = os.path.join(SAIDA, 'renders', nome)
    bpy.ops.render.render(write_still=True); print('render', nome)

for suave, nome in [(False, 'sombreamento_achatado'), (True, 'sombreamento_suavizado')]:
    cena_base(); macaco(suave=suave); luz_padrao(); render(nome)

# luzes: mesma cena, um tipo de luz por vez
for tipo, energia, nome in [('POINT', 600, 'luz_ponto'), ('SUN', 4, 'luz_sol'), ('SPOT', 1500, 'luz_spot'), ('AREA', 900, 'luz_area')]:
    cena_base(); macaco(suave=True, sub=1)
    bpy.ops.object.light_add(type=tipo, location=(2.5, -2.5, 4)); l = bpy.context.object; l.data.energy = energia
    l.rotation_euler = (math.radians(35), 0, math.radians(45))
    if tipo == 'SPOT': l.data.spot_size = math.radians(40)
    if tipo == 'AREA': l.data.size = 3
    render(nome)

# materiais: Rugosidade 0 → 1 (linha de cima não metálica, de baixo metálica)
cena_base()
bpy.context.scene.camera.location = (0, -12.5, 0.2); bpy.context.scene.camera.rotation_euler = (math.radians(90), 0, 0)
for j, met in enumerate([0.0, 1.0]):
    for i, rug in enumerate([0.0, 0.25, 0.5, 0.75, 1.0]):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.62, location=((i - 2) * 1.45, 0, 0.9 - j * 1.45), segments=48, ring_count=24)
        s = bpy.context.object; bpy.ops.object.shade_smooth(); s.data.materials.append(material(f'm{i}{j}', (0.95, 0.42, 0.18) if met else (0.2, 0.75, 0.82), rug, met))
bpy.data.objects['Plane'].location.z = -2.2
luz_padrao(); bpy.ops.object.light_add(type='AREA', location=(-4, -2, 3)); bpy.context.object.data.energy = 300
render('materiais_rugosidade_metalico')

# motores: EEVEE × Cycles na mesma cena
for motor, nome in [('BLENDER_EEVEE', 'motor_eevee'), ('CYCLES', 'motor_cycles')]:
    cena_base(motor, 32 if motor == 'BLENDER_EEVEE' else 48); macaco(suave=True, sub=2)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.6, location=(2.1, 0.4, -0.4)); bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(material('metal', (0.9, 0.9, 0.95), 0.08, 1.0))
    luz_padrao(); render(nome)
print('RENDERS OK')
