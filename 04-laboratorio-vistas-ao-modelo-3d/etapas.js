/* etapas.js: trilho fixo de etapas. Marca a etapa que está na tela e as que já ficaram para trás. */
(function () {
    'use strict';
    const nav = document.getElementById('etapas-nav');
    if (!nav) return;
    const links = [...nav.querySelectorAll('a')], secoes = links.map((a) => document.querySelector(a.getAttribute('href')));
    let pedido = 0;
    function atualizar() {
        pedido = 0;
        // a etapa atual é a última cujo topo já passou de 40% da tela (antes da 1ª, nenhuma)
        let atual = -1;
        secoes.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.4) atual = i; });
        links.forEach((a, i) => {
            if (i === atual) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
            a.classList.toggle('feita', i < atual);
        });
    }
    addEventListener('scroll', () => { if (!pedido) pedido = requestAnimationFrame(atualizar); }, { passive: true });
    addEventListener('resize', atualizar);
    atualizar();
})();
