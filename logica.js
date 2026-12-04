/*
 * logica.js: matemática do portal de Computação Gráfica, sem DOM.
 * Funciona no navegador (window.CG) e no Node (require), por isso o formato UMD.
 * Coberto por testes em testes/logica.test.js (node --test testes/).
 *
 * Convenções (as mesmas do Three.js / OpenGL):
 *  - espaço da câmera: a câmera fica na origem e olha para -Z;
 *  - NDC (coordenadas normalizadas) vão de -1 a 1 em x, y e z;
 *  - na tela, y cresce para baixo.
 */
(function (raiz, fabrica) {
    if (typeof module === 'object' && module.exports) module.exports = fabrica();
    else raiz.CG = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const GRAU = Math.PI / 180;

    /* ---------- vetores [x, y, z] ---------- */
    const v = {
        soma: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
        sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
        escala: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
        dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        norma: (a) => Math.hypot(a[0], a[1], a[2]),
        normalizar(a) { const n = v.norma(a); return n === 0 ? [0, 0, 0] : [a[0] / n, a[1] / n, a[2] / n]; },
        lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    };

    /* ---------- matrizes 4×4 (linha a linha, 16 números) ---------- */
    const m4 = {
        identidade: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        multiplicar(a, b) {
            const r = new Array(16).fill(0);
            for (let i = 0; i < 4; i++)
                for (let j = 0; j < 4; j++)
                    for (let k = 0; k < 4; k++) r[i * 4 + j] += a[i * 4 + k] * b[k * 4 + j];
            return r;
        },
        translacao: (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1],
        escala: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
        rotacaoX(g) { const c = Math.cos(g * GRAU), s = Math.sin(g * GRAU); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1]; },
        rotacaoY(g) { const c = Math.cos(g * GRAU), s = Math.sin(g * GRAU); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]; },
        rotacaoZ(g) { const c = Math.cos(g * GRAU), s = Math.sin(g * GRAU); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
        /* Matriz de projeção em perspectiva (igual à PerspectiveCamera do Three.js). */
        perspectiva(fovGraus, aspecto, perto, longe) {
            const f = 1 / Math.tan((fovGraus * GRAU) / 2);
            const nf = 1 / (perto - longe);
            return [
                f / aspecto, 0, 0, 0,
                0, f, 0, 0,
                0, 0, (longe + perto) * nf, 2 * longe * perto * nf,
                0, 0, -1, 0,
            ];
        },
        /* Aplica a matriz a um ponto [x,y,z] (w = 1) e devolve [x,y,z,w]. */
        aplicar(m, p) {
            const [x, y, z] = p;
            return [
                m[0] * x + m[1] * y + m[2] * z + m[3],
                m[4] * x + m[5] * y + m[6] * z + m[7],
                m[8] * x + m[9] * y + m[10] * z + m[11],
                m[12] * x + m[13] * y + m[14] * z + m[15],
            ];
        },
        transformar(m, p) { const r = m4.aplicar(m, p); return [r[0], r[1], r[2]]; },
    };

    /* ---------- câmera ---------- */

    /*
     * Projeta um ponto já no espaço da câmera.
     * Devolve as coordenadas NDC e o motivo do recorte, se houver:
     *   'perto' (antes do near), 'longe' (depois do far), 'lado' (fora do campo de visão).
     */
    function projetar(p, cam) {
        const dist = -p[2]; // distância à frente da câmera
        if (dist < cam.perto) return { ndc: null, recorte: 'perto', dist };
        if (dist > cam.longe) return { ndc: null, recorte: 'longe', dist };
        const m = m4.perspectiva(cam.fov, cam.aspecto, cam.perto, cam.longe);
        const c = m4.aplicar(m, p);
        const ndc = [c[0] / c[3], c[1] / c[3], c[2] / c[3]];
        const fora = Math.abs(ndc[0]) > 1 || Math.abs(ndc[1]) > 1;
        return { ndc, recorte: fora ? 'lado' : null, dist };
    }

    /* NDC → pixel (y para baixo). */
    function paraTela(ndc, largura, altura) {
        return [(ndc[0] + 1) * 0.5 * largura, (1 - ndc[1]) * 0.5 * altura];
    }

    /* Fração da altura da tela ocupada por um objeto de altura h a uma distância d. */
    function fracaoNaTela(h, d, fovGraus) {
        return h / (2 * d * Math.tan((fovGraus * GRAU) / 2));
    }

    /* Comprimento focal do Blender (mm, sensor 36 mm na largura) → campo de visão vertical em graus. */
    /* ---------- folha de vistas da atividade ---------- */
    /*
     * Homografia: matriz 3×3 que leva os pontos [x, y] de origem nos de destino. Com 4 pontos é exata;
     * com mais, ajusta por mínimos quadrados (cada marca a mais dilui o erro de um clique ou de uma marca borrada).
     * Os pontos são normalizados (centro 0, distância média √2) para a conta não perder precisão.
     */
    function normalizacao(pts) {
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const d = pts.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / pts.length || 1;
        const k = Math.SQRT2 / d;
        return { k, cx, cy, pts: pts.map(([x, y]) => [(x - cx) * k, (y - cy) * k]) };
    }
    function homografia(de, para) {
        if (de.length < 4 || de.length !== para.length) throw new Error('são precisos pelo menos 4 pares de pontos');
        const n1 = normalizacao(de), n2 = normalizacao(para);
        // equações normais (Aᵀ A) h = Aᵀ b, 8 × 8
        const M = Array.from({ length: 8 }, () => new Array(8).fill(0)), v = new Array(8).fill(0);
        n1.pts.forEach(([x, y], i) => {
            const [u, w] = n2.pts[i];
            for (const [linha, alvo] of [[[x, y, 1, 0, 0, 0, -u * x, -u * y], u], [[0, 0, 0, x, y, 1, -w * x, -w * y], w]])
                for (let r = 0; r < 8; r++) { v[r] += linha[r] * alvo; for (let c = 0; c < 8; c++) M[r][c] += linha[r] * linha[c]; }
        });
        for (let c = 0; c < 8; c++) {
            let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
            [M[c], M[p]] = [M[p], M[c]]; [v[c], v[p]] = [v[p], v[c]];
            if (Math.abs(M[c][c]) < 1e-9) throw new Error('pontos alinhados: não formam um quadrilátero');
            for (let r = 0; r < 8; r++) if (r !== c) {
                const f = M[r][c] / M[c][c];
                for (let k = c; k < 8; k++) M[r][k] -= f * M[c][k];
                v[r] -= f * v[c];
            }
        }
        const h = [...v.map((val, i) => val / M[i][i]), 1];
        // desfaz a normalização: H = T2⁻¹ · Hn · T1
        const T1 = [n1.k, 0, -n1.k * n1.cx, 0, n1.k, -n1.k * n1.cy, 0, 0, 1];
        const T2i = [1 / n2.k, 0, n2.cx, 0, 1 / n2.k, n2.cy, 0, 0, 1];
        const mul = (A, B) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]));
        const H = mul(T2i, mul(h, T1));
        return H.map((x) => x / H[8]);
    }
    function aplicarHomografia(H, [x, y]) {
        const d = H[6] * x + H[7] * y + H[8];
        return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d];
    }
    /* Ordena 4 cliques em qualquer ordem: superior esquerdo, superior direito, inferior direito, inferior esquerdo. */
    function ordenarCantos(p) {
        const s = [...p].sort((a, b) => a[1] - b[1]);
        const [se, sd] = s.slice(0, 2).sort((a, b) => a[0] - b[0]);
        const [ie, id] = s.slice(2).sort((a, b) => a[0] - b[0]);
        return [se, sd, id, ie];
    }

    function fovDeFocal(mm, aspecto, sensor = 36) {
        return 2 * Math.atan(sensor / 2 / mm / aspecto) / GRAU;
    }

    /*
     * Recorta o segmento a–b (espaço da câmera) entre os planos near e far.
     * Devolve [a', b'] ou null se o segmento inteiro está fora.
     */
    function recortarSegmento(a, b, perto, longe) {
        let t0 = 0, t1 = 1;
        const da = -a[2], db = -b[2];
        const limites = [
            [da - perto, db - perto], // precisa ser >= 0
            [longe - da, longe - db],
        ];
        for (const [fa, fb] of limites) {
            if (fa < 0 && fb < 0) return null;
            if (fa < 0 || fb < 0) {
                const t = fa / (fa - fb);
                if (fa < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
            }
        }
        if (t0 > t1) return null;
        return [v.lerp(a, b, t0), v.lerp(a, b, t1)];
    }

    /* ---------- malhas ---------- */

    function cubo(lado = 1) {
        const s = lado / 2;
        const vertices = [
            [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
            [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s],
        ];
        const faces = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]];
        return { vertices, faces };
    }

    /* Avião de papel/brinquedo bem simples (miniatura do projeto 01). */
    function aviao() {
        const vertices = [
            [0, 0, -1.4], [0.18, 0, 0.9], [-0.18, 0, 0.9], [0, 0.22, 0.9], // fuselagem
            [1.3, 0, 0.35], [-1.3, 0, 0.35], [0, 0, -0.2], // asas
            [0, 0.6, 1.05], [0.45, 0.05, 1.05], [-0.45, 0.05, 1.05], // leme e estabilizadores
        ];
        const faces = [[0, 1, 3], [0, 3, 2], [0, 2, 1], [6, 4, 1], [6, 2, 5], [3, 1, 7], [1, 8, 3], [2, 3, 9]];
        return { vertices, faces };
    }

    /* Lista de arestas únicas a partir das faces. */
    function arestas(faces) {
        const vistas = new Set(), lista = [];
        for (const f of faces)
            for (let i = 0; i < f.length; i++) {
                const a = f[i], b = f[(i + 1) % f.length];
                const k = a < b ? a + '-' + b : b + '-' + a;
                if (!vistas.has(k)) { vistas.add(k); lista.push([a, b]); }
            }
        return lista;
    }

    /* Característica de Euler: V − A + F (vale 2 para sólidos sem furos). */
    function euler(malha) {
        return malha.vertices.length - arestas(malha.faces).length + malha.faces.length;
    }

    /* ---------- conversão por varredura e buffer de profundidade ---------- */

    function aresta(a, b, px, py) { return (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]); }

    /*
     * Rasteriza um triângulo em coordenadas de pixel: [[x,y,z], ...].
     * Um pixel entra se o seu centro (x+0,5, y+0,5) está dentro do triângulo.
     * A profundidade z é interpolada por coordenadas baricêntricas.
     */
    function rasterizar(tri, largura, altura) {
        const [a, b, c] = tri;
        const area = aresta(a, b, c[0], c[1]);
        if (area === 0) return [];
        const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
        const maxX = Math.min(largura - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
        const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
        const maxY = Math.min(altura - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
        const pixels = [];
        for (let y = minY; y <= maxY; y++)
            for (let x = minX; x <= maxX; x++) {
                const px = x + 0.5, py = y + 0.5;
                const w0 = aresta(b, c, px, py) / area;
                const w1 = aresta(c, a, px, py) / area;
                const w2 = aresta(a, b, px, py) / area;
                if (w0 >= 0 && w1 >= 0 && w2 >= 0) pixels.push({ x, y, z: w0 * a[2] + w1 * b[2] + w2 * c[2] });
            }
        return pixels;
    }

    /*
     * Desenha triângulos em ordem, com ou sem buffer de profundidade.
     * triangulos: [{ id, vertices: [[x,y,z]×3] }]; z menor = mais perto.
     * Devolve a imagem (id por pixel), o buffer de profundidade e as contagens.
     */
    function desenharCena(triangulos, largura, altura, usarZ) {
        const n = largura * altura;
        const cor = new Array(n).fill(null);
        const prof = new Array(n).fill(Infinity);
        const conta = { pintados: 0, sobrescritos: 0, descartados: 0 };
        const linhas = []; // eventos por linha de varredura, para a animação
        for (const t of triangulos) {
            for (const p of rasterizar(t.vertices, largura, altura)) {
                const i = p.y * largura + p.x;
                let acao;
                if (usarZ && p.z >= prof[i]) acao = 'descartado';
                else {
                    acao = cor[i] === null ? 'pintado' : 'sobrescrito';
                    cor[i] = t.id; prof[i] = p.z;
                }
                conta[acao === 'pintado' ? 'pintados' : acao === 'sobrescrito' ? 'sobrescritos' : 'descartados']++;
                linhas.push({ x: p.x, y: p.y, id: t.id, z: p.z, acao });
            }
        }
        return { cor, prof, conta, eventos: linhas };
    }

    /* ---------- raycasting e iluminação (um rayshader mínimo) ---------- */

    function intersecaoEsfera(origem, dir, centro, raio) {
        const oc = v.sub(origem, centro);
        const b = v.dot(oc, dir);
        const c = v.dot(oc, oc) - raio * raio;
        const disc = b * b - c;
        if (disc < 0) return null;
        const r = Math.sqrt(disc);
        const t = -b - r > 1e-6 ? -b - r : -b + r;
        return t > 1e-6 ? t : null;
    }

    /* Plano horizontal y = altura. */
    function intersecaoPlano(origem, dir, altura) {
        if (Math.abs(dir[1]) < 1e-9) return null;
        const t = (altura - origem[1]) / dir[1];
        return t > 1e-6 ? t : null;
    }

    /* Direção que aponta PARA a luz, a partir do azimute e da elevação (graus). */
    function direcaoLuz(azimute, elevacao) {
        const a = azimute * GRAU, e = elevacao * GRAU;
        return v.normalizar([Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)]);
    }

    const lambert = (normal, luz) => Math.max(0, v.dot(normal, luz));

    /* Cena padrão do laboratório: esfera sobre um chão, câmera em z = 4 olhando para -Z. */
    function cenaPadrao() {
        return { esfera: { centro: [0, 0, 0], raio: 1 }, chao: -1, camera: [0, 0.35, 4], fov: 50 };
    }

    /* Raio que sai da câmera e passa pelo centro do pixel (px, py). */
    function raioDoPixel(px, py, largura, altura, cena) {
        const asp = largura / altura;
        const k = Math.tan((cena.fov * GRAU) / 2);
        const x = ((px + 0.5) / largura * 2 - 1) * k * asp;
        const y = (1 - (py + 0.5) / altura * 2) * k;
        return { origem: cena.camera, dir: v.normalizar([x, y - 0.08, -1]) };
    }

    /*
     * Lança um raio e devolve o que ele encontrou e quanto de luz chega lá.
     * opcoes: { luz: [x,y,z], ambiente: 0..1, sombra: bool }
     */
    function lancarRaio(origem, dir, cena, opcoes) {
        const te = intersecaoEsfera(origem, dir, cena.esfera.centro, cena.esfera.raio);
        const tp = intersecaoPlano(origem, dir, cena.chao);
        let objeto = null, t = null;
        if (te !== null && (tp === null || te < tp)) { objeto = 'esfera'; t = te; }
        else if (tp !== null && tp < 40) { objeto = 'chao'; t = tp; }
        if (!objeto) return { objeto: null, intensidade: 0 };
        const ponto = v.soma(origem, v.escala(dir, t));
        const normal = objeto === 'esfera' ? v.normalizar(v.sub(ponto, cena.esfera.centro)) : [0, 1, 0];
        const nl = lambert(normal, opcoes.luz);
        let sombra = false;
        if (opcoes.sombra && nl > 0) {
            const saida = v.soma(ponto, v.escala(normal, 1e-4));
            if (objeto === 'chao' && intersecaoEsfera(saida, opcoes.luz, cena.esfera.centro, cena.esfera.raio) !== null) sombra = true;
        }
        // Phong: além do difuso (N · L), um brilho especular quando o reflexo R da luz aponta para o olho V
        const ks = opcoes.especular || 0, n = opcoes.brilho || 32;
        const R = v.sub(v.escala(normal, 2 * v.dot(normal, opcoes.luz)), opcoes.luz);
        const rv = Math.max(0, v.dot(R, v.escala(dir, -1)));
        const especular = sombra || nl <= 0 ? 0 : ks * Math.pow(rv, n);
        const amb = opcoes.ambiente;
        const intensidade = Math.min(1, amb + (1 - amb) * (sombra ? 0 : nl) + especular);
        return { objeto, t, ponto, normal, nl, sombra, especular, intensidade };
    }

    /* ---------- imagem digital: ampliar com interpolação ---------- */
    /* img = { w, h, px: [[r,g,b], ...] } em ordem de linhas. Coordenadas contínuas: centro do pixel i em i + 0,5. */
    function pixel(img, x, y) {
        x = Math.min(img.w - 1, Math.max(0, x)); y = Math.min(img.h - 1, Math.max(0, y));
        return img.px[y * img.w + x];
    }
    function cubica(p0, p1, p2, p3, t) { // Catmull-Rom (a = -0,5)
        return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    }
    function amostrar(img, x, y, metodo) {
        if (metodo === 'vizinho') return pixel(img, Math.floor(x), Math.floor(y)).slice();
        const fx = x - 0.5, fy = y - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
        const r = [0, 0, 0];
        for (let c = 0; c < 3; c++) {
            if (metodo === 'bilinear') {
                const a = pixel(img, x0, y0)[c] * (1 - tx) + pixel(img, x0 + 1, y0)[c] * tx;
                const b = pixel(img, x0, y0 + 1)[c] * (1 - tx) + pixel(img, x0 + 1, y0 + 1)[c] * tx;
                r[c] = a * (1 - ty) + b * ty;
            } else { // bicúbica: 4 × 4 vizinhos
                const linhas = [];
                for (let j = -1; j <= 2; j++)
                    linhas.push(cubica(pixel(img, x0 - 1, y0 + j)[c], pixel(img, x0, y0 + j)[c], pixel(img, x0 + 1, y0 + j)[c], pixel(img, x0 + 2, y0 + j)[c], tx));
                r[c] = Math.min(255, Math.max(0, cubica(linhas[0], linhas[1], linhas[2], linhas[3], ty)));
            }
        }
        return r;
    }
    function ampliar(img, fator, metodo) {
        const w = img.w * fator, h = img.h * fator, px = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.push(amostrar(img, (x + 0.5) / fator, (y + 0.5) / fator, metodo));
        return { w, h, px };
    }

    /* ---------- serrilhado e anti-aliasing (superamostragem) ---------- */
    /* Fração de cada pixel coberta por uma linha grossa, testando n × n pontos dentro do pixel. */
    function coberturaLinha(a, b, espessura, largura, altura, n) {
        const dx = b[0] - a[0], dy = b[1] - a[1], comp2 = dx * dx + dy * dy;
        const dist = (px, py) => {
            const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / comp2));
            return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
        };
        const cob = new Array(largura * altura).fill(0);
        for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
            let dentro = 0;
            for (let j = 0; j < n; j++) for (let i = 0; i < n; i++)
                if (dist(x + (i + 0.5) / n, y + (j + 0.5) / n) <= espessura / 2) dentro++;
            cob[y * largura + x] = dentro / (n * n);
        }
        return cob;
    }

    /* ---------- transformações 2D (matrizes 3 × 3, coordenadas homogêneas) ---------- */
    const m3 = {
        identidade: () => [1, 0, 0, 0, 1, 0, 0, 0, 1],
        multiplicar(a, b) {
            const r = new Array(9).fill(0);
            for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j];
            return r;
        },
        translacao: (x, y) => [1, 0, x, 0, 1, y, 0, 0, 1],
        escala: (sx, sy) => [sx, 0, 0, 0, sy, 0, 0, 0, 1],
        rotacao(g) { const c = Math.cos(g * GRAU), s = Math.sin(g * GRAU); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
        aplicar: (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]],
    };
    /* Cartesiano → polar (r, θ em graus, de 0 a 360). */
    function polar(x, y) {
        let t = Math.atan2(y, x) / GRAU;
        if (t < 0) t += 360;
        return { r: Math.hypot(x, y), theta: t };
    }

    /* ---------- framebuffer: qual quadro aparece em cada linha do monitor ----------
     * O monitor desenha a tela de cima para baixo em 1/hz segundos. A placa de vídeo termina
     * quadros a fpsPlaca por segundo. Sem V-Sync, a troca de buffer acontece no meio da varredura
     * e a tela mistura dois quadros (screen tearing). Com V-Sync, a troca espera a próxima varredura. */
    function quadroNaLinha(y, altura, inicio, fpsPlaca, vsync, hz = 60) {
        if (vsync) {
            const atualizacoesPorQuadro = Math.max(1, Math.ceil(hz / fpsPlaca - 1e-9));
            return Math.floor(Math.round(inicio * hz) / atualizacoesPorQuadro);
        }
        const t = inicio + (y / altura) / hz;
        return Math.floor(t * fpsPlaca + 1e-9);
    }

    /* ---------- cilindro (caneca, foguete…) ---------- */
    function cilindro(n = 12, raio = 1, altura = 2) {
        const vertices = [], faces = [];
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            vertices.push([Math.cos(a) * raio, -altura / 2, Math.sin(a) * raio], [Math.cos(a) * raio, altura / 2, Math.sin(a) * raio]);
        }
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([2 * i, 2 * j, 2 * j + 1, 2 * i + 1]); }
        faces.push([...Array(n).keys()].map((i) => 2 * i).reverse(), [...Array(n).keys()].map((i) => 2 * i + 1));
        return { vertices, faces };
    }

    /* ---------- formatação para o aluno ---------- */
    function fmt(n, casas = 2) {
        return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
    }

    return {
        GRAU, v, m4, projetar, paraTela, fracaoNaTela, fovDeFocal, homografia, aplicarHomografia, ordenarCantos, recortarSegmento,
        cubo, aviao, cilindro, arestas, euler, rasterizar, desenharCena,
        amostrar, ampliar, coberturaLinha, m3, polar, quadroNaLinha,
        intersecaoEsfera, intersecaoPlano, direcaoLuz, lambert, cenaPadrao, raioDoPixel, lancarRaio, fmt,
    };
});
