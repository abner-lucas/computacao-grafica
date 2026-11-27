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

    /* ---------- divisores: raio de projeção com o nome da próxima seção ---------- */
    const camSVG = '<svg viewBox="0 0 22 16" aria-hidden="true"><rect x="1" y="3" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M14 8l7-4v8z" fill="var(--sel)"/></svg>';
    $$('.divisor').forEach((div) => {
        const ladoE = '<path class="d-raio" d="M0 14H58L100 46"/><path class="d-pulso" d="M0 14H58L100 46"/>';
        const ladoD = '<path class="d-raio" d="M0 46L42 14H100"/><path class="d-pulso" d="M0 46L42 14H100"/>';
        div.innerHTML =
            `<div class="d-lado"><svg viewBox="0 0 100 64" preserveAspectRatio="none">${ladoE}</svg><i class="d-v"></i></div>` +
            `<a class="d-chip" href="${div.dataset.para}" tabindex="-1">${camSVG}<span class="d-n">${div.dataset.n}</span><b>${div.dataset.nome}</b><em>↓</em></a>` +
            `<div class="d-lado dir"><svg viewBox="0 0 100 64" preserveAspectRatio="none">${ladoD}</svg><i class="d-v"></i></div>`;
    });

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
            // a "cena" termina de se abrir quando o topo chega a ~65% da altura da tela
            const t = el.getBoundingClientRect().top;
            const p = Math.min(1, Math.max(0, (h - t) / (h * 0.35)));
            el.style.setProperty('--rc', `${((1 - p) * 5).toFixed(2)}%`);
            el.style.setProperty('--ty', `${((1 - p) * 40).toFixed(1)}px`);
            el.style.setProperty('--op', (0.6 + 0.4 * p).toFixed(3));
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
        c.style.transform = `translateX(${botao.offsetLeft}px)`;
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
