/*
 * viewport.js: o "mini Blender" da página e o visor de malhas (antes → depois).
 * Three.js com Z para cima, como no Blender. Só redesenha quando algo muda
 * (nenhuma animação contínua). Os atalhos funcionam com o foco dentro da vista 3D.
 */
import * as THREE from 'three';

const COR = {
    fundo: 0x3d3d3d, grade: 0x4a4a4a, gradeForte: 0x555555, eixoX: 0xff3352, eixoY: 0x8bdc00, eixoZ: 0x2890ff,
    solido: 0xb3b3b3, ativo: 0xffaa40, selecionado: 0xf15800, aresta: 0x111111, vert: 0x101010,
};
const fmt = (n, c = 2) => { const v = Math.abs(n) < 0.5 * 10 ** -c ? 0 : Number(n); return v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }); }; // sem "-0,0"
const fmtM = (n) => fmt(n, 2) + ' m';
const GRAU = Math.PI / 180;

/* ---------- câmera de vista no estilo do Blender (órbita em torno de Z) ---------- */
class Vista {
    constructor(canvas) {
        this.canvas = canvas;
        this.alvo = new THREE.Vector3(0, 0, 0);
        this.yaw = 46 * GRAU; this.pitch = 26 * GRAU; this.dist = 15;
        this.orto = false;
        this.persp = new THREE.PerspectiveCamera(40, 1, 0.05, 500);
        this.ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, -200, 500);
        for (const c of [this.persp, this.ortho]) c.up.set(0, 0, 1);
        this.nome = 'Perspectiva do usuário';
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
        this.nome = { frente: 'Frente', tras: 'Trás', direita: 'Direita', esquerda: 'Esquerda', topo: 'Topo', base: 'Base' }[nome] + ' Ortográfica';
    }
}

/* ---------- geometria das primitivas (Z para cima) ---------- */
function primitiva(tipo) {
    let g;
    switch (tipo) {
        case 'Plano': g = new THREE.PlaneGeometry(2, 2); break;
        case 'Círculo': g = new THREE.CircleGeometry(1, 32); break;
        case 'Esfera UV': g = new THREE.SphereGeometry(1, 32, 16); g.rotateX(Math.PI / 2); break;
        case 'Ico Sphere': g = new THREE.IcosahedronGeometry(1, 1); break;
        case 'Cilindro': g = new THREE.CylinderGeometry(1, 1, 2, 32); g.rotateX(Math.PI / 2); break;
        case 'Cone': g = new THREE.ConeGeometry(1, 2, 32); g.rotateX(Math.PI / 2); break;
        case 'Toróide': g = new THREE.TorusGeometry(1, 0.25, 12, 48); break;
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
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        this.renderer.shadowMap.enabled = true;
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
        this.adicionarMalha('Cubo', primitiva('Cubo'), new THREE.Vector3(0, 0, 0));
        // câmera e luz desenhadas como no Blender (só contorno)
        const camG = new THREE.BufferGeometry();
        const p = [[0, 0, 0], [-0.6, -0.4, -1], [0, 0, 0], [0.6, -0.4, -1], [0, 0, 0], [0.6, 0.4, -1], [0, 0, 0], [-0.6, 0.4, -1],
            [-0.6, -0.4, -1], [0.6, -0.4, -1], [0.6, -0.4, -1], [0.6, 0.4, -1], [0.6, 0.4, -1], [-0.6, 0.4, -1], [-0.6, 0.4, -1], [-0.6, -0.4, -1],
            [-0.3, 0.5, -1], [0, 0.75, -1], [0, 0.75, -1], [0.3, 0.5, -1]].flat();
        camG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        const cam = new THREE.LineSegments(camG, new THREE.LineBasicMaterial({ color: 0x111111 }));
        cam.position.set(7.36, -6.93, 4.96); cam.lookAt(0, 0, 0); cam.scale.setScalar(1.4);
        this.registrar('Câmera', cam, 'camera');
        const luz = new THREE.Group();
        const anel = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...Array(24)].map((_, i) => new THREE.Vector3(Math.cos(i / 24 * 6.283) * 0.25, Math.sin(i / 24 * 6.283) * 0.25, 0))), new THREE.LineBasicMaterial({ color: 0x111111 }));
        anel.lookAt(0, 1, 0); luz.add(anel);
        luz.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -5.9)]), new THREE.LineDashedMaterial({ color: 0x111111, dashSize: 0.2, gapSize: 0.15 })));
        luz.children[1].computeLineDistances();
        luz.position.set(4.08, 1.0, 5.9);
        this.registrar('Luz', luz, 'luz');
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
            this.renderer.render(this.cena, this.vista.cam);
            this.atualizarPaineis();
        });
    }

    /* ---------- sombreamento: Aramado, Sólidos, Material Preview, Renderizar ---------- */
    aplicarSombreamento() {
        const s = this.sombreamento;
        this.cena.background = new THREE.Color(s === 'renderizar' ? 0x0d1129 : COR.fundo);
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
        const hits = rc.intersectObjects(this.objetos, true).filter((h) => h.object.visible && !(h.object.parent && h.object.parent.userData.contorno === h.object));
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

    /* ---------- menus: Shift+A, Ctrl+A, X ---------- */
    abrirMenu(tipo) {
        const menu = this.el('.bl-menu');
        const itens = {
            adicionar: ['Plano', 'Cubo', 'Círculo', 'Esfera UV', 'Ico Sphere', 'Cilindro', 'Cone', 'Toróide'],
            aplicar: ['Localização', 'Rotação', 'Escala', 'Todas as transformações'],
            apagar: ['Apagar'],
        }[tipo];
        const titulo = { adicionar: 'Adicionar › Malha', aplicar: 'Aplicar', apagar: 'Apagar' }[tipo];
        menu.innerHTML = `<p>${titulo}</p>` + itens.map((t) => `<button type="button" data-item="${t}">${t}</button>`).join('');
        const r = this.areaVista.getBoundingClientRect();
        menu.style.left = Math.min(r.width - 190, Math.max(8, this.mouse.x - r.left)) + 'px';
        menu.style.top = Math.min(r.height - 40 - itens.length * 30, Math.max(8, this.mouse.y - r.top)) + 'px';
        menu.hidden = false; menu.dataset.tipo = tipo;
        menu.querySelector('button').focus();
    }
    fecharMenu() { this.el('.bl-menu').hidden = true; this.areaVista.focus({ preventScroll: true }); }
    escolherMenu(tipo, item) {
        this.fecharMenu();
        if (tipo === 'adicionar') {
            this.salvarEstado();
            const o = this.adicionarMalha(item, primitiva(item), this.cursor3D.clone());
            o.userData.cor = [0xff3d5e, 0x3ee6f0, 0xffd166, 0x9b8cff, 0x5fd06b][this.objetos.length % 5];
            this.aplicarSombreamento();
            if (this.modo === 'edicao') this.alternarModo('objeto');
            this.selecionar([o]);
            this.status(`Adicionado: ${o.userData.nome}, no Cursor 3D. Ele entra na Coleção e aparece no Esquematizador.`);
        } else if (tipo === 'aplicar') {
            this.salvarEstado();
            for (const o of this.sel.filter((x) => x.userData.tipo === 'malha')) {
                const g = o.geometry, mat = new THREE.Matrix4();
                if (item === 'Escala' || item === 'Todas as transformações') { mat.makeScale(o.scale.x, o.scale.y, o.scale.z); g.applyMatrix4(mat); o.scale.set(1, 1, 1); }
                if (item === 'Rotação' || item === 'Todas as transformações') { mat.makeRotationFromQuaternion(o.quaternion); g.applyMatrix4(mat); o.quaternion.identity(); }
                if (item === 'Localização' || item === 'Todas as transformações') { mat.makeTranslation(o.position.x, o.position.y, o.position.z); g.applyMatrix4(mat); o.position.set(0, 0, 0); }
                g.computeVertexNormals(); g.computeBoundingSphere(); this.refazerContorno(o);
            }
            this.status(`Aplicar › ${item}: os valores foram gravados na malha. Veja a Barra Lateral: ${item === 'Escala' ? 'Escala voltou a 1, mas as Dimensões continuam iguais' : 'os valores voltaram ao padrão'}.`);
        } else {
            this.salvarEstado();
            for (const o of this.sel) { this.cena.remove(o); this.objetos = this.objetos.filter((x) => x !== o); }
            this.selecionar([]);
            this.status('Apagado.');
        }
        this.desenhar();
    }

    /* ---------- vista: teclado numérico e enquadrar ---------- */
    enquadrar(todos) {
        const lista = todos ? this.objetos : this.sel;
        if (!lista.length) return;
        const caixa = new THREE.Box3(); lista.forEach((o) => caixa.expandByObject(o));
        caixa.getCenter(this.vista.alvo);
        this.vista.dist = Math.max(4, caixa.getSize(new THREE.Vector3()).length() * 1.6);
        this.status(todos ? 'Frame All (Home): todos os objetos na tela.' : 'Quadro Selecionado (Num .): a vista centraliza na seleção.');
        this.desenhar();
    }

    /* ---------- painéis: Barra Lateral (N), Esquematizador, cabeçalho da vista ---------- */
    atualizarPaineis() {
        const o = this.ativo;
        const n = this.el('.bl-n');
        if (o) {
            const rot = new THREE.Euler().setFromQuaternion(o.quaternion, 'XYZ');
            let dim = ['–', '–', '–'];
            if (o.geometry) { o.geometry.computeBoundingBox(); const s = o.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(o.scale); dim = [s.x, s.y, s.z].map(fmtM); }
            const linha = (r, v) => `<div><dt>${r}</dt><dd>${v}</dd></div>`;
            n.innerHTML = `<p>Transformações · ${o.userData.nome}</p><dl>` +
                ['X', 'Y', 'Z'].map((k, i) => linha('Localização ' + k, fmtM(o.position.getComponent(i)))).join('') +
                ['X', 'Y', 'Z'].map((k, i) => linha('Rotação ' + k, fmt([rot.x, rot.y, rot.z][i] / GRAU, 1) + '°')).join('') +
                ['X', 'Y', 'Z'].map((k, i) => linha('Escala ' + k, fmt(o.scale.getComponent(i), 3))).join('') +
                ['X', 'Y', 'Z'].map((k, i) => linha('Dimensões ' + k, dim[i])).join('') + '</dl>';
        } else n.innerHTML = '<p>Transformações</p><dl><div><dt>nada selecionado</dt><dd></dd></div></dl>';
        const lista = this.el('.bl-outliner ul');
        lista.innerHTML = this.objetos.map((x, i) => `<li><button type="button" data-i="${i}" class="${x === this.ativo ? 'ativo' : this.sel.includes(x) ? 'sel' : ''}">${x.userData.nome}</button></li>`).join('');
        this.el('.bl-info').textContent = `${this.vista.orto && this.vista.nome.includes('Ortográfica') ? this.vista.nome : this.vista.orto ? 'Ortográfica do usuário' : this.vista.nome}\n(1) Coleção | ${this.ativo ? this.ativo.userData.nome : '—'}`;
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
            if (!arrasto) return;
            const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y; arrasto.x = e.clientX; arrasto.y = e.clientY;
            if (arrasto.tipo === 'orbita') {
                this.vista.yaw -= dx * 0.008; this.vista.pitch = Math.max(-1.55, Math.min(1.55, this.vista.pitch + dy * 0.008));
                if (this.vista.orto && this.vista.nome !== 'Perspectiva do usuário') { this.vista.orto = false; this.vista.nome = 'Perspectiva do usuário'; }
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
            const botaoNav = e.target.closest('[data-nav]');
            if (botaoNav) { arrasto = { tipo: botaoNav.dataset.nav, x: e.clientX, y: e.clientY }; vista.setPointerCapture(e.pointerId); return; }
            if (this.modal) { e.preventDefault(); return e.button === 2 ? this.cancelarModal() : this.confirmarModal(); }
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
        vista.addEventListener('pointerup', () => { arrasto = null; });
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
            else if (b.dataset.ferr) { vista.focus({ preventScroll: true }); this.iniciarModal(b.dataset.ferr); }
            else if (b.dataset.vista) { this.vista.eixo(b.dataset.vista); this.desenhar(); }
            else if (b.dataset.acao === 'orto') { this.vista.orto = !this.vista.orto; this.vista.nome = this.vista.orto ? 'Ortográfica do usuário' : 'Perspectiva do usuário'; this.desenhar(); }
            else if (b.dataset.item) this.escolherMenu(this.el('.bl-menu').dataset.tipo, b.dataset.item);
            else if (b.closest('.bl-outliner') && b.dataset.i) { if (this.modo === 'edicao') this.alternarModo('objeto'); this.selecionar([this.objetos[+b.dataset.i]], e.shiftKey); }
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
            else if (num === '5') { this.vista.orto = !this.vista.orto; this.vista.nome = this.vista.orto ? 'Ortográfica do usuário' : 'Perspectiva do usuário'; }
            else if (num === '0') { const c = this.objetos.find((o) => o.userData.tipo === 'camera'); if (c) { const d = c.position.clone(); this.vista.alvo.set(0, 0, 0); this.vista.dist = d.length(); this.vista.yaw = Math.atan2(d.y, d.x); this.vista.pitch = Math.asin(d.z / d.length()); this.vista.orto = false; this.vista.nome = 'Perspectiva da câmera'; } }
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
        if (e.altKey && (k === 'a' || k === 'A')) { usar(); if (this.edicao) { this.edicao.sel.clear(); this.atualizarEdicao(); } else this.selecionar([]); return; }
        if (k === 'Tab') { usar(); return this.alternarModo(this.modo === 'objeto' ? 'edicao' : 'objeto'); }
        if (k === 'F9') { usar(); return this.mostrarF9(true); }
        if (/^[gG]$/.test(k)) { usar(); return this.iniciarModal('G'); }
        if (/^[rR]$/.test(k)) { usar(); return this.iniciarModal('R'); }
        if (/^[sS]$/.test(k)) { usar(); return this.iniciarModal('S'); }
        if (/^[aA]$/.test(k)) { usar(); if (this.edicao) { this.edicao.unicos.forEach((_, i) => this.edicao.sel.add(i)); this.atualizarEdicao(); } else this.selecionar(this.objetos.slice()); return; }
        if ((k === 'x' || k === 'X' || k === 'Delete') && this.modo === 'objeto') { usar(); if (this.sel.length) this.abrirMenu('apagar'); return; }
        if (this.modo === 'edicao' && /^[123]$/.test(k)) { usar(); this.selModo = ['vertices', 'arestas', 'faces'][+k - 1]; this.atualizarEdicao(); return this.status(['Vértices', 'Arestas', 'Faces'][+k - 1] + ' (tecla ' + k + ').'); }
        if (k === 'n' || k === 'N') { usar(); this.raiz.classList.toggle('sem-n'); return this.redimensionar(); }
        if (k === 't' || k === 'T') { usar(); this.raiz.classList.toggle('sem-t'); return this.redimensionar(); }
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
