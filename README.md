# Computação Gráfica · IFPA Campus Breves

Portal da disciplina de Computação Gráfica, com o Prof. Me. Ábner Lucas (IFPA Campus Breves).

**Portal:** https://abner-lucas.github.io/computacao-grafica/

## O que tem aqui

| Pasta / arquivo | O que é |
|---|---|
| `index.html` | Página inicial: avisos, projetos, laboratório, ferramentas e mapa da disciplina |
| `disciplina/` | Plano da disciplina: ementa, conteúdos e bibliografia |
| `01-pagina-com-3d/` | Projeto 01: primeira página com um modelo 3D (aula prática) |
| `02-atividade-site-com-modelos-3d/` | Atividade Mundo 3D: central, roteiro e projeto base |
| `blender/` | Tutorial interativo de Blender |
| `laboratorio-blueprints/` | Aula prática de vistas ortográficas e imagens de referência no Blender (kit em `kit/`) |
| `ferramentas/` | Scripts do Blender que geram os modelos, blueprints e renders das páginas |
| `style.css`, `script.js` | Visual e comportamento do portal e das subpáginas |
| `logica.js`, `lab.js`, `abertura3d.js` | Matemática do laboratório, as bancadas e a cena 3D da abertura |
| `testes/` | Testes da matemática (`node --test testes/logica.test.js`) |

## Como atualizar

Os pontos editáveis do `index.html` têm um comentário **COMO ADICIONAR** logo acima.

- **Aviso:** copie um `<li class="aviso">` para o topo da lista e troque data, tipo (`info`, `prazo` ou `ok`), título e texto.
- **Projeto:** copie um `<article class="vp">` e troque o texto, a ficha e os links.
- **Ferramenta:** copie uma linha `<tr>` da tabela de ferramentas.
- **PDF ou material:** coloque o arquivo numa pasta `docs/` e crie o link para ele.
- **Notebook do Colab:** compartilhe como "Qualquer pessoa com o link" e use o endereço `https://colab.research.google.com/drive/ID`.

Depois de mudar o CSS ou o JS, troque o `?v=` nos links do HTML (ex.: `?v=2026.11.27d` → `?v=2026.12.01`) para o navegador dos alunos não misturar arquivo novo com antigo.

## Roteiro da 3ª avaliação

O roteiro é um projeto React em `02-atividade-site-com-modelos-3d/pagina-orientacoes/`. Os textos de configuração (links da turma, critérios, trabalhos das duplas) ficam em `src/data/config.ts`. Para gerar de novo a versão publicada em `dist/`:

```bash
cd 02-atividade-site-com-modelos-3d/pagina-orientacoes
npm install
npm run build
```

## Testar no computador

O navegador bloqueia arquivos `.glb` abertos direto do disco. Use o Live Server do VS Code ou:

```bash
python -m http.server 8000
```

e abra http://localhost:8000.
