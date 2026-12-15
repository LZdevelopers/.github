# Projetos do README: o `projetos.json`

Os cartões da seção **Projetos** do README da organização saem de um arquivo
só, o [`projetos.json`](../projetos.json), na raiz deste repositório. Dá para
editar tudo pelo próprio GitHub, sem abrir o projeto no computador.

- **Quais projetos aparecem:** só os que estão listados no arquivo.
- **Ordem:** a mesma do arquivo. Os prints alternam de lado: o primeiro fica à
  direita, o segundo à esquerda, e assim por diante.
- **Textos, tags, logo e links:** os que estão escritos no arquivo.

Cada commit que muda o `projetos.json` dispara o workflow
**[Atualizar projetos](https://github.com/LZdevelopers/.github/actions/workflows/projetos.yml)**.
Ele baixa os logos que mudaram, tira o print só de projeto novo, gera os
cartões de novo e faz o commit. Em 2 ou 3 minutos o README da organização já
mostra a mudança. O GitHub guarda as imagens em cache por alguns minutos, então
às vezes é preciso recarregar a página.

## Mudar texto, ordem, tags, logo ou links

1. Abra o [`projetos.json` no GitHub](https://github.com/LZdevelopers/.github/edit/main/projetos.json).
2. Edite e clique em **Commit changes**.

Mais nada: o workflow roda sozinho.

## Colocar um projeto novo

1. No `projetos.json`, copie o bloco de um projeto (de `{` até `}`), cole na
   posição em que ele deve aparecer e troque os textos. Os blocos são separados
   por vírgula.
2. Faça o commit.

O workflow tira o print do `site`, baixa o `logo` e monta o cartão.

## Tirar um projeto

Apague o bloco dele do `projetos.json` (e a vírgula que sobrar) e faça o
commit. O cartão sai, e o print e o logo dele são apagados.

## Refazer um print

O print de um projeto que já existe **não muda sozinho**. Para tirar de novo
(o site mudou, por exemplo):

1. Abra **[Actions → Atualizar projetos](https://github.com/LZdevelopers/.github/actions/workflows/projetos.yml)**.
2. Clique em **Run workflow**.
3. No campo *Prints*, escreva o nome do projeto em minúsculas e com hífen no
   lugar do espaço (`lzdev-website`, `globaltime`, `fileosophy`). Para mais de
   um, separe por vírgula. Com `todos`, refaz o print de todos.

## Os campos

```json
{
  "nome": "Fileosophy",
  "descricao": "71 ferramentas para converter, comprimir, cortar e juntar…",
  "tags": ["React", "Vite", "WebAssembly", "ffmpeg"],
  "site": "https://fileosophy.lzdev.com.br",
  "repositorio": "https://github.com/LZdevelopers/Fileosophy",
  "logo": "https://raw.githubusercontent.com/LZdevelopers/Fileosophy/main/public/logos/logo-atlas.svg",
  "logoBranca": true
}
```

| Campo | Obrigatório | O que faz |
|---|---|---|
| `nome` | sim | O título do cartão. Também dá nome aos arquivos (`LZdev Website` → `lzdev-website`), então não repita nomes. |
| `descricao` | sim | O texto do cartão. Cabem **4 linhas**, uns 190 caracteres. A quebra de linha é automática. |
| `tags` | sim | As tecnologias, na ordem dos chips, numa linha só. `HTML`, `CSS`, `JavaScript`, `React`, `PHP`, `Laravel`, `Node.js`, `MySQL`, `Git`, `Figma` e `GitHub` ganham logo e cor; as outras aparecem como chip neutro. |
| `site` | sim | O endereço público, com `https://`. É o botão do cartão e é de onde sai o print. |
| `repositorio` | não | Para onde vai o clique no cartão. Sem ele, o clique leva ao `site`. Use só repositório **público**. |
| `logo` | sim | O endereço (`https://`) do logo: PNG, SVG, WebP ou JPG. O mais fácil é o arquivo no repositório do próprio projeto: abra o arquivo no GitHub, clique em **Raw** e copie o endereço. |
| `logoBranca` | não | `true` (sem aspas) pinta o logo de branco, para ele aparecer no cartão escuro. Serve para logo preto ou colorido, com fundo transparente ou fundo branco. Com `false` (o padrão), o logo fica com as cores originais. |
| `print` | não | O endereço (`https://`) de uma imagem para usar no lugar do print automático. Ela é cortada em 16:9 a partir do topo. Trocar o endereço troca o print no próximo commit. |

### Se algo estiver errado no arquivo

Se faltar uma vírgula ou um campo, se um link vier sem `https://`, ou se a
descrição, o nome ou as tags não couberem no cartão, **o workflow falha e o
README no ar continua como está**. O GitHub manda um e-mail para quem fez o
commit, e o erro fica no log do workflow (Actions → a execução com o X
vermelho → *Prints e logos* ou *Gerar cartões e README*), dizendo qual projeto
e o que mudar. Corrija o `projetos.json` e faça outro commit.

## Como é o print automático

O site abre numa tela de 1920×1080, em português, tema escuro, fuso de
Brasília e com movimento reduzido, para nenhuma animação de entrada sair pela
metade. Depois de 6 segundos, a tela inteira vira o print, que já tem o
formato 16:9 da janela do cartão.

O print mostra o site como ele está naquele momento. A máquina do GitHub fica
fora do Brasil, então um widget de clima ou de localização pode mostrar outra
cidade. Quando o print automático não ficar bom, use o campo `print`.

## Rodar no próprio computador

```bash
npm run portfolio                            # prints e logos (como o workflow, com "novos")
PORTFOLIO_PRINTS=todos npm run portfolio     # refaz todos os prints
npm run images                               # prepara prints, logos e fotos
npm run build                                # cartões, README e preview.html
```

Precisa de Chrome ou Edge e de Python com `pillow`, `fonttools` e `brotli`. O
commit, nesse caso, é por sua conta.

## Peças

| Arquivo | Papel |
|---|---|
| `projetos.json` | Os projetos. É o único arquivo que se edita para isso. |
| `.github/workflows/projetos.yml` | O workflow: roda a cada commit no `projetos.json` (ou no `scripts/content.mjs`) e à mão, para refazer prints. |
| `scripts/projetos.mjs` | Lê e valida o `projetos.json`. |
| `scripts/portfolio.mjs` | Tira os prints, baixa os logos e apaga os de projetos que saíram. Guarda em `scripts/images/src/origens.json` de onde veio cada logo. |
| `scripts/lib/browser.mjs` | Abre o Chrome sem dependência (DevTools Protocol), o mesmo do LZdev-Website. |
| `scripts/images.py` | Recorta os logos (e pinta de branco), corta os prints em 16:9 e baixa as fotos da equipe. |
| `scripts/build.mjs` | Monta os cartões e o README, e confere se o texto cabe. |
