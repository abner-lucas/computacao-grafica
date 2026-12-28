/*
 * recortar.js: recortador da folha de vistas.
 * O aluno clica nas 4 bolinhas grandes dos cantos; a página puxa cada clique para o centro da bolinha,
 * descobre qual canto é o de cima pelo pontinho de orientação, acha sozinha as 4 bolinhas menores das
 * bordas e endireita a foto com as 8 marcas. Cada quadro vira uma imagem quadrada de 1000 px com o
 * cruzamento vermelho no centro, que é a origem quando a imagem entra no Blender. As imagens não saem do navegador.
 * Reconhece a folha nova (quadros de 100 mm) e a antiga (95 mm) pela moldura dos quadros, e trata o recorte:
 * tira a sombra e a cor da luz (o papel vira branco) e escurece um pouco os traços.
 */
(function () {
    'use strict';
    const CG = window.CG, $ = (s, el = document) => el.querySelector(s);
    // mesmas medidas (mm) de ferramentas/folha-vistas-atividade.py; a antiga continua aceita para quem já imprimiu
    const FOLHAS = [{
        tamanho: '200 cm', lado: 100,
        cantos: [[8, 8], [289, 8], [289, 202], [8, 202]],                    // bolinhas grandes, na ordem SE, SD, ID, IE
        bordas: [[8, 105], [289, 105], [140, 8], [247, 202]],                // bolinhas pequenas
        orienta: [8, 18.5],                                                  // pontinho abaixo do canto superior esquerdo
        quadros: { topo: [14, 4.5], frente: [14, 105.5], lado: [115, 105.5] },
    }, {
        antiga: true, tamanho: '190 cm', lado: 95,
        cantos: [[8.5, 8.5], [288.5, 8.5], [288.5, 201.5], [8.5, 201.5]],
        bordas: [[8.5, 105], [288.5, 105], [136, 8.5], [247, 201.5]],
        orienta: [8.5, 19],
        quadros: { topo: [14.5, 8.5], frente: [14.5, 106.5], lado: [112.5, 106.5] },
    }];
    const DPI = 200;
    const SAIDA = 1000;

    const raiz = $('#recortador');
    if (!raiz) return;
    const tela = $('.rc-foto canvas', raiz), ctx = tela.getContext('2d');
    const msg = $('.rc-msg', raiz), res = $('.rc-resultado', raiz);
    let img = null, fonte = null, lum = null, cliques = [], digital = 0;
    const PEDIDO = 'Clique nas <b>4 bolinhas pretas grandes dos cantos da folha</b> (por fora dos quadros), em qualquer ordem.';

    function desenharFoto() {
        if (!img) return;
        tela.width = img.width; tela.height = img.height;
        ctx.drawImage(img, 0, 0);
        const r = Math.max(8, img.width / 120);
        ctx.lineWidth = r / 3;
        cliques.forEach(([x, y], i) => {
            ctx.strokeStyle = '#ff3d5e'; ctx.fillStyle = 'rgba(255, 61, 94, .35)';
            ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, 7); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.font = `bold ${r * 1.6}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(i + 1, x, y);
        });
    }

    function abrir(arquivo) {
        const url = URL.createObjectURL(arquivo), im = new Image();
        im.onload = () => {
            // fotos grandes de celular: reduz para no máximo 3000 px, sem perder a proporção
            const k = Math.min(1, 3000 / Math.max(im.width, im.height));
            const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            img = c; fonte = c.getContext('2d').getImageData(0, 0, c.width, c.height);
            lum = new Float32Array(c.width * c.height);
            for (let i = 0, d = fonte.data; i < lum.length; i++) lum[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
            URL.revokeObjectURL(url);
            raiz.classList.add('com-foto'); res.hidden = true; cliques = []; digital = 0;
            // arquivo digital feito na própria folha (mesmo tamanho em px): as bolinhas já estão no lugar
            if (Math.abs(im.width - 2339) <= 2 && Math.abs(im.height - 1654) <= 2) {
                digital = DPI / 25.4 * k; recortar(); return;
            }
            // folha escaneada (A4 inteiro, em pé ou deitado): as bolinhas grandes ficam a 8 mm das bordas;
            // procura cada uma perto desse lugar e, se achar as 4, recorta sem pedir cliques
            const W = c.width, Hh = c.height, mm = Math.max(W, Hh) / 297;
            if (Math.abs(Math.max(W, Hh) / Math.min(W, Hh) - 297 / 210) < 0.02) {
                const d = 8 * mm, achou = [[d, d], [W - d, d], [W - d, Hh - d], [d, Hh - d]].map((p) => grudar(p, 6 * mm));
                if (achou.every(Boolean)) { cliques = achou; desenharFoto(); recortar(); return; }
            }
            desenharFoto();
            msg.innerHTML = PEDIDO;
        };
        im.onerror = () => { msg.textContent = 'Não consegui abrir esse arquivo. Use uma foto ou imagem (.jpg ou .png); se for PDF, exporte como imagem.'; };
        im.src = url;
    }

    // Puxa o ponto para o centro da mancha escura em volta (o toque raramente cai no meio exato).
    // O limiar entre escuro e claro sai da própria vizinhança, então funciona com foto escura ou sem nitidez.
    // Devolve null se não há mancha escura ali.
    function grudar([x, y], R) {
        const { width: W, height: H } = fonte;
        for (let passo = 0; passo < 3; passo++, R *= 0.75) {
            const x0 = Math.max(0, Math.round(x - R)), x1 = Math.min(W - 1, Math.round(x + R));
            const y0 = Math.max(0, Math.round(y - R)), y1 = Math.min(H - 1, Math.round(y + R));
            let min = 255, max = 0;
            for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const v = lum[j * W + i]; if (v < min) min = v; if (v > max) max = v; }
            if (max - min < 50) return null;               // sem contraste: não há bolinha aqui
            const lim = (min + max) / 2;
            let sx = 0, sy = 0, n = 0;
            for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++)
                if (lum[j * W + i] < lim && (i - x) ** 2 + (j - y) ** 2 < R * R) { sx += i; sy += j; n++; }
            if (n < 12) return null;
            x = sx / n; y = sy / n;
        }
        return [x, y];
    }
    const escuro = ([x, y]) => { // média de um quadradinho 3 × 3 em volta do ponto
        const { width: W, height: H } = fonte; let s = 0, n = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const a = Math.round(x) + i, b = Math.round(y) + j;
            if (a >= 0 && b >= 0 && a < W && b < H) { s += lum[b * W + a]; n++; }
        }
        return n ? s / n : 255;
    };

    tela.addEventListener('click', (e) => {
        if (!img || cliques.length >= 4) return;
        const r = tela.getBoundingClientRect();
        const p = [(e.clientX - r.left) * tela.width / r.width, (e.clientY - r.top) * tela.height / r.height];
        cliques.push(grudar(p, 0.02 * Math.max(tela.width, tela.height)) || p);
        desenharFoto();
        if (cliques.length < 4) msg.innerHTML = `Bolinha ${cliques.length} de 4 marcada.`;
        else recortar();
    });

    // Ajuste das 4 bolinhas grandes: tenta as 4 rotações, normais e espelhadas (foto de câmera frontal ou
    // imagem invertida). O pontinho de orientação diz qual canto é o de cima; as bolinhas das bordas de cima e
    // de baixo não ficam no meio, então só aparecem no lugar certo quando o espelhamento também está certo.
    // Depois refaz o ajuste com todas as marcas encontradas.
    const pxmmDe = (H) => Math.hypot(...[0, 1].map((k) => CG.aplicarHomografia(H, [20, 105])[k] - CG.aplicarHomografia(H, [10, 105])[k])) / 10;
    function ajustar(FOLHA, cl) {
        const ordem = CG.ordenarCantos(cl);
        let melhor = null;
        for (const base of [ordem, [ordem[0], ordem[3], ordem[2], ordem[1]]]) for (let r = 0; r < 4; r++) {
            const foto = base.map((_, i) => base[(i + r) % 4]);
            let H; try { H = CG.homografia(FOLHA.cantos, foto); } catch (e) { continue; }
            // o pontinho e os lugares equivalentes nos outros 3 cantos: só o certo é escuro
            const [ox, oy] = FOLHA.orienta, eq = [[ox, oy], [297 - ox, oy], [297 - ox, 210 - oy], [ox, 210 - oy]];
            let nota = Math.min(...eq.slice(1).map((p) => escuro(CG.aplicarHomografia(H, p)))) - escuro(CG.aplicarHomografia(H, eq[0]));
            const pxmm = pxmmDe(H);
            nota += 80 * FOLHA.bordas.filter((m) => grudar(CG.aplicarHomografia(H, m), 4 * pxmm)).length;
            if (!melhor || nota > melhor.nota) melhor = { nota, H, foto };
        }
        if (!melhor) return null;
        let { H } = melhor, achadas = 0;
        for (let volta = 0; volta < 2; volta++) {
            const de = [...FOLHA.cantos], para = [...melhor.foto];
            const pxmm = pxmmDe(H);
            achadas = 0;
            for (const m of FOLHA.bordas) {
                const p = grudar(CG.aplicarHomografia(H, m), 4 * pxmm);
                if (p) { de.push(m); para.push(p); achadas++; }
            }
            H = CG.homografia(de, para);
        }
        return { H, achadas };
    }

    // Quanto a moldura escura dos quadros aparece onde esta folha diz que ela está (maior = encaixe melhor).
    function notaMolduras(FOLHA, H) {
        let soma = 0, n = 0;
        const em = (x, y) => escuro(CG.aplicarHomografia(H, [x, y]));
        for (const [qx, qy] of Object.values(FOLHA.quadros)) {
            const L = FOLHA.lado;
            for (let t = 0.1; t < 0.95; t += 0.05) {
                const a = qx + t * L, b = qy + t * L;
                for (const [x, y, dx, dy] of [[a, qy, 0, 1], [a, qy + L, 0, 1], [qx, b, 1, 0], [qx + L, b, 1, 0]]) {
                    soma += (em(x - 1.5 * dx, y - 1.5 * dy) + em(x + 1.5 * dx, y + 1.5 * dy)) / 2 - em(x, y); n++;
                }
            }
        }
        return soma / n;
    }

    // Tira sombra e cor da luz: cada canal é dividido pelo "papel" da vizinhança (o tom claro de blocos de
    // 40 px, interpolado), então o papel vira branco e o traço mantém a cor. Depois escurece os meios-tons.
    function tratar(o) {
        const B = 40, nb = SAIDA / B, papel = [0, 1, 2].map(() => new Float32Array(nb * nb));
        const amostra = new Uint8Array(B * B);
        for (let by = 0; by < nb; by++) for (let bx = 0; bx < nb; bx++) for (let ch = 0; ch < 3; ch++) {
            let k = 0;
            for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) amostra[k++] = o[((by * B + j) * SAIDA + bx * B + i) * 4 + ch];
            amostra.sort();
            papel[ch][by * nb + bx] = Math.max(40, amostra[Math.floor(amostra.length * 0.9)]);
        }
        for (let j = 0; j < SAIDA; j++) {
            const fy = Math.min(nb - 1, Math.max(0, (j + 0.5) / B - 0.5)), y0 = Math.floor(fy), y1 = Math.min(nb - 1, y0 + 1), ty = fy - y0;
            for (let i = 0; i < SAIDA; i++) {
                const fx = Math.min(nb - 1, Math.max(0, (i + 0.5) / B - 0.5)), x0 = Math.floor(fx), x1 = Math.min(nb - 1, x0 + 1), tx = fx - x0;
                const t = (j * SAIDA + i) * 4;
                for (let ch = 0; ch < 3; ch++) {
                    const P = papel[ch];
                    const bg = (P[y0 * nb + x0] * (1 - tx) + P[y0 * nb + x1] * tx) * (1 - ty) + (P[y1 * nb + x0] * (1 - tx) + P[y1 * nb + x1] * tx) * ty;
                    const v = Math.min(1, o[t + ch] / bg);
                    o[t + ch] = v > 0.97 ? 255 : Math.round(255 * v ** 1.6);   // papel limpo, traço mais firme
                }
            }
        }
    }

    function recortar() {
        let aj = null;
        for (const F of FOLHAS) {
            const cl = digital ? F.cantos.map(([x, y]) => [x * digital, y * digital]) : cliques;
            const a = ajustar(F, cl);
            if (!a) continue;
            a.nota = notaMolduras(F, a.H); a.F = F; a.cl = cl;
            if (!aj || a.nota > aj.nota) aj = a;
        }
        if (!aj) { msg.textContent = 'Os cliques ficaram alinhados. Clique em Refazer e marque as 4 bolinhas grandes dos cantos.'; return; }
        if (digital) { cliques = aj.cl; desenharFoto(); }
        const H = aj.H, FOLHA = aj.F;
        const { width: W, height: Hh, data } = fonte;
        for (const [nome, [qx, qy]] of Object.entries(FOLHA.quadros)) {
            const c = $(`canvas[data-vista="${nome}"]`, res);
            c.width = c.height = SAIDA;
            const out = c.getContext('2d').createImageData(SAIDA, SAIDA), o = out.data, passo = FOLHA.lado / SAIDA;
            for (let j = 0; j < SAIDA; j++) for (let i = 0; i < SAIDA; i++) {
                // bilinear: o recorte fica liso mesmo quando a foto é menor que 1000 px no quadro
                const [x, y] = CG.aplicarHomografia(H, [qx + (i + 0.5) * passo, qy + (j + 0.5) * passo]);
                const cx = Math.min(W - 1.001, Math.max(0, x - 0.5)), cy = Math.min(Hh - 1.001, Math.max(0, y - 0.5));
                const x0 = cx | 0, y0 = cy | 0, tx = cx - x0, ty = cy - y0, t = (j * SAIDA + i) * 4;
                const a = (y0 * W + x0) * 4, b = a + 4, c2 = a + W * 4, d = c2 + 4;
                for (let ch = 0; ch < 3; ch++)
                    o[t + ch] = (data[a + ch] * (1 - tx) + data[b + ch] * tx) * (1 - ty) + (data[c2 + ch] * (1 - tx) + data[d + ch] * tx) * ty;
                o[t + 3] = 255;
            }
            if (!digital) tratar(o);
            c.getContext('2d').putImageData(out, 0, 0);
            const a = $(`a[data-baixar="${nome}"]`, res);
            c.toBlob((b) => { if (a.href) URL.revokeObjectURL(a.href); a.href = URL.createObjectURL(b); }, 'image/png');
        }
        res.hidden = false;
        msg.innerHTML = `Pronto (${4 + aj.achadas} de 8 marcas usadas). Confira se o <b>cruzamento vermelho</b> ficou no meio de cada vista e baixe as três.`
            + (FOLHA.antiga ? ` Esta é a folha antiga: no Blender, use <b>Tamanho ${FOLHA.tamanho}</b> nas três vistas.` : '');
    }

    $('input[type="file"]', raiz).addEventListener('change', (e) => { if (e.target.files[0]) abrir(e.target.files[0]); });
    $('[data-acao="refazer"]', raiz).addEventListener('click', () => { cliques = []; digital = 0; res.hidden = true; desenharFoto(); if (img) msg.innerHTML = PEDIDO; });
    $('[data-acao="exemplo"]', raiz).addEventListener('click', () => {
        fetch('folha_vistas_exemplo.png?v=5').then((r) => r.blob()).then((b) => abrir(new File([b], 'folha_vistas_exemplo.png')));
    });
    // lista de folhas da turma: a página pede a folha ao Google Drive (o value da opção é o ID do arquivo) e mostra aqui mesmo
    const ftNome = document.getElementById('ft-nome');
    if (ftNome) {
        const [ver, baixar, usar, aviso, folha] = ['ver', 'baixar', 'usar', 'aviso', 'folha'].map((n) => document.getElementById('ft-' + n));
        const guardadas = {};
        const fechar = () => { folha.hidden = true; ver.textContent = 'Ver a folha'; ver.setAttribute('aria-expanded', 'false'); };
        const pedir = async (acao) => {
            const id = ftNome.value; if (!id) return;
            aviso.textContent = 'Buscando a folha…';
            try {
                if (!guardadas[id]) {
                    // sem referrer: com ele o Google recusa boa parte dos pedidos (erro 429); se recusar, tenta mais duas vezes
                    let r;
                    for (const espera of [0, 1500, 4000]) {
                        if (espera) await new Promise((ok) => setTimeout(ok, espera));
                        r = await fetch(`https://lh3.googleusercontent.com/d/${id}=s0`, { referrerPolicy: 'no-referrer' });
                        if (r.status !== 429) break;
                    }
                    if (!r.ok) throw 0;
                    guardadas[id] = await r.blob();
                }
                if (ftNome.value !== id) return; // trocou de nome enquanto carregava
                aviso.textContent = '';
                acao(guardadas[id]);
            } catch (e) { if (ftNome.value === id) aviso.textContent = 'Não consegui buscar essa folha. Confira a internet e tente de novo.'; }
        };
        ftNome.addEventListener('change', () => { fechar(); aviso.textContent = ''; for (const b of [ver, baixar, usar]) b.disabled = !ftNome.value; });
        ver.addEventListener('click', () => {
            if (!folha.hidden) return fechar();
            pedir((b) => {
                URL.revokeObjectURL(folha.src); folha.src = URL.createObjectURL(b);
                folha.alt = 'Folha de vistas de ' + ftNome.selectedOptions[0].text;
                folha.hidden = false; ver.textContent = 'Fechar a folha'; ver.setAttribute('aria-expanded', 'true');
            });
        });
        baixar.addEventListener('click', () => pedir((b) => {
            const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'folha.jpg'; a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }));
        usar.addEventListener('click', () => pedir((b) => {
            raiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
            abrir(new File([b], 'folha.jpg'));
        }));
    }
})();
