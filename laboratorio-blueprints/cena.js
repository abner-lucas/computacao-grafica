/*
 * cena.js: viewport 3D no estilo do Blender com o modelo real (kit/etapaN.glb)
 * cercado pelos três blueprints reais (kit/vista_*.png), na mesma escala 1:1.
 *
 * Coordenadas: o .glb vem com Y para cima (padrão da web). Blender (x, y, z) = three (x, z, -y).
 * Cada blueprint cobre 5 m × 5 m e o centro da imagem é a origem, como no Blender.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const raiz = document.getElementById('cena-bp');
if (raiz) iniciar(raiz);

function iniciar(raiz) {
    const el = (s) => raiz.querySelector(s);
    const canvas = el('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    const cena = new THREE.Scene();
    cena.background = new THREE.Color(0x3d3d3d);

    // grade e eixos como no Blender: X vermelho, Y verde (no chão); Z azul só aparece nas vistas laterais
    const grade = new THREE.GridHelper(40, 40, 0x555555, 0x4a4a4a); cena.add(grade);
    const linha = (cor, a, b) => cena.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: cor })));
    linha(0xff3352, new THREE.Vector3(-20, 0.002, 0), new THREE.Vector3(20, 0.002, 0));
    linha(0x8bdc00, new THREE.Vector3(0, 0.002, -20), new THREE.Vector3(0, 0.002, 20));
    const eixoZ = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -20, 0), new THREE.Vector3(0, 20, 0)]), new THREE.LineBasicMaterial({ color: 0x2890ff }));
    eixoZ.visible = false; cena.add(eixoZ);

    cena.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 1.4); sol.position.set(4, 8, 6); cena.add(sol);

    // ---------- blueprints reais ----------
    const tex = new THREE.TextureLoader();
    const planos = {};
    const CONF = {
        frente: { arq: 'vista_frontal', pos: [0, 0, -3], rot: [0, 0, 0] },            // Blender y = +3, atrás do modelo visto de Num 1
        lado: { arq: 'vista_lateral_direita', pos: [-3, 0, 0], rot: [0, Math.PI / 2, 0] }, // Blender x = -3, atrás do modelo visto de Num 3
        topo: { arq: 'vista_superior', pos: [0, -0.05, 0], rot: [-Math.PI / 2, 0, 0] },   // Blender z = -0,05, embaixo do modelo visto de Num 7
    };
    for (const [k, c] of Object.entries(CONF)) {
        const t = tex.load(`kit/${c.arq}.png?v=1`, () => desenhar());
        t.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
        m.position.set(...c.pos); m.rotation.set(...c.rot); m.renderOrder = -1;
        cena.add(m); planos[k] = m;
    }

    // ---------- modelo por etapas ----------
    const carregador = new GLTFLoader();
    const cache = {};
    const matModelo = new THREE.MeshStandardMaterial({ color: 0xc89b6c, roughness: 0.75, metalness: 0, transparent: false });
    const matArestas = new THREE.LineBasicMaterial({ color: 0x111111 });
    let modelo = null, raioX = false;
    const ETAPAS = [
        ['etapa1_bloco', 'Bloco base', 'Um cubo ajustado ao volume total que aparece nas três vistas.'],
        ['etapa2_silhueta', 'Silhueta', 'Corte de anel no meio do topo e cantos baixados até o beiral: a frente vira um pentágono. A base é outro cubo achatado.'],
        ['etapa3_detalhes', 'Detalhes', 'Entrada redonda (cilindro + modificador Booliana) e o poleiro, posicionado pela vista lateral.'],
        ['etapa4_final', 'Modelo final', 'As duas águas do telhado com beiral, conferidas na Frente e no Topo.'],
    ];
    function mostrarEtapa(i) {
        const [arq, nome, txt] = ETAPAS[i];
        el('.cena-etapa-txt').innerHTML = `<b>${i + 1} · ${nome}</b> ${txt}`;
        raiz.querySelectorAll('[data-etapa]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.etapa === i)));
        const usar = (obj) => {
            if (modelo) cena.remove(modelo);
            modelo = obj; cena.add(modelo); aplicarRaioX(); desenhar();
            let v = 0, f = 0; modelo.traverse((o) => { if (o.isMesh) { v += o.geometry.attributes.position.count; f += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
            el('.cena-cont').textContent = `${arq}.glb`;
        };
        if (cache[arq]) return usar(cache[arq]);
        carregador.load(`kit/${arq}.glb?v=1`, (g) => {
            const grupo = new THREE.Group();
            g.scene.traverse((o) => {
                if (!o.isMesh) return;
                const m = new THREE.Mesh(o.geometry, matModelo); m.applyMatrix4(o.matrixWorld); grupo.add(m);
                const a = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 25), matArestas); a.applyMatrix4(o.matrixWorld); grupo.add(a);
            });
            cache[arq] = grupo; usar(grupo);
        });
    }
    function aplicarRaioX() {
        matModelo.transparent = raioX; matModelo.opacity = raioX ? 0.35 : 1; matModelo.depthWrite = !raioX; matModelo.needsUpdate = true;
        el('[data-acao="raiox"]').setAttribute('aria-pressed', String(raioX));
    }

    // ---------- câmera: perspectiva livre ou vistas ortográficas ----------
    const persp = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
    const orto = new THREE.OrthographicCamera(-2.5, 2.5, 2.5, -2.5, -100, 200);
    let cam = persp, vistaNome = 'User Perspective';
    persp.position.set(6.5, 4.5, 7.5);
    const controles = new OrbitControls(persp, canvas);
    controles.target.set(0, 1, 0); controles.enableDamping = false;
    controles.addEventListener('change', () => { if (cam !== persp) voltarPersp(); desenhar(); });
    function voltarPersp() { cam = persp; vistaNome = 'User Perspective'; eixoZ.visible = false; atualizarHud(); }
    function vista(qual) {
        // câmera ortográfica centrada na origem com 5 m de altura de quadro: o blueprint enche a tela, como no Blender
        const d = 20;
        const pos = { frente: [0, 0, d], direita: [d, 0, 0], topo: [0, d, 0] }[qual];
        orto.position.set(...pos); orto.up.set(...(qual === 'topo' ? [0, 0, -1] : [0, 1, 0])); orto.lookAt(0, 0, 0);
        cam = orto; eixoZ.visible = qual !== 'topo';
        vistaNome = { frente: 'Front Orthographic', direita: 'Right Orthographic', topo: 'Ortográfica do Topo' } /* como no Blender 5.2 em pt_BR */[qual];
        atualizarHud(); desenhar();
    }
    function alternarPerspOrto() {
        if (cam === orto) { voltarPersp(); desenhar(); return; }
        // ortográfica do usuário: mesmo ângulo da perspectiva atual
        orto.position.copy(persp.position); orto.up.set(0, 1, 0); orto.lookAt(controles.target);
        cam = orto; vistaNome = 'User Orthographic'; atualizarHud(); desenhar();
    }
    function atualizarHud() {
        el('.cena-hud').textContent = `${vistaNome}\n(1) Collection | ${el('[data-etapa][aria-pressed="true"]')?.textContent.trim() || 'Casinha'}`;
        raiz.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(vistaNome.startsWith({ frente: 'Frente', direita: 'Direita', topo: 'Topo' }[b.dataset.vista]))));
    }

    let pedido = 0;
    function desenhar() {
        if (pedido) return;
        pedido = requestAnimationFrame(() => {
            pedido = 0;
            const r = canvas.getBoundingClientRect(); if (!r.width) return;
            renderer.setSize(r.width, r.height, false);
            const asp = r.width / r.height;
            persp.aspect = asp; persp.updateProjectionMatrix();
            // altura do quadro = 5 m (a área de um blueprint), centrado na origem
            orto.top = 2.5; orto.bottom = -2.5; orto.left = -2.5 * asp; orto.right = 2.5 * asp; orto.updateProjectionMatrix();
            renderer.render(cena, cam);
        });
    }
    new ResizeObserver(desenhar).observe(canvas);

    // ---------- controles da página ----------
    raiz.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.vista) vista(b.dataset.vista);
        else if (b.dataset.acao === 'persp') alternarPerspOrto();
        else if (b.dataset.acao === 'raiox') { raioX = !raioX; aplicarRaioX(); desenhar(); }
        else if (b.dataset.etapa) mostrarEtapa(+b.dataset.etapa);
        else if (b.dataset.plano) {
            const p = planos[b.dataset.plano]; p.visible = !p.visible;
            b.setAttribute('aria-pressed', String(p.visible)); desenhar();
        }
    });
    el('#cena-opacidade').addEventListener('input', (e) => {
        const v = +e.target.value; el('#cena-opacidade-v').textContent = v.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
        Object.values(planos).forEach((p) => { p.material.opacity = v; }); desenhar();
    });
    // atalhos do Blender com o foco na vista
    const area = el('.cena-vista');
    area.addEventListener('keydown', (e) => {
        const num = e.code.startsWith('Numpad') ? e.code.slice(6) : (/^Digit[1357]$/.test(e.code) ? e.code.slice(5) : null);
        if (e.altKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); raioX = !raioX; aplicarRaioX(); return desenhar(); }
        if (num === '1') { e.preventDefault(); vista('frente'); }
        else if (num === '3') { e.preventDefault(); vista('direita'); }
        else if (num === '7') { e.preventDefault(); vista('topo'); }
        else if (num === '5') { e.preventDefault(); alternarPerspOrto(); }
    });
    canvas.addEventListener('pointerdown', () => area.focus({ preventScroll: true }));

    mostrarEtapa(3);
    atualizarHud();
}
