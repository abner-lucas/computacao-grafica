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
