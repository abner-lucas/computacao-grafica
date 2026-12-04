/*
 * cena-pote.js: o pote com tampa do exemplo dentro de um viewport no estilo do Blender,
 * cercado pelas três vistas recortadas da folha de exemplo (exemplo/*.png).
 * Na página fica pequeno e parado; ao clicar, abre num <dialog> para navegar.
 *
 * Escala da folha: 1 quadrado = 10 cm, cada vista tem 1,9 m e o cruzamento vermelho é a origem.
 * Coordenadas: three usa Y para cima. Blender (x, y, z) = three (x, z, -y).
 * Mesmo padrão de laboratorio-blueprints/cena.js.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const raiz = document.getElementById('cena-pote');
if (raiz) iniciar(raiz);

function iniciar(raiz) {
    const el = (s) => raiz.querySelector(s);
    const canvas = el('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    const cena = new THREE.Scene();
    cena.background = new THREE.Color(0x3d3d3d);

    // grade de 1 m e eixos como no Blender: X vermelho, Y verde; Z azul só nas vistas laterais
    cena.add(new THREE.GridHelper(20, 20, 0x555555, 0x4a4a4a));
    const linha = (cor, a, b) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: cor })); cena.add(l); return l; };
    linha(0xff3352, new THREE.Vector3(-10, 0.002, 0), new THREE.Vector3(10, 0.002, 0));
    linha(0x8bdc00, new THREE.Vector3(0, 0.002, -10), new THREE.Vector3(0, 0.002, 10));
    const eixoZ = linha(0x2890ff, new THREE.Vector3(0, -10, 0), new THREE.Vector3(0, 10, 0));
    eixoZ.visible = false;

    cena.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 1.4); sol.position.set(3, 5, 4); cena.add(sol);

    // ---------- as três vistas da folha de exemplo, 1,9 m cada ----------
    const LADO = 1.9, tex = new THREE.TextureLoader(), planos = {};
    const CONF = {
        frente: { pos: [0, 0, -1.2], rot: [0, 0, 0] },                 // Blender y = +1,2: atrás do pote visto de Num 1
        lado: { pos: [-1.2, 0, 0], rot: [0, Math.PI / 2, 0] },        // Blender x = -1,2: atrás do pote visto de Num 3
        topo: { pos: [0, -0.8, 0], rot: [-Math.PI / 2, 0, 0] },       // Blender z = -0,8: embaixo do pote visto de Num 7
    };
    for (const [k, c] of Object.entries(CONF)) {
        const t = tex.load(`exemplo/${k}.png?v=1`, () => desenhar());
        t.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(LADO, LADO), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
        m.position.set(...c.pos); m.rotation.set(...c.rot); m.renderOrder = -1;
        cena.add(m); planos[k] = m;
    }

    // ---------- o pote, nas medidas da folha (m; alturas em Blender z = three y) ----------
    const matModelo = new THREE.MeshStandardMaterial({ color: 0xb4b4b4, roughness: 0.7, metalness: 0 });
    const matArestas = new THREE.LineBasicMaterial({ color: 0x111111 });
    const pote = new THREE.Group();
    const peca = (geo, x, y, z) => {
        const m = new THREE.Mesh(geo, matModelo); m.position.set(x, y, z); pote.add(m);
        const a = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), matArestas); a.position.copy(m.position); pote.add(a);
    };
    peca(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 32), 0, -0.125, 0);     // corpo: r 5 quadrados, z -5,75 a 3,25
    peca(new THREE.CylinderGeometry(0.56, 0.56, 0.1, 32), 0, 0.375, 0);    // tampa: r 5,6, z 3,25 a 4,25
    peca(new THREE.CylinderGeometry(0.12, 0.12, 0.15, 16), 0, 0.5, 0);     // pegador: r 1,2, z 4,25 a 5,75
    for (const s of [1, -1]) peca(new THREE.BoxGeometry(0.2, 0.1, 0.3), s * 0.6, 0.05, 0); // alças: x 5 a 7, z 0 a 1, y ±1,5
    cena.add(pote);
    let raioX = false;
    function aplicarRaioX() {
        matModelo.transparent = raioX; matModelo.opacity = raioX ? 0.35 : 1; matModelo.depthWrite = !raioX; matModelo.needsUpdate = true;
        el('[data-acao="raiox"]').setAttribute('aria-pressed', String(raioX));
    }

    // ---------- câmera: perspectiva livre ou vistas ortográficas ----------
    const persp = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
    const orto = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 100);
    let cam = persp, vistaNome = 'User Perspective';
    persp.position.set(2.7, 1.7, 3.1);
    const controles = new OrbitControls(persp, canvas);
    controles.target.set(0, -0.05, 0); controles.enableDamping = false; controles.enabled = false;
    persp.lookAt(controles.target);
    controles.addEventListener('change', () => { if (cam !== persp) voltarPersp(); desenhar(); });
    function voltarPersp() { cam = persp; vistaNome = 'User Perspective'; eixoZ.visible = false; atualizarHud(); }
    function vista(qual) {
        // ortográfica centrada na origem com a altura de uma vista (1,9 m) no quadro, como a imagem de referência no Blender
        const d = 10;
        orto.position.set(...{ frente: [0, 0, d], direita: [d, 0, 0], topo: [0, d, 0] }[qual]);
        orto.up.set(...(qual === 'topo' ? [0, 0, -1] : [0, 1, 0])); orto.lookAt(0, 0, 0);
        cam = orto; eixoZ.visible = qual !== 'topo';
        vistaNome = { frente: 'Front Orthographic', direita: 'Right Orthographic', topo: 'Ortográfica do Topo' }[qual];
        atualizarHud(); desenhar();
    }
    function alternarPerspOrto() {
        if (cam === orto) { voltarPersp(); desenhar(); return; }
        orto.position.copy(persp.position); orto.up.set(0, 1, 0); orto.lookAt(controles.target);
        cam = orto; vistaNome = 'User Orthographic'; atualizarHud(); desenhar();
    }
    function atualizarHud() {
        el('.cena-hud').textContent = `${vistaNome}\n(1) Collection | Pote`;
        raiz.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(cam === orto && vistaNome.startsWith({ frente: 'Front', direita: 'Right', topo: 'Ortográfica do Topo' }[b.dataset.vista]))));
    }

    let pedido = 0;
    function desenhar() {
        if (pedido) return;
        pedido = requestAnimationFrame(() => {
            pedido = 0;
            const r = canvas.getBoundingClientRect(); if (!r.width) return;
            renderer.setSize(r.width, r.height, false);
            const asp = r.width / r.height, h = 1.0;
            persp.aspect = asp; persp.zoom = Math.min(1, asp * 1.1); persp.updateProjectionMatrix(); // tela em pé: afasta para caber o pote
            orto.top = h; orto.bottom = -h; orto.left = -h * asp; orto.right = h * asp; orto.updateProjectionMatrix();
            renderer.render(cena, cam);
        });
    }
    new ResizeObserver(desenhar).observe(canvas);

    // ---------- pequeno na página, grande no pop-up ----------
    const lugar = raiz.parentElement, prox = raiz.nextSibling;
    const dialogo = document.getElementById('pote-dialogo'), area = el('.cena-vista');
    function abrir() {
        dialogo.querySelector('.pote-dialogo-corpo').prepend(raiz);
        raiz.classList.add('aberta'); controles.enabled = true;
        dialogo.showModal(); area.focus({ preventScroll: true }); desenhar();
    }
    dialogo.addEventListener('close', () => {
        lugar.insertBefore(raiz, prox);
        raiz.classList.remove('aberta'); controles.enabled = false;
        persp.position.set(2.7, 1.7, 3.1); controles.target.set(0, -0.05, 0); controles.update();
        voltarPersp(); desenhar();
        el('.pote-abrir').focus({ preventScroll: true });
    });
    dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(); }); // clique fora fecha

    raiz.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.classList.contains('pote-abrir')) abrir();
        else if (b.dataset.vista) vista(b.dataset.vista);
        else if (b.dataset.acao === 'persp') alternarPerspOrto();
        else if (b.dataset.acao === 'raiox') { raioX = !raioX; aplicarRaioX(); desenhar(); }
        else if (b.dataset.plano) {
            const p = planos[b.dataset.plano]; p.visible = !p.visible;
            b.setAttribute('aria-pressed', String(p.visible)); desenhar();
        }
    });
    // atalhos do Blender com o foco na vista (só no pop-up)
    area.addEventListener('keydown', (e) => {
        if (!raiz.classList.contains('aberta')) return;
        const num = e.code.startsWith('Numpad') ? e.code.slice(6) : (/^Digit[1357]$/.test(e.code) ? e.code.slice(5) : null);
        if (e.altKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); raioX = !raioX; aplicarRaioX(); return desenhar(); }
        if (num === '1') { e.preventDefault(); vista('frente'); }
        else if (num === '3') { e.preventDefault(); vista('direita'); }
        else if (num === '7') { e.preventDefault(); vista('topo'); }
        else if (num === '5') { e.preventDefault(); alternarPerspOrto(); }
    });
    canvas.addEventListener('pointerdown', () => area.focus({ preventScroll: true }));

    atualizarHud();
    desenhar();
}
