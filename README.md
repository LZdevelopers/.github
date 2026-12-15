# LZdevelopers / .github

Repositório especial da organização. O GitHub exibe o arquivo
[`profile/README.md`](profile/README.md) na página
[github.com/LZdevelopers](https://github.com/LZdevelopers).

O README é **gerado**: o visual vem de SVGs animados feitos sob medida na
identidade da LZdev — preto e grafite, a marca original (recortada do
`logo.png` do site), a grade do Hero, Plus Jakarta Sans + Inter, os mesmos
ícones e cores do [site](https://lzdev.com.br). Hero, projetos e CTA são sempre
escuros; os demais cartões existem em versão escura e clara, e o GitHub escolhe
pela preferência do visitante (`<picture>` + `prefers-color-scheme`).

## Projetos: pelo próprio GitHub

Os projetos ficam no [`projetos.json`](projetos.json). Edite pelo GitHub
([abrir no editor](https://github.com/LZdevelopers/.github/edit/main/projetos.json))
e faça o commit: o workflow **Atualizar projetos** baixa os logos, tira o print
de projeto novo, gera os cartões e publica sozinho. Campos, passo a passo e
como refazer um print: [`docs/PROJETOS.md`](docs/PROJETOS.md).

## O resto do conteúdo

1. **Texto** — edite [`scripts/content.mjs`](scripts/content.mjs): hero,
   equipe, stack, processo, links. Nenhum SVG tem texto fixo. Um commit nesse
   arquivo pelo GitHub também dispara o workflow, que gera tudo de novo.
2. **No computador**, gere tudo:

   ```bash
   npm run portfolio   # prints e logos dos projetos (só os que faltam)
   npm run images      # prepara as imagens e baixa as fotos da equipe
   npm run build
   ```

3. Abra **`preview.html`** no navegador para conferir (seletor
   Auto / Escuro / Claro no topo).
4. Commit de `scripts/` e `profile/` e push para `main`.

O build avisa no terminal se algum texto passar da largura do cartão, e falha
se um projeto do `projetos.json` não couber no cartão.

### Requisitos

- **Node.js 22+** — sem nenhum pacote npm.
- **Python com `pillow`, `fonttools` e `brotli`**:
  `pip install pillow fonttools brotli`. O Pillow só é usado pelo
  `npm run images`. Com o fontTools, cada SVG leva só os glifos que usa; sem
  ele, o build funciona e embute as fontes inteiras.
- **Chrome ou Edge**, para o `npm run portfolio` (prints e logos).

## Estrutura

```
projetos.json                os projetos do README (edite pelo GitHub)
docs/PROJETOS.md             como editar o projetos.json e refazer prints
.github/workflows/
└─ projetos.yml              "Atualizar projetos": gera e publica a cada commit no projetos.json
profile/
├─ README.md                 gerado — o que aparece na página da organização
└─ assets/                   gerado — um SVG por cartão (e por tema, quando há)
scripts/
├─ content.mjs               o resto do conteúdo (hero, equipe, stack, processo…)
├─ projetos.mjs              lê e valida o projetos.json
├─ portfolio.mjs             prints dos sites e logos dos projetos (Chrome)
├─ lib/browser.mjs           Chrome sem dependência (DevTools Protocol)
├─ build.mjs                 gerador (SVGs, README, preview)
├─ images.py                 recorta logos, prints e fotos para scripts/images/
├─ images/                   imagens prontas para embutir (+ src/ com os originais)
├─ stella.mjs                a marca em vetor (stella octangula medida no logo) — só para a animação de desenho
├─ icons.mjs                 ícones e logos de tecnologia, do Icon.jsx do site
├─ preview.template.html     moldura da pré-visualização local
├─ metrics.json / .py        larguras das fontes, para medir texto sem navegador
└─ fonts/                    Plus Jakarta Sans e Inter (SIL OFL 1.1)
```

## Por que SVG e não imagem pronta

- **Texto nítido** em qualquer tela e zoom, e cartões que escalam no celular.
- **Animação sem GIF**: CSS dentro do SVG — a marca se desenha aresta por
  aresta e então dá lugar ao logo original; a linha do processo se preenche.
  Tudo respeita `prefers-reduced-motion` (aí aparece direto o logo original).
- **Tudo embutido**: um `<img>` não carrega nada externo, então fontes, logos,
  prints e fotos vão dentro de cada arquivo. Nada de serviço de terceiros que
  sai do ar — tudo é servido pelo próprio GitHub.

## Detalhes

- As imagens são referenciadas por URL absoluta
  (`raw.githubusercontent.com/LZdevelopers/.github/main/profile/assets/…`,
  definida em `assetsBase` no `content.mjs`), porque o README aparece fora do
  repositório. Se a branch padrão não for `main`, ajuste ali.
- O README é HTML contínuo por bloco (sem linha em branco dentro), para o
  GitHub não inserir parágrafos com margem entre as imagens — o espaçamento é
  só o dos `<br>`, igual no GitHub e no preview.
- As fotos da equipe são uma cópia: se alguém trocar a foto no GitHub, rode
  `npm run images && npm run build`.
- Arquivos padrão de comunidade (`CONTRIBUTING.md`, templates de issue etc.)
  colocados na raiz deste repositório valem para todos os repositórios da
  organização que não tiverem os seus.
