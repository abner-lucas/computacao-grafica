/*
 * viewport.js: o "mini Blender" da página e o visor de malhas (antes → depois).
 * Three.js com Z para cima, como no Blender. Só redesenha quando algo muda
 * (nenhuma animação contínua). Os atalhos funcionam com o foco dentro da vista 3D.
 */
import * as THREE from 'three';

const COR = {
    fundo: 0x393939, grade: 0x444444, gradeForte: 0x4c4c4c, eixoX: 0xff3352, eixoY: 0x8bdc00, eixoZ: 0x2890ff,
    solido: 0xb3b3b3, ativo: 0xffaa40, selecionado: 0xf15800, aresta: 0x111111, vert: 0x101010,
};
// números como o Blender mostra (ponto decimal, mesmo em português): "1 m", "0.5 m", "45°", "1.000"
const fmt = (n, c = 2) => (Math.abs(n) < 0.5 * 10 ** -c ? 0 : Number(n)).toFixed(c); // sem "-0.00"
const curto = (n, c) => String(Number(fmt(n, c)));
const fmtM = (n) => curto(n, 4) + ' m';
const fmtG = (n) => curto(n, 2) + '°';
// nomes que o Blender dá aos objetos novos (com "New Data" desligado, o padrão)
const NOME_NOVO = { Plano: 'Plane', Cubo: 'Cube', 'Círculo': 'Circle', 'Esfera UV': 'Sphere', 'Esfera icosaédrica': 'Icosphere', Cilindro: 'Cylinder', Cone: 'Cone', 'Objeto toroidal': 'Torus' };
const ICONE = { malha: ['bi-o-malha', 'bi-d-malha'], camera: ['bi-o-camera', 'bi-d-camera'], luz: ['bi-o-luz', 'bi-d-luz'] };
const usar = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const visivel = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const GRAU = Math.PI / 180;

/* ---------- câmera de vista no estilo do Blender (órbita em torno de Z) ---------- */
class Vista {
    constructor(canvas) {
        this.canvas = canvas;
        this.alvo = new THREE.Vector3(0, 0, 0);
        this.yaw = -27 * GRAU; this.pitch = 24 * GRAU; this.dist = 17; // mesmo ângulo da vista inicial do Blender
        this.orto = false;
        this.persp = new THREE.PerspectiveCamera(46, 1, 0.05, 500); // lente da vista do Blender (50 mm em sensor de 72 mm)
        this.ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, -200, 500);
        for (const c of [this.persp, this.ortho]) c.up.set(0, 0, 1);
        this.nome = 'User Perspective';
    }
    get cam() { return this.orto ? this.ortho : this.persp; }
    atualizar(w, h) {
        const dir = new THREE.Vector3(Math.cos(this.pitch) * Math.cos(this.yaw), Math.cos(this.pitch) * Math.sin(this.yaw), Math.sin(this.pitch));
        for (const c of [this.persp, this.ortho]) { c.position.copy(this.alvo).addScaledVector(dir, this.dist); c.lookAt(this.alvo); }
        this.persp.aspect = w / h; this.persp.updateProjectionMatrix();
        const meia = this.dist * Math.tan(20 * GRAU);
        this.ortho.left = -meia * w / h; this.ortho.right = meia * w / h; this.ortho.top = meia; this.ortho.bottom = -meia; this.ortho.updateProjectionMatrix();
    }
    eixo(nome) {
        const v = { frente: [-90, 0], tras: [90, 0], direita: [0, 0], esquerda: [180, 0], topo: [-90, 89.9], base: [-90, -89.9] }[nome];
        this.yaw = v[0] * GRAU; this.pitch = v[1] * GRAU; this.orto = true;
        // texto do canto da vista, como no Blender 5.2 em pt_BR (só "Topo" tem tradução)
        this.nome = { frente: 'Front Orthographic', tras: 'Back Orthographic', direita: 'Right Orthographic', esquerda: 'Left Orthographic', topo: 'Ortográfica do Topo', base: 'Bottom Orthographic' }[nome];
    }
}

/* ---------- geometria das primitivas (Z para cima) ---------- */
function primitiva(tipo) {
    let g;
    switch (tipo) {
        case 'Plano': g = new THREE.PlaneGeometry(2, 2); break;
        case 'Círculo': g = new THREE.CircleGeometry(1, 32); break;
        case 'Esfera UV': g = new THREE.SphereGeometry(1, 32, 16); g.rotateX(Math.PI / 2); break;
        case 'Esfera icosaédrica': g = new THREE.IcosahedronGeometry(1, 1); break;
        case 'Cilindro': g = new THREE.CylinderGeometry(1, 1, 2, 32); g.rotateX(Math.PI / 2); break;
        case 'Cone': g = new THREE.ConeGeometry(1, 2, 32); g.rotateX(Math.PI / 2); break;
        case 'Objeto toroidal': g = new THREE.TorusGeometry(1, 0.25, 12, 48); break;
        default: g = new THREE.BoxGeometry(2, 2, 2);
    }
    return g;
}

/* =====================================================================
   MINI BLENDER
   ===================================================================== */
export class MiniBlender {
    constructor(raiz) {
        this.raiz = raiz;
        this.el = (s) => raiz.querySelector(s);
        this.canvas = this.el('.bl-canvas');
        this.areaVista = this.el('.bl-vista');
        this.gizmo = this.el('.blx-gizmo');
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        this.renderer.shadowMap.enabled = true;
        this.renderer.localClippingEnabled = true; // anéis de rotação: só a metade virada para a vista, como no Blender
        this.cena = new THREE.Scene();
        this.vista = new Vista(this.canvas);
        this.objetos = [];
        this.modo = 'objeto';          // 'objeto' | 'edicao'
        this.selModo = 'vertices';     // vértices, arestas, faces
        this.sombreamento = 'solido';
        this.raioX = false;
        this.emularNumpad = false;
        this.emular3 = false;
        this.cursor3D = new THREE.Vector3();
        this.modal = null;             // operação G/R/S em andamento
        this.ultimaOp = null;
        this.historico = [];
        this.mouse = { x: 0, y: 0 };
        this.montarCena();
        this.montarAlcas();
        this.ligarEventos();
        this.redimensionar();
        new ResizeObserver(() => this.redimensionar()).observe(this.areaVista);
    }

    /* ---------- cena inicial: Câmera, Cubo e Luz, como no arquivo novo do Blender ---------- */
    montarCena() {
        this.cena.background = new THREE.Color(COR.fundo);
        const grade = new THREE.GridHelper(40, 40, COR.gradeForte, COR.grade); grade.rotateX(Math.PI / 2); this.cena.add(grade);
        const eixo = (cor, a, b) => { const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: cor })); this.cena.add(l); };
        eixo(COR.eixoX, new THREE.Vector3(-20, 0, 0.001), new THREE.Vector3(20, 0, 0.001));
        eixo(COR.eixoY, new THREE.Vector3(0, -20, 0.001), new THREE.Vector3(0, 20, 0.001));
        this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.6); this.cena.add(this.hemi);
        this.dirLuz = new THREE.DirectionalLight(0xffffff, 1.4); this.dirLuz.position.set(4, -6, 9); this.dirLuz.castShadow = true;
        this.dirLuz.shadow.mapSize.set(1024, 1024); Object.assign(this.dirLuz.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
        this.cena.add(this.dirLuz);
        this.chao = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.35 }));
        this.chao.receiveShadow = true; this.chao.visible = false; this.cena.add(this.chao);
        this.adicionarMalha('Cube', primitiva('Cubo'), new THREE.Vector3(0, 0, 0));
        // câmera e luz desenhadas como no Blender (só contorno)
        const camG = new THREE.BufferGeometry();
        const p = [[0, 0, 0], [-0.6, -0.4, -1], [0, 0, 0], [0.6, -0.4, -1], [0, 0, 0], [0.6, 0.4, -1], [0, 0, 0], [-0.6, 0.4, -1],
            [-0.6, -0.4, -1], [0.6, -0.4, -1], [0.6, -0.4, -1], [0.6, 0.4, -1], [0.6, 0.4, -1], [-0.6, 0.4, -1], [-0.6, 0.4, -1], [-0.6, -0.4, -1],
            [-0.3, 0.5, -1], [0, 0.75, -1], [0, 0.75, -1], [0.3, 0.5, -1]].flat();
        camG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        const cam = new THREE.LineSegments(camG, new THREE.LineBasicMaterial({ color: 0x111111 }));
        cam.position.set(7.36, -6.93, 4.96); cam.lookAt(0, 0, 0); cam.scale.setScalar(1.4);
        this.registrar('Camera', cam, 'camera');
        const luz = new THREE.Group();
        const anel = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...Array(24)].map((_, i) => new THREE.Vector3(Math.cos(i / 24 * 6.283) * 0.25, Math.sin(i / 24 * 6.283) * 0.25, 0))), new THREE.LineBasicMaterial({ color: 0x111111 }));
        anel.lookAt(0, 1, 0); luz.add(anel);
        luz.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -5.9)]), new THREE.LineDashedMaterial({ color: 0x111111, dashSize: 0.2, gapSize: 0.15 })));
        luz.children[1].computeLineDistances();
        luz.position.set(4.08, 1.0, 5.9);
        this.registrar('Light', luz, 'luz');
        this.selecionar([this.objetos[0]]);
        // cursor 3D
        const cg = new THREE.Group();
        const circ = (cor, tracejado) => new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...Array(32)].map((_, i) => new THREE.Vector3(Math.cos(i / 32 * 6.283) * 0.3, Math.sin(i / 32 * 6.283) * 0.3, 0))), new THREE.LineBasicMaterial({ color: cor, depthTest: false }));
        cg.add(circ(0xffffff)); const c2 = circ(0xff2020); c2.scale.setScalar(1.001); cg.add(c2);
        cg.renderOrder = 10; this.cursorObj = cg; this.cena.add(cg);
        // linha de trava de eixo
        this.linhaEixo = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-60, 0, 0), new THREE.Vector3(60, 0, 0)]), new THREE.LineBasicMaterial({ color: COR.eixoX }));
        this.linhaEixo.visible = false; this.cena.add(this.linhaEixo);
    }

    registrar(nome, obj, tipo = 'malha') {
        obj.userData = { nome: this.nomeUnico(nome), tipo };
        this.cena.add(obj); this.objetos.push(obj); return obj;
    }
    nomeUnico(nome) {
        const usados = new Set(this.objetos.map((o) => o.userData.nome));
        if (!usados.has(nome)) return nome;
        for (let i = 1; ; i++) { const n = `${nome}.${String(i).padStart(3, '0')}`; if (!usados.has(n)) return n; }
    }
    adicionarMalha(nome, geo, pos) {
        geo = geo.toNonIndexed ? geo : geo;
        geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({ color: COR.solido, roughness: 0.6, metalness: 0, flatShading: false, side: THREE.DoubleSide });
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        m.position.copy(pos);
        const contorno = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color: COR.ativo, depthTest: true }));
        contorno.visible = false; m.add(contorno); m.userData.contorno = contorno;
        this.registrar(nome, m, 'malha');
        m.userData.contorno = contorno;
        this.aplicarSombreamento();
        return m;
    }

    /* ---------- desenho sob demanda ---------- */
    redimensionar() {
        const r = this.areaVista.getBoundingClientRect();
        if (!r.width) return;
        this.renderer.setSize(r.width, r.height, false);
        this.desenhar();
    }
    desenhar() {
        if (this.pedido) return;
        this.pedido = requestAnimationFrame(() => {
            this.pedido = 0;
            const r = this.canvas.getBoundingClientRect();
            this.vista.atualizar(r.width || 1, r.height || 1);
            this.cursorObj.position.copy(this.cursor3D);
            this.cursorObj.quaternion.copy(this.vista.cam.quaternion);
            const s = this.vista.orto ? this.vista.dist * 0.06 : this.vista.cam.position.distanceTo(this.cursor3D) * 0.06;
            this.cursorObj.scale.setScalar(s);
            this.atualizarAlcas();
            this.renderer.render(this.cena, this.vista.cam);
            this.desenharGizmo();
            this.atualizarPaineis();
        });
    }

    /* ---------- sombreamento: Aramado, Sólidos, Material Preview, Renderizar ---------- */
    aplicarSombreamento() {
        const s = this.sombreamento;
        this.cena.background = new THREE.Color(s === 'renderizar' ? 0x404040 : COR.fundo);
        this.dirLuz.castShadow = s === 'renderizar';
        this.chao.visible = s === 'renderizar';
        this.hemi.intensity = s === 'renderizar' ? 0.5 : 1.6;
        for (const o of this.malhas()) {
            const m = o.material;
            m.wireframe = s === 'aramado';
            m.color.set(s === 'material' || s === 'renderizar' ? (o.userData.cor || 0xd9d9d9) : COR.solido);
            m.roughness = s === 'material' || s === 'renderizar' ? 0.35 : 0.8;
            m.transparent = this.raioX || s === 'aramado';
            m.opacity = s === 'aramado' ? 0.9 : this.raioX ? 0.45 : 1;
            m.depthWrite = !(this.raioX);
            m.color.set(s === 'aramado' ? 0x000000 : m.color.getHex());
            m.needsUpdate = true;
        }
        this.raiz.querySelectorAll('[data-somb]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.somb === s)));
        this.el('[data-acao="raiox"]').setAttribute('aria-pressed', String(this.raioX));
        this.desenhar();
    }
    malhas() { return this.objetos.filter((o) => o.userData.tipo === 'malha'); }

    /* ---------- seleção ---------- */
    selecionar(lista, somar = false) {
        if (!somar) this.sel = [];
        for (const o of lista) {
            if (somar && this.sel.includes(o) && this.ativo === o) this.sel = this.sel.filter((x) => x !== o);
            else if (!this.sel.includes(o)) this.sel.push(o);
        }
        this.ativo = lista.length ? lista[lista.length - 1] : (somar ? this.ativo : null);
        if (this.ativo && !this.sel.includes(this.ativo)) this.ativo = this.sel[this.sel.length - 1] || null;
        for (const o of this.objetos) {
            const c = o.userData.contorno;
            const sel = this.sel.includes(o);
            if (c) { c.visible = sel; c.material.color.set(o === this.ativo ? COR.ativo : COR.selecionado); }
            if (o.userData.tipo !== 'malha') o.traverse((x) => x.material && x.material.color && x.material.color.set(sel ? (o === this.ativo ? COR.ativo : COR.selecionado) : 0x111111));
        }
        this.desenhar();
    }
    raio(ev) {
        const r = this.canvas.getBoundingClientRect();
        const p = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        const rc = new THREE.Raycaster(); rc.params.Line.threshold = 0.25; rc.setFromCamera(p, this.vista.cam); return rc;
    }
    pegar(ev) {
        const rc = this.raio(ev);
        const hits = rc.intersectObjects(this.objetos, true).filter((h) => visivel(h.object) && !(h.object.parent && h.object.parent.userData.contorno === h.object));
        if (!hits.length) return null;
        let o = hits[0].object; while (o && !this.objetos.includes(o)) o = o.parent; return o;
    }

    /* ---------- histórico (Ctrl+Z) ---------- */
    salvarEstado() {
        this.historico.push(this.objetos.map((o) => ({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone(), g: o.geometry && o.geometry.attributes.position.array.slice() })));
        if (this.historico.length > 40) this.historico.shift();
    }
    desfazer() {
        const e = this.historico.pop();
        if (!e) return this.status('Nada para desfazer.');
        for (const o of [...this.objetos]) if (!e.some((x) => x.o === o)) { this.cena.remove(o); this.objetos = this.objetos.filter((x) => x !== o); }
        for (const x of e) {
            if (!this.objetos.includes(x.o)) { this.cena.add(x.o); this.objetos.push(x.o); }
            x.o.position.copy(x.p); x.o.rotation.copy(x.r); x.o.scale.copy(x.s);
            if (x.g) { x.o.geometry.attributes.position.array.set(x.g); x.o.geometry.attributes.position.needsUpdate = true; x.o.geometry.computeVertexNormals(); this.refazerContorno(x.o); }
        }
        this.selecionar(this.sel.filter((o) => this.objetos.includes(o)));
        this.atualizarEdicao();
        this.status('Desfazer (Ctrl+Z).');
    }
    refazerContorno(o) {
        if (!o.userData.contorno) return;
        o.userData.contorno.geometry.dispose();
        o.userData.contorno.geometry = new THREE.EdgesGeometry(o.geometry, 20);
    }

    /* ---------- modo de edição: vértices como pontos e arestas da malha ---------- */
    alternarModo(novo) {
        if (!this.ativo || this.ativo.userData.tipo !== 'malha') { this.status('Selecione uma malha para entrar no Modo de edição.'); novo = 'objeto'; }
        this.modo = novo;
        this.raiz.dataset.modo = novo;
        this.el('.bl-modo').textContent = novo === 'edicao' ? 'Modo de edição' : 'Modo de objeto';
        if (this.edicao) { this.edicao.grupo.parent && this.edicao.grupo.parent.remove(this.edicao.grupo); this.edicao = null; }
        if (novo === 'edicao') {
            const o = this.ativo, pos = o.geometry.attributes.position;
            // agrupa posições iguais (o Three.js duplica vértices nas quinas)
            const mapa = new Map(), unicos = [], de = [];
            for (let i = 0; i < pos.count; i++) {
                const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((n) => n.toFixed(4)).join(',');
                if (!mapa.has(k)) { mapa.set(k, unicos.length); unicos.push(i); }
                de.push(mapa.get(k));
            }
            const grupo = new THREE.Group();
            const pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, depthTest: !this.raioX }));
            const arestas = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 1), new THREE.LineBasicMaterial({ color: 0x111111 }));
            grupo.add(arestas, pts); o.add(grupo);
            this.edicao = { o, unicos, de, sel: new Set(unicos.map((_, i) => i)), grupo, pts, arestas };
            o.userData.contorno.visible = false;
            this.atualizarEdicao();
            this.status('Modo de edição: 1 Vértices · 2 Arestas · 3 Faces · A seleciona tudo · G/R/S agem nos vértices.');
        } else {
            this.selecionar(this.sel);
            this.status('Modo de objeto.');
        }
        this.desenhar();
    }
    atualizarEdicao() {
        const e = this.edicao; if (!e) return;
        const pos = e.o.geometry.attributes.position;
        const p = [], c = [];
        e.unicos.forEach((i, k) => { p.push(pos.getX(i), pos.getY(i), pos.getZ(i)); const s = e.sel.has(k); c.push(s ? 1 : 0.06, s ? 0.55 : 0.06, s ? 0.1 : 0.06); });
        e.pts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        e.pts.geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        e.pts.visible = this.selModo === 'vertices';
        e.arestas.geometry.dispose(); e.arestas.geometry = new THREE.EdgesGeometry(e.o.geometry, 1);
        e.arestas.material.color.set(this.selModo === 'arestas' && e.sel.size ? COR.ativo : 0x111111);
        e.o.material.emissive = new THREE.Color(this.selModo === 'faces' && e.sel.size ? 0x552200 : 0x000000);
        this.raiz.querySelectorAll('[data-selmodo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.selmodo === this.selModo)));
        this.desenhar();
    }
    pegarVertice(ev) {
        const e = this.edicao, r = this.canvas.getBoundingClientRect();
        let melhor = -1, dmin = 18;
        e.unicos.forEach((i, k) => {
            const v = new THREE.Vector3().fromBufferAttribute(e.o.geometry.attributes.position, i).applyMatrix4(e.o.matrixWorld).project(this.vista.cam);
            const x = (v.x + 1) / 2 * r.width, y = (1 - v.y) / 2 * r.height;
            const d = Math.hypot(x - (ev.clientX - r.left), y - (ev.clientY - r.top));
            if (d < dmin) { dmin = d; melhor = k; }
        });
        return melhor;
    }

    /* ---------- G / R / S (operação modal, como no Blender) ---------- */
    centroSelecao() {
        if (this.modo === 'edicao' && this.edicao) {
            const e = this.edicao, c = new THREE.Vector3(); let n = 0;
            for (const k of e.sel) { c.add(new THREE.Vector3().fromBufferAttribute(e.o.geometry.attributes.position, e.unicos[k]).applyMatrix4(e.o.matrixWorld)); n++; }
            return n ? c.divideScalar(n) : null;
        }
        if (!this.sel.length) return null;
        const c = new THREE.Vector3(); this.sel.forEach((o) => c.add(o.position)); return c.divideScalar(this.sel.length);
    }
    iniciarModal(tipo) {
        const centro = this.centroSelecao();
        if (!centro) return this.status('Nada selecionado: clique num objeto antes.');
        if (this.modo === 'edicao' && !this.edicao.sel.size) return this.status('Nenhum vértice selecionado (A seleciona tudo).');
        this.salvarEstado();
        const geo = this.modo === 'edicao' ? this.edicao.o.geometry.attributes.position.array.slice() : null;
        this.modal = { tipo, eixo: null, excluir: false, num: '', centro, inicio: { ...this.mouse }, valor: null,
            orig: this.sel.map((o) => ({ o, p: o.position.clone(), r: o.quaternion.clone(), s: o.scale.clone() })), geo };
        this.areaVista.classList.add('modal');
        this.aplicarModal();
    }
    projetar(v) {
        const r = this.canvas.getBoundingClientRect(), p = v.clone().project(this.vista.cam);
        return { x: (p.x + 1) / 2 * r.width + r.left, y: (1 - p.y) / 2 * r.height + r.top };
    }
    aplicarModal() {
        const m = this.modal; if (!m) return;
        const eixos = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };
        const dx = this.mouse.x - m.inicio.x, dy = this.mouse.y - m.inicio.y;
        const num = m.num !== '' && m.num !== '-' ? parseFloat(m.num.replace(',', '.')) : null;
        let delta, texto;
        if (m.tipo === 'G') {
            // quanto o mouse andou, convertido para metros na profundidade da seleção
            const c = this.vista.cam, r = this.canvas.getBoundingClientRect();
            const escala = this.vista.orto ? (c.top - c.bottom) / r.height : 2 * c.position.distanceTo(m.centro) * Math.tan(c.fov / 2 * GRAU) / r.height;
            const dir = new THREE.Vector3(), cima = new THREE.Vector3(), dirTela = new THREE.Vector3();
            c.getWorldDirection(dir); cima.copy(c.up).applyQuaternion(c.quaternion);
            dirTela.crossVectors(dir, c.up).normalize(); cima.crossVectors(dirTela, dir).normalize();
            let mov = dirTela.multiplyScalar(dx * escala).add(cima.multiplyScalar(-dy * escala));
            if (m.eixo && !m.excluir) {
                const e = eixos[m.eixo];
                const pa = this.projetar(m.centro), pb = this.projetar(m.centro.clone().add(e));
                const tela = new THREE.Vector2(pb.x - pa.x, pb.y - pa.y); const L = tela.length() || 1;
                const t = (dx * tela.x + dy * tela.y) / (L * L);
                mov = e.clone().multiplyScalar(num ?? t);
            } else if (m.eixo && m.excluir) {
                mov[m.eixo.toLowerCase()] = 0;
                if (num !== null) mov = new THREE.Vector3(1, 1, 1).multiplyScalar(num).setComponent('XYZ'.indexOf(m.eixo), 0);
            } else if (num !== null) mov = new THREE.Vector3(num, 0, 0);
            delta = mov;
            texto = `Mover · ${m.eixo ? (m.excluir ? 'fora do eixo ' : 'eixo ') + m.eixo + ' global' : 'livre'} · X ${fmtM(mov.x)}  Y ${fmtM(mov.y)}  Z ${fmtM(mov.z)}`;
        } else if (m.tipo === 'R') {
            const c = this.projetar(m.centro);
            const a0 = Math.atan2(m.inicio.y - c.y, m.inicio.x - c.x), a1 = Math.atan2(this.mouse.y - c.y, this.mouse.x - c.x);
            let ang = num !== null ? num * GRAU : -(a1 - a0);
            const eixo = m.eixo ? eixos[m.eixo] : (() => { const d = new THREE.Vector3(); this.vista.cam.getWorldDirection(d); return d.negate(); })();
            delta = { ang, eixo };
            texto = `Rotacionar · ${m.eixo ? 'eixo ' + m.eixo : 'em torno da vista'} · ${fmt(ang / GRAU, 1)}°`;
        } else {
            const c = this.projetar(m.centro);
            const d0 = Math.hypot(m.inicio.x - c.x, m.inicio.y - c.y) || 1, d1 = Math.hypot(this.mouse.x - c.x, this.mouse.y - c.y);
            const f = num ?? d1 / d0;
            const v = m.eixo ? (m.excluir ? new THREE.Vector3(f, f, f).setComponent('XYZ'.indexOf(m.eixo), 1) : new THREE.Vector3(1, 1, 1).setComponent('XYZ'.indexOf(m.eixo), f)) : new THREE.Vector3(f, f, f);
            delta = v;
            texto = `Redimensionar · ${m.eixo ? (m.excluir ? 'fora do eixo ' : 'eixo ') + m.eixo : 'uniforme'} · ${fmt(v.x, 3)} × ${fmt(v.y, 3)} × ${fmt(v.z, 3)}`;
        }
        m.valor = delta;
        this.aplicarDelta(m, delta);
        // linha colorida da trava de eixo
        this.linhaEixo.visible = !!m.eixo && !m.excluir;
        if (m.eixo) {
            const e = eixos[m.eixo];
            this.linhaEixo.position.copy(m.centro); this.linhaEixo.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), e);
            this.linhaEixo.material.color.set({ X: COR.eixoX, Y: COR.eixoY, Z: COR.eixoZ }[m.eixo]);
        }
        this.status(`${texto}${m.num ? '  [' + m.num + ']' : ''} — clique ou Enter confirma · Esc ou botão direito cancela`);
        this.desenhar();
    }
    aplicarDelta(m, delta) {
        if (this.modo === 'edicao') {
            const e = this.edicao, pos = e.o.geometry.attributes.position, inv = new THREE.Matrix4().copy(e.o.matrixWorld).invert();
            pos.array.set(m.geo);
            const sel = new Set([...e.sel].map((k) => k));
            for (let i = 0; i < pos.count; i++) {
                if (!sel.has(e.de[i])) continue;
                const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(e.o.matrixWorld);
                if (m.tipo === 'G') v.add(delta);
                else if (m.tipo === 'R') v.sub(m.centro).applyAxisAngle(delta.eixo, delta.ang).add(m.centro);
                else v.sub(m.centro).multiply(delta).add(m.centro);
                v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z);
            }
            pos.needsUpdate = true; e.o.geometry.computeVertexNormals(); e.o.geometry.computeBoundingSphere();
            this.atualizarEdicao(); return;
        }
        for (const x of m.orig) {
            x.o.position.copy(x.p); x.o.quaternion.copy(x.r); x.o.scale.copy(x.s);
            if (m.tipo === 'G') x.o.position.add(delta);
            else if (m.tipo === 'R') {
                const q = new THREE.Quaternion().setFromAxisAngle(delta.eixo, delta.ang);
                x.o.quaternion.premultiply(q);
                if (m.orig.length > 1) x.o.position.sub(m.centro).applyQuaternion(q).add(m.centro);
            } else {
                x.o.scale.multiply(delta);
                if (m.orig.length > 1) x.o.position.sub(m.centro).multiply(delta).add(m.centro);
            }
        }
    }
    confirmarModal() {
        const m = this.modal; if (!m) return;
        this.modal = null; this.linhaEixo.visible = false; this.areaVista.classList.remove('modal');
        if (this.modo === 'edicao') this.refazerContorno(this.edicao.o);
        this.ultimaOp = { tipo: m.tipo, valor: m.valor, m };
        this.mostrarF9(false);
        this.status({ G: 'Mover', R: 'Rotacionar', S: 'Redimensionar' }[m.tipo] + ' confirmado. F9 reabre o painel para ajustar os valores.');
        this.desenhar();
    }
    cancelarModal() {
        const m = this.modal; if (!m) return;
        if (this.modo === 'edicao') { this.edicao.o.geometry.attributes.position.array.set(m.geo); this.edicao.o.geometry.attributes.position.needsUpdate = true; this.edicao.o.geometry.computeVertexNormals(); this.atualizarEdicao(); }
        else for (const x of m.orig) { x.o.position.copy(x.p); x.o.quaternion.copy(x.r); x.o.scale.copy(x.s); }
        this.historico.pop();
        this.modal = null; this.linhaEixo.visible = false; this.areaVista.classList.remove('modal');
        this.status('Cancelado: tudo voltou como estava.');
        this.desenhar();
    }

    /* ---------- F9: Ajustar Última Operação ---------- */
    mostrarF9(abrir = true) {
        const p = this.el('.bl-f9'), u = this.ultimaOp;
        if (!u) { p.hidden = true; return; }
        const nome = { G: 'Mover', R: 'Rotacionar', S: 'Redimensionar' }[u.tipo];
        let campos;
        if (u.tipo === 'G') campos = ['X', 'Y', 'Z'].map((k, i) => [k, u.valor.getComponent(i), ' m']);
        else if (u.tipo === 'S') campos = ['X', 'Y', 'Z'].map((k, i) => [k, u.valor.getComponent(i), '']);
        else campos = [['Ângulo', u.valor.ang / GRAU, '°']];
        p.innerHTML = `<b>${nome}</b>` + campos.map(([k, v, un], i) => `<label>${k}<input type="number" step="${u.tipo === 'R' ? 5 : 0.1}" value="${Number(v).toFixed(u.tipo === 'S' ? 3 : 2)}" data-i="${i}"><span>${un}</span></label>`).join('');
        p.hidden = !abrir && p.hidden;
        if (abrir) p.hidden = false;
        p.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => {
            const i = +inp.dataset.i, v = parseFloat(inp.value) || 0;
            if (u.tipo === 'R') u.valor = { ...u.valor, ang: v * GRAU }; else u.valor.setComponent(i, v);
            this.aplicarDelta(u.m, u.valor); this.desenhar();
        }));
    }

    /* ---------- menus: Shift+A, Ctrl+A, X e os do cabeçalho (Visualizar, Selecionar, Adicionar, Objeto) ---------- */
    definicaoMenu(tipo) {
        const v = (nome) => () => { this.vista.eixo(nome); this.status(`Vista: ${this.vista.nome}.`); this.desenhar(); };
        return {
            adicionar: ['Adicionar › Malha', ['Plano', 'Cubo', 'Círculo', 'Esfera UV', 'Esfera icosaédrica', 'Cilindro', 'Cone', 'Objeto toroidal'].map((t) => [t, '', () => this.adicionar(t)])],
            aplicar: ['Aplicar', ['Localização', 'Rotação', 'Escala', 'Todas as transformações'].map((t) => [t, '', () => this.aplicar(t)])],
            apagar: ['Apagar', [['Apagar', '', () => this.apagar()]]],
            visualizar: ['Visualizar', [
                ['Barra de Ferramentas', 'T', () => this.alternarPainel('t')], ['Barra Lateral', 'N', () => this.alternarPainel('n')], '-',
                ['Câmera', 'Num 0', () => this.vistaCamera()], ['Frente', 'Num 1', v('frente')], ['Direita', 'Num 3', v('direita')], ['Topo', 'Num 7', v('topo')],
                ['Perspectiva/Ortográfico', 'Num 5', () => this.alternarOrto()], '-',
                ['Quadro Selecionado', 'Num .', () => this.enquadrar(false)], ['Enquadrar Tudo', 'Home', () => this.enquadrar(true)]]],
            selecionar: ['Selecionar', [['Todos', 'A', () => this.selecionarTudo(true)], ['Nenhum', 'Alt A', () => this.selecionarTudo(false)], ['Inverter', 'Ctrl I', () => this.inverterSelecao()]]],
            objeto: ['Objeto', [['Aplicar', 'Ctrl A', () => setTimeout(() => this.abrirMenu('aplicar', this.el('[data-menu="objeto"]')))], '-',
                ['Ocultar selecionados', 'H', () => this.ocultar(true)], ['Mostrar ocultos', 'Alt H', () => this.ocultar(false)], '-',
                ['Apagar', 'X', () => (this.sel.length ? this.apagar() : this.status('Nada selecionado.'))]]],
        }[tipo];
    }
    abrirMenu(tipo, botao) {
        const menu = this.el('.bl-menu');
        const [titulo, itens] = this.definicaoMenu(tipo);
        this.acoesMenu = itens.filter((x) => x !== '-').map((x) => x[2]);
        let k = 0;
        menu.innerHTML = `<p>${titulo}</p>` + itens.map((x) => (x === '-' ? '<hr>' : `<button type="button" data-mi="${k++}"><span>${x[0]}</span><small>${x[1]}</small></button>`)).join('');
        const r = this.areaVista.getBoundingClientRect();
        menu.hidden = false; menu.dataset.tipo = tipo;
        const h = menu.offsetHeight, w = menu.offsetWidth;
        let x = this.mouse.x - r.left, y = this.mouse.y - r.top;
        if (botao) { x = botao.getBoundingClientRect().left - r.left; y = 2; }
        menu.style.left = Math.max(4, Math.min(r.width - w - 4, x)) + 'px';
        menu.style.top = Math.max(4, Math.min(r.height - h - 4, y)) + 'px';
        menu.querySelector('button').focus({ preventScroll: true });
    }
    fecharMenu(foco = true) { this.el('.bl-menu').hidden = true; if (foco) this.areaVista.focus({ preventScroll: true }); }
    adicionar(item) {
        this.salvarEstado();
        const o = this.adicionarMalha(NOME_NOVO[item] || item, primitiva(item), this.cursor3D.clone());
        o.userData.cor = [0xff3d5e, 0x3ee6f0, 0xffd166, 0x9b8cff, 0x5fd06b][this.objetos.length % 5];
        this.aplicarSombreamento();
        if (this.modo === 'edicao') this.alternarModo('objeto');
        this.selecionar([o]);
        this.status(`Adicionado: ${o.userData.nome}, no Cursor 3D. Ele entra na coleção Collection e aparece no Esquematizador (canto superior direito).`);
    }
    aplicar(item) {
        this.salvarEstado();
        for (const o of this.sel.filter((x) => x.userData.tipo === 'malha')) {
            const g = o.geometry, mat = new THREE.Matrix4();
            if (item === 'Escala' || item === 'Todas as transformações') { mat.makeScale(o.scale.x, o.scale.y, o.scale.z); g.applyMatrix4(mat); o.scale.set(1, 1, 1); }
            if (item === 'Rotação' || item === 'Todas as transformações') { mat.makeRotationFromQuaternion(o.quaternion); g.applyMatrix4(mat); o.quaternion.identity(); }
            if (item === 'Localização' || item === 'Todas as transformações') { mat.makeTranslation(o.position.x, o.position.y, o.position.z); g.applyMatrix4(mat); o.position.set(0, 0, 0); }
            g.computeVertexNormals(); g.computeBoundingSphere(); this.refazerContorno(o);
        }
        this.status(`Aplicar › ${item}: os valores foram gravados na malha. ${item === 'Escala' ? 'Escala voltou a 1.000, mas as Dimensions (Barra Lateral, N) continuam iguais.' : 'Os valores voltaram ao padrão nas Propriedades.'}`);
        this.desenhar();
    }
    apagar() {
        this.salvarEstado();
        if (this.modo === 'edicao') this.alternarModo('objeto');
        for (const o of this.sel) { this.cena.remove(o); this.objetos = this.objetos.filter((x) => x !== o); }
        this.selecionar([]);
        this.status('Apagado. Ctrl+Z desfaz.');
    }
    selecionarTudo(sim) {
        if (this.edicao) { if (sim) this.edicao.unicos.forEach((_, i) => this.edicao.sel.add(i)); else this.edicao.sel.clear(); this.atualizarEdicao(); return; }
        this.selecionar(sim ? this.objetos.filter((o) => o.visible) : []);
    }
    inverterSelecao() {
        if (this.edicao) { const e = this.edicao; e.unicos.forEach((_, i) => (e.sel.has(i) ? e.sel.delete(i) : e.sel.add(i))); this.atualizarEdicao(); return; }
        this.selecionar(this.objetos.filter((o) => o.visible && !this.sel.includes(o)));
    }
    ocultar(sim) {
        if (this.modo === 'edicao') return this.status('No mini Blender, Ocultar funciona só no Modo de objeto.');
        if (sim) {
            if (!this.sel.length) return this.status('Nada selecionado para ocultar.');
            this.sel.forEach((o) => { o.visible = false; }); this.selecionar([]);
            this.status('Ocultado (H). O olho dele no Esquematizador ficou fechado; Alt+H mostra de novo.');
        } else {
            const ocultos = this.objetos.filter((o) => !o.visible); ocultos.forEach((o) => { o.visible = true; }); this.selecionar(ocultos);
            this.status(ocultos.length ? 'Alt+H: os ocultos voltaram, já selecionados.' : 'Nada estava oculto.');
        }
    }
    alternarPainel(qual) {
        if (qual === 'n') { this.raiz.classList.toggle('com-n'); this.status(this.raiz.classList.contains('com-n') ? 'Barra Lateral (N) aberta na aba Item: Localização, Rotação, Escala e Dimensions (em inglês no Blender 5.2).' : 'Barra Lateral fechada. N, ou a setinha ‹ na borda direita da vista, abre de novo.'); }
        else { this.raiz.classList.toggle('sem-t'); this.status(this.raiz.classList.contains('sem-t') ? 'Barra de Ferramentas oculta (T mostra de novo).' : 'Barra de Ferramentas visível.'); }
        this.redimensionar();
    }
    alternarOrto() {
        this.vista.orto = !this.vista.orto;
        this.vista.nome = this.vista.orto ? 'User Orthographic' : 'User Perspective';
        this.status(`Vista: ${this.vista.nome} (Num 5).`); this.desenhar();
    }
    vistaCamera() {
        const c = this.objetos.find((o) => o.userData.tipo === 'camera');
        if (!c) return this.status('Não há câmera na cena.');
        const d = c.position.clone();
        this.vista.alvo.set(0, 0, 0); this.vista.dist = d.length(); this.vista.yaw = Math.atan2(d.y, d.x); this.vista.pitch = Math.asin(d.z / d.length());
        this.vista.orto = false; this.vista.nome = 'Camera Perspective';
        this.status('Vista da câmera (Num 0): é o enquadramento que sai no render.'); this.desenhar();
    }

    /* ---------- apetrecho de navegação: as bolinhas X, Y, Z no canto da vista ---------- */
    desenharGizmo() {
        const cv = this.gizmo; if (!cv) return;
        const w = cv.clientWidth; if (!w) return;
        const dpr = Math.min(2, devicePixelRatio);
        if (cv.width !== Math.round(w * dpr)) { cv.width = cv.height = Math.round(w * dpr); }
        const ctx = cv.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, w);
        const inv = this.vista.cam.quaternion.clone().invert();
        const R = w / 2, raio = w * 0.36, br = w * 0.095;
        const itens = [];
        for (const [nome, cor, x, y, z] of [['X', '#ff3352', 1, 0, 0], ['Y', '#8bdc00', 0, 1, 0], ['Z', '#2890ff', 0, 0, 1]]) {
            for (const s of [1, -1]) {
                const v = new THREE.Vector3(x * s, y * s, z * s).applyQuaternion(inv); // espaço da câmera: z positivo = mais perto
                itens.push({ nome, s, cor, x: R + v.x * raio, y: R - v.y * raio, z: v.z });
            }
        }
        itens.sort((a, b) => a.z - b.z);
        ctx.font = `700 ${Math.round(br * 1.25)}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const it of itens) {
            if (it.s > 0) { ctx.strokeStyle = it.cor; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(R, R); ctx.lineTo(it.x, it.y); ctx.stroke(); }
            ctx.beginPath(); ctx.arc(it.x, it.y, br, 0, Math.PI * 2);
            if (it.s > 0) { ctx.fillStyle = it.cor; ctx.fill(); ctx.fillStyle = '#111'; ctx.fillText(it.nome, it.x, it.y + 0.5); }
            else { ctx.globalAlpha = 0.35; ctx.fillStyle = it.cor; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = it.cor; ctx.lineWidth = 1.2; ctx.stroke(); }
        }
        this.gizmoItens = itens.map((it) => ({ ...it, br }));
    }
    clicarGizmo(ev) {
        const r = this.gizmo.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
        const alvo = (this.gizmoItens || []).filter((it) => Math.hypot(it.x - x, it.y - y) <= it.br + 3).sort((a, b) => b.z - a.z)[0];
        if (!alvo) return;
        const vista = { X1: 'direita', 'X-1': 'esquerda', Y1: 'tras', 'Y-1': 'frente', Z1: 'topo', 'Z-1': 'base' }[alvo.nome + alvo.s];
        this.vista.eixo(vista);
        this.status(`Vista: ${this.vista.nome}. Você clicou na bolinha ${alvo.s > 0 ? alvo.nome : 'sem letra do lado −' + alvo.nome}: a vista passa a olhar daquele lado.`);
        this.desenhar();
    }

    /* ---------- ferramentas ativas (Barra de Ferramentas) e suas alças sobre o objeto ---------- */
    montarAlcas() {
        const g = new THREE.Group();
        this.planoFrente = new THREE.Plane();
        const mat = (cor) => new THREE.MeshBasicMaterial({ color: cor, depthTest: false, depthWrite: false, transparent: true });
        const invisivel = new THREE.MeshBasicMaterial({ visible: false });
        const cores = { X: COR.eixoX, Y: COR.eixoY, Z: COR.eixoZ };
        const partes = [];
        const add = (m, ferr, eixo, extra = {}) => { m.userData = { ferr, eixo, cor: m.material.visible ? m.material.color.getHex() : null, ...extra }; m.renderOrder = 30; g.add(m); partes.push(m); };
        for (const e of 'XYZ') {
            const giro = { X: [0, 0, -Math.PI / 2], Y: [0, 0, 0], Z: [Math.PI / 2, 0, 0] }[e]; // cilindro nasce em pé (Y)
            const linha = (c) => new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, c, 6).translate(0, c / 2 + 0.2, 0), mat(cores[e]));
            const pega = () => new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 6).translate(0, 0.7, 0), invisivel);
            // Mover: seta com ponta de cone
            const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 14).translate(0, 1.08, 0), mat(cores[e]));
            for (const m of [linha(0.78), ponta, pega()]) { m.rotation.set(...giro); add(m, 'G', e); }
            // Redimensionar: haste com cubinho na ponta
            const cubo = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10).translate(0, 1.0, 0), mat(cores[e]));
            for (const m of [linha(0.72), cubo, pega()]) { m.rotation.set(...giro); add(m, 'S', e); }
            // Rotacionar: anel em volta do eixo
            const roda = { X: [0, Math.PI / 2, 0], Y: [Math.PI / 2, 0, 0], Z: [0, 0, 0] }[e];
            const anel = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.016, 6, 96), mat(cores[e]));
            anel.material.clippingPlanes = [this.planoFrente];
            for (const m of [anel, new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 6, 48), invisivel)]) { m.rotation.set(...roda); add(m, 'R', e); }
            // quadradinho de plano (Mover e Redimensionar): move ou escala nos outros dois eixos, sem mexer neste
            const pos = { X: [0, 0.38, 0.38], Y: [0.38, 0, 0.38], Z: [0.38, 0.38, 0] }[e];
            const vira = { X: [0, Math.PI / 2, 0], Y: [Math.PI / 2, 0, 0], Z: [0, 0, 0] }[e];
            for (const ferr of ['G', 'S']) {
                const q = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), mat(cores[e])); q.material.opacity = 0.75; q.material.side = THREE.DoubleSide;
                q.position.set(...pos); q.rotation.set(...vira); add(q, ferr, e, { plano: true });
            }
        }
        // círculos brancos voltados para a vista: Mover livre (no centro), girar em volta da vista e escalar por igual (por fora)
        for (const [raio, ferr] of [[0.17, 'G'], [1.08, 'R'], [1.2, 'S'], [0.17, 'S']]) {
            add(new THREE.Mesh(new THREE.TorusGeometry(raio, 0.012, 4, 64), mat(0xffffff)), ferr, null, { tela: true });
            add(new THREE.Mesh(new THREE.TorusGeometry(raio, 0.08, 4, 40), invisivel), ferr, null, { tela: true });
        }
        g.visible = false; this.cena.add(g);
        this.alcas = { grupo: g, partes };
        this.ferramenta = 'sel';
    }
    atualizarAlcas() {
        const { grupo, partes } = this.alcas, f = this.ferramenta, m = this.modal;
        const centro = f === 'sel' ? null : this.centroSelecao();
        const temSel = this.modo === 'edicao' ? this.edicao && this.edicao.sel.size : this.sel.length;
        grupo.visible = !!(centro && temSel && (!m || m.alca));
        if (!grupo.visible) return;
        grupo.position.copy(centro);
        const cam = this.vista.cam;
        grupo.scale.setScalar(this.vista.orto ? (cam.top - cam.bottom) * 0.15 : cam.position.distanceTo(centro) * 0.11);
        const paraCam = this.vista.orto ? new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion) : cam.position.clone().sub(centro).normalize();
        this.planoFrente.setFromNormalAndCoplanarPoint(paraCam, centro.clone().addScaledVector(paraCam, -0.02 * grupo.scale.x));
        for (const p of partes) {
            const u = p.userData;
            let ver = f === 'T' ? (u.ferr === 'G' || (u.ferr === 'R' && !u.tela)) : u.ferr === f;
            if (f === 'T' && u.plano) ver = false;
            if (m && m.alca) ver = ver && u.ferr === m.tipo && u.eixo === m.eixo && !!u.plano === !!m.excluir; // arrastando: só a alça em uso
            p.visible = ver;
            if (u.tela) p.quaternion.copy(cam.quaternion);
            if (u.cor !== null) p.material.color.set(this.alcaSobre && this.alcaSobre.userData.ferr === u.ferr && this.alcaSobre.userData.eixo === u.eixo ? new THREE.Color(u.cor).lerp(new THREE.Color(0xffffff), 0.5) : u.cor);
        }
    }
    pegarAlca(ev) {
        if (!this.alcas.grupo.visible) return null;
        const hits = this.raio(ev).intersectObjects(this.alcas.partes.filter((p) => p.visible), false);
        return hits.length ? hits[0].object : null;
    }
    definirFerramenta(f) {
        this.ferramenta = f;
        this.raiz.querySelectorAll('.blx-ferr [data-ferr]').forEach((b) => {
            const ativo = b.dataset.ferr === f, img = b.querySelector('img[data-ico]');
            b.classList.toggle('ativo', ativo);
            if (img) img.src = `renders/ui/f-${img.dataset.ico}${ativo ? '-ativa' : ''}.png`; // ícone real, azul quando ativo
        });
        const msg = {
            sel: 'Caixa de Seleção (ferramenta padrão): clique seleciona; Shift+clique soma à seleção.',
            G: 'Ferramenta Mover: arraste uma seta colorida para mover só naquele eixo, um quadradinho colorido para mover no plano (sem sair dele) ou o círculo branco do centro para mover livre. O atalho G faz o mesmo sem trocar de ferramenta.',
            R: 'Ferramenta Rotacionar: arraste um anel colorido para girar em volta daquele eixo, ou o anel branco de fora para girar em volta da vista. Atalho: R.',
            S: 'Ferramenta Redimensionar: arraste a bolinha de um eixo para esticar só nele, um quadradinho para escalar nos outros dois eixos, ou o anel branco de fora para escalar por igual. Atalho: S.',
            T: 'Ferramenta Transformações: setas para mover e anéis para girar, juntos.',
        }[f];
        this.status(msg + (f !== 'sel' && !this.sel.length ? ' Selecione um objeto para ver as alças.' : ''));
        this.desenhar();
    }

    /* ---------- vista: teclado numérico e enquadrar ---------- */
    enquadrar(todos) {
        const lista = (todos ? this.objetos : this.sel).filter((o) => o.visible);
        if (!lista.length) return;
        const caixa = new THREE.Box3(); lista.forEach((o) => caixa.expandByObject(o));
        caixa.getCenter(this.vista.alvo);
        this.vista.dist = Math.max(4, caixa.getSize(new THREE.Vector3()).length() * 1.6);
        this.status(todos ? 'Enquadrar Tudo (Home): todos os objetos na tela.' : 'Quadro Selecionado (Num .): a vista centraliza na seleção.');
        this.desenhar();
    }

    /* ---------- painéis: Barra Lateral (N), Esquematizador, cabeçalho da vista ---------- */
    camposTransf(o, comDim) {
        const rot = new THREE.Euler().setFromQuaternion(o.quaternion, 'XYZ');
        let dim = null;
        if (o.geometry) { o.geometry.computeBoundingBox(); dim = o.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(o.scale); }
        const vals = {
            loc: [0, 1, 2].map((i) => fmtM(o.position.getComponent(i))),
            rot: [rot.x, rot.y, rot.z].map((x) => fmtG(x / GRAU)),
            esc: [0, 1, 2].map((i) => fmt(o.scale.getComponent(i), 3)),
            dim: dim ? [dim.x, dim.y, dim.z].map(fmtM) : ['0 m', '0 m', '0 m'],
        };
        const campo = (c, rotulo, i, extra = '') => `<input class="blx-campo" data-campo="${c}" data-i="${i}" value="${vals[c][i]}" aria-label="${rotulo} ${'XYZ'[i]}" inputmode="decimal" spellcheck="false"${extra}>`;
        if (comDim) {
            // Barra Lateral: "Localização:" em cima e as linhas X, Y, Z embaixo (Dimensions continua em inglês no 5.2)
            const grupo = (c, rotulo, extra = '') => `<span class="blx-n-grupo">${rotulo}:</span>` + [0, 1, 2].map((i) => `<span class="blx-n-eixo">${'XYZ'[i]}</span>${campo(c, rotulo, i, extra)}`).join('');
            return `<div class="blx-campos blx-campos-n">${grupo('loc', 'Localização')}${grupo('rot', 'Rotação')}<span class="blx-lista blx-n-cheio">Euler XYZ <i>▾</i></span>${grupo('esc', 'Escala')}${grupo('dim', 'Dimensions', dim ? '' : ' readonly')}</div>`;
        }
        // Propriedades: "Localização X" na primeira linha, depois só Y e Z
        const bloco = (c, rotulo) => [0, 1, 2].map((i) => `<span class="${i === 0 ? 'grupo-ini' : ''}">${i === 0 ? rotulo + ' X' : 'XYZ'[i]}</span>${campo(c, rotulo, i).replace('class="blx-campo"', `class="blx-campo${i === 0 ? ' grupo-ini' : ''}"`)}`).join('');
        return `<div class="blx-campos">${bloco('loc', 'Localização')}${bloco('rot', 'Rotação')}<span class="grupo-ini">Modo</span><span class="blx-lista grupo-ini">Euler XYZ <i>▾</i></span>${bloco('esc', 'Escala')}</div>`;
    }
    atualizarPaineis() {
        const o = this.ativo;
        // não redesenha o painel em que a pessoa está digitando
        const livre = (el) => !el.contains(document.activeElement);
        const props = this.el('.blx-props-cont'), n = this.el('.bl-n');
        if (props && livre(props)) {
            props.innerHTML = o ? `<div class="blx-titulo-obj">${usar(ICONE[o.userData.tipo][0])}<input class="blx-campo" value="${o.userData.nome}" readonly aria-label="Nome do objeto">${usar('bi-alfinete')}</div>
                <div class="blx-painel"><p>Transformações</p>${this.camposTransf(o, false)}</div>` +
                ['Transformações delta', 'Relações', 'Collections', 'Instancing', 'Caminhos de movimento', 'Visibilidade', 'Viewport Display'].map((t) => `<div class="blx-painel fechado"><p>${t}</p></div>`).join('')
                : '<p class="blx-nada">Nenhum objeto ativo. Clique num objeto na vista ou no Esquematizador.</p>';
        }
        if (n && livre(n)) {
            n.innerHTML = `<div class="blx-painel"><p>Transformações</p>${o ? this.camposTransf(o, true) : '<div class="blx-nada">Nada selecionado.</div>'}</div>`;
        }
        const ordem = [...this.objetos].sort((a, b) => a.userData.nome.localeCompare(b.userData.nome));
        this.el('.blx-arvore').innerHTML =
            `<li><span class="seta">⌄</span><span class="nome">${usar('bi-colecao')}Coleção da Cena</span></li>` +
            `<li style="padding-left:12px"><span class="seta">⌄</span>${usar('bi-marcado')}<span class="nome">${usar('bi-colecao')}Collection</span><span class="olho">${usar('bi-olho')}</span>${usar('bi-render', 'render')}</li>` +
            ordem.map((x) => {
                const i = this.objetos.indexOf(x), ic = ICONE[x.userData.tipo];
                return `<li class="${this.sel.includes(x) ? 'sel' : ''} ${x === this.ativo ? 'ativo' : ''}" style="padding-left:34px"><span class="seta">›</span>` +
                    `<button type="button" class="nome" data-i="${i}">${usar(ic[0])}${x.userData.nome}${usar(ic[1], 'dado')}</button>` +
                    `<button type="button" class="olho ${x.visible ? '' : 'oculto'}" data-olho="${i}" title="Ocultar ou mostrar na janela de exibição (H / Alt+H)">${usar(x.visible ? 'bi-olho' : 'bi-olho-f')}<span class="sr">${x.visible ? 'Ocultar' : 'Mostrar'} ${x.userData.nome}</span></button>${usar('bi-render', 'render')}</li>`;
            }).join('');
        this.el('.bl-info').textContent = `${this.vista.nome}\n(1) Collection | ${this.ativo ? this.ativo.userData.nome : ''}`;
    }
    editarCampo(inp) {
        const o = this.ativo; if (!o) return;
        const v = parseFloat(inp.value.replace(',', '.').replace(/[^0-9.eE+-]/g, ''));
        if (!Number.isFinite(v)) return this.status('Valor inválido: digite só o número (ex.: 1.5).');
        this.salvarEstado();
        const i = +inp.dataset.i, campo = inp.dataset.campo;
        if (campo === 'loc') o.position.setComponent(i, v);
        else if (campo === 'esc') o.scale.setComponent(i, v);
        else if (campo === 'rot') { const e = new THREE.Euler().setFromQuaternion(o.quaternion, 'XYZ'); e[['x', 'y', 'z'][i]] = v * GRAU; o.quaternion.setFromEuler(e); }
        else if (campo === 'dim' && o.geometry) { o.geometry.computeBoundingBox(); const base = o.geometry.boundingBox.getSize(new THREE.Vector3()).getComponent(i); if (base > 1e-6) o.scale.setComponent(i, v / base); }
        if (this.edicao) this.atualizarEdicao();
        this.status(`${inp.getAttribute('aria-label')} = ${v}. Digitar o valor exato é o jeito mais preciso de posicionar.`);
    }
    status(t) { const s = this.el('.bl-status'); if (s) s.textContent = t; }

    /* ---------- eventos ---------- */
    ligarEventos() {
        const vista = this.areaVista;
        let arrasto = null;
        vista.addEventListener('contextmenu', (e) => e.preventDefault());
        vista.addEventListener('pointermove', (e) => {
            this.mouse = { x: e.clientX, y: e.clientY };
            if (this.modal) return this.aplicarModal();
            if (!arrasto) {
                if (this.ferramenta !== 'sel' && e.target === this.canvas) { const a = this.pegarAlca(e); if (a !== this.alcaSobre) { this.alcaSobre = a; this.canvas.style.cursor = a ? 'pointer' : ''; this.desenhar(); } }
                return;
            }
            const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y; arrasto.x = e.clientX; arrasto.y = e.clientY;
            arrasto.moveu = (arrasto.moveu || 0) + Math.abs(dx) + Math.abs(dy);
            if (arrasto.tipo === 'orbita') {
                this.vista.yaw -= dx * 0.008; this.vista.pitch = Math.max(-1.55, Math.min(1.55, this.vista.pitch + dy * 0.008));
                if (!/^User/.test(this.vista.nome)) { this.vista.orto = false; this.vista.nome = 'User Perspective'; } // sair de uma vista de eixo volta à perspectiva
            } else if (arrasto.tipo === 'pan') {
                const c = this.vista.cam, k = this.vista.dist * 0.0016;
                const dir = new THREE.Vector3(); c.getWorldDirection(dir);
                const dirX = new THREE.Vector3().crossVectors(dir, c.up).normalize(), dirY = new THREE.Vector3().crossVectors(dirX, dir).normalize();
                this.vista.alvo.addScaledVector(dirX, -dx * k).addScaledVector(dirY, dy * k);
            } else if (arrasto.tipo === 'zoom') this.vista.dist = Math.max(1.5, this.vista.dist * (1 + dy * 0.01));
            this.desenhar();
        });
        vista.addEventListener('pointerdown', (e) => {
            vista.focus({ preventScroll: true });
            this.mouse = { x: e.clientX, y: e.clientY };
            if (e.target === this.gizmo) { arrasto = { tipo: 'orbita', gizmo: true, x: e.clientX, y: e.clientY }; vista.setPointerCapture(e.pointerId); return; }
            if (e.target.closest('.blx-n, .bl-menu, .bl-f9, .blx-ferr, .blx-navbtn, .blx-abre-n')) { if (!e.target.closest('[data-nav]')) return; }
            const botaoNav = e.target.closest('[data-nav]');
            if (botaoNav) { arrasto = { tipo: botaoNav.dataset.nav, x: e.clientX, y: e.clientY }; vista.setPointerCapture(e.pointerId); return; }
            if (this.modal) { e.preventDefault(); return e.button === 2 ? this.cancelarModal() : this.confirmarModal(); }
            // ferramenta ativa: arrastar uma alça (seta, anel ou cubinho)
            if (e.button === 0 && this.ferramenta !== 'sel' && e.target === this.canvas) {
                const a = this.pegarAlca(e);
                if (a) {
                    e.preventDefault();
                    this.iniciarModal(a.userData.ferr);
                    if (this.modal) { Object.assign(this.modal, { eixo: a.userData.eixo, excluir: !!a.userData.plano, alca: true }); this.aplicarModal(); vista.setPointerCapture(e.pointerId); }
                    return;
                }
            }
            const orbita = e.button === 1 || (this.emular3 && e.button === 0 && e.altKey);
            if (orbita) { e.preventDefault(); arrasto = { tipo: e.shiftKey ? 'pan' : (e.ctrlKey ? 'zoom' : 'orbita'), x: e.clientX, y: e.clientY }; vista.setPointerCapture(e.pointerId); return; }
            if (e.button === 2 && e.shiftKey) {
                // Shift + botão direito: coloca o Cursor 3D no chão (Z = 0)
                const rc = this.raio(e), p = new THREE.Vector3();
                if (rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), p)) { this.cursor3D.copy(p); this.status(`Cursor 3D em X ${fmtM(p.x)}, Y ${fmtM(p.y)}. Shift+A adiciona objetos aqui.`); this.desenhar(); }
                return;
            }
            if (e.button !== 0 || e.target !== this.canvas) return;
            if (this.modo === 'edicao') {
                const k = this.pegarVertice(e); const s = this.edicao.sel;
                if (k < 0) { if (!e.shiftKey) s.clear(); } else if (e.shiftKey) { s.has(k) ? s.delete(k) : s.add(k); } else { s.clear(); s.add(k); }
                this.atualizarEdicao(); return;
            }
            const o = this.pegar(e);
            this.selecionar(o ? [o] : [], e.shiftKey);
        });
        vista.addEventListener('pointerup', (e) => {
            if (this.modal && this.modal.alca) this.confirmarModal();
            if (arrasto && arrasto.gizmo && (arrasto.moveu || 0) < 4) this.clicarGizmo(e);
            arrasto = null;
        });
        // campos numéricos das Propriedades e da Barra Lateral
        this.raiz.addEventListener('focusin', (e) => { const c = e.target.closest('.blx-campo[data-campo]'); if (c && !c.readOnly) { c.value = c.value.replace(/[^0-9.eE+-]/g, ''); c.select(); } });
        this.raiz.addEventListener('change', (e) => { const c = e.target.closest('.blx-campo[data-campo]'); if (c) this.editarCampo(c); });
        this.raiz.addEventListener('keydown', (e) => {
            const c = e.target.closest('.blx-campo[data-campo]'); if (!c) return;
            e.stopPropagation();
            if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); if (e.key === 'Escape') c.dataset.cancelar = '1'; c.blur(); }
        });
        this.raiz.addEventListener('focusout', (e) => { if (e.target.closest('.blx-campo[data-campo]')) setTimeout(() => this.desenhar()); });
        // clicar fora fecha o menu aberto
        document.addEventListener('pointerdown', (e) => { const m = this.el('.bl-menu'); if (!m.hidden && !m.contains(e.target) && !e.target.closest('[data-menu]')) this.fecharMenu(false); });
        vista.addEventListener('wheel', (e) => { e.preventDefault(); this.vista.dist = Math.max(1.5, this.vista.dist * (e.deltaY > 0 ? 1.12 : 0.89)); this.desenhar(); }, { passive: false });
        vista.addEventListener('keydown', (e) => this.tecla(e));

        // botões da interface
        this.raiz.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b || !this.raiz.contains(b)) return;
            if (b.dataset.somb) { this.sombreamento = b.dataset.somb; this.aplicarSombreamento(); }
            else if (b.dataset.acao === 'raiox') { this.raioX = !this.raioX; this.aplicarSombreamento(); this.status(this.raioX ? 'Raio-X ligado (Alt+Z): dá para ver e selecionar o que está atrás.' : 'Raio-X desligado.'); }
            else if (b.dataset.acao === 'modo') this.alternarModo(this.modo === 'objeto' ? 'edicao' : 'objeto');
            else if (b.dataset.acao === 'numpad') { this.emularNumpad = !this.emularNumpad; b.setAttribute('aria-pressed', String(this.emularNumpad)); this.status(this.emularNumpad ? 'Emular teclado numérico: as teclas 1 a 0 do teclado comum agem como as do numérico.' : 'Teclado numérico normal.'); }
            else if (b.dataset.acao === 'emular3') { this.emular3 = !this.emular3; b.setAttribute('aria-pressed', String(this.emular3)); this.status(this.emular3 ? 'Emular mouse de 3 botões: Alt + botão esquerdo faz a órbita (Alt+Shift desloca).' : 'Mouse de 3 botões.'); }
            else if (b.dataset.selmodo && this.edicao) { this.selModo = b.dataset.selmodo; this.atualizarEdicao(); }
            else if (b.dataset.ferr) this.definirFerramenta(b.dataset.ferr);
            else if (b.dataset.ferrFalsa) this.status({
                Cursor: 'Cursor: no Blender, com esta ferramenta um clique põe o Cursor 3D. Aqui, use Shift + botão direito do mouse no chão.',
                Anotar: 'Anotar: desenha à mão livre sobre a cena, para lembretes. Não foi incluída no mini Blender.',
                Medida: 'Medida: arraste entre dois pontos para medir a distância. Não foi incluída no mini Blender.',
                'Adicionar cubo': 'Adicionar cubo: arraste na cena para desenhar um cubo. Aqui, use Shift+A → Cubo.',
            }[b.dataset.ferrFalsa]);
            else if (b.dataset.acao === 'orto') this.alternarOrto();
            else if (b.dataset.acao === 'camera') this.vistaCamera();
            else if (b.dataset.acao === 'lateral') this.alternarPainel('n');
            else if (b.dataset.menu) { const m = this.el('.bl-menu'); if (!m.hidden && m.dataset.tipo === b.dataset.menu) this.fecharMenu(); else this.abrirMenu(b.dataset.menu, b); }
            else if (b.dataset.mi !== undefined) { const f = this.acoesMenu[+b.dataset.mi]; this.fecharMenu(); f(); }
            else if (b.dataset.olho) { const o = this.objetos[+b.dataset.olho]; o.visible = !o.visible; if (!o.visible) this.selecionar(this.sel.filter((x) => x !== o)); this.status(o.visible ? `${o.userData.nome} visível de novo.` : `${o.userData.nome} oculto na vista (o olho fechou). Clique no olho de novo, ou Alt+H, para mostrar.`); this.desenhar(); }
            else if (b.closest('.bl-outliner') && b.dataset.i) { if (this.modo === 'edicao') this.alternarModo('objeto'); const o = this.objetos[+b.dataset.i]; if (!o.visible) return this.status('Objeto oculto: abra o olho dele para selecionar.'); this.selecionar([o], e.shiftKey); }
        });
        this.el('.bl-menu').addEventListener('keydown', (e) => {
            const bs = [...this.el('.bl-menu').querySelectorAll('button')], i = bs.indexOf(document.activeElement);
            if (e.key === 'Escape') { e.preventDefault(); this.fecharMenu(); }
            if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
            if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
        });
    }

    tecla(e) {
        const k = e.key, cod = e.code;
        if (!this.el('.bl-menu').hidden) return;
        const usar = () => { e.preventDefault(); e.stopPropagation(); };
        if (this.modal) {
            usar();
            const m = this.modal;
            if (k === 'Escape') return this.cancelarModal();
            if (k === 'Enter') return this.confirmarModal();
            if (/^[xyz]$/i.test(k)) { const ax = k.toUpperCase(); if (m.eixo === ax && m.excluir === e.shiftKey) { m.eixo = null; } else { m.eixo = ax; m.excluir = e.shiftKey; } return this.aplicarModal(); }
            if (/^[0-9.,-]$/.test(k)) { m.num += k; return this.aplicarModal(); }
            if (k === 'Backspace') { m.num = m.num.slice(0, -1); return this.aplicarModal(); }
            return;
        }
        // teclado numérico (ou números comuns com "Emular teclado numérico")
        const num = cod.startsWith('Numpad') ? cod.slice(6) : (this.emularNumpad && /^Digit\d$/.test(cod) ? cod.slice(5) : null);
        if (num !== null) {
            usar();
            if (num === '1') this.vista.eixo(e.ctrlKey ? 'tras' : 'frente');
            else if (num === '3') this.vista.eixo(e.ctrlKey ? 'esquerda' : 'direita');
            else if (num === '7') this.vista.eixo(e.ctrlKey ? 'base' : 'topo');
            else if (num === '5') return this.alternarOrto();
            else if (num === '0') return this.vistaCamera();
            else if (num === 'Decimal' || num === '.') return this.enquadrar(false);
            this.status(`Vista: ${this.vista.nome}.`);
            return this.desenhar();
        }
        if (cod === 'NumpadDecimal') { usar(); return this.enquadrar(false); }
        if (k === 'Home') { usar(); return this.enquadrar(true); }
        if (e.ctrlKey && (k === 'z' || k === 'Z')) { usar(); return this.desfazer(); }
        if (e.ctrlKey && (k === 'a' || k === 'A')) { usar(); if (this.modo === 'objeto') this.abrirMenu('aplicar'); return; }
        if (e.shiftKey && (k === 'A' || k === 'a')) { usar(); return this.abrirMenu('adicionar'); }
        if (e.altKey && (k === 'z' || k === 'Z')) { usar(); this.raioX = !this.raioX; this.aplicarSombreamento(); return this.status(this.raioX ? 'Raio-X ligado (Alt+Z).' : 'Raio-X desligado.'); }
        if (e.altKey && (k === 'a' || k === 'A')) { usar(); return this.selecionarTudo(false); }
        if (e.ctrlKey && (k === 'i' || k === 'I')) { usar(); return this.inverterSelecao(); }
        if (k === 'h' || k === 'H') { usar(); return this.ocultar(!e.altKey); }
        if (k === 'Tab') { usar(); return this.alternarModo(this.modo === 'objeto' ? 'edicao' : 'objeto'); }
        if (k === 'F9') { usar(); return this.mostrarF9(true); }
        if (/^[gG]$/.test(k)) { usar(); return this.iniciarModal('G'); }
        if (/^[rR]$/.test(k)) { usar(); return this.iniciarModal('R'); }
        if (/^[sS]$/.test(k)) { usar(); return this.iniciarModal('S'); }
        if (/^[aA]$/.test(k)) { usar(); return this.selecionarTudo(true); }
        if ((k === 'x' || k === 'X' || k === 'Delete') && this.modo === 'objeto') { usar(); if (this.sel.length) this.abrirMenu('apagar'); return; }
        if (this.modo === 'edicao' && /^[123]$/.test(k)) { usar(); this.selModo = ['vertices', 'arestas', 'faces'][+k - 1]; this.atualizarEdicao(); return this.status(['Vértices', 'Arestas', 'Faces'][+k - 1] + ' (tecla ' + k + ').'); }
        if (k === 'n' || k === 'N') { usar(); return this.alternarPainel('n'); }
        if (k === 't' || k === 'T') { usar(); return this.alternarPainel('t'); }
    }
}

/* =====================================================================
   VISOR DE MALHAS: estados reais exportados do Blender (malhas.json)
   ===================================================================== */
export class VisorMalha {
    constructor(el, estados) {
        this.el = el; this.estados = estados; this.i = 0;
        this.canvas = el.querySelector('canvas');
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false });
        this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        this.cena = new THREE.Scene(); this.cena.background = new THREE.Color(COR.fundo);
        this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100); this.cam.up.set(0, 0, 1);
        this.yaw = -55 * GRAU; this.pitch = 24 * GRAU; this.dist = 9.5;
        this.cena.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.7));
        const d = new THREE.DirectionalLight(0xffffff, 1.3); d.position.set(3, -5, 8); this.cena.add(d);
        const g = new THREE.GridHelper(20, 20, 0x555555, 0x4a4a4a); g.rotateX(Math.PI / 2); g.position.z = -1.6; this.cena.add(g);
        this.grupo = new THREE.Group(); this.cena.add(this.grupo);
        let arr = null;
        this.canvas.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY }; this.canvas.setPointerCapture(e.pointerId); });
        this.canvas.addEventListener('pointermove', (e) => { if (!arr) return; this.yaw -= (e.clientX - arr.x) * 0.01; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch + (e.clientY - arr.y) * 0.01)); arr = { x: e.clientX, y: e.clientY }; this.desenhar(); });
        this.canvas.addEventListener('pointerup', () => { arr = null; });
        new ResizeObserver(() => this.desenhar()).observe(this.canvas);
        this.mostrar(0);
    }
    mostrar(i) {
        this.i = i; const e = this.estados[i];
        this.grupo.clear();
        const sel = new Set(e.sel || []), corte = e.objetos ? e.objetos[0] : Infinity;
        const pos = [], cor = [], linhas = [];
        e.f.forEach((f, fi) => {
            const todasSel = f.every((v) => sel.has(v)) && sel.size > 0;
            const c = fi >= corte ? [0.24, 0.9, 0.94] : todasSel ? [1, 0.62, 0.3] : [0.72, 0.72, 0.72];
            for (let k = 1; k < f.length - 1; k++) for (const v of [f[0], f[k], f[k + 1]]) { pos.push(...e.v[v]); cor.push(...c); }
            for (let k = 0; k < f.length; k++) linhas.push(...e.v[f[k]], ...e.v[f[(k + 1) % f.length]]);
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
        geo.computeVertexNormals();
        this.grupo.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(linhas, 3));
        this.grupo.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x111111 })));
        if (sel.size) {
            const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([...sel].flatMap((v) => e.v[v]), 3));
            this.grupo.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: COR.ativo, size: 7, sizeAttenuation: false })));
        }
        // enquadra pelo maior estado, para a comparação não "pular"
        if (!this.raioCena) {
            let r = 0; for (const s of this.estados) for (const v of s.v) r = Math.max(r, Math.hypot(...v));
            this.raioCena = r; this.dist = Math.max(6, r * 3.4);
        }
        const n = e.n;
        const cont = this.el.querySelector('.visor-cont');
        if (cont) cont.innerHTML = `<div><dt>vértices</dt><dd>${n.vertices}</dd></div><div><dt>arestas</dt><dd>${n.arestas}</dd></div><div><dt>faces</dt><dd>${n.faces}</dd></div>`;
        const rot = this.el.querySelector('.visor-rotulo'); if (rot) rot.textContent = e.rotulo;
        this.el.querySelectorAll('[data-estado]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.estado === i)));
        this.desenhar();
    }
    destruir() {
        cancelAnimationFrame(this.pedido); this.pedido = 0;
        this.grupo.clear(); this.renderer.dispose(); this.renderer.forceContextLoss();
        const novo = this.canvas.cloneNode(false); this.canvas.replaceWith(novo); // canvas novo para o próximo contexto
    }
    desenhar() {
        if (this.pedido) return;
        this.pedido = requestAnimationFrame(() => {
            this.pedido = 0;
            const r = this.canvas.getBoundingClientRect(); if (!r.width) return;
            this.renderer.setSize(r.width, r.height, false);
            this.cam.aspect = r.width / r.height; this.cam.updateProjectionMatrix();
            const alvo = new THREE.Vector3(0, 0, 0.1);
            this.cam.position.set(Math.cos(this.pitch) * Math.cos(this.yaw), Math.cos(this.pitch) * Math.sin(this.yaw), Math.sin(this.pitch)).multiplyScalar(this.dist).add(alvo);
            this.cam.lookAt(alvo);
            this.renderer.render(this.cena, this.cam);
        });
    }
}

/* ---------- inicialização ---------- */
const raiz = document.getElementById('mini-blender');
if (raiz) window.miniBlender = new MiniBlender(raiz);

fetch('dados/malhas.json?v=2026.11.27').then((r) => r.json()).then((dados) => {
    document.querySelectorAll('.visor[data-malha]').forEach((el) => {
        const [grupo, chave] = el.dataset.malha.split('/');
        const estados = dados[grupo] && dados[grupo][chave];
        if (!estados) return;
        // botões de estado montados a partir dos dados reais
        const barra = el.querySelector('.visor-estados');
        barra.innerHTML = estados.map((s, i) => `<button type="button" data-estado="${i}" aria-pressed="${i === 0}">${i === 0 ? 'antes' : estados.length > 2 ? s.rotulo.split(':')[0].replace(/^depois\s*/, '') || 'depois' : 'depois'}</button>`).join('');
        // o navegador aceita poucos contextos WebGL ao mesmo tempo: cada visor só existe enquanto está perto da tela
        let v = null, atual = 0;
        barra.addEventListener('click', (ev) => { const b = ev.target.closest('[data-estado]'); if (!b) return; atual = +b.dataset.estado; if (v) v.mostrar(atual); });
        new IntersectionObserver(([en]) => {
            if (en.isIntersecting && !v) { v = new VisorMalha(el, estados); v.mostrar(atual); }
            else if (!en.isIntersecting && v) { v.destruir(); v = null; }
        }, { rootMargin: '150px' }).observe(el);
    });
    const versao = document.getElementById('versao-blender'); if (versao) versao.textContent = dados.versao;
}).catch(() => {
    document.querySelectorAll('.visor .visor-rotulo').forEach((r) => { r.textContent = 'Abra a página por um servidor (Live Server) para carregar as malhas.'; });
});
