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
        topo: ['Barra superior', 'Menus <span class="ui">Arquivo</span>, <span class="ui">Editar</span>, <span class="ui">Renderizar</span>, Janela e Ajuda, e as abas dos espaços de trabalho (Layout, Modeling, Shading…). Em Arquivo ficam Salvar, Recuperar e Exportar.'],
        ferr: ['Barra de Ferramentas', 'Ferramentas da esquerda: selecionar, Cursor 3D, Mover, Rotacionar, Redimensionar e, no Modo de edição, Extrusão, Insertar faces, Chanfro, Faca… <kbd>T</kbd> mostra ou esconde. Segure o clique num botão com triângulo para ver variações.'],
        vista: ['Janela de Exibição 3D', 'Onde você vê e edita a cena. No cabeçalho: o seletor <span class="ui">Modo de objeto / Modo de edição</span>, os menus Visualizar, Selecionar, Adicionar e Objeto, e à direita o Raio-X e os quatro botões de <span class="ui">Sombreamento</span>. No canto superior direito, o <span class="ui">apetrecho de navegação</span> (bolinhas X, Y, Z): arraste para girar a vista ou clique numa bolinha para olhar daquele lado.'],
        lateral: ['Barra Lateral', '<kbd>N</kbd> abre e fecha. A aba <span class="ui">Item</span> mostra <span class="ui">Transformações</span>: Localização, Rotação, Escala e <span class="ui">Dimensions</span> (em inglês no 5.2), que você pode digitar. A aba Visualizar tem "Bloquear a câmera para a visualização".'],
        outliner: ['Esquematizador', 'A lista de tudo que existe na cena, organizado em <span class="ui">Coleções</span>. Clique para selecionar, dois cliques para renomear, o olho para esconder.'],
        props: ['Propriedades', 'Coluna de abas (ícones) com os ajustes do que está selecionado: Render, Saída, Cena, Mundo, Objeto, <span class="ui">Modificadores</span>, Dados do objeto e <span class="ui">Materiais</span>.'],
        tempo: ['Linha do tempo', 'Quadros de animação, play e chaves. Num projeto só de modelagem, dá para trocar o <span class="ui">Tipo de editor</span> dessa área por outro.'],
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
        ponto: ['luz_ponto', 'Ponto', '<span class="ui">Ponto</span>: uma lâmpada sem cúpula, que ilumina para todos os lados e enfraquece com a distância. Sombras de borda dura. Força em <span class="ui">Power</span> (watts).'],
        sol: ['luz_sol', 'Sol', '<span class="ui">Sol</span>: raios paralelos vindos de muito longe; só a direção importa, não a posição. Ilumina a cena inteira por igual, com sombras nítidas. Força em Strength.'],
        spot: ['luz_spot', 'Spot', '<span class="ui">Spot</span>: um cone de luz, como lanterna ou refletor de palco. Ajuste o tamanho e a suavidade da borda do cone.'],
        area: ['luz_area', 'Área', '<span class="ui">Área</span>: luz que sai de uma superfície, como janela ou softbox de estúdio. Sombras suaves; é a mais "fotográfica".'],
    };
    const luzes = $('#luzes');
    if (luzes) {
        const abas = $$('[data-luz]', luzes);
        function escolher(b, focar) {
            abas.forEach((x) => { x.setAttribute('aria-selected', String(x === b)); x.tabIndex = x === b ? 0 : -1; });
            const [arq, nome, txt] = LUZES[b.dataset.luz];
            const img = $('#luz-img'); img.src = `renders/${arq}.webp?v=1`; img.alt = `Cena iluminada por uma luz ${nome}`;
            $('#luz-texto').innerHTML = txt + ' Adicionar: <kbd>Shift</kbd>+<kbd>A</kbd> → <span class="ui">Luz</span>.';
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
        /*
         * Teclado ABNT2 completo (o padrão brasileiro): bloco principal, teclas de navegação,
         * setas e teclado numérico. Cada tecla: [rótulo, símbolo de cima, x, y, largura, altura, data-tecla].
         * Unidade = largura de uma tecla comum. data-tecla é o nome usado em dados.js (vazio = tecla sem atalho no tutorial).
         */
        const T = [];
        const tecla = (rot, cima, x, y, w = 1, h = 1, id = '') => T.push({ rot, cima, x, y, w, h, id });
        // linha de função
        tecla('Esc', '', 0, 0, 1, 1, 'Esc');
        ['F1', 'F2', 'F3', 'F4'].forEach((f, k) => tecla(f, '', 2 + k, 0, 1, 1, f));
        ['F5', 'F6', 'F7', 'F8'].forEach((f, k) => tecla(f, '', 6.5 + k, 0, 1, 1, f));
        ['F9', 'F10', 'F11', 'F12'].forEach((f, k) => tecla(f, '', 11 + k, 0, 1, 1, f));
        tecla('PrtScr<br>SysRq', '', 15.5, 0); tecla('Scroll<br>Lock', '', 16.5, 0); tecla('Pause<br>Break', '', 17.5, 0);
        // números
        [["'", '"'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '¨'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+']]
            .forEach(([a, b], k) => tecla(a, b, k, 1.5, 1, 1, /^[0-9]$/.test(a) ? a : ''));
        tecla('⟵', '', 13, 1.5, 2, 1, 'Backspace');
        // QWERTY
        tecla('Tab', '', 0, 2.5, 1.5, 1, 'Tab');
        'QWERTYUIOP'.split('').forEach((l, k) => tecla(l, '', 1.5 + k, 2.5, 1, 1, l));
        tecla('´', '`', 11.5, 2.5); tecla('[', '{', 12.5, 2.5);
        tecla('Enter', '', 13.5, 2.5, 1.5, 2, 'Enter');
        // ASDF
        tecla('Caps Lock', '', 0, 3.5, 1.75, 1);
        'ASDFGHJKL'.split('').forEach((l, k) => tecla(l, '', 1.75 + k, 3.5, 1, 1, l));
        tecla('Ç', '', 10.75, 3.5); tecla('~', '^', 11.75, 3.5); tecla(']', '}', 12.75, 3.5);
        // ZXCV
        tecla('Shift', '', 0, 4.5, 1.25, 1, 'Shift');
        tecla('\\', '|', 1.25, 4.5);
        'ZXCVBNM'.split('').forEach((l, k) => tecla(l, '', 2.25 + k, 4.5, 1, 1, l));
        tecla(',', '<', 9.25, 4.5); tecla('.', '>', 10.25, 4.5, 1, 1, '.'); tecla(';', ':', 11.25, 4.5); tecla('/', '?', 12.25, 4.5);
        tecla('Shift', '', 13.25, 4.5, 1.75, 1, 'Shift');
        // linha de baixo
        tecla('Ctrl', '', 0, 5.5, 1.25, 1, 'Ctrl'); tecla('Win', '', 1.25, 5.5, 1.25); tecla('Alt', '', 2.5, 5.5, 1.25, 1, 'Alt');
        tecla('Espaço', '', 3.75, 5.5, 6.25, 1, 'Espaço');
        tecla('Alt Gr', '', 10, 5.5, 1.25); tecla('Win', '', 11.25, 5.5, 1.25); tecla('Menu', '', 12.5, 5.5, 1.25); tecla('Ctrl', '', 13.75, 5.5, 1.25, 1, 'Ctrl');
        // navegação e setas
        tecla('Insert', '', 15.5, 1.5); tecla('Home', '', 16.5, 1.5, 1, 1, 'Home'); tecla('Page<br>Up', '', 17.5, 1.5);
        tecla('Delete', '', 15.5, 2.5, 1, 1, 'Delete'); tecla('End', '', 16.5, 2.5); tecla('Page<br>Down', '', 17.5, 2.5);
        tecla('↑', '', 16.5, 4.5); tecla('←', '', 15.5, 5.5); tecla('↓', '', 16.5, 5.5); tecla('→', '', 17.5, 5.5);
        // teclado numérico
        tecla('Num<br>Lock', '', 19, 1.5); tecla('/', '', 20, 1.5); tecla('*', '', 21, 1.5); tecla('-', '', 22, 1.5);
        tecla('7', 'Home', 19, 2.5, 1, 1, 'Num 7'); tecla('8', '↑', 20, 2.5); tecla('9', 'PgUp', 21, 2.5); tecla('+', '', 22, 2.5, 1, 2);
        tecla('4', '←', 19, 3.5); tecla('5', '', 20, 3.5, 1, 1, 'Num 5'); tecla('6', '→', 21, 3.5);
        tecla('1', 'End', 19, 4.5, 1, 1, 'Num 1'); tecla('2', '↓', 20, 4.5); tecla('3', 'PgDn', 21, 4.5, 1, 1, 'Num 3'); tecla('Enter', '', 22, 4.5, 1, 2);
        tecla('0', 'Ins', 19, 5.5, 2, 1, 'Num 0'); tecla(',', 'Del', 21, 5.5, 1, 1, 'Num .');
        $('#teclado').innerHTML = '<div class="teclado-placa">' + T.map((k) =>
            `<span${k.id ? ` data-tecla="${k.id}"` : ''} class="${k.rot === 'Enter' && k.x === 13.5 ? 'enter-l' : ''}" style="--x:${k.x};--y:${k.y};--w:${k.w};--h:${k.h}">` +
            (k.cima ? `<small>${k.cima}</small>` : '') + `<b>${k.rot}</b></span>`).join('') +
            '<i class="led" style="--x:19.2">Num</i><i class="led" style="--x:20.4">Caps</i><i class="led" style="--x:21.6">Scroll</i></div>';
        // teclado flutuante: cópia menor que aparece no rodapé quando o teclado grande sai da tela
        const flut = document.createElement('div');
        flut.className = 'teclado-flutuante';
        flut.innerHTML = '<p><span class="tf-nome" aria-hidden="true">Aponte ou toque num atalho da lista</span>' +
            '<button type="button" class="tf-fechar" aria-expanded="true">Fechar teclado <span aria-hidden="true">×</span></button></p>' +
            '<div class="tf-placa" aria-hidden="true">' + $('#teclado').innerHTML + '</div>';
        document.body.appendChild(flut);
        // fechar: o teclado recolhe numa barrinha (lembrado neste navegador); o mesmo botão abre de novo
        const fecharBtn = $('.tf-fechar', flut);
        const recolher = (sim) => {
            flut.classList.toggle('recolhido', sim);
            fecharBtn.setAttribute('aria-expanded', String(!sim));
            fecharBtn.innerHTML = sim ? 'Mostrar teclado <span aria-hidden="true">⌃</span>' : 'Fechar teclado <span aria-hidden="true">×</span>';
            try { localStorage.setItem('blender-teclado-recolhido', sim ? '1' : ''); } catch (e) { /* sem armazenamento */ }
        };
        let jaRecolhido = false; try { jaRecolhido = localStorage.getItem('blender-teclado-recolhido') === '1'; } catch (e) { /* sem armazenamento */ }
        recolher(jaRecolhido);
        fecharBtn.addEventListener('click', () => recolher(!flut.classList.contains('recolhido')));
        let tecladoVisivel = true, listaVisivel = false;
        // aparece só enquanto a lista ainda ocupa a faixa de cima da tela; some antes de cobrir o que vem depois dela
        const mostrarFlut = () => {
            const r = lista.getBoundingClientRect(), alto = flut.offsetHeight + 24;
            listaVisivel = r.top < innerHeight - alto && r.bottom > innerHeight - alto;
            flut.classList.toggle('visivel', !tecladoVisivel && listaVisivel);
        };
        let pedidoFlut = 0;
        addEventListener('scroll', () => { if (!pedidoFlut) pedidoFlut = requestAnimationFrame(() => { pedidoFlut = 0; mostrarFlut(); }); }, { passive: true });
        addEventListener('resize', mostrarFlut);
        new IntersectionObserver(([e]) => { tecladoVisivel = e.isIntersecting; mostrarFlut(); }).observe($('#teclado'));
        const acender = (teclas) => $$('.teclado-placa [data-tecla]').forEach((k) => k.classList.toggle('acesa', teclas.has(k.dataset.tecla)));
        const avisoMouse = document.createElement('p');
        avisoMouse.className = 'teclado-mouse'; $('#teclado').after(avisoMouse);
        function marcarMouse(teclas) {
            const m = ['Botão do meio', 'Botão direito', 'Roda do mouse'].filter((t) => teclas.has(t));
            avisoMouse.textContent = m.length ? 'Também com o mouse: ' + m.join(' · ') : '';
        }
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
                `<li><span class="combo">${teclas.map((t) => `<kbd>${t}</kbd>`).join('+')}</span><a href="${sec}"><span class="ui">${nome}</span></a><span>${faz}</span><small>${modo === 'ambos' ? 'objeto e edição' : modo}</small></li>`).join('');
            $('#busca-cont').textContent = `${achados.length} de ${ATALHOS.length} atalhos`;
            const acesas = new Set(q ? achados.flatMap(([t]) => t) : []);
            acender(acesas);
            marcarMouse(acesas);
            $('.tf-nome', flut).textContent = 'Aponte ou toque num atalho da lista';
        }
        $('#busca-atalho').addEventListener('input', desenhar);
        $$('[data-filtro]').forEach((b) => b.addEventListener('click', () => {
            filtro = b.dataset.filtro;
            $$('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            desenhar();
        }));
        // passar o mouse num atalho acende as teclas dele
        function mostrarItem(li) {
            const teclas = new Set([...li.querySelectorAll('.combo kbd')].map((k) => k.textContent));
            acender(teclas); marcarMouse(teclas);
            $$('li', lista).forEach((x) => x.classList.toggle('apontado', x === li));
            const nome = li.querySelector('.ui').textContent;
            const mouse = ['Botão do meio', 'Botão direito', 'Roda do mouse'].filter((t) => teclas.has(t));
            $('.tf-nome', flut).innerHTML = `<b>${nome}</b> · ${[...teclas].join(' + ')}${mouse.length ? ' (mouse)' : ''}`;
        }
        lista.addEventListener('mouseover', (e) => { const li = e.target.closest('li'); if (li) mostrarItem(li); });
        // no celular não há "passar o mouse": tocar na linha (fora do link) mostra as teclas
        lista.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li && !e.target.closest('a')) mostrarItem(li); });
        lista.addEventListener('mouseleave', desenhar); // volta a mostrar só as teclas da busca
        desenhar();
    }
})();
