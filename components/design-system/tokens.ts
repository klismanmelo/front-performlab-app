/** O que cada token faz. Os valores vêm de app/globals.css, lidos na própria tela. */
export type Token = { name: string; use: string }

export const colorGroups: { title: string; note: string; tokens: Token[] }[] = [
  {
    title: "Marca",
    note: "O verde-limão marca ação, seleção, progresso e nota. Não indica que algo está bem.",
    tokens: [
      { name: "primary", use: "Botão principal, seleção, progresso" },
      { name: "primary-foreground", use: "Texto sobre o verde-limão" },
    ],
  },
  {
    title: "Superfícies e texto",
    note: "Quanto mais à frente, mais clara a superfície.",
    tokens: [
      { name: "background", use: "Fundo da tela" },
      { name: "card", use: "Cartão" },
      { name: "popover", use: "Menu, janela, aviso" },
      { name: "muted", use: "Trilho, área neutra" },
      { name: "foreground", use: "Texto principal" },
      { name: "muted-foreground", use: "Texto de apoio" },
    ],
  },
  {
    title: "Estados",
    note: "Sempre com texto ou ícone ao lado, nunca só a cor.",
    tokens: [
      { name: "success", use: "Meta batida, tudo certo" },
      { name: "warning", use: "Atenção" },
      { name: "destructive", use: "Erro, risco, apagar" },
      { name: "info", use: "Explicação" },
    ],
  },
  {
    title: "Assuntos",
    note: "A cor segue o assunto em todo o app, inclusive nos gráficos.",
    tokens: [
      { name: "water", use: "Água" },
      { name: "football", use: "Futebol" },
      { name: "run", use: "Corrida" },
      { name: "recovery", use: "Recuperação" },
      { name: "sleep-rem", use: "Sono" },
      { name: "strava", use: "Só o que vem do Strava" },
    ],
  },
]

export const typeScale = [
  { cls: "font-heading text-3xl font-bold md:text-4xl", name: "Título da tela", spec: "30/36, Space Grotesk 700", sample: "Pronto para treinar" },
  { cls: "font-heading text-lg font-bold", name: "Título de cartão", spec: "18, Space Grotesk 700", sample: "Sua semana" },
  { cls: "metric text-4xl", name: "Número em destaque (metric)", spec: "36, Space Grotesk 700, algarismos fixos", sample: "82,5" },
  { cls: "text-base", name: "Texto de campo", spec: "16, Geist 400", sample: "Supino reto com barra" },
  { cls: "text-sm", name: "Texto", spec: "14, Geist 400", sample: "Faltam 850 mL para a meta de hoje." },
  { cls: "text-xs text-muted-foreground", name: "Apoio", spec: "12, Geist 400", sample: "Última alteração há 3 min" },
  { cls: "eyebrow text-muted-foreground", name: "Rótulo (eyebrow)", spec: "12, Geist 600, caixa alta", sample: "Quinta-feira" },
  { cls: "text-2xs text-muted-foreground", name: "Mínimo", spec: "11, Geist 400, só em abas e unidades", sample: "Painel" },
]

export const spacing = [
  { px: 4, use: "Ícone e texto colados" },
  { px: 8, use: "Itens do mesmo grupo" },
  { px: 12, use: "Entre cartões no celular" },
  { px: 16, use: "Dentro do cartão, entre blocos" },
  { px: 20, use: "Cabeçalho até o conteúdo" },
  { px: 28, use: "Cabeçalho no computador" },
]

export const radii: Token[] = [
  { name: "radius-sm", use: "Barra, marca de seleção" },
  { name: "radius-md", use: "Item de menu" },
  { name: "radius-lg", use: "Botão, campo, aviso" },
  { name: "radius-xl", use: "Cartão, janela" },
  { name: "radius-2xl", use: "Painel, vitrine" },
]

export const elevations: { cls: string; name: string; use: string }[] = [
  { cls: "bg-background ring-1 ring-foreground/10", name: "0 · background", use: "Tela" },
  { cls: "bg-card ring-1 ring-foreground/10", name: "1 · card", use: "Cartão, sem sombra" },
  { cls: "bg-popover shadow-md ring-1 ring-foreground/10", name: "2 · popover + shadow-md", use: "Menu, explicação" },
  { cls: "bg-popover shadow-lg ring-1 ring-foreground/10", name: "3 · popover + shadow-lg", use: "Aviso, janela" },
]

export const sizes: Token[] = [
  { name: "control-sm", use: "Botão pequeno, filtro. Toque completado até 44px" },
  { name: "control", use: "Botão e campo padrão" },
  { name: "control-lg", use: "Ação que conclui a tela" },
  { name: "header-height", use: "Topo no celular" },
  { name: "nav-height", use: "Abas no celular" },
]

export const motion: Token[] = [
  { name: "duration-fast", use: "Resposta ao toque" },
  { name: "duration-base", use: "Abrir, fechar, recolher" },
  { name: "duration-slow", use: "Entrada de conteúdo" },
]

export const layers: Token[] = [
  { name: "z-sticky", use: "Cronômetro do treino" },
  { name: "z-header", use: "Topo" },
  { name: "z-nav", use: "Abas" },
]

export const breakpoints = [
  { name: "Base", value: "até 639px", use: "iPhone: uma coluna, abas embaixo" },
  { name: "sm", value: "640px", use: "Botões deixam de ocupar a linha toda" },
  { name: "md", value: "768px", use: "iPad: menu lateral, duas colunas" },
  { name: "lg", value: "1024px", use: "Computador: cartões lado a lado" },
]
