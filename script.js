/*
 * script.js: interface compartilhada do portal e das subpáginas.
 * Tema, menu, cabeçalho, progresso, cenas ligadas à rolagem, títulos palavra a palavra,
 * cascatas, divisores, abas e trilha. Cada bloco confere se os elementos existem.
 */
(function () {
    'use strict';
    const d = document.documentElement;
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];

    /* ---------- tema (um clique só: sem esmaecer durante a troca e com trava) ---------- */
    const botaoTema = $('#botao-tema');
    let trocandoTema = false;
    function sincronizarTema() {
        const escuro = d.dataset.tema === 'escuro';
        if (botaoTema) {
            botaoTema.setAttribute('aria-pressed', String(escuro));
            botaoTema.setAttribute('aria-label', escuro ? 'Mudar para o modo claro' : 'Mudar para o modo escuro');
        }
        document.dispatchEvent(new CustomEvent('cg:tema'));
    }
    function aplicarTema(novo) {
        d.classList.add('sem-transicao');
        d.dataset.tema = novo;
        try { localStorage.setItem('cg:tema', novo); } catch (e) {}
        sincronizarTema();
    }
    if (botaoTema) {
        sincronizarTema();
        botaoTema.addEventListener('click', (ev) => {
            if (trocandoTema) return;
            trocandoTema = true;
            const novo = d.dataset.tema === 'escuro' ? 'claro' : 'escuro';
            const fim = () => { d.classList.remove('sem-transicao'); trocandoTema = false; };
            if (!document.startViewTransition || reduzir) { aplicarTema(novo); requestAnimationFrame(fim); return; }
            const r = botaoTema.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
            const vt = document.startViewTransition(() => aplicarTema(novo));
            vt.ready.then(() => {
                d.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
                    { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)', pseudoElement: '::view-transition-new(root)' });
            }).catch(() => {});
            vt.finished.then(fim, fim);
        });
    }

    /* ---------- menu móvel ---------- */
    const menu = $('#menu'), botaoMenu = $('#botao-menu');
    function abrirMenu(abrir) {
        if (!menu || !botaoMenu) return;
        menu.classList.toggle('aberto', abrir);
        botaoMenu.setAttribute('aria-expanded', String(abrir));
        botaoMenu.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
    }
    if (botaoMenu) {
        botaoMenu.addEventListener('click', () => abrirMenu(!menu.classList.contains('aberto')));
        menu.addEventListener('click', (e) => { if (e.target.closest('a')) abrirMenu(false); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('aberto')) { abrirMenu(false); botaoMenu.focus(); } });
    }

    /* ---------- títulos palavra a palavra ---------- */
    $$('[data-palavras]').forEach((el) => {
        const palavras = el.textContent.trim().split(/\s+/);
        el.setAttribute('aria-label', palavras.join(' '));
        el.innerHTML = palavras.map((p, i) => `<span class="palavra" aria-hidden="true"><span style="--i:${i * 0.07}s">${p}</span></span>`).join(' ');
        if (reduzir) el.classList.add('palavras-ok');
    });

    /* ---------- cascatas: índice de atraso por filho ---------- */
    $$('[data-cascata]').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--k', Math.min(i, 8))));

    /* ---------- divisores: "ponto de fuga" ----------
       Cada transição é uma pequena cena em perspectiva: a linha do horizonte e as linhas
       do chão convergindo para o ponto de fuga, onde fica um sólido em wireframe e o nome
       da próxima seção. O sólido só gira acompanhando a rolagem (nada se move sozinho). */
    const SOLIDOS = [
        { nome: 'cubo', v: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
          a: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]] },
        { nome: 'pirâmide', v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [0, 1.3, 0]],
          a: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]] },
        { nome: 'octaedro', v: [[0, 1.4, 0], [0, -1.4, 0], [1.4, 0, 0], [-1.4, 0, 0], [0, 0, 1.4], [0, 0, -1.4]],
          a: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]] },
        { nome: 'prisma', v: [[0, -1.1, 1.2], [1.05, -1.1, -0.6], [-1.05, -1.1, -0.6], [0, 1.1, 1.2], [1.05, 1.1, -0.6], [-1.05, 1.1, -0.6]],
          a: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [0, 3], [1, 4], [2, 5]] },
    ];
    const divisores = [];
    $$('.divisor').forEach((div, k) => {
        let fuga = '<line class="d-horizonte" x1="0" y1="46" x2="1000" y2="46"/>';
        for (let i = -9; i <= 9; i++) fuga += `<line class="d-chao" x1="500" y1="46" x2="${500 + i * 30}" y2="150"/>`;
        // transversais cada vez mais espaçadas: é assim que a profundidade aparece em perspectiva
        for (const y of [52, 60, 72, 90, 117, 150]) fuga += `<line class="d-chao d-trans" x1="0" y1="${y}" x2="1000" y2="${y}"/>`;
        div.innerHTML =
            `<svg class="d-fuga" viewBox="0 0 1000 150" preserveAspectRatio="none">${fuga}</svg>` +
            `<canvas class="d-solido" width="120" height="120"></canvas>`;
        divisores.push({ div, cv: div.querySelector('canvas'), solido: SOLIDOS[k % SOLIDOS.length], fase: k * 37 });
    });
    function desenharSolido(o) {
        const r = o.div.getBoundingClientRect();
        if (r.bottom < -50 || r.top > innerHeight + 50) return;
        const cv = o.cv, ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
        const ang = (o.fase + (reduzir ? 0 : (r.top / innerHeight) * 140)) * Math.PI / 180, inc = -0.42;
        const cy = Math.cos(ang), sy = Math.sin(ang), cx = Math.cos(inc), sx = Math.sin(inc);
        const P = o.solido.v.map(([x, y, z]) => {
            const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;  // gira em Y (rolagem)
            const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx; // inclina em X
            const f = 3.2 / (5 - z2);                           // projeção em perspectiva
            return [W / 2 + x1 * f * W * 0.26, H / 2 - y2 * f * H * 0.26, z2];
        });
        const cs = getComputedStyle(d);
        ctx.clearRect(0, 0, W, H);
        ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (const [i, j] of o.solido.a) {
            ctx.strokeStyle = (P[i][2] + P[j][2]) / 2 < 0 ? cs.getPropertyValue('--ciano').trim() : cs.getPropertyValue('--sel').trim();
            ctx.globalAlpha = (P[i][2] + P[j][2]) / 2 < 0 ? 0.55 : 1; // arestas de trás mais fracas
            ctx.beginPath(); ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = cs.getPropertyValue('--tinta').trim();
        for (const p of P) { ctx.beginPath(); ctx.arc(p[0], p[1], 2.6, 0, 7); ctx.fill(); }
    }
    const desenharDivisores = () => divisores.forEach(desenharSolido);
    let pedidoDiv = false;
    addEventListener('scroll', () => { if (!pedidoDiv) { pedidoDiv = true; requestAnimationFrame(() => { pedidoDiv = false; desenharDivisores(); }); } }, { passive: true });
    document.addEventListener('cg:tema', () => requestAnimationFrame(desenharDivisores));
    desenharDivisores();

    /* ---------- fundo: superfície facetada com sombreamento flat ----------
       Triângulos grandes, sem contorno, cada um pintado pela direção da sua normal
       (o mesmo "flat shading" das aulas). Duas luzes: vermelha do alto à esquerda e
       ciano do alto à direita. Contraste baixo, desenhado uma vez: nada se move no fundo. */
    (function fundoFacetado() {
        const tela = document.createElement('canvas');
        tela.className = 'fundo-facetado';
        tela.setAttribute('aria-hidden', 'true');
        document.body.prepend(tela);
        const ctx = tela.getContext('2d');
        // número pseudoaleatório fixo por vértice: o desenho é sempre o mesmo
        const ruido = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
        const rgb = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
        const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
        const L1 = norm([-0.7, -0.55, 0.45]), L2 = norm([0.7, -0.45, 0.5]), CIMA = norm([0, -0.35, 1]);

        function desenhar() {
            const dpr = Math.min(2, devicePixelRatio || 1);
            const w = tela.width = Math.round(innerWidth * dpr);
            const h = tela.height = Math.round(innerHeight * dpr);
            const cs = getComputedStyle(d), escuro = d.dataset.tema === 'escuro';
            const base = rgb(cs.getPropertyValue('--fundo').trim());
            const verm = rgb(cs.getPropertyValue('--sel').trim()), cia = rgb(cs.getPropertyValue('--ciano').trim());
            const forca = escuro ? 0.09 : 0.07, relevo = escuro ? 0.05 : 0.035;
            const t = Math.max(150, Math.min(230, innerWidth / 7)) * dpr;
            const cols = Math.ceil(w / t) + 2, linhas = Math.ceil(h / t) + 2;
            const P = [];
            for (let j = 0; j < linhas; j++) {
                P.push([]);
                for (let i = 0; i < cols; i++) {
                    const x = (i - 0.5 + (ruido(i, j) - 0.5) * 0.7) * t;
                    const y = (j - 0.5 + (ruido(j + 9, i + 3) - 0.5) * 0.7) * t;
                    const z = (Math.sin(i * 0.9 + j * 0.4) + Math.cos(j * 1.1 - i * 0.3) + (ruido(i + 5, j + 7) - 0.5) * 1.6) * t * 0.32;
                    P[j].push([x, y, z]);
                }
            }
            ctx.clearRect(0, 0, w, h);
            const face = (a, b, c) => {
                const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
                let n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
                if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
                const dot = (L) => Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
                const k1 = forca * dot(L1) ** 3, k2 = forca * dot(L2) ** 3, sombra = 1 - relevo + relevo * 2 * dot(CIMA) ** 2;
                const cor = base.map((c0, k) => Math.round(Math.min(255, (c0 * sombra) * (1 - k1 - k2) + verm[k] * k1 + cia[k] * k2)));
                ctx.fillStyle = ctx.strokeStyle = `rgb(${cor})`;
                ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath();
                ctx.fill(); ctx.stroke(); // o contorno da mesma cor fecha as frestas entre triângulos
            };
            ctx.lineWidth = 1;
            for (let j = 0; j < linhas - 1; j++) for (let i = 0; i < cols - 1; i++) {
                const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i], e = P[j + 1][i + 1];
                if ((i + j) % 2) { face(a, b, e); face(a, e, c); } else { face(a, b, c); face(b, e, c); }
            }
        }
        let espera;
        addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(desenhar, 150); });
        document.addEventListener('cg:tema', desenhar);
        desenhar();
    })();

    /* ---------- revelação ao entrar na tela ---------- */
    const alvos = $$('[data-cena], [data-cascata], .divisor, .cabecalho');
    if ('IntersectionObserver' in window && !reduzir) {
        const io = new IntersectionObserver((ents) => ents.forEach((e) => {
            if (e.isIntersecting) { e.target.classList.add('visto'); if (!e.target.classList.contains('divisor')) io.unobserve(e.target); }
            if (e.target.classList.contains('divisor')) e.target.classList.toggle('ativo', e.isIntersecting);
        }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
        alvos.forEach((a) => io.observe(a));
    } else alvos.forEach((a) => a.classList.add('visto', 'ativo'));

    /* ---------- rolagem: progresso, cabeçalho, cenas, trilha e seção ativa ---------- */
    const barra = $('#progresso-barra'), topo = $('#topo');
    const cenas = $$('[data-cena]').map((s) => s.firstElementChild).filter(Boolean);
    const trilha = $('#trilha-lista'), etapas = $$('.etapa');
    const links = menu ? $$('a[href^="#"]', menu) : [];
    const secoes = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    let ultimoY = scrollY, pendente = false;

    function aoRolar() {
        pendente = false;
        const y = scrollY, h = innerHeight;
        const total = d.scrollHeight - h;
        if (barra) barra.style.transform = `scaleX(${total > 0 ? y / total : 0})`;
        if (topo) {
            const descendo = y > ultimoY && y > 200;
            topo.classList.toggle('escondido', descendo && !(menu && menu.classList.contains('aberto')));
        }
        ultimoY = y;
        if (!reduzir) for (const el of cenas) {
            // entrada suave sem clip-path (evita cortar texto/bordas na parte inferior da tela)
            const t = el.getBoundingClientRect().top;
            const p = Math.min(1, Math.max(0, (h - t) / (h * 0.35)));
            el.style.setProperty('--ty', `${((1 - p) * 24).toFixed(1)}px`);
            el.style.setProperty('--op', (0.7 + 0.3 * p).toFixed(3));
        }
        if (trilha) {
            const r = trilha.getBoundingClientRect();
            const p = Math.min(1, Math.max(0, (h * 0.65 - r.top) / r.height));
            trilha.style.setProperty('--prog', p.toFixed(3));
            etapas.forEach((e) => e.classList.toggle('acesa', e.getBoundingClientRect().top < h * 0.65));
        }
        let atual = null;
        for (const s of secoes) if (s.getBoundingClientRect().top < h * 0.4) atual = s;
        links.forEach((a) => a.setAttribute('aria-current', String(!!atual && a.getAttribute('href') === '#' + atual.id)));
    }
    addEventListener('scroll', () => { if (!pendente) { pendente = true; requestAnimationFrame(aoRolar); } }, { passive: true });
    addEventListener('resize', aoRolar);
    aoRolar();

    /* ---------- grupos com cursor deslizante (abas e botões do pipeline) ---------- */
    function posicionarCursor(grupo, botao) {
        const c = $('.cursor', grupo);
        if (!c || !botao) return;
        c.style.width = botao.offsetWidth + 'px';
        c.style.height = botao.offsetHeight + 'px';
        c.style.transform = `translate(${botao.offsetLeft}px, ${botao.offsetTop}px)`;
    }
    window.CGUI = { posicionarCursor, reduzir };

    /* ---------- abas do laboratório (setas do teclado, âncoras #lab-...) ---------- */
    $$('[role="tablist"]').forEach((lista) => {
        const abas = $$('[role="tab"]', lista);
        function escolher(aba, focar) {
            abas.forEach((a) => {
                const sel = a === aba;
                a.setAttribute('aria-selected', String(sel));
                a.tabIndex = sel ? 0 : -1;
                const painel = document.getElementById(a.getAttribute('aria-controls'));
                if (painel) painel.hidden = !sel;
            });
            posicionarCursor(lista, aba);
            if (focar) aba.focus();
            document.dispatchEvent(new CustomEvent('cg:bancada', { detail: aba.getAttribute('aria-controls') }));
        }
        abas.forEach((a, i) => {
            a.addEventListener('click', () => escolher(a));
            a.addEventListener('keydown', (e) => {
                const n = abas.length;
                const j = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
                if (j >= 0) { e.preventDefault(); escolher(abas[j], true); }
            });
        });
        const ajustar = () => posicionarCursor(lista, abas.find((a) => a.getAttribute('aria-selected') === 'true'));
        addEventListener('resize', ajustar);
        if (document.fonts) document.fonts.ready.then(ajustar);
        ajustar();

        function seguirEndereco(rolar) {
            const alvo = abas.find((a) => '#' + a.getAttribute('aria-controls') === location.hash);
            if (!alvo) return;
            escolher(alvo);
            if (rolar) document.getElementById('laboratorio').scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth' });
        }
        addEventListener('hashchange', () => seguirEndereco(true));
        document.addEventListener('click', (e) => {
            const a = e.target.closest('a[href^="#lab-"]');
            if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); seguirEndereco(true); }
        });
        seguirEndereco(true);
    });
})();
