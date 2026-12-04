/*
 * lab.js: interações do laboratório de blueprints (sem 3D).
 * Cada bloco confere se o elemento existe: os módulos podem ser copiados
 * isoladamente para o laboratório avaliativo.
 */
(function () {
    'use strict';
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch (e) { return p; } };
    const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const fmt = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    /* =================================================================
       MÓDULO: preferências (Passo 0)
       ================================================================= */
    const pref = $('#bp-prefs');
    if (pref) {
        const ABAS = { en: ['Interface', 'Themes', 'Viewport', 'Lights', 'Editing', 'Animation', 'Add-ons', 'Input', 'Navigation', 'Keymap', 'System', 'Save & Load'],
            pt: ['Interface', 'Temas', 'Janela de Exibição', 'Luzes', 'Edição', 'Animação', 'Complementos', 'Entrada', 'Navegação', 'Mapa de teclas', 'Sistema', 'Save & Load'] };
        let aba = 0;
        function pintar() {
            const pt = $('#bp-lang').value === 'pt_BR' && $('#bp-int').checked;
            const nomes = pt ? ABAS.pt : ABAS.en;
            $('#bp-abas').innerHTML = nomes.map((t, i) => `<li><button type="button" data-aba="${i}" class="${i === aba ? 'ativa' : ''}">${t}</button></li>`).join('');
            $('#bp-titulo').textContent = pt ? 'Preferências do Blender' : 'Blender Preferences';
            $$('[data-en]', pref).forEach((s) => { s.textContent = pt ? s.dataset.pt : s.dataset.en; });
            $$('.bp-pagina', pref).forEach((p) => { p.hidden = +p.dataset.pag !== (aba === 7 ? 7 : 0); });
            const msg = $('#bp-pref-msg');
            if ($('#bp-lang').value !== 'pt_BR') msg.textContent = 'Escolha "Portuguese (Brazil) - Português brasileiro" na lista.';
            else if (!$('#bp-int').checked) msg.textContent = 'Marque "Interface" para traduzir os menus.';
            else if (aba !== 7) msg.textContent = 'Idioma pronto. Agora clique na aba "Entrada" para ver as opções para notebook.';
            else msg.textContent = $('#bp-numpad').checked && $('#bp-mouse3').checked ? 'Tudo pronto para um notebook: números de cima mudam a vista e Alt + botão esquerdo orbita.' : 'Em notebook, marque as duas opções.';
        }
        pref.addEventListener('change', pintar);
        pref.addEventListener('click', (e) => { const b = e.target.closest('[data-aba]'); if (b) { aba = +b.dataset.aba; pintar(); } });
        pintar();
    }

    /* =================================================================
       MÓDULO: menu Adicionar (Shift + A) → Imagem → Reference... (assim, em inglês, no Blender 5.2)
       ================================================================= */
    const menuSim = $('#bp-menu');
    if (menuSim) {
        let vistaAtual = 'perspectiva';
        const NOMES = { perspectiva: 'User Perspective', frente: 'Front Orthographic', direita: 'Right Orthographic', topo: 'Ortográfica do Topo' }; // texto real do canto da vista no Blender 5.2
        const ARQ = { frente: 'vista_frontal.png', direita: 'vista_lateral_direita.png', topo: 'vista_superior.png' };
        const msg = $('#bp-menu-msg');
        $$('[data-v]', menuSim).forEach((b) => b.addEventListener('click', () => {
            vistaAtual = b.dataset.v;
            $$('[data-v]', menuSim).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            $('#bp-menu-hud').textContent = NOMES[vistaAtual];
            msg.textContent = 'Agora abra o menu: Shift + A.';
        }));
        $('#bp-shifta').addEventListener('click', () => { $('#bp-menu-lista').hidden = false; $('#bp-submenu').hidden = true; msg.textContent = 'Passe em "Imagem" para abrir o submenu.'; });
        $('#bp-item-imagem').addEventListener('mouseenter', () => { $('#bp-submenu').hidden = false; });
        $('#bp-item-imagem').addEventListener('click', () => { $('#bp-submenu').hidden = false; });
        $('#bp-referencia').addEventListener('click', () => {
            $('#bp-menu-lista').hidden = true;
            if (vistaAtual === 'perspectiva') {
                msg.innerHTML = '<span class="aviso-c">Cuidado:</span> a imagem entraria inclinada, virada para a vista em perspectiva. Antes de inserir, escolha a vista ortográfica da imagem (Num 1, Num 3 ou Num 7).';
                $('#bp-menu-res').dataset.estado = 'torta';
            } else {
                msg.innerHTML = `<span class="bom">Certo:</span> na vista <b>${NOMES[vistaAtual]}</b>, escolha o arquivo <code>${ARQ[vistaAtual]}</code>. A imagem entra de frente para você, no Cursor 3D, com Tamanho 5 m e o nome <code>Vazio</code>.`;
                $('#bp-menu-res').dataset.estado = vistaAtual;
            }
        });
        document.addEventListener('click', (e) => { if (!menuSim.contains(e.target)) { $('#bp-menu-lista').hidden = true; } });
    }

    /* =================================================================
       MÓDULO: painel Vazio (Tamanho, Profundidade, Show In, Opacidade)
       ================================================================= */
    const vazio = $('#bp-vazio');
    if (vazio) {
        const prev = $('#bp-vazio-prev');
        function pintar() {
            const prof = $('[name="bp-prof"]:checked', vazio).value;
            const opOn = $('#bp-op-on').checked, op = +$('#bp-op').value;
            $('#bp-op-v').textContent = fmt(op);
            $('#bp-op').disabled = !opOn;
            const modo = $('[name="bp-modo-vista"]:checked', vazio).value;
            const mostra = modo === 'orto' ? $('#bp-show-orto').checked : $('#bp-show-persp').checked;
            prev.dataset.prof = prof; prev.dataset.modo = modo;
            prev.style.setProperty('--op', opOn ? op : 1);
            prev.classList.toggle('sem-img', !mostra);
            const t = $('#bp-tam').value.replace(',', '.');
            const tamOk = Math.abs(parseFloat(t) - 5) < 0.001;
            prev.classList.toggle('tam-errado', !tamOk);
            const linhas = [];
            linhas.push(tamOk ? '<span class="bom">Tamanho 5 m:</span> a imagem e o modelo têm a mesma escala.' : '<span class="aviso-c">Tamanho diferente de 5 m:</span> a imagem não bate com as medidas reais. Volte para 5.');
            linhas.push(prof === 'BACK' ? '<span class="bom">Profundidade Trás:</span> a imagem fica sempre atrás da malha.' : prof === 'FRONT' ? '<span class="aviso-c">Frente:</span> a imagem cobre a malha e atrapalha a modelagem.' : 'Padrão: a imagem pode atravessar a malha conforme a posição.');
            linhas.push(!$('#bp-show-persp').checked ? '<span class="bom">Perspectiva desmarcada:</span> ao orbitar, a imagem some e não atrapalha.' : 'Com Perspectiva marcada, a imagem aparece inclinada quando você orbita.');
            linhas.push(opOn && op <= 0.7 ? '<span class="bom">Opacidade ligada:</span> dá para ver a malha através da imagem.' : 'Ligue a Opacidade e use algo entre 0,3 e 0,6.');
            $('#bp-vazio-msg').innerHTML = linhas.join('<br>');
        }
        vazio.addEventListener('input', pintar); vazio.addEventListener('change', pintar);
        pintar();
    }

    /* =================================================================
       MÓDULO: Esquematizador com Filtrar → Selecionável
       ================================================================= */
    const esq = $('#bp-esq');
    if (esq) {
        const travadas = new Set();
        function pintar() {
            const col = $('#bp-sel-col').checked;
            esq.classList.toggle('mostra-sel', col);
            $$('[data-trava]', esq).forEach((b) => {
                const t = travadas.has(b.dataset.trava);
                b.setAttribute('aria-pressed', String(!t));
                b.title = t ? 'Disable Selection: ligado (não dá para clicar na vista)' : 'Selecionável';
                b.closest('li').classList.toggle('travada', t);
            });
            const refs = ['Ref_frontal', 'Ref_lateral_direita', 'Ref_superior'];
            const msg = $('#bp-esq-msg');
            if (!col) msg.textContent = 'Abra o funil (Filtrar) e marque o ícone de seta: Selecionável.';
            else if (refs.every((r) => travadas.has(r))) msg.innerHTML = '<span class="bom">Pronto:</span> as três imagens não podem mais ser selecionadas na vista. Clicar perto delas só pega a malha.';
            else msg.textContent = 'Clique na seta de cada imagem de referência para desligar a seleção dela.';
        }
        esq.addEventListener('change', pintar);
        esq.addEventListener('click', (e) => {
            const b = e.target.closest('[data-trava]'); if (!b) { if (e.target.closest('#bp-filtro-btn')) $('#bp-filtro').hidden = !$('#bp-filtro').hidden; return; }
            const k = b.dataset.trava; travadas.has(k) ? travadas.delete(k) : travadas.add(k); pintar();
        });
        pintar();
    }

    /* =================================================================
       MÓDULO: prancha de projeção ortográfica (linhas projetivas)
       Arranjo do Blender: Topo em cima da Frente; Direita à direita da Frente.
       ================================================================= */
    const proj = $('#bp-proj');
    if (proj) {
        const IMG = {}; let prontas = 0;
        for (const [k, arq] of [['frente', 'vista_frontal'], ['lado', 'vista_lateral_direita'], ['topo', 'vista_superior']]) {
            const im = new Image(); im.onload = () => { if (++prontas === 3) desenhar(); }; im.src = `kit/${arq}.png?v=1`; IMG[k] = im;
        }
        // janela de recorte de cada vista, em metros (u: horizontal, v: vertical)
        const J = 2.6;
        const JAN = { frente: { u0: -1.3, v0: -0.2 }, lado: { u0: -1.3, v0: -0.2 }, topo: { u0: -1.3, v0: -1.3 } };
        const ctx = proj.getContext('2d');
        let S = 0, G = 0, alvo = null;
        const CEL = () => ({ topo: [0, 0], miter: [S + G, 0], frente: [0, S + G], lado: [S + G, S + G] });
        const px = (k, u, v) => { const [cx, cy] = CEL()[k]; const j = JAN[k]; return [cx + (u - j.u0) / J * S, cy + (1 - (v - j.v0) / J) * S]; };
        function desenhar() {
            const r = proj.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
            proj.width = r.width * dpr; proj.height = r.width * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            G = Math.max(10, r.width * 0.03); S = (r.width - G) / 2;
            ctx.clearRect(0, 0, r.width, r.width);
            for (const k of ['topo', 'frente', 'lado']) {
                const j = JAN[k], im = IMG[k], [cx, cy] = CEL()[k];
                if (im.complete) ctx.drawImage(im, (j.u0 + 2.5) * 200, (2.5 - (j.v0 + J)) * 200, J * 200, J * 200, cx, cy, S, S);
                ctx.strokeStyle = '#262c55'; ctx.lineWidth = 1; ctx.strokeRect(cx + .5, cy + .5, S - 1, S - 1);
            }
            // célula da linha a 45° (liga Y do Topo com Y do Lado)
            const [mx, my] = CEL().miter;
            ctx.fillStyle = '#0d1129'; ctx.fillRect(mx, my, S, S);
            ctx.strokeStyle = '#ffd166'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(mx, my + S); ctx.lineTo(mx + S, my); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = '#9aa1c4'; ctx.font = `500 ${Math.max(10, S / 26)}px "IBM Plex Mono", monospace`;
            ctx.fillText('linha a 45°: leva o Y', mx + 10, my + 20); ctx.fillText('do Topo para o Lado', mx + 10, my + 20 + Math.max(12, S / 22));
            if (alvo) linhas();
        }
        function tracejado(x0, y0, x1, y1, cor) { ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); }
        function ponto(x, y, cor) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
        const CX = '#ff3352', CY = '#46b000', CZ = '#2890ff';
        function linhas() {
            const { x, y, z } = alvo, W = 2 * S + G;
            const [mx, my] = CEL().miter;
            const yTopo = px('topo', 0, y)[1], xLado = px('lado', y, 0)[0];
            if (x !== null) { const X = px('frente', x, 0)[0]; tracejado(X, 0, X, W, CX); }
            if (z !== null) { const Z = px('frente', 0, z)[1]; tracejado(0, Z, W, Z, CZ); }
            if (y !== null) {
                // Y: horizontal no Topo até a linha a 45°, depois vertical no Lado
                const dx = mx + (1 - (yTopo - my) / S) * S;
                tracejado(0, yTopo, dx, yTopo, CY); tracejado(dx, yTopo, xLado, W, CY);
                ponto(dx, yTopo, '#ffd166');
            }
            if (x !== null && z !== null) ponto(...px('frente', x, 0).slice(0, 1).concat(px('frente', 0, z)[1]), CZ);
            if (y !== null && z !== null) ponto(xLado, px('lado', 0, z)[1], CZ);
            if (x !== null && y !== null) ponto(px('topo', x, 0)[0], yTopo, CY);
        }
        function aoMover(e) {
            const r = proj.getBoundingClientRect(); const mxp = e.clientX - r.left, myp = e.clientY - r.top;
            let achou = null;
            for (const k of ['topo', 'frente', 'lado']) {
                const [cx, cy] = CEL()[k];
                if (mxp >= cx && mxp <= cx + S && myp >= cy && myp <= cy + S) {
                    const j = JAN[k]; const u = j.u0 + (mxp - cx) / S * J, v = j.v0 + (1 - (myp - cy) / S) * J;
                    achou = k === 'frente' ? { x: u, y: null, z: v, de: 'Frente' } : k === 'lado' ? { x: null, y: u, z: v, de: 'Lateral direita' } : { x: u, y: v, z: null, de: 'Superior' };
                }
            }
            alvo = achou; desenhar();
            const s = $('#bp-proj-saida');
            if (!achou) { s.innerHTML = 'Passe o ponteiro (ou toque) em qualquer ponto de uma das três vistas.'; return; }
            const c = (n, v, cor) => v === null ? `<span style="color:${cor}">${n} = ?</span>` : `<span style="color:${cor}">${n} = ${fmt(v)} m</span>`;
            const falta = achou.x === null ? 'X (largura) aparece na Frente e no Topo' : achou.y === null ? 'Y (profundidade) aparece no Lado e no Topo' : 'Z (altura) aparece na Frente e no Lado';
            s.innerHTML = `Vista ${achou.de}: ${c('X', achou.x, CX)} · ${c('Y', achou.y, CY)} · ${c('Z', achou.z, CZ)}<br>Uma vista mostra só duas medidas. A que falta, ${falta}: siga a linha tracejada.`;
        }
        proj.addEventListener('pointermove', aoMover);
        proj.addEventListener('pointerdown', aoMover);
        proj.addEventListener('pointerleave', () => { alvo = null; desenhar(); });
        new ResizeObserver(desenhar).observe(proj);
    }

    /* =================================================================
       MÓDULO: checklist de bancada (salvo no navegador)
       ================================================================= */
    const chk = $('#bp-check');
    if (chk) {
        const CHAVE = chk.dataset.chave || 'cg:lab-blueprints:checklist'; // cada página guarda a sua lista
        const feito = new Set(ler(CHAVE, []));
        const caixas = $$('input[type="checkbox"]', chk);
        function pintar() {
            caixas.forEach((c) => { c.checked = feito.has(c.value); });
            const n = feito.size, t = caixas.length;
            $('#bp-check-cont').textContent = `${n} de ${t}`;
            $('#bp-check-barra').style.transform = `scaleX(${n / t})`;
        }
        chk.addEventListener('change', (e) => { const c = e.target; if (c.type !== 'checkbox') return; c.checked ? feito.add(c.value) : feito.delete(c.value); gravar(CHAVE, [...feito]); pintar(); });
        $('#bp-check-zerar').addEventListener('click', () => { feito.clear(); gravar(CHAVE, []); pintar(); });
        pintar();
    }

    /* =================================================================
       MÓDULO: conferidor de alinhamento (fotos ficam só no navegador)
       ================================================================= */
    const conf = $('#bp-conf');
    if (conf) {
        const palco = $('.conf-palco', conf);
        const est = { frente: { y: 0, s: 1 }, lado: { y: 0, s: 1 } };
        const guias = { topo: 0.18, base: 0.82 }; // frações da altura do palco
        function aplicar() {
            for (const k of ['frente', 'lado']) {
                const img = $(`[data-img="${k}"]`, conf);
                img.style.transform = `translateY(${est[k].y}px) scale(${est[k].s})`;
                $(`[data-esc="${k}"]`, conf).value = est[k].s;
            }
            for (const [k, f] of Object.entries(guias)) $(`[data-guia="${k}"]`, conf).style.top = (f * 100) + '%';
            const h = palco.getBoundingClientRect().height;
            const iguais = Math.abs(est.frente.s - est.lado.s) < 0.005;
            $('#bp-conf-msg').innerHTML = `Altura entre as guias: <b>${Math.round((guias.base - guias.topo) * h)} px</b>. ` +
                (iguais ? 'As duas imagens estão na mesma escala: se Frente e Lado encostam nas duas linhas, as alturas batem.' : '<span class="aviso-c">Escalas diferentes:</span> assim qualquer desenho parece certo. Marque "mesma escala nas duas" para comparar de verdade.');
        }
        $$('input[type="file"]', conf).forEach((inp) => inp.addEventListener('change', () => {
            const f = inp.files[0]; if (!f) return;
            $(`[data-nome="${inp.dataset.arq}"]`, conf).textContent = f.name;
            const img = $(`[data-img="${inp.dataset.arq}"]`, conf);
            const url = URL.createObjectURL(f); img.onload = () => URL.revokeObjectURL(url); img.src = url;
            img.closest('.conf-painel').classList.add('com-img');
        }));
        $$('[data-esc]', conf).forEach((r) => r.addEventListener('input', () => {
            est[r.dataset.esc].s = +r.value;
            if ($('#bp-mesma').checked) { est.frente.s = est.lado.s = +r.value; } // mesma escala: as alturas podem ser comparadas
            aplicar();
        }));
        // arrastar a imagem na vertical e as guias
        let arr = null;
        conf.addEventListener('pointerdown', (e) => {
            const g = e.target.closest('[data-guia]'), p = e.target.closest('.conf-painel');
            if (g) arr = { tipo: 'guia', k: g.dataset.guia };
            else if (p) arr = { tipo: 'img', k: p.dataset.painel, y0: e.clientY, base: est[p.dataset.painel].y };
            else return;
            e.preventDefault(); conf.setPointerCapture(e.pointerId);
        });
        conf.addEventListener('pointermove', (e) => {
            if (!arr) return;
            if (arr.tipo === 'guia') { const r = palco.getBoundingClientRect(); guias[arr.k] = Math.min(0.98, Math.max(0.02, (e.clientY - r.top) / r.height)); }
            else est[arr.k].y = arr.base + (e.clientY - arr.y0);
            aplicar();
        });
        conf.addEventListener('pointerup', () => { arr = null; });
        // teclado: setas movem a guia focada
        $$('[data-guia]', conf).forEach((g) => g.addEventListener('keydown', (e) => {
            const d = e.key === 'ArrowUp' ? -0.005 : e.key === 'ArrowDown' ? 0.005 : 0; if (!d) return;
            e.preventDefault(); guias[g.dataset.guia] = Math.min(0.98, Math.max(0.02, guias[g.dataset.guia] + d)); aplicar();
        }));
        $('#bp-conf-exemplo').addEventListener('click', () => {
            for (const [k, arq] of [['frente', 'vista_frontal'], ['lado', 'vista_lateral_direita']]) {
                const img = $(`[data-img="${k}"]`, conf); img.src = `kit/${arq}.png?v=1`; img.closest('.conf-painel').classList.add('com-img');
                $(`[data-nome="${k}"]`, conf).textContent = arq + '.png';
            }
            // com a casinha, as guias já vão para a base (z = 0) e o topo (z = 2,16 m): as duas vistas encostam nas mesmas linhas
            est.frente = { y: 0, s: 1 }; est.lado = { y: 0, s: 1 }; $('#bp-mesma').checked = true;
            const p = $('.conf-painel', conf).getBoundingClientRect(), lado = Math.min(p.width, p.height), dy = (p.height - lado) / 2;
            const frac = (z) => (dy + (2.5 - z) / 5 * lado) / p.height;
            guias.base = frac(0); guias.topo = frac(2.16);
            aplicar();
        });
        addEventListener('resize', aplicar);
        aplicar();
    }
})();
