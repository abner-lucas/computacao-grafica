/*
 * recortar.js: calculadora de escala e recortador da folha de vistas.
 * A foto (ou o arquivo digital) é endireitada pelas 4 bolinhas pretas e cada quadro
 * vira uma imagem quadrada de 1000 px: o cruzamento vermelho fica no centro, que é a
 * origem quando a imagem entra no Blender. As imagens não saem do navegador.
 */
(function () {
    'use strict';
    const CG = window.CG, $ = (s, el = document) => el.querySelector(s);
    // mesmas medidas (mm) de ferramentas/folha-vistas-atividade.py
    const FOLHA = { w: 297, h: 210, dpi: 200, marcas: [[12, 12], [285, 12], [285, 198], [12, 198]], lado: 90,
        quadros: { topo: [22, 14], frente: [22, 108], lado: [116, 108] } };
    const SAIDA = 1000;
    const num = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

    /* ---------- calculadora de escala ---------- */
    const calc = $('#escala-calc');
    if (calc) {
        const ent = $('input', calc), out = $('output', calc);
        const mostrar = () => {
            const v = parseFloat(ent.value.replace(',', '.'));
            if (!(v > 0)) { out.innerHTML = 'Digite a maior medida do objeto, em centímetros.'; return; }
            const e = CG.escalaDaFolha(v);
            out.innerHTML = `<span>1 quadrado = <b>${num(e.cmPorQuadrado)} cm</b></span><span>o objeto ocupa ${num(e.quadradosOcupados)} quadrados</span><span>Tamanho no Blender: <b>${num(e.tamanhoCm)} cm</b></span>`;
        };
        ent.addEventListener('input', mostrar); mostrar();
    }

    /* ---------- recortador ---------- */
    const raiz = $('#recortador');
    if (!raiz) return;
    const tela = $('.rc-foto canvas', raiz), ctx = tela.getContext('2d');
    const msg = $('.rc-msg', raiz), res = $('.rc-resultado', raiz);
    let img = null, fonte = null, cliques = [];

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
            URL.revokeObjectURL(url);
            raiz.classList.add('com-foto'); res.hidden = true; cliques = [];
            // arquivo digital feito na própria folha (mesmo tamanho em px): as bolinhas já estão no lugar
            const px = FOLHA.dpi / 25.4 * k;
            if (Math.abs(im.width - 2339) <= 2 && Math.abs(im.height - 1654) <= 2) {
                cliques = FOLHA.marcas.map(([x, y]) => [x * px, y * px]);
                desenharFoto(); recortar(); return;
            }
            desenharFoto();
            msg.innerHTML = 'Clique no meio das <b>4 bolinhas pretas</b>, em qualquer ordem.';
        };
        im.onerror = () => { msg.textContent = 'Não consegui abrir esse arquivo. Use uma foto ou imagem (.jpg ou .png); se for PDF, exporte como imagem.'; };
        im.src = url;
    }

    // o toque raramente cai no meio exato da bolinha (no celular ela tem poucos pixels):
    // puxa o ponto para o centro da mancha escura em volta, duas vezes para centralizar
    function grudar([x, y]) {
        const { width: W, height: H, data } = fonte, R = Math.round(0.02 * Math.max(W, H));
        for (let passo = 0; passo < 2; passo++) {
            let sx = 0, sy = 0, n = 0;
            for (let j = Math.max(0, (y | 0) - R); j < Math.min(H, (y | 0) + R); j++) for (let i = Math.max(0, (x | 0) - R); i < Math.min(W, (x | 0) + R); i++) {
                const k = (j * W + i) * 4;
                if (data[k] + data[k + 1] + data[k + 2] < 150 && (i - x) ** 2 + (j - y) ** 2 < R * R) { sx += i; sy += j; n++; }
            }
            if (n < 20) break; // sem bolinha por perto: fica onde clicou
            x = sx / n; y = sy / n;
        }
        return [x, y];
    }

    tela.addEventListener('click', (e) => {
        if (!img || cliques.length >= 4) return;
        const r = tela.getBoundingClientRect();
        cliques.push(grudar([(e.clientX - r.left) * tela.width / r.width, (e.clientY - r.top) * tela.height / r.height]));
        desenharFoto();
        if (cliques.length < 4) msg.innerHTML = `Bolinha ${cliques.length} de 4 marcada.`;
        else recortar();
    });

    function recortar() {
        let H;
        try { H = CG.homografia(FOLHA.marcas, CG.ordenarCantos(cliques)); }
        catch (e) { msg.textContent = 'Os cliques ficaram alinhados. Clique em Refazer e marque as 4 bolinhas dos cantos.'; return; }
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
        msg.innerHTML = 'Pronto. Confira se o <b>cruzamento vermelho</b> ficou no meio de cada vista e baixe as três.';
    }

    $('input[type="file"]', raiz).addEventListener('change', (e) => { if (e.target.files[0]) abrir(e.target.files[0]); });
    $('[data-acao="refazer"]', raiz).addEventListener('click', () => { cliques = []; res.hidden = true; desenharFoto(); if (img) msg.innerHTML = 'Clique no meio das <b>4 bolinhas pretas</b>, em qualquer ordem.'; });
    $('[data-acao="exemplo"]', raiz).addEventListener('click', () => {
        fetch('folha_vistas.png?v=2').then((r) => r.blob()).then((b) => abrir(new File([b], 'folha_vistas.png')));
    });
})();
