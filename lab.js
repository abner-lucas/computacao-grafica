/*
 * lab.js: miniaturas dos projetos e as três bancadas do laboratório.
 * Toda a matemática vem de logica.js (window.CG), que tem testes.
 */
(function () {
    'use strict';
    const CG = window.CG;
    if (!CG) return;
    const { m4, v, fmt } = CG;
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (s) => document.querySelector(s);
    const css = (nome, el = document.documentElement) => getComputedStyle(el).getPropertyValue(nome).trim();

    /* Ajusta o canvas ao tamanho real × devicePixelRatio e devolve o contexto. */
    function preparar(canvas) {
        const r = canvas.getBoundingClientRect();
        const dpr = Math.min(2, devicePixelRatio || 1);
        const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        return canvas.getContext('2d');
    }

    /* Projeta um ponto do espaço da câmera para pixels (sem recorte). */
    function paraPixel(P, p, w, h) {
        const c = m4.aplicar(P, p);
        return [(c[0] / c[3] + 1) * 0.5 * w, (1 - c[1] / c[3]) * 0.5 * h];
    }

    /* =================================================================
       MINIATURAS DOS PROJETOS (janelas de render)
       ================================================================= */
    const octaedro = {
        vertices: [[0, 1.1, 0], [0, -1.1, 0], [1.1, 0, 0], [-1.1, 0, 0], [0, 0, 1.1], [0, 0, -1.1]],
        faces: [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]],
    };
    function desenharMiniatura(canvas, t) {
        const ctx = preparar(canvas);
        const w = canvas.width, h = canvas.height;
        const escuro = !!canvas.closest('.vp-destaque');
        const cor = {
            linha: escuro ? '#e9e8e3' : css('--tinta'),
            fraca: escuro ? 'rgba(233,232,227,.18)' : css('--grade-forte'),
            sel: css('--sel'),
        };
        ctx.clearRect(0, 0, w, h);
        const P = m4.perspectiva(38, w / h, 0.1, 50);
        const tipo = canvas.dataset.malha;
        const objetos = [];
        if (tipo === 'dupla') {
            objetos.push({ m: CG.cubo(1.5), pos: [-1.35, 0, 0], ry: t * 40, cheio: false });
            objetos.push({ m: octaedro, pos: [1.35, 0, 0], ry: -t * 50, cheio: true });
        } else if (tipo === 'explodido') {
            objetos.push({ m: CG.cubo(1.7), pos: [0, 0, 0], ry: t * 30, explode: (Math.sin(t * 1.2) + 1) * 0.32 });
        } else if (tipo === 'blocos') {
            // aviãozinho só com formas básicas, como no Tinkercad
            const ry = Math.sin(t * 0.6) * 35 - 25;
            objetos.push({ m: CG.cubo(1), pos: [0, 0, 0], ry, esc: [2.6, 0.55, 0.55] });
            objetos.push({ m: CG.cubo(1), pos: [0, 0.05, 0], ry, esc: [0.7, 0.1, 3] });
            objetos.push({ m: CG.cubo(1), pos: [0, 0, 0], ry, esc: [0.35, 0.7, 0.08], local: [-1.15, 0.45, 0] });
            objetos.push({ m: CG.cilindro(10, 0.5, 0.2), pos: [0, 0, 0], ry, esc: [1, 1, 1], rz: 90, local: [1.4, 0, 0], cheio: true });
        } else if (tipo === 'caneca') {
            const ry = Math.sin(t * 0.6) * 40 - 20;
            objetos.push({ m: CG.cilindro(16, 0.85, 1.7), pos: [0, 0, 0], ry, esc: 1 });
            const alca = { vertices: [], faces: [] };
            for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; alca.vertices.push([0.85 + Math.cos(a) * 0.55, Math.sin(a) * 0.5, 0]); if (i) alca.faces.push([i - 1, i]); }
            objetos.push({ m: alca, pos: [0, 0, 0], ry, esc: 1, cheio: true });
        } else if (tipo === 'casinha' || tipo === 'vistas') {
            // casinha de passarinho: pentágono extrudado + base + poleiro (a mesma do laboratório); 'vistas' usa o pote
            const ry = Math.sin(t * 0.6) * 40 - 25, w2 = 0.75, d2 = 0.65;
            const perfil = [[-w2, -0.9], [w2, -0.9], [w2, 0.35], [0, 1.05], [-w2, 0.35]];
            const casa = { vertices: [...perfil.map(([x, y]) => [x, y, d2]), ...perfil.map(([x, y]) => [x, y, -d2])], faces: [[0, 1, 2, 3, 4], [5, 6, 7, 8, 9]] };
            for (let i = 0; i < 5; i++) casa.faces.push([i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5]);
            if (tipo === 'casinha') {
                objetos.push({ m: casa, pos: [0, 0, 0], ry, esc: 1 });
                objetos.push({ m: CG.cubo(1), pos: [0, 0, 0], ry, esc: [1.9, 0.12, 1.7], local: [0, -0.98, 0] });
                const furo = { vertices: [], faces: [] };
                for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; furo.vertices.push([Math.cos(a) * 0.24, 0.15 + Math.sin(a) * 0.24, d2 + 0.01]); furo.faces.push([i, (i + 1) % 12]); }
                objetos.push({ m: furo, pos: [0, 0, 0], ry, esc: 1, cheio: true });
            } else {
                // atividade: o modelo cercado pelas três vistas (Frente atrás, Lado à esquerda, Topo embaixo)
                // pote com tampa do exemplo da folha (medidas em quadrados × k): corpo, tampa, pegador e duas alças
                const ryv = Math.sin(t * 0.5) * 30 - 30, k = 0.14, y0 = 0.1, b = -1.05 + 5.75 * k; // b: fundo do pote apoiado no Topo
                objetos.push({ m: CG.cilindro(12, 5 * k, 9 * k), pos: [0, y0, 0], ry: ryv, esc: 1, local: [0, b - 1.25 * k, 0] });
                objetos.push({ m: CG.cilindro(12, 5.6 * k, 1 * k), pos: [0, y0, 0], ry: ryv, esc: 1, local: [0, b + 3.75 * k, 0] });
                objetos.push({ m: CG.cilindro(8, 1.2 * k, 1.5 * k), pos: [0, y0, 0], ry: ryv, esc: 1, local: [0, b + 5 * k, 0] });
                for (const sx of [1, -1]) objetos.push({ m: CG.cubo(1), pos: [0, y0, 0], ry: ryv, esc: [2 * k, 1 * k, 3 * k], local: [sx * 6 * k, b + 0.5 * k, 0] });
                objetos.push({ m: CG.cubo(1), pos: [0, 0.1, 0], ry: ryv, esc: [2.6, 2.6, 0.01], local: [0, 0, -1.4], cheio: true });
                objetos.push({ m: CG.cubo(1), pos: [0, 0.1, 0], ry: ryv, esc: [0.01, 2.6, 2.6], local: [-1.4, 0, 0], cheio: true });
                objetos.push({ m: CG.cubo(1), pos: [0, 0.1, 0], ry: ryv, esc: [2.6, 0.01, 2.6], local: [0, -1.05, 0], cheio: true });
            }
        } else objetos.push({ m: CG.aviao(), pos: [0, 0, 0], ry: Math.sin(t * 0.7) * 50 - 30, esc: 1.25 });

        // chão: algumas linhas da grade em perspectiva
        ctx.lineWidth = Math.max(1, w / 500);
        ctx.strokeStyle = cor.fraca;
        const chao = m4.multiplicar(m4.translacao(0, -1.3, -6.2), m4.rotacaoX(8));
        for (let i = -4; i <= 4; i++) {
            const a = paraPixel(P, m4.transformar(chao, [i, 0, -3]), w, h), b = paraPixel(P, m4.transformar(chao, [i, 0, 3]), w, h);
            const c = paraPixel(P, m4.transformar(chao, [-4, 0, i * 0.75]), w, h), e = paraPixel(P, m4.transformar(chao, [4, 0, i * 0.75]), w, h);
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        }

        for (const o of objetos) {
            const e = Array.isArray(o.esc) ? o.esc : [o.esc || 1, o.esc || 1, o.esc || 1];
            const local = o.local ? m4.translacao(...o.local) : m4.identidade();
            const M = m4.multiplicar(m4.translacao(o.pos[0], o.pos[1], o.pos[2] - 6.2),
                m4.multiplicar(m4.rotacaoX(-18), m4.multiplicar(m4.rotacaoY(o.ry),
                    m4.multiplicar(local, m4.multiplicar(m4.rotacaoZ(o.rz || 0), m4.escala(e[0], e[1], e[2]))))));
            const pts = o.m.vertices.map((p) => m4.transformar(M, p));
            if (o.explode !== undefined) {
                // vista explodida: cada face se afasta do centro pela sua normal
                for (const f of o.m.faces) {
                    const vs = f.map((i) => o.m.vertices[i]);
                    const centro = vs.reduce((s, p) => v.soma(s, p), [0, 0, 0]).map((c) => c / vs.length);
                    const desl = v.escala(v.normalizar(centro), o.explode);
                    const pp = vs.map((p) => paraPixel(P, m4.transformar(M, v.soma(p, desl)), w, h));
                    ctx.beginPath(); pp.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
                    ctx.fillStyle = 'rgba(255,61,94,.10)'; ctx.fill();
                    ctx.strokeStyle = cor.linha; ctx.lineWidth = Math.max(1.2, w / 380); ctx.stroke();
                }
                continue;
            }
            const pp = pts.map((p) => paraPixel(P, p, w, h));
            if (o.cheio) for (const f of o.m.faces) {
                ctx.beginPath(); f.forEach((i, k) => (k ? ctx.lineTo(pp[i][0], pp[i][1]) : ctx.moveTo(pp[i][0], pp[i][1]))); ctx.closePath();
                ctx.fillStyle = 'rgba(255,61,94,.08)'; ctx.fill();
            }
            ctx.strokeStyle = o.cheio ? cor.sel : cor.linha;
            ctx.lineWidth = Math.max(1.2, w / 380);
            ctx.beginPath();
            for (const [a, b] of CG.arestas(o.m.faces)) { ctx.moveTo(pp[a][0], pp[a][1]); ctx.lineTo(pp[b][0], pp[b][1]); }
            ctx.stroke();
            ctx.fillStyle = cor.sel;
            const r = Math.max(2.2, w / 200);
            for (const p of pp) { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill(); }
        }
    }
    const miniaturas = [...document.querySelectorAll('canvas[data-malha]')];
    if (miniaturas.length) {
        // Paradas por padrão: cada miniatura só gira enquanto o ponteiro (ou o foco) está no cartão.
        const ativas = new Map(); // canvas → instante em que começou a girar
        const tempo = new Map();  // canvas → ângulo acumulado, para continuar de onde parou
        const desenharTodas = () => miniaturas.forEach((c) => desenharMiniatura(c, tempo.get(c) || 0.6));
        desenharTodas();
        let rodando = false;
        function laco(agora) {
            if (!ativas.size) { rodando = false; return; }
            ativas.forEach((inicio, c) => { tempo.set(c, (tempo.get(c) || 0.6) + (agora - inicio) / 1000); ativas.set(c, agora); desenharMiniatura(c, tempo.get(c)); });
            requestAnimationFrame(laco);
        }
        if (!reduzir) miniaturas.forEach((c) => {
            const cartao = c.closest('.vp') || c;
            const ligar = () => { ativas.set(c, performance.now()); if (!rodando) { rodando = true; requestAnimationFrame(laco); } };
            const desligar = () => ativas.delete(c);
            cartao.addEventListener('pointerenter', ligar);
            cartao.addEventListener('pointerleave', desligar);
            cartao.addEventListener('focusin', ligar);
            cartao.addEventListener('focusout', desligar);
        });
        addEventListener('resize', desenharTodas);
        document.addEventListener('cg:tema', () => requestAnimationFrame(desenharTodas));
    }

    /* =================================================================
       BANCADA 1: CÂMERA EM PERSPECTIVA
       ================================================================= */
    const camVista = $('#cam-vista');
    if (camVista) {
        const ent = { fov: $('#cam-fov'), perto: $('#cam-perto'), longe: $('#cam-longe'), z: $('#cam-z') };
        const cubos = [
            { nome: 'A', pos: [-2.2, 0, -4], cor: '#ff3d5e' },
            { nome: 'B', pos: [1.7, 0.2, -9], cor: '#3ee6f0' },
            { nome: 'C', pos: [-0.4, 0.5, -15], cor: '#ffd166' },
        ];
        const malha = CG.cubo(2), lista = CG.arestas(malha.faces);
        const ALT_CAM = 0.6;

        function estado() {
            return {
                fov: +ent.fov.value, perto: +ent.perto.value,
                longe: Math.max(+ent.longe.value, +ent.perto.value + 0.5), camZ: +ent.z.value,
            };
        }

        function classificar(c, e, asp) {
            const centro = [c.pos[0], c.pos[1] - ALT_CAM, c.pos[2] - e.camZ];
            const d = -centro[2];
            const dMin = d - 1, dMax = d + 1;
            const meiaV = Math.tan((e.fov * CG.GRAU) / 2) * d;
            const meiaH = meiaV * asp;
            let situacao;
            if (dMax < e.perto) situacao = 'atrás do near (não aparece)';
            else if (dMin > e.longe) situacao = 'além do far (não aparece)';
            else if (Math.abs(centro[0]) - 1 > meiaH || Math.abs(centro[1]) - 1 > meiaV) situacao = 'fora do campo de visão';
            else if (dMin < e.perto) situacao = 'cortado pelo near';
            else if (dMax > e.longe) situacao = 'cortado pelo far';
            else situacao = null;
            return { d, situacao, fracao: d > 0 ? CG.fracaoNaTela(2, d, e.fov) : 0 };
        }

        function desenharCamera() {
            const e = estado();
            ent.longe.value = e.longe;
            $('#cam-fov-v').textContent = e.fov + '°';
            $('#cam-perto-v').textContent = fmt(e.perto, 1);
            $('#cam-longe-v').textContent = fmt(e.longe, 1);
            $('#cam-z-v').textContent = fmt(e.camZ, 1);

            // --- vista da câmera ---
            const ctx = preparar(camVista), w = camVista.width, h = camVista.height, asp = w / h;
            const P = m4.perspectiva(e.fov, asp, e.perto, e.longe);
            ctx.fillStyle = '#0d1129'; ctx.fillRect(0, 0, w, h);
            const lw = Math.max(1, w / 520);
            const seg = (a, b, cor, larg) => {
                const s = CG.recortarSegmento(a, b, e.perto + 1e-6, e.longe - 1e-6);
                if (!s) return;
                const p = paraPixel(P, s[0], w, h), q = paraPixel(P, s[1], w, h);
                ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
            };
            // chão
            for (let x = -12; x <= 12; x += 2) seg([x, -1 - ALT_CAM, 2 - e.camZ], [x, -1 - ALT_CAM, -30 - e.camZ], 'rgba(255,255,255,.08)', lw);
            for (let z = 2; z >= -30; z -= 2) seg([-12, -1 - ALT_CAM, z - e.camZ], [12, -1 - ALT_CAM, z - e.camZ], 'rgba(255,255,255,.08)', lw);
            // cubos, do mais longe para o mais perto
            const info = cubos.map((c) => ({ c, ...classificar(c, e, asp) }));
            for (const { c } of [...info].sort((a, b) => b.d - a.d)) {
                const pts = malha.vertices.map((p) => [p[0] + c.pos[0], p[1] + c.pos[1] - ALT_CAM, p[2] + c.pos[2] - e.camZ]);
                for (const [a, b] of lista) seg(pts[a], pts[b], c.cor, lw * 2);
                const topo = [c.pos[0], c.pos[1] + 1.35 - ALT_CAM, c.pos[2] - e.camZ];
                if (-topo[2] > e.perto && -topo[2] < e.longe) {
                    const p = paraPixel(P, topo, w, h);
                    ctx.fillStyle = c.cor; ctx.font = `600 ${Math.round(w / 34)}px "IBM Plex Mono", monospace`; ctx.textAlign = 'center';
                    ctx.fillText(c.nome, p[0], p[1]);
                }
            }

            // --- vista de cima ---
            const pl = $('#cam-planta'), c2 = preparar(pl), W = pl.width, H = pl.height;
            c2.fillStyle = '#0a0d22'; c2.fillRect(0, 0, W, H);
            const esc = H / 28, cx = W / 2, cy = H - esc * 2.2; // câmera perto da base
            const P2 = (x, z) => [cx + x * esc, cy + (z - e.camZ) * esc];
            c2.strokeStyle = 'rgba(255,255,255,.06)'; c2.lineWidth = 1;
            for (let z = 4; z >= -30; z -= 2) { const a = P2(-20, z), b = P2(20, z); c2.beginPath(); c2.moveTo(a[0], a[1]); c2.lineTo(b[0], b[1]); c2.stroke(); }
            const meiaH = Math.atan(Math.tan((e.fov * CG.GRAU) / 2) * asp);
            const k = Math.tan(meiaH);
            const cam = P2(0, e.camZ);
            const pn = (d) => [P2(-k * d, e.camZ - d), P2(k * d, e.camZ - d)];
            const [n1, n2] = pn(e.perto), [f1, f2] = pn(e.longe);
            c2.fillStyle = 'rgba(255,61,94,.10)';
            c2.beginPath(); c2.moveTo(n1[0], n1[1]); c2.lineTo(f1[0], f1[1]); c2.lineTo(f2[0], f2[1]); c2.lineTo(n2[0], n2[1]); c2.closePath(); c2.fill();
            c2.strokeStyle = 'rgba(62,230,240,.6)'; c2.setLineDash([4, 4]);
            c2.beginPath(); c2.moveTo(cam[0], cam[1]); c2.lineTo(f1[0], f1[1]); c2.moveTo(cam[0], cam[1]); c2.lineTo(f2[0], f2[1]); c2.stroke();
            c2.setLineDash([]); c2.lineWidth = 2; c2.strokeStyle = '#ff3d5e';
            c2.beginPath(); c2.moveTo(n1[0], n1[1]); c2.lineTo(n2[0], n2[1]); c2.moveTo(f1[0], f1[1]); c2.lineTo(f2[0], f2[1]); c2.stroke();
            c2.fillStyle = '#9aa0ab'; c2.font = `500 ${Math.round(W / 26)}px "IBM Plex Mono", monospace`; c2.textAlign = 'left';
            c2.fillText('near', n2[0] + 6, n2[1] + 4); c2.fillText('far', f2[0] + 6, f2[1] + 12);
            for (const { c, situacao } of info) {
                const a = P2(c.pos[0] - 1, c.pos[2] - 1);
                c2.globalAlpha = situacao && !situacao.startsWith('cortado') ? 0.35 : 1;
                c2.fillStyle = c.cor; c2.fillRect(a[0], a[1], esc * 2, esc * 2);
                c2.fillStyle = '#050713'; c2.textAlign = 'center'; c2.fillText(c.nome, a[0] + esc, a[1] + esc + 5);
                c2.globalAlpha = 1;
            }
            c2.fillStyle = '#e9e8e3'; c2.beginPath(); c2.arc(cam[0], cam[1], 6, 0, 7); c2.fill();

            // --- console ---
            $('#cam-console').innerHTML = info.map(({ c, d, situacao, fracao }) =>
                `<b>${c.nome}</b> · distância ${fmt(d, 1)} · ` + (situacao
                    ? `<span class="${situacao.startsWith('cortado') ? 'sel' : 'aviso-c'}">${situacao}</span>`
                    : `ocupa <span class="bom">${fmt(Math.min(fracao, 9.99) * 100, 0)}%</span> da altura da tela`)).join('<br>');
        }
        Object.values(ent).forEach((i) => i.addEventListener('input', desenharCamera));
        addEventListener('resize', desenharCamera);
        desenharCamera();
    }

    /* =================================================================
       BANCADA 2: CONVERSÃO POR VARREDURA E BUFFER DE PROFUNDIDADE
       ================================================================= */
    const varTela = $('#var-tela');
    if (varTela) {
        const W = 32, H = 20;
        const TRI = {
            tras: { id: 'tras', nome: 'vermelho (atrás)', cor: [255, 61, 94], vertices: [[1.5, 2, 0.75], [27, 4.5, 0.75], [7, 18.5, 0.75]] },
            frente: { id: 'frente', nome: 'ciano (na frente)', cor: [62, 230, 240], vertices: [[12, 0.8, 0.35], [30.5, 9, 0.2], [14, 19.2, 0.5]] },
        };
        let usarZ = true, trasPorUltimo = true, vista = 'cor';
        let resultado, passos, mostrados = 0, tocando = null;

        function montar() {
            const ordem = trasPorUltimo ? [TRI.frente, TRI.tras] : [TRI.tras, TRI.frente];
            resultado = CG.desenharCena(ordem, W, H, usarZ);
            // agrupa os eventos por (triângulo, linha) para animar linha a linha
            passos = [];
            for (const ev of resultado.eventos) {
                const ult = passos[passos.length - 1];
                if (ult && ult.id === ev.id && ult.y === ev.y) ult.eventos.push(ev);
                else passos.push({ id: ev.id, y: ev.y, eventos: [ev] });
            }
        }

        function desenhar() {
            const ctx = preparar(varTela), w = varTela.width, h = varTela.height;
            const cw = w / W, ch = h / H;
            const cor = new Array(W * H).fill(null), prof = new Array(W * H).fill(Infinity);
            const conta = { pintado: 0, sobrescrito: 0, descartado: 0 };
            let linha = null;
            for (let i = 0; i < mostrados; i++) {
                for (const ev of passos[i].eventos) {
                    conta[ev.acao]++;
                    if (ev.acao !== 'descartado') { cor[ev.y * W + ev.x] = ev.id; prof[ev.y * W + ev.x] = ev.z; }
                }
                linha = passos[i];
            }
            ctx.fillStyle = '#0d1129'; ctx.fillRect(0, 0, w, h);
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                const i = y * W + x;
                if (cor[i] === null) continue;
                if (vista === 'cor') { const c = TRI[cor[i]].cor; ctx.fillStyle = `rgb(${c})`; }
                else { const g = Math.round(255 * (1 - prof[i])); ctx.fillStyle = `rgb(${g},${g},${g})`; }
                ctx.fillRect(x * cw, y * ch, cw, ch);
            }
            // pixels descartados na linha atual
            if (linha) for (const ev of linha.eventos) if (ev.acao === 'descartado') {
                ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(1.5, cw / 9);
                ctx.beginPath(); ctx.moveTo(ev.x * cw + cw * .25, ev.y * ch + ch * .25); ctx.lineTo(ev.x * cw + cw * .75, ev.y * ch + ch * .75);
                ctx.moveTo(ev.x * cw + cw * .75, ev.y * ch + ch * .25); ctx.lineTo(ev.x * cw + cw * .25, ev.y * ch + ch * .75); ctx.stroke();
            }
            // grade de pixels
            ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1;
            ctx.beginPath();
            for (let x = 0; x <= W; x++) { ctx.moveTo(x * cw, 0); ctx.lineTo(x * cw, h); }
            for (let y = 0; y <= H; y++) { ctx.moveTo(0, y * ch); ctx.lineTo(w, y * ch); }
            ctx.stroke();
            // contornos dos triângulos e linha de varredura
            for (const t of Object.values(TRI)) {
                ctx.strokeStyle = `rgba(${t.cor},.9)`; ctx.lineWidth = Math.max(1.5, cw / 12); ctx.setLineDash([cw / 3, cw / 4]);
                ctx.beginPath(); t.vertices.forEach((p, k) => (k ? ctx.lineTo(p[0] * cw, p[1] * ch) : ctx.moveTo(p[0] * cw, p[1] * ch))); ctx.closePath(); ctx.stroke();
            }
            ctx.setLineDash([]);
            if (linha && mostrados < passos.length) {
                ctx.strokeStyle = '#e9e8e3'; ctx.lineWidth = 2;
                ctx.strokeRect(0, linha.y * ch, w, ch);
            }
            $('#var-pint').textContent = conta.pintado;
            $('#var-sobre').textContent = conta.sobrescrito;
            $('#var-desc').textContent = conta.descartado;
            $('#var-rotulo').textContent = vista === 'cor' ? `imagem · ${W} × ${H} pixels` : 'buffer de profundidade · claro = perto';

            const con = $('#var-console');
            if (mostrados === 0) con.innerHTML = `Ordem: primeiro o <b>${trasPorUltimo ? TRI.frente.nome : TRI.tras.nome}</b>, depois o <b>${trasPorUltimo ? TRI.tras.nome : TRI.frente.nome}</b>. Aperte <span class="ui">▶ varrer linha a linha</span>.`;
            else if (mostrados < passos.length) {
                const n = (a) => linha.eventos.filter((e) => e.acao === a).length;
                con.innerHTML = `triângulo <b>${TRI[linha.id].nome}</b> · linha ${linha.y}: ${n('pintado')} pintados, ${n('sobrescrito')} sobrescritos` + (usarZ ? `, <span class="aviso-c">${n('descartado')} descartados</span>` : '');
            } else {
                const certo = cor.filter((c, i) => c !== null).length && resultado.cor.every((c, i) => c === cor[i]);
                const frenteVisivel = cor.filter((c) => c === 'frente').length;
                const esperado = CG.desenharCena([TRI.tras, TRI.frente], W, H, true).cor.filter((c) => c === 'frente').length;
                con.innerHTML = frenteVisivel === esperado
                    ? `<span class="bom">Imagem correta.</span> O ciano está na frente e aparece inteiro.` + (usarZ && conta.descartado ? ` O z-buffer recusou <b>${conta.descartado}</b> pixels do vermelho que estavam atrás.` : '')
                    : `<span class="aviso-c">Imagem errada:</span> o vermelho, que está atrás, foi desenhado por último e cobriu <b>${esperado - frenteVisivel}</b> pixels do ciano. Ligue o <span class="ui">z-buffer</span>.`;
                void certo;
            }
        }

        function reiniciar() { parar(); montar(); mostrados = 0; desenhar(); }
        function parar() { if (tocando) { clearInterval(tocando); tocando = null; } $('#var-varrer').textContent = '▶ varrer linha a linha'; }
        $('#var-varrer').addEventListener('click', () => {
            if (tocando) { parar(); return; }
            if (mostrados >= passos.length) mostrados = 0;
            $('#var-varrer').textContent = '❚❚ pausar';
            tocando = setInterval(() => { mostrados++; desenhar(); if (mostrados >= passos.length) parar(); }, reduzir ? 0 : 110);
        });
        $('#var-tudo').addEventListener('click', () => { parar(); mostrados = passos.length; desenhar(); });
        $('#var-z').addEventListener('click', (e) => {
            usarZ = !usarZ; e.currentTarget.setAttribute('aria-pressed', String(usarZ));
            e.currentTarget.textContent = usarZ ? 'z-buffer ligado' : 'z-buffer desligado';
            reiniciar();
        });
        $('#var-ordem').addEventListener('click', (e) => {
            trasPorUltimo = !trasPorUltimo; e.currentTarget.setAttribute('aria-pressed', String(trasPorUltimo)); reiniciar();
        });
        document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => {
            vista = b.dataset.vista;
            document.querySelectorAll('[data-vista]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
            desenhar();
        }));
        $('#var-ordem').setAttribute('aria-pressed', 'true');
        montar(); desenhar();
        addEventListener('resize', desenhar);
        document.addEventListener('cg:bancada', (e) => { if (e.detail === 'lab-varredura') desenhar(); else parar(); });
    }

    /* =================================================================
       BANCADA 3: RAYSHADER (um raio por pixel)
       ================================================================= */
    const raioTela = $('#raio-tela');
    if (raioTela) {
        const W = 128, H = 80;
        const cena = CG.cenaPadrao();
        const ent = { az: $('#raio-az'), el: $('#raio-el'), amb: $('#raio-amb'), ks: $('#raio-ks'), n: $('#raio-n') };
        let modo = 'luz', sombra = true, marcado = null;
        const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
        const bctx = buf.getContext('2d');
        const img = bctx.createImageData(W, H);

        function opcoes() {
            return { luz: CG.direcaoLuz(+ent.az.value, +ent.el.value), ambiente: +ent.amb.value, sombra, especular: +ent.ks.value, brilho: +ent.n.value };
        }
        function corDe(r) {
            if (!r.objeto) return [13, 17, 41];
            if (modo === 'acerto') return r.objeto === 'esfera' ? [255, 61, 94] : [62, 230, 240];
            if (modo === 'normal') return r.normal.map((n) => Math.round((n * 0.5 + 0.5) * 255));
            let base = [255, 61, 94];
            if (r.objeto === 'chao') {
                const xadrez = (Math.floor(r.ponto[0] * 1.2) + Math.floor(r.ponto[2] * 1.2)) & 1;
                base = xadrez ? [190, 240, 244] : [60, 170, 182];
            }
            const nevoa = r.objeto === 'chao' ? Math.max(0, 1 - r.t / 26) : 1;
            const difusa = Math.min(1, r.intensidade - r.especular); // o brilho especular é branco: soma luz por cima da cor
            return base.map((c) => Math.min(255, Math.round((c * difusa + 255 * r.especular) * nevoa + 15 * (1 - nevoa))));
        }
        function renderizar() {
            $('#raio-az-v').textContent = ent.az.value + '°';
            $('#raio-el-v').textContent = ent.el.value + '°';
            $('#raio-amb-v').textContent = fmt(+ent.amb.value, 2);
            $('#raio-ks-v').textContent = fmt(+ent.ks.value, 2);
            $('#raio-n-v').textContent = ent.n.value;
            const op = opcoes();
            let k = 0;
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                const { origem, dir } = CG.raioDoPixel(x, y, W, H, cena);
                const c = corDe(CG.lancarRaio(origem, dir, cena, op));
                img.data[k++] = c[0]; img.data[k++] = c[1]; img.data[k++] = c[2]; img.data[k++] = 255;
            }
            bctx.putImageData(img, 0, 0);
            pintar();
            explicar();
        }
        function pintar() {
            const ctx = preparar(raioTela), w = raioTela.width, h = raioTela.height;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(buf, 0, 0, w, h);
            if (marcado) {
                const cw = w / W, ch = h / H;
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
                ctx.strokeRect(marcado[0] * cw - 1, marcado[1] * ch - 1, cw + 2, ch + 2);
                ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([4, 4]);
                ctx.beginPath(); ctx.moveTo(0, (marcado[1] + .5) * ch); ctx.lineTo(w, (marcado[1] + .5) * ch);
                ctx.moveTo((marcado[0] + .5) * cw, 0); ctx.lineTo((marcado[0] + .5) * cw, h); ctx.stroke(); ctx.setLineDash([]);
            }
        }
        function explicar() {
            const con = $('#raio-console');
            const textoModo = {
                acerto: 'Raycasting: para cada pixel sai um raio da câmera; a cor diz só <b>o que</b> ele acertou primeiro.',
                normal: 'A normal N é a direção "para fora" da superfície no ponto acertado (x→vermelho, y→verde, z→azul).',
                luz: 'Phong: a parte difusa depende de N · L; o ponto de brilho aparece onde o reflexo R da luz aponta para o seu olho V.',
            }[modo];
            if (!marcado) { con.innerHTML = `${W * H} raios lançados (${W} × ${H} pixels).<br>${textoModo}`; return; }
            const { origem, dir } = CG.raioDoPixel(marcado[0], marcado[1], W, H, cena);
            const r = CG.lancarRaio(origem, dir, cena, opcoes());
            if (!r.objeto) { con.innerHTML = `pixel <b>(${marcado[0]}, ${marcado[1]})</b>: o raio não acertou nada, fica a cor do fundo.`; return; }
            con.innerHTML = `pixel <b>(${marcado[0]}, ${marcado[1]})</b> → acertou <span class="sel">${r.objeto === 'esfera' ? 'a esfera' : 'o chão'}</span> a t = ${fmt(r.t, 2)}<br>` +
                `N = (${r.normal.map((n) => fmt(n, 2)).join('; ')}) · N · L = ${fmt(r.nl, 2)}<br>` +
                (sombra ? `raio de sombra: ${r.sombra ? '<span class="aviso-c">bloqueado pela esfera</span>' : '<span class="bom">chegou à luz</span>'}<br>` : '') +
                `especular (R · V)ⁿ = ${fmt(r.especular, 2)} · intensidade = <b>${fmt(r.intensidade, 2)}</b>`;
        }
        raioTela.addEventListener('click', (e) => {
            const r = raioTela.getBoundingClientRect();
            marcado = [Math.floor((e.clientX - r.left) / r.width * W), Math.floor((e.clientY - r.top) / r.height * H)];
            pintar(); explicar();
        });
        Object.values(ent).forEach((i) => i.addEventListener('input', renderizar));
        $('#raio-sombra').addEventListener('click', (e) => {
            sombra = !sombra; e.currentTarget.setAttribute('aria-pressed', String(sombra));
            e.currentTarget.textContent = sombra ? 'raio de sombra ligado' : 'raio de sombra desligado';
            renderizar();
        });
        document.querySelectorAll('[data-raio]').forEach((b) => b.addEventListener('click', () => {
            modo = b.dataset.raio;
            document.querySelectorAll('[data-raio]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
            renderizar();
        }));
        renderizar();
        addEventListener('resize', pintar);
        document.addEventListener('cg:bancada', (e) => { if (e.detail === 'lab-raio') pintar(); });
    }

    /* =================================================================
       BANCADA: ZOOM (interpolação), MATRICIAL × VETORIAL E SERRILHADO
       ================================================================= */
    const zoomMat = $('#zoom-mat');
    if (zoomMat) {
        // foguete em pixel art 12 × 16 (lembra a prática do Blender)
        const desenho = [
            '.....rr.....', '....rrrr....', '....wwww....', '...wwwwww...', '...wwccww...', '...wccccw...',
            '...wwccww...', '...wwwwww...', '...wwwwww...', '..rwwwwwwr..', '.rrwwwwwwrr.', '.rr.wwww.rr.',
            '.r..yyyy..r.', '....yooy....', '.....oo.....', '............',
        ];
        const cor = { '.': [13, 17, 41], r: [255, 61, 94], w: [236, 238, 250], c: [62, 230, 240], y: [255, 209, 102], o: [255, 140, 60] };
        const sprite = { w: 12, h: 16, px: desenho.join('').split('').map((ch) => cor[ch]) };
        let metodo = 'vizinho';
        const fator = $('#zoom-fator'), buf = document.createElement('canvas');
        const caixa = (w, h) => { const k = Math.min(w / 12, h / 16) * 0.9; return { k, x: (w - 12 * k) / 2, y: (h - 16 * k) / 2 }; };

        function desenharZoom() {
            const f = +fator.value;
            $('#zoom-fator-v').textContent = f + '×';
            const img = CG.ampliar(sprite, f, metodo);
            buf.width = img.w; buf.height = img.h;
            const b = buf.getContext('2d'), dados = b.createImageData(img.w, img.h);
            img.px.forEach((p, i) => { dados.data.set([p[0], p[1], p[2], 255], i * 4); });
            b.putImageData(dados, 0, 0);
            const ctx = preparar(zoomMat), w = zoomMat.width, h = zoomMat.height, c = caixa(w, h);
            ctx.fillStyle = '#0d1129'; ctx.fillRect(0, 0, w, h);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(buf, c.x, c.y, 12 * c.k, 16 * c.k);
            // vetorial: as mesmas formas descritas por linhas e curvas
            const vt = $('#zoom-vet'), v2 = preparar(vt), W = vt.width, H = vt.height, d = caixa(W, H);
            v2.fillStyle = '#0d1129'; v2.fillRect(0, 0, W, H);
            v2.save(); v2.translate(d.x, d.y); v2.scale(d.k, d.k);
            const forma = (cor, traco) => { v2.beginPath(); traco(); v2.fillStyle = cor; v2.fill(); };
            forma('#ff8c3c', () => { v2.moveTo(4.3, 12); v2.quadraticCurveTo(6, 16.5, 7.7, 12); });
            forma('#ffd166', () => v2.rect(4, 10.4, 4, 1.7));
            forma('#ff3d5e', () => { v2.moveTo(3, 8.4); v2.lineTo(0.8, 11.4); v2.lineTo(0.8, 12.6); v2.lineTo(3, 11); });
            forma('#ff3d5e', () => { v2.moveTo(9, 8.4); v2.lineTo(11.2, 11.4); v2.lineTo(11.2, 12.6); v2.lineTo(9, 11); });
            forma('#eceefa', () => { v2.moveTo(6, 0.4); v2.bezierCurveTo(8.6, 2, 9, 5, 9, 8); v2.lineTo(9, 10.6); v2.lineTo(3, 10.6); v2.lineTo(3, 8); v2.bezierCurveTo(3, 5, 3.4, 2, 6, 0.4); });
            forma('#ff3d5e', () => { v2.moveTo(6, 0.4); v2.bezierCurveTo(7.6, 1.3, 8.3, 2.2, 8.5, 3); v2.lineTo(3.5, 3); v2.bezierCurveTo(3.7, 2.2, 4.4, 1.3, 6, 0.4); });
            forma('#3ee6f0', () => v2.arc(6, 5.6, 1.3, 0, Math.PI * 2));
            v2.restore();

            const cores = new Set(img.px.map((p) => p.map(Math.round).join(','))).size;
            const texto = {
                vizinho: 'Vizinho mais próximo: cada pixel novo copia o original mais perto. Nenhuma cor nova, mas as bordas viram degraus.',
                bilinear: 'Bilinear: mistura os 4 vizinhos conforme a distância. Bordas suaves, porém a imagem fica borrada.',
                bicubica: 'Bicúbica: usa 16 vizinhos (4 × 4) e uma curva suave. Mais nítida que a bilinear, com um leve halo nas bordas.',
            }[metodo];
            $('#zoom-rotulo').textContent = `matricial · ${img.w} × ${img.h} pixels`;
            $('#zoom-console').innerHTML = `${texto}<br>12 × 16 → <b>${img.w} × ${img.h}</b> pixels · cores diferentes: <span class="sel">${cores}</span> (a original tem 6)<br>O vetorial não tem pixels guardados: ele é redesenhado nítido em qualquer tamanho.`;
        }
        function desenharAA() {
            const ang = +$('#aa-ang').value;
            $('#aa-ang-v').textContent = ang + '°';
            const W = 24, H = 16, r = ang * CG.GRAU;
            const a = [12 - Math.cos(r) * 11, 8 + Math.sin(r) * 7], b = [12 + Math.cos(r) * 11, 8 - Math.sin(r) * 7];
            for (const [id, n] of [['#aa-sem', 1], ['#aa-com', 4]]) {
                const cv = $(id), ctx = preparar(cv), w = cv.width, h = cv.height, cw = w / W, ch = h / H;
                const cob = CG.coberturaLinha(a, b, 1.3, W, H, n);
                ctx.fillStyle = '#0d1129'; ctx.fillRect(0, 0, w, h);
                cob.forEach((c, i) => { if (c > 0) { ctx.fillStyle = `rgba(62,230,240,${c})`; ctx.fillRect((i % W) * cw, Math.floor(i / W) * ch, Math.ceil(cw), Math.ceil(ch)); } });
            }
        }
        document.querySelectorAll('[data-interp]').forEach((bt) => bt.addEventListener('click', () => {
            metodo = bt.dataset.interp;
            document.querySelectorAll('[data-interp]').forEach((o) => o.setAttribute('aria-pressed', String(o === bt)));
            desenharZoom();
        }));
        fator.addEventListener('input', desenharZoom);
        $('#aa-ang').addEventListener('input', desenharAA);
        const tudo = () => { desenharZoom(); desenharAA(); };
        addEventListener('resize', tudo);
        document.addEventListener('cg:bancada', (e) => { if (e.detail === 'lab-zoom') tudo(); });
        if (document.fonts) document.fonts.ready.then(tudo);
        tudo();
    }

    /* =================================================================
       BANCADA: TRANSFORMAÇÕES 2D (matriz 3 × 3)
       ================================================================= */
    const d2 = $('#d2-tela');
    if (d2) {
        const ent = { tx: $('#d2-tx'), ty: $('#d2-ty'), ang: $('#d2-ang'), esc: $('#d2-esc') };
        const seta = [[0, -0.35], [1.8, -0.35], [1.8, -0.8], [3, 0], [1.8, 0.8], [1.8, 0.35], [0, 0.35]];
        let translacaoPrimeiro = false;
        function desenhar2D() {
            const tx = +ent.tx.value, ty = +ent.ty.value, ang = +ent.ang.value, esc = +ent.esc.value;
            $('#d2-tx-v').textContent = fmt(tx, 1); $('#d2-ty-v').textContent = fmt(ty, 1);
            $('#d2-ang-v').textContent = ang + '°'; $('#d2-esc-v').textContent = fmt(esc, 1) + '×';
            const T = CG.m3.translacao(tx, ty), R = CG.m3.rotacao(ang), S = CG.m3.escala(esc, esc);
            // a matriz aplica da direita para a esquerda: T·R·S = escala, depois gira, depois move
            const M = translacaoPrimeiro ? CG.m3.multiplicar(R, CG.m3.multiplicar(T, S)) : CG.m3.multiplicar(T, CG.m3.multiplicar(R, S));
            const ctx = preparar(d2), w = d2.width, h = d2.height, u = w / 18;
            const P = (x, y) => [w / 2 + x * u, h / 2 - y * u];
            ctx.fillStyle = '#0d1129'; ctx.fillRect(0, 0, w, h);
            ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.beginPath();
            for (let x = -9; x <= 9; x++) { ctx.moveTo(...P(x, -6)); ctx.lineTo(...P(x, 6)); }
            for (let y = -6; y <= 6; y++) { ctx.moveTo(...P(-9, y)); ctx.lineTo(...P(9, y)); }
            ctx.stroke();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#ff5470'; ctx.beginPath(); ctx.moveTo(...P(-9, 0)); ctx.lineTo(...P(9, 0)); ctx.stroke();
            ctx.strokeStyle = '#3ddc97'; ctx.beginPath(); ctx.moveTo(...P(0, -6)); ctx.lineTo(...P(0, 6)); ctx.stroke();
            const poligono = (pts, cor, tracejado) => {
                ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...P(...p)) : ctx.moveTo(...P(...p)))); ctx.closePath();
                ctx.setLineDash(tracejado ? [6, 6] : []); ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.stroke();
                if (!tracejado) { ctx.fillStyle = 'rgba(255,61,94,.18)'; ctx.fill(); }
                ctx.setLineDash([]);
            };
            poligono(seta, 'rgba(236,238,250,.45)', true);
            const nova = seta.map((p) => CG.m3.aplicar(M, p));
            poligono(nova, '#ff3d5e', false);
            // ponto P (ponta da seta) e suas coordenadas polares
            const ponta = nova[3], pol = CG.polar(ponta[0], ponta[1]);
            ctx.strokeStyle = 'rgba(62,230,240,.7)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(...P(0, 0)); ctx.lineTo(...P(...ponta)); ctx.stroke();
            ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(pol.r, 1.2) * u, 0, -pol.theta * CG.GRAU, true); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = '#3ee6f0'; ctx.beginPath(); ctx.arc(...P(...ponta), 5, 0, 7); ctx.fill();
            ctx.font = `600 ${Math.round(w / 50)}px "IBM Plex Mono", monospace`; ctx.fillText('P', P(...ponta)[0] + 8, P(...ponta)[1] - 8);
            const lin = (i) => [M[i * 3], M[i * 3 + 1], M[i * 3 + 2]].map((n) => fmt(n, 2).padStart(6, ' ')).join(' ');
            $('#d2-console').innerHTML = `M = ${translacaoPrimeiro ? 'R · T · S' : 'T · R · S'}<br><b>[ ${lin(0)} ]<br>[ ${lin(1)} ]<br>[ ${lin(2)} ]</b><br>` +
                `P cartesiano = (<span class="sel">${fmt(ponta[0], 2)}</span>; <span class="sel">${fmt(ponta[1], 2)}</span>) · polar: r = <span class="bom">${fmt(pol.r, 2)}</span>, θ = <span class="bom">${fmt(pol.theta, 1)}°</span>`;
        }
        Object.values(ent).forEach((i) => i.addEventListener('input', desenhar2D));
        $('#d2-ordem').addEventListener('click', (e) => {
            translacaoPrimeiro = !translacaoPrimeiro;
            e.currentTarget.setAttribute('aria-pressed', String(translacaoPrimeiro));
            e.currentTarget.textContent = translacaoPrimeiro ? 'ordem: escala → translação → rotação' : 'ordem: escala → rotação → translação';
            desenhar2D();
        });
        addEventListener('resize', desenhar2D);
        document.addEventListener('cg:bancada', (e) => { if (e.detail === 'lab-2d') desenhar2D(); });
        desenhar2D();
    }

    /* =================================================================
       BANCADA: FRAMEBUFFER, SCREEN TEARING E V-SYNC
       ================================================================= */
    const fb = $('#fb-tela');
    if (fb) {
        const fps = $('#fb-fps'), HZ = 60, VEL = 0.9; // a barra cruza a tela em ~1,1 s
        let vsync = false, tocando = !reduzir, visivel = false, atualizacao = 1;
        const W = 320, H = 200;
        function desenharFB() {
            const f = +fps.value, inicio = atualizacao / HZ;
            const upd = Math.max(1, Math.ceil(HZ / f - 1e-9));
            $('#fb-fps-v').textContent = f + ' fps';
            const ctx = preparar(fb), w = fb.width, h = fb.height, sx = w / W, sy = h / H;
            ctx.fillStyle = '#0d1129'; ctx.fillRect(0, 0, w, h);
            // faixas de linhas que mostram o mesmo quadro
            const faixas = [];
            for (let y = 0; y < H; y++) {
                const q = CG.quadroNaLinha(y, H, inicio, f, vsync, HZ);
                if (!faixas.length || faixas[faixas.length - 1].q !== q) faixas.push({ q, y0: y, y1: y + 1 }); else faixas[faixas.length - 1].y1 = y + 1;
            }
            for (const fx of faixas) {
                const tempo = vsync ? (fx.q * upd) / HZ : fx.q / f; // instante em que a placa desenhou esse quadro
                const base = ((tempo * VEL) % 1) * W;
                for (const desloc of [0, W / 3, (2 * W) / 3]) {
                    const x = (base + desloc) % W;
                    ctx.fillStyle = desloc ? '#3ee6f0' : '#ff3d5e';
                    ctx.fillRect(x * sx, fx.y0 * sy, 26 * sx, (fx.y1 - fx.y0) * sy);
                }
            }
            ctx.strokeStyle = '#ffd166'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
            faixas.slice(1).forEach((fx) => { ctx.beginPath(); ctx.moveTo(0, fx.y0 * sy); ctx.lineTo(w, fx.y0 * sy); ctx.stroke(); });
            ctx.setLineDash([]);
            $('#fb-n').textContent = faixas.length;
            $('#fb-rasgos').textContent = faixas.length - 1;
            $('#fb-rotulo').textContent = `monitor de 60 Hz · atualização nº ${atualizacao}`;
            $('#fb-console').innerHTML = vsync
                ? `<span class="bom">V-Sync ligado:</span> a troca de buffer espera o monitor terminar. Um quadro inteiro por atualização, sem rasgos. ` +
                  (upd > 1 ? `Como a placa não chega a 60 fps, cada quadro fica <b>${upd}</b> atualizações na tela (a animação fica mais lenta e travada).` : 'A placa fica limitada a <b>60 fps</b>, a taxa do monitor.')
                : faixas.length > 1
                    ? `<span class="aviso-c">Screen tearing:</span> enquanto o monitor desenhava de cima para baixo, a placa trocou o buffer <b>${faixas.length - 1}</b> vez(es). A tela mostra pedaços de quadros diferentes, e as barras aparecem cortadas nas linhas amarelas.`
                    : 'Nesta atualização a troca de buffer caiu entre duas varreduras, sem rasgo. Avance mais atualizações e veja que isso muda.';
        }
        // Câmera lenta: uma atualização do monitor a cada PASSO ms. Antes avançava 60 por segundo, junto com a
        // taxa de quadros da página: a imagem e os textos trocavam rápido demais para ler e cansavam a vista.
        // Um único temporizador (nunca dois laços ao mesmo tempo, mesmo trocando de aba várias vezes).
        const PASSO = 1100;
        let timer = 0;
        function agendar() {
            clearTimeout(timer); timer = 0;
            if (tocando && visivel) timer = setTimeout(() => { atualizacao++; desenharFB(); agendar(); }, PASSO);
        }
        function tocar(sim) {
            tocando = sim;
            const b = $('#fb-play');
            b.setAttribute('aria-pressed', String(sim)); b.textContent = sim ? '❚❚ pausar' : '▶ continuar (câmera lenta)';
            $('#fb-console').setAttribute('aria-live', sim ? 'off' : 'polite'); // leitor de tela só fala no passo a passo
            agendar();
        }
        $('#fb-play').addEventListener('click', () => tocar(!tocando));
        $('#fb-passo').addEventListener('click', () => { tocar(false); atualizacao++; desenharFB(); });
        $('#fb-vsync').addEventListener('click', (e) => {
            vsync = !vsync; e.currentTarget.setAttribute('aria-pressed', String(vsync));
            e.currentTarget.textContent = vsync ? 'V-Sync ligado' : 'V-Sync desligado';
            desenharFB();
        });
        fps.addEventListener('input', desenharFB);
        addEventListener('resize', desenharFB);
        // só anima com a bancada aberta e visível na tela
        const painel = $('#lab-fb');
        let naTela = false;
        const atualizarVisivel = () => { visivel = naTela && !painel.hidden; agendar(); };
        new IntersectionObserver(([e]) => { naTela = e.isIntersecting; atualizarVisivel(); }).observe(fb);
        document.addEventListener('cg:bancada', (e) => { if (e.detail === 'lab-fb') desenharFB(); requestAnimationFrame(atualizarVisivel); });
        tocar(tocando);
        desenharFB();
    }

    document.addEventListener('cg:bancada', (e) => { if (e.detail === 'lab-camera') camVista && camVista.dispatchEvent(new Event('redesenhar')); });
    if (camVista) camVista.addEventListener('redesenhar', () => dispatchEvent(new Event('resize')));
})();
