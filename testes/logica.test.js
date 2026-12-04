// Testes da lógica do portal: node --test testes/
const test = require('node:test');
const assert = require('node:assert/strict');
const CG = require('../logica.js');

const perto = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('matriz identidade não altera o ponto', () => {
    assert.deepEqual(CG.m4.transformar(CG.m4.identidade(), [1, 2, 3]), [1, 2, 3]);
});

test('ordem importa: transladar depois girar ≠ girar depois transladar', () => {
    const T = CG.m4.translacao(2, 0, 0), R = CG.m4.rotacaoZ(90);
    const a = CG.m4.transformar(CG.m4.multiplicar(T, R), [1, 0, 0]); // gira, depois translada
    const b = CG.m4.transformar(CG.m4.multiplicar(R, T), [1, 0, 0]); // translada, depois gira
    perto(a[0], 2); perto(a[1], 1);
    perto(b[0], 0); perto(b[1], 3);
});

test('ponto no centro da vista vai para o centro da tela; near e far viram -1 e 1', () => {
    const cam = { fov: 60, aspecto: 1, perto: 1, longe: 10 };
    const r = CG.projetar([0, 0, -5], cam);
    assert.equal(r.recorte, null);
    perto(r.ndc[0], 0); perto(r.ndc[1], 0);
    perto(CG.projetar([0, 0, -1], cam).ndc[2], -1);
    perto(CG.projetar([0, 0, -10], cam).ndc[2], 1);
    assert.deepEqual(CG.paraTela([0, 0], 200, 100), [100, 50]);
});

test('perspectiva: o dobro da distância, metade do tamanho na tela', () => {
    perto(CG.fracaoNaTela(1, 4, 60) / CG.fracaoNaTela(1, 8, 60), 2);
});

test('recorte por near, far e campo de visão', () => {
    const cam = { fov: 60, aspecto: 1, perto: 1, longe: 10 };
    assert.equal(CG.projetar([0, 0, -0.5], cam).recorte, 'perto');
    assert.equal(CG.projetar([0, 0, -12], cam).recorte, 'longe');
    assert.equal(CG.projetar([20, 0, -5], cam).recorte, 'lado');
    // FOV maior "enxerga" o ponto que estava de lado
    assert.equal(CG.projetar([4, 0, -5], { ...cam, fov: 120 }).recorte, null);
});

test('segmento recortado entre near e far', () => {
    const s = CG.recortarSegmento([0, 0, 0], [0, 0, -20], 1, 10);
    perto(s[0][2], -1); perto(s[1][2], -10);
    assert.equal(CG.recortarSegmento([0, 0, -11], [0, 0, -15], 1, 10), null);
});

test('cubo e avião: Euler V − A + F = 2', () => {
    const c = CG.cubo();
    assert.equal(c.vertices.length, 8);
    assert.equal(CG.arestas(c.faces).length, 12);
    assert.equal(CG.euler(c), 2);
});

test('rasterização: triângulo metade de um quadrado 4×4 cobre os pixels cujo centro está dentro', () => {
    const px = CG.rasterizar([[0, 0, 0], [4, 0, 0], [0, 4, 0]], 10, 10);
    assert.equal(px.length, 10); // 4 + 3 + 2 + 1
    assert.equal(CG.rasterizar([[0, 0, 0], [1, 1, 0], [2, 2, 0]], 10, 10).length, 0);
});

test('buffer de profundidade: o mais perto vence mesmo desenhado primeiro', () => {
    const quad = (z) => [[0, 0, z], [8, 0, z], [0, 8, z]];
    const cena = [{ id: 'perto', vertices: quad(1) }, { id: 'longe', vertices: quad(5) }];
    const semZ = CG.desenharCena(cena, 8, 8, false);
    const comZ = CG.desenharCena(cena, 8, 8, true);
    assert.equal(semZ.cor[0], 'longe');   // pintor: o último sobrescreve
    assert.equal(comZ.cor[0], 'perto');   // z-buffer: o mais perto fica
    assert.ok(comZ.conta.descartados > 0);
    assert.equal(semZ.conta.descartados, 0);
});

test('raio no centro acerta a esfera; luz de frente ilumina, por trás não', () => {
    const cena = CG.cenaPadrao();
    const t = CG.intersecaoEsfera([0, 0, 4], [0, 0, -1], [0, 0, 0], 1);
    perto(t, 3);
    const deFrente = CG.lancarRaio([0, 0, 4], [0, 0, -1], cena, { luz: [0, 0, 1], ambiente: 0, sombra: false });
    const porTras = CG.lancarRaio([0, 0, 4], [0, 0, -1], cena, { luz: [0, 0, -1], ambiente: 0.1, sombra: false });
    assert.equal(deFrente.objeto, 'esfera');
    perto(deFrente.intensidade, 1);
    perto(porTras.intensidade, 0.1);
});

test('raio de sombra: o chão embaixo da esfera fica escuro com a luz de cima', () => {
    const cena = CG.cenaPadrao();
    const luz = CG.direcaoLuz(0, 90);
    const dir = CG.v.normalizar(CG.v.sub([0, -1, 0.8], [0, -0.9, 3])); // mira no chão logo abaixo da esfera
    const com = CG.lancarRaio([0, -0.9, 3], dir, cena, { luz, ambiente: 0.2, sombra: true });
    const sem = CG.lancarRaio([0, -0.9, 3], dir, cena, { luz, ambiente: 0.2, sombra: false });
    assert.equal(com.objeto, 'chao');
    assert.equal(com.sombra, true);
    perto(com.intensidade, 0.2);
    assert.ok(sem.intensidade > 0.9);
});

test('direção da luz é unitária e formata com vírgula', () => {
    perto(CG.v.norma(CG.direcaoLuz(37, 21)), 1);
    assert.equal(CG.fmt(0.5), '0,50');
});


/* ---------- imagem, 2D, framebuffer e Phong ---------- */
const img = { w: 2, h: 1, px: [[0, 0, 0], [200, 100, 50]] };

test('ampliar ×1 não muda nada; vizinho só copia valores existentes', () => {
    for (const m of ['vizinho', 'bilinear', 'bicubica']) assert.deepEqual(CG.ampliar(img, 1, m).px.map((p) => p.map(Math.round)), img.px);
    const v = CG.ampliar(img, 4, 'vizinho');
    assert.equal(v.w, 8);
    assert.ok(v.px.every((p) => p[0] === 0 || p[0] === 200));
});

test('bilinear no meio de dois pixels dá a média', () => {
    assert.deepEqual(CG.amostrar(img, 1, 0.5, 'bilinear'), [100, 50, 25]);
    assert.ok([0, 200].includes(CG.amostrar(img, 1, 0.5, 'vizinho')[0]));
});

test('anti-aliasing: 1 amostra só dá 0 ou 1; 4×4 amostras dá frações na borda', () => {
    const sem = CG.coberturaLinha([0, 0], [10, 3], 1.2, 10, 4, 1);
    const com = CG.coberturaLinha([0, 0], [10, 3], 1.2, 10, 4, 4);
    assert.ok(sem.every((c) => c === 0 || c === 1));
    assert.ok(com.some((c) => c > 0 && c < 1));
});

test('2D: girar 90° leva (1, 0) a (0, 1); polar de (0, 2) é r = 2, θ = 90°', () => {
    const p = CG.m3.aplicar(CG.m3.rotacao(90), [1, 0]);
    perto(p[0], 0); perto(p[1], 1);
    const q = CG.polar(0, 2);
    perto(q.r, 2); perto(q.theta, 90);
    perto(CG.polar(-1, 0).theta, 180);
});

test('framebuffer: com V-Sync a tela mostra um quadro só; sem V-Sync a 144 fps mistura quadros', () => {
    const linhas = (vs, fps) => new Set([...Array(100).keys()].map((y) => CG.quadroNaLinha(y, 100, 1, fps, vs)));
    assert.equal(linhas(true, 144).size, 1);
    assert.ok(linhas(false, 144).size >= 2);
    assert.ok(linhas(false, 30).size <= 2);
});

test('Phong: brilho especular aparece quando o reflexo aponta para o olho', () => {
    const cena = CG.cenaPadrao();
    const op = { luz: [0, 0, 1], ambiente: 0, sombra: false, especular: 0.6, brilho: 16 };
    const r = CG.lancarRaio([0, 0, 4], [0, 0, -1], cena, op);
    perto(r.especular, 0.6);
    assert.equal(r.intensidade, 1);
    const lado = CG.lancarRaio([0, 0, 4], [0, 0, -1], cena, { ...op, luz: CG.direcaoLuz(80, 0) });
    assert.ok(lado.especular < 0.01);
});

test('cilindro de 12 lados: V − A + F = 2', () => {
    const c = CG.cilindro(12);
    assert.equal(c.vertices.length, 24);
    assert.equal(CG.euler(c), 2);
});

test('comprimento focal do Blender vira campo de visão vertical', () => {
    perto(CG.fovDeFocal(18, 1), 90, 1e-9);           // 36 mm de sensor a 18 mm: 90° quando a tela é quadrada
    perto(CG.fovDeFocal(50, 16 / 9), 22.895, 1e-3);   // padrão do Blender em 1920 × 1080
    assert.ok(CG.fovDeFocal(85, 1.5) < CG.fovDeFocal(24, 1.5)); // teleobjetiva fecha o quadro
});

test('homografia leva os 4 cantos onde devem ir e corrige a perspectiva da foto', () => {
    const folha = [[0, 0], [100, 0], [100, 50], [0, 50]];
    const foto = [[12, 8], [190, 20], [175, 120], [5, 98]];            // folha fotografada torta
    const H = CG.homografia(folha, foto);
    folha.forEach((p, i) => { const q = CG.aplicarHomografia(H, p); perto(q[0], foto[i][0], 1e-6); perto(q[1], foto[i][1], 1e-6); });
    const volta = CG.homografia(foto, folha);                           // ida e volta devolve o ponto
    const m = CG.aplicarHomografia(volta, CG.aplicarHomografia(H, [30, 20]));
    perto(m[0], 30, 1e-6); perto(m[1], 20, 1e-6);
    assert.throws(() => CG.homografia(folha, [[0, 0], [1, 1], [2, 2], [3, 3]]));
});

test('homografia com 8 marcas: exata sem ruído e mais estável que só 4 cantos quando os cliques erram', () => {
    const H0 = CG.homografia([[0, 0], [100, 0], [100, 50], [0, 50]], [[12, 8], [190, 20], [175, 120], [5, 98]]);
    const folha = [[0, 0], [100, 0], [100, 50], [0, 50], [0, 25], [100, 25], [50, 0], [50, 50]];
    const foto = folha.map((p) => CG.aplicarHomografia(H0, p));
    const H = CG.homografia(folha, foto);
    folha.forEach((p, i) => { const q = CG.aplicarHomografia(H, p); perto(q[0], foto[i][0], 1e-6); perto(q[1], foto[i][1], 1e-6); });
    // ruído fixo de ±1,5 px em cada marca: o erro no meio da folha cai com mais marcas
    const ruido = [[1.5, -1], [-1.5, 1], [1, 1.5], [-1, -1.5], [1.5, 1.5], [-1.5, -1.5], [1, -1], [-1, 1]];
    const sujo = foto.map((p, i) => [p[0] + ruido[i][0], p[1] + ruido[i][1]]);
    const certo = CG.aplicarHomografia(H0, [50, 25]);
    const erro = (H) => { const q = CG.aplicarHomografia(H, [50, 25]); return Math.hypot(q[0] - certo[0], q[1] - certo[1]); };
    assert.ok(erro(CG.homografia(folha, sujo)) < erro(CG.homografia(folha.slice(0, 4), sujo.slice(0, 4))));
});

test('cliques em qualquer ordem viram SE, SD, ID, IE', () => {
    assert.deepEqual(CG.ordenarCantos([[90, 95], [10, 5], [5, 90], [95, 8]]), [[10, 5], [95, 8], [90, 95], [5, 90]]);
});
