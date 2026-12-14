/**
 * Fonte única do conteúdo do README da organização.
 *
 * Mesma regra do site (lzdev-website/src/data/site.js): nenhum SVG tem texto
 * fixo. Mudou um projeto, um texto ou um nome? Edite aqui e rode
 * `npm run build` — o gerador refaz os SVGs, o profile/README.md e o
 * preview.html. Trocou um print, um logo ou um login do GitHub? Rode antes
 * `npm run images`.
 */

export const org = {
  name: 'LZdev',
  login: 'LZdevelopers',
  site: 'https://lzdev.com.br',
  siteLabel: 'lzdev.com.br',
  email: 'suporte@lzdev.com.br',
  tagline: 'Software house full stack',
  location: 'Atendimento remoto em todo o Brasil',
}

/**
 * Onde o GitHub vai buscar as imagens. Caminho absoluto de propósito: o
 * README da organização é exibido em github.com/LZdevelopers, fora do
 * repositório, e URL absoluta é o formato que funciona em qualquer lugar em
 * que o arquivo for renderizado.
 */
export const assetsBase = `https://raw.githubusercontent.com/${org.login}/.github/main/profile/assets`

/* -------------------------------------------------------------------------- */
/*  HERO — o mesmo do site no ar. Cada linha externa é uma linha do título;   */
/*  `accent` = branco pleno, o resto fica no cinza-claro.                     */
/* -------------------------------------------------------------------------- */
export const hero = {
  title: [
    [{ text: 'Desenvolvemos' }],
    [{ text: 'sites', accent: true }, { text: ' e ' }, { text: 'sistemas web', accent: true }],
    [{ text: 'sob medida.', accent: true }],
  ],
  subtitle: [
    'A LZdev cria landing pages, sites e sistemas de gestão do zero',
    'para o seu processo — da tela ao banco de dados, com escopo',
    'fechado antes de começar.',
  ],
}

/** Parágrafo em texto puro logo abaixo do hero (indexável e acessível). */
export const intro =
  'A **LZdev** transforma desafios operacionais em soluções digitais. Somos um time enxuto de desenvolvedores full stack: você fala direto com quem escreve o código, acompanha cada etapa e recebe o projeto — e o código-fonte — nas suas mãos.'

export const links = [
  { id: 'site', icon: 'globe', label: 'lzdev.com.br', href: 'https://lzdev.com.br', primary: true },
  { id: 'email', icon: 'mail', label: 'suporte@lzdev.com.br', href: 'mailto:suporte@lzdev.com.br' },
  { id: 'projetos', icon: 'blocks', label: 'Ver repositórios', href: 'https://github.com/orgs/LZdevelopers/repositories' },
]

/* -------------------------------------------------------------------------- */
/*  PROJETOS — um cartão por linha, print do site alternando de lado.         */
/*  `logo`: scripts/images/logo-<logo>.png · `screen`: screen-<screen>.webp   */
/* -------------------------------------------------------------------------- */
export const projects = {
  eyebrow: 'Projetos',
  title: 'Resultado entregue, não portfólio de conceito',
  subtitle: 'O que já está no ar e em uso — do nosso site à ferramenta pública.',
  items: [
    {
      id: 'lzdev-website',
      name: 'LZdev Website',
      logo: 'lzdev',
      screen: 'lzdev-website',
      repo: 'LZdev-Website',
      text: [
        'O nosso próprio site: página única focada em',
        'conversão, em português, inglês e espanhol, com',
        'a estrela da marca em 3D, que gira e reage ao',
        'mouse, desenhada em canvas, sem biblioteca 3D.',
      ],
      stack: ['React', 'Vite', 'Tailwind CSS'],
      url: 'https://lzdev.com.br',
      urlLabel: 'lzdev.com.br',
    },
    {
      id: 'global-time',
      name: 'GlobalTime',
      logo: 'global-time',
      screen: 'global-time',
      repo: 'Global-Time',
      text: [
        'Hora certa sincronizada no seu fuso e 15',
        'ferramentas de tempo — relógio mundial, calendário',
        'com feriados, clima e mais — em 13 idiomas, PWA',
        'offline e sem nenhuma dependência em produção.',
      ],
      stack: ['HTML', 'CSS', 'JavaScript', 'Vercel'],
      url: 'https://global-time.lzdev.com.br',
      urlLabel: 'global-time.lzdev.com.br',
    },
    {
      id: 'fileosophy',
      name: 'Fileosophy',
      logo: 'fileosophy',
      screen: 'fileosophy',
      repo: 'Fileosophy',
      text: [
        '71 ferramentas para converter, comprimir, cortar',
        'e juntar vídeo, áudio, imagem, PDF e documentos.',
        'Quase tudo roda no navegador, com WebAssembly:',
        'gratuito, sem cadastro e sem enviar seus arquivos.',
      ],
      stack: ['React', 'Vite', 'WebAssembly', 'ffmpeg'],
      url: 'https://fileosophy.lzdev.com.br',
      urlLabel: 'fileosophy.lzdev.com.br',
      logoPx: 38,
    },
  ],
}

/* -------------------------------------------------------------------------- */
/*  STACK — agrupada por camada, como no site                                 */
/* -------------------------------------------------------------------------- */
export const stack = {
  eyebrow: 'Ferramentas',
  title: 'A stack que sustenta cada entrega',
  groups: [
    {
      label: 'Front-end',
      caption: 'O que o seu cliente vê e usa',
      items: [
        { name: 'HTML', icon: 'html' },
        { name: 'CSS', icon: 'css' },
        { name: 'JavaScript', icon: 'javascript' },
        { name: 'React', icon: 'react' },
      ],
    },
    {
      label: 'Back-end e dados',
      caption: 'A regra de negócio e a informação',
      items: [
        { name: 'PHP', icon: 'php' },
        { name: 'Laravel', icon: 'laravel' },
        { name: 'Node.js', icon: 'nodejs' },
        { name: 'MySQL', icon: 'mysql' },
      ],
    },
    {
      label: 'Design e versionamento',
      caption: 'Como o projeto nasce e fica rastreável',
      items: [
        { name: 'Figma', icon: 'figma' },
        { name: 'Git', icon: 'git' },
        { name: 'GitHub', icon: 'github' },
      ],
    },
  ],
}

/* -------------------------------------------------------------------------- */
/*  PROCESSO                                                                  */
/* -------------------------------------------------------------------------- */
export const process = {
  eyebrow: 'Nosso processo',
  title: 'Do briefing à entrega, sem caixa-preta',
  steps: [
    { icon: 'chat', title: 'Briefing', deliverable: 'Diagnóstico e escopo' },
    { icon: 'map', title: 'Planejamento', deliverable: 'Proposta fechada' },
    { icon: 'palette', title: 'Design', deliverable: 'Protótipo navegável' },
    { icon: 'terminal', title: 'Desenvolvimento', deliverable: 'Entregas parciais' },
    { icon: 'bug', title: 'Testes', deliverable: 'Checklist aprovado' },
    { icon: 'rocket', title: 'Entrega', deliverable: 'Sistema no ar + docs' },
  ],
  highlight: 'Você sempre sabe em que etapa o seu projeto está.',
}

/* -------------------------------------------------------------------------- */
/*  EQUIPE — a foto vem do GitHub (`npm run images`)                          */
/* -------------------------------------------------------------------------- */
export const team = {
  eyebrow: 'Quem constrói',
  title: 'Você fala direto com quem escreve o código',
  members: [
    {
      id: 'luis',
      name: 'Luis Ricardo Soares',
      role: 'Desenvolvedor Full Stack',
      focus: 'APIs, integrações e arquitetura',
      github: 'luizeh',
    },
    {
      id: 'enzo',
      name: 'Enzo Pontes do Nascimento',
      role: 'Desenvolvedor Full Stack',
      focus: 'Sistemas administrativos e dashboards',
      github: 'destypc',
    },
  ],
}

/* -------------------------------------------------------------------------- */
/*  PRINCÍPIOS — texto puro, dentro de um <details>                           */
/* -------------------------------------------------------------------------- */
export const principles = [
  ['Sob medida', 'Nada de template adaptado. Mapeamos como a operação funciona e construímos em cima disso.'],
  ['Performance', 'Otimização de carga, consultas e assets. Página lenta perde cliente antes do primeiro clique.'],
  ['Código limpo', 'Legível, padronizado e documentado. Qualquer dev assume o projeto sem reescrever tudo.'],
  ['SEO desde o início', 'Semântica correta, dados estruturados e Core Web Vitals no verde já na primeira entrega.'],
  ['Responsivo de verdade', 'Testado em celular, tablet, notebook e telas grandes. Nada quebra, nada fica escondido.'],
  ['Suporte contínuo', 'Entrega não é despedida. Acompanhamos o uso real e evoluímos o produto com o negócio.'],
]

/* -------------------------------------------------------------------------- */
/*  CTA FINAL                                                                 */
/* -------------------------------------------------------------------------- */
export const cta = {
  title: [
    [{ text: 'Descreva o desafio. ' }],
    [{ text: 'Nós desenhamos a ' }, { text: 'solução.', accent: true }],
  ],
  text: 'Diagnóstico inicial sem custo · retorno em até 2 horas úteis',
  button: 'Solicitar orçamento',
  href: 'https://lzdev.com.br/#contato',
}
