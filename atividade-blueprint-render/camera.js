/*
 * camera.js: bancada de câmera e luz. A casinha do laboratório de blueprints
 * vista por uma câmera com Comprimento focal em mm, como no Blender (sensor 36 mm),
 * num quadro 16:9 igual ao render 1920 × 1080. Desenha só quando um controle muda.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const raiz = document.getElementById('bancada-camera');
if (raiz) iniciar(raiz);

function iniciar(raiz) {
    const el = (s) => raiz.querySelector(s);
    const ASPECTO = 16 / 9, ALTURA = 2.16, CENTRO = new THREE.Vector3(0, ALTURA / 2, 0); // casinha: 2,16 m de altura
    const canvas = el('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.shadowMap.enabled = true;

    const cena = new THREE.Scene();
    cena.background = new THREE.Color(0x2b2b2b);
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.9 }));
    chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);
    cena.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3a3a, 0.7));
    const sol = new THREE.DirectionalLight(0xffffff, 2.4);
    sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
    cena.add(sol, sol.target); sol.target.position.copy(CENTRO);

    const cam = new THREE.PerspectiveCamera(30, ASPECTO, 0.1, 200);
    const ent = { focal: el('#bc-focal'), dist: el('#bc-dist'), sol: el('#bc-sol'), alt: el('#bc-alt'), tercos: el('#bc-tercos') };
    const saida = el('#bc-saida');
    const fmt = (n, c = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });

    new GLTFLoader().load('../laboratorio-blueprints/kit/etapa4_final.glb?v=1', (g) => {
        g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = new THREE.MeshStandardMaterial({ color: 0xc89b6c, roughness: 0.7 }); } });
        cena.add(g.scene); desenhar();
    }, undefined, () => { saida.textContent = 'Não foi possível carregar o modelo da casinha.'; });

    function desenhar() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        const mm = +ent.focal.value, d = +ent.dist.value;
        cam.fov = window.CG.fovDeFocal(mm, ASPECTO);
        cam.updateProjectionMatrix();
        // câmera num ângulo de três quartos, um pouco acima, olhando para o centro da casinha
        cam.position.set(d * Math.sin(0.6), CENTRO.y + d * 0.25, d * Math.cos(0.6));
        cam.lookAt(CENTRO);
        const az = +ent.sol.value * Math.PI / 180, el_ = +ent.alt.value * Math.PI / 180;
        sol.position.set(Math.cos(el_) * Math.sin(az) * 10, Math.sin(el_) * 10 + CENTRO.y, Math.cos(el_) * Math.cos(az) * 10);
        renderer.render(cena, cam);
        raiz.classList.toggle('com-tercos', ent.tercos.checked);
        const ocupa = window.CG.fracaoNaTela(ALTURA, d, cam.fov) * 100;
        const tipo = mm < 35 ? 'grande-angular: mais cena e mais distorção nas bordas' : mm > 70 ? 'teleobjetiva: menos cena, formas mais "achatadas"' : 'normal: perto do olho humano';
        el('#bc-focal-v').textContent = `${mm} mm`;
        el('#bc-dist-v').textContent = `${fmt(d)} m`;
        el('#bc-sol-v').textContent = `${ent.sol.value}°`;
        el('#bc-alt-v').textContent = `${ent.alt.value}°`;
        saida.innerHTML = `Comprimento focal <b>${mm} mm</b> (${tipo}) · campo de visão vertical <b>${fmt(cam.fov)}°</b> · a casinha ocupa <b>${fmt(Math.min(ocupa, 999), 0)}%</b> da altura do quadro` +
            (ocupa > 95 ? ' <span class="aviso-c">· cortada: afaste a câmera ou diminua o Comprimento focal</span>' : ocupa < 30 ? ' <span class="aviso-c">· pequena demais: aproxime ou aumente o Comprimento focal</span>' : '');
    }
    Object.values(ent).forEach((i) => i.addEventListener('input', desenhar));
    el('[data-acao="padrao"]').addEventListener('click', () => { ent.focal.value = 50; ent.dist.value = 9; ent.sol.value = 40; ent.alt.value = 45; desenhar(); });
    new ResizeObserver(desenhar).observe(canvas);
}
