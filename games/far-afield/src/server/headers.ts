/** Sent with every page and file. `frame-ancestors` is what keeps the game on Life. */
export const headersFor = (lifeOrigin: string) => ({
  'content-security-policy': [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self'",
    "manifest-src 'self'",
    // Players look up animals and habitats for themselves
    "connect-src 'self' https://en.wikipedia.org https://thumb.wikimedia.org https://upload.wikimedia.org https://api.gbif.org",
    "base-uri 'none'",
    "form-action 'none'",
    `frame-ancestors ${lifeOrigin}`,
  ].join('; '),
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
})
