import { el } from './dom.ts'

/**
 * Only for a test copy, and only until PR 34 merges. Marks where each touch lands and what it hit,
 * to find out why a button on a real iPhone misses some of them.
 */
export function showTaps() {
  const said = el('pre', { ariaHidden: 'true' })
  said.style.cssText =
    'position:fixed;left:8px;top:38%;z-index:99;margin:0;padding:6px;font:10px/1.35 monospace;' +
    'background:#000c;color:#fff;pointer-events:none;white-space:pre-wrap;max-width:88%'
  const lines: string[] = []
  const nameOf = (on: EventTarget | null) =>
    on instanceof Element
      ? (on.closest('button')?.className || on.className || on.tagName).slice(0, 18)
      : '?'
  let now = { n: 0, x: 0, y: 0, what: '', went: '' }
  let dot: HTMLElement | undefined

  const tell = () => {
    const box = document.querySelector('.prompt')?.getBoundingClientRect()
    const { offsetTop = 0, pageTop = 0, height = 0 } = visualViewport ?? {}
    const at = [now.x, now.y].map(Math.round).join(',')
    lines[now.n % 7] = `${now.n}: ${at} on ${now.what} ${now.went}`
    said.textContent = [
      `button ${box ? [box.left, box.top, box.right, box.bottom].map(Math.round).join(',') : '-'}`,
      `window ${innerWidth}x${innerHeight} scroll ${Math.round(scrollY)}`,
      `seen ${Math.round(offsetTop)},${Math.round(pageTop)},${Math.round(height)} screen ${screen.height}`,
      ...lines.filter(Boolean),
    ].join('\n')
  }
  const listen = (type: string, run: (event: Event) => void) =>
    addEventListener(type, run, { capture: true, passive: true })

  listen('pointerdown', (event) => {
    const { clientX: x, clientY: y } = event as PointerEvent
    const seen = nameOf(document.elementFromPoint(x, y))
    const hit = nameOf(event.target)
    now = { n: now.n + 1, x, y, what: hit === seen ? hit : `${hit}/${seen}`, went: '' }
    dot = el('i', { textContent: String(now.n), ariaHidden: 'true' })
    dot.style.cssText = `position:fixed;left:${x - 8}px;top:${y - 8}px;width:16px;height:16px;z-index:99;border-radius:50%;background:#d22;color:#fff;font:10px/16px monospace;text-align:center;pointer-events:none`
    document.body.append(dot)
    const old = document.querySelectorAll('body > i')
    if (old.length > 12) old[0]?.remove()
    tell()
  })
  for (const [type, short] of [
    ['pointerup', 'up'],
    ['pointercancel', 'LOST'],
    ['touchcancel', 'lost'],
    ['click', 'click'],
  ] as const)
    listen(type, (event) => {
      now.went += ` ${short}`
      if (type === 'click') {
        now.went += `:${nameOf(event.target)}`
        if (dot) dot.style.background = '#183'
      }
      tell()
    })
  document.body.append(said)
  tell()
}
