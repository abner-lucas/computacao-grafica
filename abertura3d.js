/*
 * abertura3d.js: cena da abertura.
 * O aviãozinho do projeto 01 (01-pagina-com-3d/aviaozinho.glb) passa pelas etapas do
 * pipeline: vértices → arestas → faces → luz. Enquanto o .glb (≈5 MB) carrega, a cena
 * mostra um icosaedro. Sem WebGL, um plano B em canvas 2D usa a lógica de logica.js.
 */
const el = document.getElementById('cena3d');
const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODOS = ['vertices', 'arestas', 'faces', 'luz'];
const NOMES = { vertices: 'vértices', arestas: 'arestas', faces: 'faces', luz: 'luz' };
const botoes = [...document.querySelectorAll('.etapas button')];
const grupoEtapas = document.querySelector('.etapas');
const botaoAuto = document.getElementById('pipeline-auto');
const log = document.getElementById('log');
const fmtN = (n) => n.toLocaleString('pt-BR');

let modo = 'vertices', automatico = !reduzir, ultimaTroca = 0, aplicarModo = () => {}, redesenhar = () => {};

function escreverLog(html) {
    if (!log) return;
    const li = document.createElement('li');
    li.innerHTML = html;
    log.appendChild(li);
    while (log.children.length > 2) log.firstElementChild.remove();
}
function escolher(novo, origem) {
    modo = novo;
    botoes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === novo)));
    window.CGUI && CGUI.posicionarCursor(grupoEtapas, botoes.find((b) => b.dataset.modo === novo));
    const hud = document.getElementById('hud-modo');
    if (hud) hud.textContent = NOMES[novo];
    aplicarModo(novo);
    if (origem !== 'silencio') escreverLog(`<span class="ok">[ OK ]</span> ${NOMES[novo]}`);
    redesenhar();
}
botoes.forEach((b) => b.addEventListener('click', () => {
    automatico = false; botaoAuto?.setAttribute('aria-pressed', 'false');
    if (botaoAuto) botaoAuto.textContent = 'manual · voltar ao automático';
    escolher(b.dataset.modo);
}));
botaoAuto?.addEventListener('click', () => {
    automatico = !automatico;
    botaoAuto.setAttribute('aria-pressed', String(automatico));
    botaoAuto.textContent = automatico ? 'automático' : 'manual · voltar ao automático';
});
addEventListener('resize', () => window.CGUI && CGUI.posicionarCursor(grupoEtapas, botoes.find((b) => b.dataset.modo === modo)));
if (document.fonts) document.fonts.ready.then(() => escolher(modo, 'silencio'));

/* laço único, pausado fora da tela ou com a aba escondida */
let visivel = true;
new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(el);
function iniciarLaco(quadro) {
    let antes = performance.now(), quadros = 0, ultimoFps = antes;
    const fps = document.getElementById('n-fps');
    (function laco(agora) {
        requestAnimationFrame(laco);
        if (!visivel || document.hidden) return;
        if (automatico && agora - ultimaTroca > 2800) {
            ultimaTroca = agora;
            escolher(MODOS[(MODOS.indexOf(modo) + 1) % MODOS.length]);
        }
        quadro(agora / 1000, (agora - antes) / 1000);
        antes = agora; quadros++;
        if (fps && agora - ultimoFps > 500) { fps.textContent = Math.round(quadros * 1000 / (agora - ultimoFps)); quadros = 0; ultimoFps = agora; }
    })(antes);
}

function contar(v, t) {
    document.getElementById('n-vert').textContent = fmtN(v);
    document.getElementById('n-tri').textContent = fmtN(t);
}

/* ================= cena WebGL com Three.js ================= */
async function iniciarThree() {
    const THREE = await import('three');
    const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');

    const teste = document.createElement('canvas');
    if (!(teste.getContext('webgl2') || teste.getContext('webgl'))) throw new Error('sem WebGL');

    const renderizador = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderizador.setPixelRatio(Math.min(2, devicePixelRatio));
    renderizador.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderizador.domElement);

    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.9, 7.5);
    const controles = new OrbitControls(camera, renderizador.domElement);
    controles.enableZoom = false; controles.enablePan = false; controles.enableDamping = true;
    controles.minPolarAngle = Math.PI * 0.25; controles.maxPolarAngle = Math.PI * 0.6;
    let mexendo = 0;
    controles.addEventListener('start', () => { mexendo = Infinity; });
    controles.addEventListener('end', () => { mexendo = performance.now() / 1000 + 4; });

    cena.add(new THREE.AmbientLight(0xffffff, 0.55));
    const sol = new THREE.DirectionalLight(0xfff1e0, 2.4); sol.position.set(4, 6, 5); cena.add(sol);
    const contra = new THREE.DirectionalLight(0x3ee6f0, 1.4); contra.position.set(-5, 2, -4); cena.add(contra);

    const pivo = new THREE.Group(); cena.add(pivo);
    const matPontos = new THREE.PointsMaterial({ color: 0xff3d5e, size: 0.035, sizeAttenuation: true });
    const matLinhas = new THREE.LineBasicMaterial({ color: 0x3ee6f0, transparent: true, opacity: 0.38 });
    // a cena agora fica sobre o fundo da página: as arestas mudam de tom com o tema
    const tomLinhas = () => { const esc = document.documentElement.dataset.tema === 'escuro'; matLinhas.color.set(esc ? 0x3ee6f0 : 0x007a85); matLinhas.opacity = esc ? 0.38 : 0.5; };
    tomLinhas();
    document.addEventListener('cg:tema', () => { tomLinhas(); redesenhar(); });
    const matNormal = new THREE.MeshNormalMaterial({ flatShading: true });
    const matOculto = new THREE.MeshBasicMaterial({ visible: false });
    let partes = [];

    function montar(objeto) {
        pivo.clear(); partes = [];
        // centraliza e coloca o modelo num tamanho padrão
        const caixa = new THREE.Box3().setFromObject(objeto);
        const tam = caixa.getSize(new THREE.Vector3()), centro = caixa.getCenter(new THREE.Vector3());
        const k = 3.45 / Math.max(tam.x, tam.y, tam.z);
        objeto.position.sub(centro.multiplyScalar(k)); objeto.scale.multiplyScalar(k);
        const embrulho = new THREE.Group(); embrulho.add(objeto); pivo.add(embrulho);
        let nv = 0, nt = 0;
        objeto.updateMatrixWorld(true);
        objeto.traverse((o) => {
            if (!o.isMesh) return;
            const g = o.geometry;
            nv += g.attributes.position.count;
            nt += (g.index ? g.index.count : g.attributes.position.count) / 3;
            const pontos = new THREE.Points(g, matPontos);
            const linhas = new THREE.LineSegments(new THREE.WireframeGeometry(g), matLinhas);
            o.add(pontos, linhas);
            partes.push({ malha: o, original: o.material, pontos, linhas });
        });
        contar(nv, Math.round(nt));
        aplicarModo(modo);
        return { nv, nt: Math.round(nt) };
    }
    aplicarModo = (m) => {
        for (const p of partes) {
            p.pontos.visible = m === 'vertices' || m === 'arestas';
            p.linhas.visible = m === 'arestas';
            p.malha.material = m === 'faces' ? matNormal : m === 'luz' ? p.original : matOculto;
        }
    };

    // enquanto o .glb não chega: um icosaedro
    const prov = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshStandardMaterial({ color: 0xff3d5e, roughness: 0.5, flatShading: true }));
    montar(prov);
    escreverLog('<span class="vai">[ .. ]</span> carregando aviaozinho.glb');

    new GLTFLoader().load(new URL('01-pagina-com-3d/aviaozinho.glb', document.baseURI).href, (gltf) => {
        gltf.scene.rotation.y = -Math.PI / 2;
        const { nv } = montar(gltf.scene);
        escreverLog(`<span class="ok">[ OK ]</span> aviaozinho.glb · ${fmtN(nv)} vértices`);
        redesenhar();
    }, undefined, () => escreverLog('<span class="vai">[ !! ]</span> .glb indisponível, usando icosaedro'));

    function ajustar() {
        const r = el.getBoundingClientRect();
        renderizador.setSize(r.width, r.height, false);
        camera.aspect = r.width / Math.max(1, r.height);
        // no desktop o texto fica à esquerda e o pipeline embaixo à direita: o modelo sobe livre acima do pipeline
        const largo = innerWidth > 1020;
        camera.setViewOffset(r.width, r.height, largo ? -r.width * 0.24 : 0, largo ? r.height * 0.19 : 0, r.width, r.height);
        camera.updateProjectionMatrix();
        redesenhar();
    }
    redesenhar = () => { if (reduzir) renderizador.render(cena, camera); };
    addEventListener('resize', ajustar);
    ajustar();

    if (reduzir) { controles.addEventListener('change', () => renderizador.render(cena, camera)); renderizador.render(cena, camera); return; }
    iniciarLaco((t) => {
        // oscila perto da vista de frente (nunca de costas)
        if (t > mexendo) pivo.rotation.y = Math.sin(t * 0.45) * 0.75;
        pivo.position.y = Math.sin(t * 1.1) * 0.08;
        controles.update();
        renderizador.render(cena, camera);
    });
}

/* ================= plano B: canvas 2D com logica.js ================= */
function iniciarPlanoB() {
    const CG = window.CG;
    if (!CG) return;
    const canvas = document.createElement('canvas');
    el.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const m = CG.aviao();
    const ar = CG.arestas(m.faces);
    contar(m.vertices.length, m.faces.length);
    escreverLog('<span class="vai">[ !! ]</span> sem WebGL: desenhando com logica.js');
    const luz = CG.direcaoLuz(30, 40);
    function quadro(t) {
        const r = el.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio);
        canvas.width = r.width * dpr; canvas.height = r.height * dpr;
        const w = canvas.width, h = canvas.height, largo = innerWidth > 1020;
        const P = CG.m4.perspectiva(38, w / h, 0.1, 50);
        const M = CG.m4.multiplicar(CG.m4.translacao(largo ? 1.6 : 0, 0, -5.5), CG.m4.multiplicar(CG.m4.rotacaoX(-15), CG.m4.multiplicar(CG.m4.rotacaoY(Math.sin(t * 0.45) * 45 - 20), CG.m4.escala(1.4, 1.4, 1.4))));
        const pc = m.vertices.map((p) => CG.m4.transformar(M, p));
        const pp = pc.map((p) => { const c = CG.m4.aplicar(P, p); return [(c[0] / c[3] + 1) * w / 2, (1 - c[1] / c[3]) * h / 2]; });
        ctx.clearRect(0, 0, w, h);
        if (modo === 'faces' || modo === 'luz') {
            const ordem = m.faces.map((f) => ({ f, z: f.reduce((s, i) => s + pc[i][2], 0) / f.length })).sort((a, b) => a.z - b.z);
            for (const { f } of ordem) {
                const n = CG.v.normalizar(CG.v.cross(CG.v.sub(pc[f[1]], pc[f[0]]), CG.v.sub(pc[f[2]], pc[f[0]])));
                const k = modo === 'luz' ? 0.2 + 0.8 * Math.abs(CG.v.dot(n, luz)) : 1;
                ctx.fillStyle = modo === 'luz' ? `rgb(${255 * k | 0},${61 * k | 0},${94 * k | 0})` : `rgb(${(n[0] * .5 + .5) * 255 | 0},${(n[1] * .5 + .5) * 255 | 0},${(n[2] * .5 + .5) * 255 | 0})`;
                ctx.beginPath(); f.forEach((i, j) => (j ? ctx.lineTo(...pp[i]) : ctx.moveTo(...pp[i]))); ctx.closePath(); ctx.fill();
            }
        }
        if (modo === 'arestas') { ctx.strokeStyle = 'rgba(62,230,240,.7)'; ctx.lineWidth = dpr; ctx.beginPath(); for (const [a, b] of ar) { ctx.moveTo(...pp[a]); ctx.lineTo(...pp[b]); } ctx.stroke(); }
        if (modo === 'vertices' || modo === 'arestas') { ctx.fillStyle = '#ff3d5e'; for (const p of pp) { ctx.beginPath(); ctx.arc(p[0], p[1], 4 * dpr, 0, 7); ctx.fill(); } }
    }
    redesenhar = () => { if (reduzir) quadro(0.6); };
    addEventListener('resize', () => quadro(0.6));
    if (reduzir) quadro(0.6); else iniciarLaco((t) => quadro(t));
}

if (el) {
    escolher('vertices', 'silencio');
    escreverLog('<span class="ok">[ OK ]</span> cena criada · câmera FOV 38°');
    iniciarThree().catch(() => { el.replaceChildren(); iniciarPlanoB(); });
}
