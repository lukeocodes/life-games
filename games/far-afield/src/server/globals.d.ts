/// <reference types="vite/client" />

declare module 'virtual:base-files' {
  const files: import('../base.ts').Files
  export default files
}
