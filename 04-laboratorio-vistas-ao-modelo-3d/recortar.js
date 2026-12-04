/*
 * recortar.js: recortador da folha de vistas.
 * O aluno clica nas 4 bolinhas grandes dos cantos; a página puxa cada clique para o centro da bolinha,
 * descobre qual canto é o de cima pelo pontinho de orientação, acha sozinha as 4 bolinhas menores das
 * bordas e endireita a foto com as 8 marcas. Cada quadro vira uma imagem quadrada de 1000 px com o
 * cruzamento vermelho no centro, que é a origem quando a imagem entra no Blender. As imagens não saem do navegador.
 */
(function () {
    'use strict';
    const CG = window.CG, $ = (s, el = document) => el.querySelector(s);
    // mesmas medidas (mm) de ferramentas/folha-vistas-atividade.py
    const FOLHA = {
        dpi: 200, lado: 95,
        cantos: [[8.5, 8.5], [288.5, 8.5], [288.5, 201.5], [8.5, 201.5]],   // bolinhas grandes, na ordem SE, SD, ID, IE
        bordas: [[8.5, 105], [288.5, 105], [136, 8.5], [247, 201.5]],       // bolinhas pequenas
        orienta: [8.5, 19],                                                  // pontinho abaixo do canto superior esquerdo
        quadros: { topo: [14.5, 8.5], frente: [14.5, 106.5], lado: [112.5, 106.5] },
    };
    const SAIDA = 1000;

    const raiz = $('#recortador');
    if (!raiz) return;
    const tela = $('.rc-foto canvas', raiz), ctx = tela.getContext('2d');
    const msg = $('.rc-msg', raiz), res = $('.rc-resultado', raiz);
    let img = null, fonte = null, lum = null, cliques = [];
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
            raiz.classList.add('com-foto'); res.hidden = true; cliques = [];
            // arquivo digital feito na própria folha (mesmo tamanho em px): as bolinhas já estão no lugar
            const px = FOLHA.dpi / 25.4 * k;
            if (Math.abs(im.width - 2339) <= 2 && Math.abs(im.height - 1654) <= 2) {
                cliques = FOLHA.cantos.map(([x, y]) => [x * px, y * px]);
                desenharFoto(); recortar(); return;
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

    // Ajuste das 4 bolinhas grandes: tenta as 4 rotações e fica com a que põe o pontinho de orientação no
    // escuro; depois acha as bolinhas das bordas e refaz o ajuste com todas as marcas encontradas.
    function ajustar() {
        const ordem = CG.ordenarCantos(cliques);
        let melhor = null;
        for (let r = 0; r < 4; r++) {
            const foto = ordem.map((_, i) => ordem[(i + r) % 4]);
            let H; try { H = CG.homografia(FOLHA.cantos, foto); } catch (e) { continue; }
            // o pontinho e os lugares equivalentes nos outros 3 cantos: só o certo é escuro
            const [ox, oy] = FOLHA.orienta, eq = [[ox, oy], [297 - ox, oy], [297 - ox, 210 - oy], [ox, 210 - oy]];
            const nota = Math.min(...eq.slice(1).map((p) => escuro(CG.aplicarHomografia(H, p)))) - escuro(CG.aplicarHomografia(H, eq[0]));
            if (!melhor || nota > melhor.nota) melhor = { nota, H, foto };
        }
        if (!melhor) return null;
        let { H } = melhor, achadas = 0;
        for (let volta = 0; volta < 2; volta++) {
            const de = [...FOLHA.cantos], para = [...melhor.foto];
            const pxmm = Math.hypot(...[0, 1].map((k) => CG.aplicarHomografia(H, [20, 105])[k] - CG.aplicarHomografia(H, [10, 105])[k])) / 10;
            achadas = 0;
            for (const m of FOLHA.bordas) {
                const p = grudar(CG.aplicarHomografia(H, m), 4 * pxmm);
                if (p) { de.push(m); para.push(p); achadas++; }
            }
            H = CG.homografia(de, para);
        }
        return { H, achadas };
    }

    function recortar() {
        const aj = ajustar();
        if (!aj) { msg.textContent = 'Os cliques ficaram alinhados. Clique em Refazer e marque as 4 bolinhas grandes dos cantos.'; return; }
        const H = aj.H;
        const { width: W, height: Hh, data } = fonte;
        for (const [nome, [qx, qy]] of Object.entries(FOLHA.quadros)) {
            const c = $(`canvas[data-vista="${nome}"]`, res);
            c.width = c.height = SAIDA;
            const out = c.getContext('2d').createImageData(SAIDA, SAIDA), o = out.data, passo = FOLHA.lado / SAIDA;
            for (let j = 0; j < SAIDA; j++) for (let i = 0; i < SAIDA; i++) {
                const [x, y] = CG.aplicarHomografia(H, [qx + (i + 0.5) * passo, qy + (j + 0.5) * passo]);
                const sx = Math.min(W - 1, Math.max(0, x | 0)), sy = Math.min(Hh - 1, Math.max(0, y | 0));
                const s = (sy * W + sx) * 4, t = (j * SAIDA + i) * 4;
                o[t] = data[s]; o[t + 1] = data[s + 1]; o[t + 2] = data[s + 2]; o[t + 3] = 255;
            }
            c.getContext('2d').putImageData(out, 0, 0);
            const a = $(`a[data-baixar="${nome}"]`, res);
            c.toBlob((b) => { if (a.href) URL.revokeObjectURL(a.href); a.href = URL.createObjectURL(b); }, 'image/png');
        }
        res.hidden = false;
        msg.innerHTML = `Pronto (${4 + aj.achadas} de 8 marcas usadas). Confira se o <b>cruzamento vermelho</b> ficou no meio de cada vista e baixe as três.`;
    }

    $('input[type="file"]', raiz).addEventListener('change', (e) => { if (e.target.files[0]) abrir(e.target.files[0]); });
    $('[data-acao="refazer"]', raiz).addEventListener('click', () => { cliques = []; res.hidden = true; desenharFoto(); if (img) msg.innerHTML = PEDIDO; });
    $('[data-acao="exemplo"]', raiz).addEventListener('click', () => {
        fetch('folha_vistas_exemplo.png?v=3').then((r) => r.blob()).then((b) => abrir(new File([b], 'folha_vistas_exemplo.png')));
    });
})();
