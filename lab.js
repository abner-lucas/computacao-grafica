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
            const M = m4.multiplicar(m4.translacao(o.pos[0], o.pos[1], o.pos[2] - 6.2),
                m4.multiplicar(m4.rotacaoX(-18), m4.multiplicar(m4.rotacaoY(o.ry), m4.escala(o.esc || 1, o.esc || 1, o.esc || 1))));
            const pts = o.m.vertices.map((p) => m4.transformar(M, p));
            if (o.explode !== undefined) {
                // vista explodida: cada face se afasta do centro pela sua normal
                for (const f of o.m.faces) {
                    const vs = f.map((i) => o.m.vertices[i]);
                    const centro = vs.reduce((s, p) => v.soma(s, p), [0, 0, 0]).map((c) => c / vs.length);
                    const desl = v.escala(v.normalizar(centro), o.explode);
                    const pp = vs.map((p) => paraPixel(P, m4.transformar(M, v.soma(p, desl)), w, h));
                    ctx.beginPath(); pp.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
                    ctx.fillStyle = 'rgba(255,122,26,.10)'; ctx.fill();
                    ctx.strokeStyle = cor.linha; ctx.lineWidth = Math.max(1.2, w / 380); ctx.stroke();
                }
                continue;
            }
            const pp = pts.map((p) => paraPixel(P, p, w, h));
            if (o.cheio) for (const f of o.m.faces) {
                ctx.beginPath(); f.forEach((i, k) => (k ? ctx.lineTo(pp[i][0], pp[i][1]) : ctx.moveTo(pp[i][0], pp[i][1]))); ctx.closePath();
                ctx.fillStyle = 'rgba(255,122,26,.08)'; ctx.fill();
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
        const visiveis = new Set();
        const t0 = performance.now();
        const desenharTodas = (t) => miniaturas.forEach((c) => desenharMiniatura(c, t));
        desenharTodas(0.6);
        if (!reduzir && 'IntersectionObserver' in window) {
            const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? visiveis.add(e.target) : visiveis.delete(e.target))));
            miniaturas.forEach((c) => io.observe(c));
            (function laco(agora) {
                const t = (agora - t0) / 1000 + 0.6;
                visiveis.forEach((c) => desenharMiniatura(c, t));
                requestAnimationFrame(laco);
            })(t0);
        }
        addEventListener('resize', () => desenharTodas(0.6));
        document.addEventListener('cg:tema', () => requestAnimationFrame(() => desenharTodas((performance.now() - t0) / 1000)));
    }

    /* =================================================================
       BANCADA 1: CÂMERA EM PERSPECTIVA
       ================================================================= */
    const camVista = $('#cam-vista');
    if (camVista) {
        const ent = { fov: $('#cam-fov'), perto: $('#cam-perto'), longe: $('#cam-longe'), z: $('#cam-z') };
        const cubos = [
            { nome: 'A', pos: [-2.2, 0, -4], cor: '#ff7a1a' },
            { nome: 'B', pos: [1.7, 0.2, -9], cor: '#6b97ff' },
            { nome: 'C', pos: [-0.4, 0.5, -15], cor: '#5fd06b' },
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
            ctx.fillStyle = '#13161b'; ctx.fillRect(0, 0, w, h);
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
            c2.fillStyle = '#101317'; c2.fillRect(0, 0, W, H);
            const esc = H / 28, cx = W / 2, cy = H - esc * 2.2; // câmera perto da base
            const P2 = (x, z) => [cx + x * esc, cy + (z - e.camZ) * esc];
            c2.strokeStyle = 'rgba(255,255,255,.06)'; c2.lineWidth = 1;
            for (let z = 4; z >= -30; z -= 2) { const a = P2(-20, z), b = P2(20, z); c2.beginPath(); c2.moveTo(a[0], a[1]); c2.lineTo(b[0], b[1]); c2.stroke(); }
            const meiaH = Math.atan(Math.tan((e.fov * CG.GRAU) / 2) * asp);
            const k = Math.tan(meiaH);
            const cam = P2(0, e.camZ);
            const pn = (d) => [P2(-k * d, e.camZ - d), P2(k * d, e.camZ - d)];
            const [n1, n2] = pn(e.perto), [f1, f2] = pn(e.longe);
            c2.fillStyle = 'rgba(255,122,26,.10)';
            c2.beginPath(); c2.moveTo(n1[0], n1[1]); c2.lineTo(f1[0], f1[1]); c2.lineTo(f2[0], f2[1]); c2.lineTo(n2[0], n2[1]); c2.closePath(); c2.fill();
            c2.strokeStyle = 'rgba(255,122,26,.55)'; c2.setLineDash([4, 4]);
            c2.beginPath(); c2.moveTo(cam[0], cam[1]); c2.lineTo(f1[0], f1[1]); c2.moveTo(cam[0], cam[1]); c2.lineTo(f2[0], f2[1]); c2.stroke();
            c2.setLineDash([]); c2.lineWidth = 2; c2.strokeStyle = '#ff7a1a';
            c2.beginPath(); c2.moveTo(n1[0], n1[1]); c2.lineTo(n2[0], n2[1]); c2.moveTo(f1[0], f1[1]); c2.lineTo(f2[0], f2[1]); c2.stroke();
            c2.fillStyle = '#9aa0ab'; c2.font = `500 ${Math.round(W / 26)}px "IBM Plex Mono", monospace`; c2.textAlign = 'left';
            c2.fillText('near', n2[0] + 6, n2[1] + 4); c2.fillText('far', f2[0] + 6, f2[1] + 12);
            for (const { c, situacao } of info) {
                const a = P2(c.pos[0] - 1, c.pos[2] - 1);
                c2.globalAlpha = situacao && !situacao.startsWith('cortado') ? 0.35 : 1;
                c2.fillStyle = c.cor; c2.fillRect(a[0], a[1], esc * 2, esc * 2);
                c2.fillStyle = '#0d0f13'; c2.textAlign = 'center'; c2.fillText(c.nome, a[0] + esc, a[1] + esc + 5);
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
            tras: { id: 'tras', nome: 'laranja (atrás)', cor: [255, 122, 26], vertices: [[1.5, 2, 0.75], [27, 4.5, 0.75], [7, 18.5, 0.75]] },
            frente: { id: 'frente', nome: 'azul (na frente)', cor: [107, 151, 255], vertices: [[12, 0.8, 0.35], [30.5, 9, 0.2], [14, 19.2, 0.5]] },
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
            ctx.fillStyle = '#13161b'; ctx.fillRect(0, 0, w, h);
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                const i = y * W + x;
                if (cor[i] === null) continue;
                if (vista === 'cor') { const c = TRI[cor[i]].cor; ctx.fillStyle = `rgb(${c})`; }
                else { const g = Math.round(255 * (1 - prof[i])); ctx.fillStyle = `rgb(${g},${g},${g})`; }
                ctx.fillRect(x * cw, y * ch, cw, ch);
            }
            // pixels descartados na linha atual
            if (linha) for (const ev of linha.eventos) if (ev.acao === 'descartado') {
                ctx.strokeStyle = '#ff6369'; ctx.lineWidth = Math.max(1.5, cw / 9);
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
            if (mostrados === 0) con.innerHTML = `Ordem: primeiro o <b>${trasPorUltimo ? TRI.frente.nome : TRI.tras.nome}</b>, depois o <b>${trasPorUltimo ? TRI.tras.nome : TRI.frente.nome}</b>. Aperte <span class="sel">varrer</span>.`;
            else if (mostrados < passos.length) {
                const n = (a) => linha.eventos.filter((e) => e.acao === a).length;
                con.innerHTML = `triângulo <b>${TRI[linha.id].nome}</b> · linha ${linha.y}: ${n('pintado')} pintados, ${n('sobrescrito')} sobrescritos` + (usarZ ? `, <span class="aviso-c">${n('descartado')} descartados</span>` : '');
            } else {
                const certo = cor.filter((c, i) => c !== null).length && resultado.cor.every((c, i) => c === cor[i]);
                const frenteVisivel = cor.filter((c) => c === 'frente').length;
                const esperado = CG.desenharCena([TRI.tras, TRI.frente], W, H, true).cor.filter((c) => c === 'frente').length;
                con.innerHTML = frenteVisivel === esperado
                    ? `<span class="bom">Imagem correta.</span> O azul está na frente e aparece inteiro.` + (usarZ && conta.descartado ? ` O z-buffer recusou <b>${conta.descartado}</b> pixels do laranja que estavam atrás.` : '')
                    : `<span class="aviso-c">Imagem errada:</span> o laranja, que está atrás, foi desenhado por último e cobriu <b>${esperado - frenteVisivel}</b> pixels do azul. Ligue o z-buffer.`;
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
        const ent = { az: $('#raio-az'), el: $('#raio-el'), amb: $('#raio-amb') };
        let modo = 'luz', sombra = true, marcado = null;
        const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
        const bctx = buf.getContext('2d');
        const img = bctx.createImageData(W, H);

        function opcoes() {
            return { luz: CG.direcaoLuz(+ent.az.value, +ent.el.value), ambiente: +ent.amb.value, sombra };
        }
        function corDe(r) {
            if (!r.objeto) return [16, 19, 24];
            if (modo === 'acerto') return r.objeto === 'esfera' ? [255, 122, 26] : [70, 76, 88];
            if (modo === 'normal') return r.normal.map((n) => Math.round((n * 0.5 + 0.5) * 255));
            let base = [255, 122, 26];
            if (r.objeto === 'chao') {
                const xadrez = (Math.floor(r.ponto[0] * 1.2) + Math.floor(r.ponto[2] * 1.2)) & 1;
                base = xadrez ? [200, 200, 196] : [140, 142, 146];
            }
            const nevoa = r.objeto === 'chao' ? Math.max(0, 1 - r.t / 26) : 1;
            return base.map((c) => Math.round(c * r.intensidade * nevoa + 16 * (1 - nevoa)));
        }
        function renderizar() {
            $('#raio-az-v').textContent = ent.az.value + '°';
            $('#raio-el-v').textContent = ent.el.value + '°';
            $('#raio-amb-v').textContent = fmt(+ent.amb.value, 2);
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
                luz: 'Lambert: quanto mais a superfície encara a luz (N · L perto de 1), mais clara ela fica.',
            }[modo];
            if (!marcado) { con.innerHTML = `${W * H} raios lançados (${W} × ${H} pixels).<br>${textoModo}`; return; }
            const { origem, dir } = CG.raioDoPixel(marcado[0], marcado[1], W, H, cena);
            const r = CG.lancarRaio(origem, dir, cena, opcoes());
            if (!r.objeto) { con.innerHTML = `pixel <b>(${marcado[0]}, ${marcado[1]})</b>: o raio não acertou nada, fica a cor do fundo.`; return; }
            con.innerHTML = `pixel <b>(${marcado[0]}, ${marcado[1]})</b> → acertou <span class="sel">${r.objeto === 'esfera' ? 'a esfera' : 'o chão'}</span> a t = ${fmt(r.t, 2)}<br>` +
                `N = (${r.normal.map((n) => fmt(n, 2)).join('; ')}) · N · L = ${fmt(r.nl, 2)}<br>` +
                (sombra ? `raio de sombra: ${r.sombra ? '<span class="aviso-c">bloqueado pela esfera</span>' : '<span class="bom">chegou à luz</span>'}<br>` : '') +
                `intensidade = <b>${fmt(r.intensidade, 2)}</b>`;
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
    document.addEventListener('cg:bancada', (e) => { if (e.detail === 'lab-camera') camVista && camVista.dispatchEvent(new Event('redesenhar')); });
    if (camVista) camVista.addEventListener('redesenhar', () => dispatchEvent(new Event('resize')));
})();
