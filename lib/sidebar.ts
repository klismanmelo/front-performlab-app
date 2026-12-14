/**
 * Estado da sidebar (tablet/desktop). Fica em `data-sidebar` no <html> para o
 * CSS esconder/mostrar sem piscar, e a escolha do usuário fica no aparelho.
 * Sem escolha salva: recolhida até 1279px (iPad) e aberta a partir de 1280px.
 */
export const SIDEBAR_STORAGE_KEY = "prime-atleta:sidebar"
export const SIDEBAR_WIDE_QUERY = "(min-width: 1280px)"

export type SidebarState = "collapsed" | "expanded"

/** Roda no <head>, antes da pintura, para aplicar o estado sem piscar. */
export const sidebarInitScript = `(function(){try{var p=localStorage.getItem(${JSON.stringify(SIDEBAR_STORAGE_KEY)});document.documentElement.dataset.sidebar=p==="collapsed"||p==="expanded"?p:(matchMedia(${JSON.stringify(SIDEBAR_WIDE_QUERY)}).matches?"expanded":"collapsed")}catch(e){}})()`
