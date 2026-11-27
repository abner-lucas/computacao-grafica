/*
 * tutorial.js: interações do tutorial de Blender que não precisam de 3D:
 * trilha com progresso, painel de Preferências simulado, mapa da interface,
 * comparadores de imagem, tipos de luz e busca de atalhos.
 */
(function () {
    'use strict';
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch (e) { return padrao; } };
    const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

    /* ---------- trilha: módulos concluídos (salvo no navegador) e módulo atual ---------- */
    const CHAVE = 'cg:blender:concluidos';
    let feitos = new Set(ler(CHAVE, []));
    const links = $$('#trilha-mods a');
    function pintarTrilha() {
        links.forEach((a) => a.classList.toggle('feito', feitos.has(a.dataset.mod)));
        const pct = Math.round((feitos.size / links.length) * 100);
        $('#trilha-pct').textContent = pct + '%';
        $('#trilha-barra').style.transform = `scaleX(${pct / 100})`;
        $$('[data-concluir]').forEach((b) => {
            const f = feitos.has(b.dataset.concluir);
            b.setAttribute('aria-pressed', String(f));
            b.textContent = f ? 'Concluído ✓ (clique para desfazer)' : 'Marcar como concluído';
        });
    }
    $$('[data-concluir]').forEach((b) => b.addEventListener('click', () => {
        const m = b.dataset.concluir;
        feitos.has(m) ? feitos.delete(m) : feitos.add(m);
        gravar(CHAVE, [...feitos]); pintarTrilha();
    }));
    pintarTrilha();
    const modulos = links.map((a) => document.getElementById(a.dataset.mod)).filter(Boolean);
    function marcarAtual() {
        let atual = null;
        for (const m of modulos) if (m.getBoundingClientRect().top < innerHeight * 0.4) atual = m;
        links.forEach((a) => a.toggleAttribute('aria-current', !!atual && a.dataset.mod === atual.id));
    }
    addEventListener('scroll', () => requestAnimationFrame(marcarAtual), { passive: true });
    marcarAtual();

    /* ---------- Passo 0: painel de Preferências simulado ---------- */
    const lang = $('#prefs-lang');
    if (lang) {
        const abasEN = ['Interface', 'Themes', 'Viewport', 'Lights', 'Editing', 'Animation', 'Add-ons', 'Input', 'Navigation', 'Keymap', 'System', 'Save & Load'];
        const abasPT = ['Interface', 'Temas', 'Janela de Exibição', 'Luzes', 'Edição', 'Animação', 'Complementos', 'Entrada', 'Navegação', 'Mapa de teclas', 'Sistema', 'Save & Load'];
        function atualizarPrefs() {
            const pt = lang.value === 'pt_BR' && $('#prefs-int').checked;
            const pp = lang.value === 'pt_PT' && $('#prefs-int').checked;
            $('#prefs-abas').innerHTML = (pt ? abasPT : abasEN).map((t, i) => `<li${i === 0 ? ' class="ativa"' : ''}>${t}</li>`).join('');
            $('#prefs-titulo').textContent = pt ? 'Preferências do Blender' : 'Blender Preferences';
            $$('.prefs-traduzir span').forEach((s) => { s.textContent = pt ? s.dataset.pt : s.dataset.en; });
            $('#prefs-lang-rot').textContent = pt ? 'Linguagem' : 'Language';
            // o título do painel e "Translate" continuam em inglês no Blender 5.2.1
            const ef = $('#prefs-efeito');
            if (lang.value === 'en') ef.textContent = 'Interface em inglês. Escolha "Portuguese (Brazil)" na lista.';
            else if (pp) ef.textContent = 'Português europeu: funciona, mas alguns termos diferem dos usados aqui (ex.: "ecrã"). Prefira Português brasileiro.';
            else if (!$('#prefs-int').checked) ef.textContent = 'Com "Interface" desmarcado, só as dicas são traduzidas: os menus continuam em inglês.';
            else ef.textContent = 'Pronto: menus e botões em português. Repare que o painel continua se chamando "Language" e que "Reports" e "Translate" seguem em inglês, como no Blender 5.2.1.' + ($('#prefs-dados').checked ? ' Com "Novos dados", um cubo novo se chama "Cubo".' : ' Sem "Novos dados", um cubo novo se chama "Cube".');
        }
        $('#prefs').addEventListener('change', atualizarPrefs);
        atualizarPrefs();
    }

    /* ---------- Módulo 1: mapa da interface ---------- */
    const AREAS = {
        topo: ['Barra superior', 'Menus <b>Arquivo</b>, <b>Editar</b>, <b>Renderizar</b>, Janela e Ajuda, e as abas dos espaços de trabalho (Layout, Modeling, Shading…). Em Arquivo ficam Salvar, Recuperar e Exportar.'],
        ferr: ['Barra de Ferramentas', 'Ferramentas da esquerda: selecionar, Cursor 3D, Mover, Rotacionar, Redimensionar e, no Modo de edição, Extrusão, Insertar faces, Chanfro, Faca… <kbd>T</kbd> mostra ou esconde. Segure o clique num botão com triângulo para ver variações.'],
        vista: ['Janela de Exibição 3D', 'Onde você vê e edita a cena. No cabeçalho: o seletor <b>Modo de objeto / Modo de edição</b>, os menus Visualizar, Selecionar, Adicionar e Objeto, e à direita o Raio-X e os quatro botões de <b>Sombreamento</b>. No canto, o gizmo de eixos: clique num eixo para olhar dali.'],
        lateral: ['Barra Lateral', '<kbd>N</kbd> abre e fecha. A aba Item mostra <b>Transformações</b>: Localização, Rotação, Escala e Dimensões, que você pode digitar. A aba Visualizar tem "Bloquear a câmera para a visualização".'],
        outliner: ['Esquematizador', 'A lista de tudo que existe na cena, organizado em <b>Coleções</b>. Clique para selecionar, dois cliques para renomear, o olho para esconder.'],
        props: ['Propriedades', 'Coluna de abas (ícones) com os ajustes do que está selecionado: Render, Saída, Cena, Mundo, Objeto, <b>Modificadores</b>, Dados do objeto e <b>Materiais</b>.'],
        tempo: ['Linha do tempo', 'Quadros de animação, play e chaves. Num projeto só de modelagem, dá para trocar o Tipo de editor dessa área por outro.'],
        status: ['Barra de Status', 'A última linha: mostra o que cada botão do mouse faz no momento e mensagens. Olhe para ela quando não souber o próximo passo.'],
    };
    const mapa = $('#mapa-ui');
    if (mapa) {
        const texto = $('#mapa-texto');
        const mostrar = (k) => {
            $$('button', mapa).forEach((b) => b.classList.toggle('ativa', b.dataset.area === k));
            texto.innerHTML = `<h3>${AREAS[k][0]}</h3><p>${AREAS[k][1]}</p>`;
        };
        mapa.addEventListener('mouseover', (e) => { const b = e.target.closest('[data-area]'); if (b) mostrar(b.dataset.area); });
        mapa.addEventListener('focusin', (e) => { const b = e.target.closest('[data-area]'); if (b) mostrar(b.dataset.area); });
        mapa.addEventListener('click', (e) => { const b = e.target.closest('[data-area]'); if (b) mostrar(b.dataset.area); });
        mostrar('vista');
    }

    /* ---------- comparadores de imagem (antes | depois) ---------- */
    $$('.comparar').forEach((f) => {
        const r = $('input[type="range"]', f);
        const pos = () => f.style.setProperty('--pos', r.value + '%');
        r.addEventListener('input', pos); pos();
    });

    /* ---------- tipos de luz ---------- */
    const LUZES = {
        ponto: ['luz_ponto', 'Ponto', '<b>Ponto</b>: uma lâmpada sem cúpula, que ilumina para todos os lados e enfraquece com a distância. Sombras de borda dura. Força em <b>Power</b> (watts).'],
        sol: ['luz_sol', 'Sol', '<b>Sol</b>: raios paralelos vindos de muito longe; só a direção importa, não a posição. Ilumina a cena inteira por igual, com sombras nítidas. Força em Strength.'],
        spot: ['luz_spot', 'Spot', '<b>Spot</b>: um cone de luz, como lanterna ou refletor de palco. Ajuste o tamanho e a suavidade da borda do cone.'],
        area: ['luz_area', 'Área', '<b>Área</b>: luz que sai de uma superfície, como janela ou softbox de estúdio. Sombras suaves; é a mais "fotográfica".'],
    };
    const luzes = $('#luzes');
    if (luzes) {
        const abas = $$('[data-luz]', luzes);
        function escolher(b, focar) {
            abas.forEach((x) => { x.setAttribute('aria-selected', String(x === b)); x.tabIndex = x === b ? 0 : -1; });
            const [arq, nome, txt] = LUZES[b.dataset.luz];
            const img = $('#luz-img'); img.src = `renders/${arq}.webp?v=1`; img.alt = `Cena iluminada por uma luz ${nome}`;
            $('#luz-texto').innerHTML = txt + ' Adicionar: <kbd>Shift</kbd>+<kbd>A</kbd> → Luz.';
            if (focar) b.focus();
        }
        abas.forEach((b, i) => {
            b.addEventListener('click', () => escolher(b));
            b.addEventListener('keydown', (e) => { const j = e.key === 'ArrowRight' ? (i + 1) % abas.length : e.key === 'ArrowLeft' ? (i - 1 + abas.length) % abas.length : -1; if (j >= 0) { e.preventDefault(); escolher(abas[j], true); } });
        });
        escolher(abas[0]);
    }

    /* ---------- mapa de atalhos: busca + teclado que acende ---------- */
    const lista = $('#lista-atalhos');
    if (lista && window.TUTORIAL) {
        const ATALHOS = window.TUTORIAL.ATALHOS;
        const LINHAS = [
            ['Esc', 'F2', 'F3', 'F9', 'F12'],
            ['1', '2', '3', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
            ['Tab', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
            ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '.'],
            ['Ctrl', 'Alt', 'Espaço', 'Home', 'Delete'],
            ['Num 0', 'Num 1', 'Num 3', 'Num 5', 'Num 7', 'Num .'],
        ];
        $('#teclado').innerHTML = LINHAS.map((l) => `<div>${l.map((t) => `<span data-tecla="${t}">${t}</span>`).join('')}</div>`).join('');
        let filtro = 'todos';
        function desenhar() {
            const q = semAcento($('#busca-atalho').value.trim()).replace(/\s*\+\s*/g, '+');
            const achados = ATALHOS.filter(([teclas, nome, faz, modo]) => {
                if (filtro !== 'todos' && modo !== filtro && modo !== 'ambos') return false;
                if (!q) return true;
                const combo = semAcento(teclas.join('+'));
                return semAcento(nome).includes(q) || semAcento(faz).includes(q) || combo === q || combo.split('+').includes(q) || (q.includes('+') && combo.includes(q));
            });
            lista.innerHTML = achados.map(([teclas, nome, faz, modo, sec]) =>
                `<li><span class="combo">${teclas.map((t) => `<kbd>${t}</kbd>`).join('+')}</span><a href="${sec}"><b>${nome}</b></a><span>${faz}</span><small>${modo === 'ambos' ? 'objeto e edição' : modo}</small></li>`).join('');
            $('#busca-cont').textContent = `${achados.length} de ${ATALHOS.length} atalhos`;
            const acesas = new Set(q ? achados.flatMap(([t]) => t) : []);
            $$('#teclado [data-tecla]').forEach((k) => k.classList.toggle('acesa', acesas.has(k.dataset.tecla)));
        }
        $('#busca-atalho').addEventListener('input', desenhar);
        $$('[data-filtro]').forEach((b) => b.addEventListener('click', () => {
            filtro = b.dataset.filtro;
            $$('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            desenhar();
        }));
        // passar o mouse num atalho acende as teclas dele
        lista.addEventListener('mouseover', (e) => {
            const li = e.target.closest('li'); if (!li) return;
            const teclas = [...li.querySelectorAll('.combo kbd')].map((k) => k.textContent);
            $$('#teclado [data-tecla]').forEach((k) => k.classList.toggle('acesa', teclas.includes(k.dataset.tecla)));
        });
        lista.addEventListener('mouseleave', desenhar); // volta a mostrar só as teclas da busca
        desenhar();
    }
})();
