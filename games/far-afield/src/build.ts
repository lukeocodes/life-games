/** Which build this is, set by the Vite configs. The page and the server from one build have the same. */
declare const __BUILD__: string | undefined
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'
