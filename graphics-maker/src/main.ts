import '@fontsource-variable/national-park/index.css'
import '../../games/far-afield/src/client/styles.css'
import './maker.css'
import type { Drawings } from '../../games/far-afield/src/art/beasts.ts'
import type { Part } from '../../games/far-afield/src/art/shapes.ts'
import { button, el } from '../../games/far-afield/src/client/dom.ts'
import type { Alive } from './alive.ts'
import { BASES, type Base, baseName } from './bases.ts'
import { aboutOf } from './files.ts'
import { toCanvas } from './picture.ts'
import { coloursIn, draw, type Recipe, readRecipe, shapeOf, writeRecipe } from './recipe.ts'
import { surprise } from './surprise.ts'
import { toSvg } from './svg.ts'

const PAGE = 36
const OLD = ['stripes', 'few-stripes', 'bands', 'spots', 'patches', 'scales']

async function start() {
  const get = async <T>(name: string): Promise<T> => {
    const response = await fetch(`/${name}.json`)
    if (!response.ok) throw new Error(`${name}: ${response.status}`)
    return response.json()
  }
  const [drawings, alive] = await Promise.all([get<Drawings>('drawings'), get<Alive[]>('alive')])

  /** What someone started from, so they can go back to it */
  let first = ''
  let name = ''
  let recipe: Recipe = readRecipe('pony').recipe
  let background = ''

  // What it looks like now, and saving it
  const stage = el('div', { className: 'stage' })
  const said = el('p', { className: 'soft', role: 'status' })
  const command = el('code')
  const say = (text: string) => {
    said.textContent = text
  }
  const about = () => ({
    title: name,
    about: aboutOf(writeRecipe(recipe)),
    ...(background ? { background } : {}),
  })
  const download = (file: Blob, kind: string) => {
    const link = el('a', { href: URL.createObjectURL(file), download: `${fileName()}.${kind}` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    say(`Saved ${link.download}`)
  }
  const fileName = () =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'drawing'
  const size = el('select', { id: 'size' })
  for (const each of [256, 512, 1024, 2048, 4096])
    size.append(el('option', { value: String(each), textContent: `${each} pixels` }))
  size.value = '1024'
  const saveSvg = button(
    'Save SVG',
    () =>
      download(
        new Blob([toSvg(draw(recipe, drawings), about())], { type: 'image/svg+xml' }),
        'svg',
      ),
    'main',
  )
  const savePng = button('Save PNG', () =>
    toCanvas(draw(recipe, drawings), Number(size.value), background).toBlob((file) =>
      file
        ? download(file, 'png')
        : say('Your browser couldn’t make that PNG. Try a smaller size.'),
    ),
  )
  const copy = (what: string, text: () => string) =>
    button(`Copy ${what}`, () =>
      navigator.clipboard.writeText(text()).then(
        () => say(`Copied the ${what}`),
        () => say(`Your browser didn’t allow copying the ${what}.`),
      ),
    )
  const behind = el('input', { type: 'checkbox', id: 'behind' })
  const paper = el('input', { type: 'color', value: '#f5efdf' })
  paper.setAttribute('aria-label', 'Background colour')
  const backdrop = () => {
    background = behind.checked ? paper.value : ''
    show()
  }
  behind.onchange = backdrop
  paper.oninput = () => {
    behind.checked = true
    backdrop()
  }

  // Everything that can be changed
  const parts = el('div', { className: 'every' })
  const base = el('strong')
  const bases = el('div', { className: 'found bases' })
  const colours = el('div', { className: 'colours' })
  const every = el('div', { className: 'colours' })

  const all = el('details', {}, el('summary', { textContent: 'Every colour in it' }), every)

  /** Draw it again. The address keeps up, so a link to the page is a link to the drawing. */
  function show(from?: HTMLElement) {
    const text = writeRecipe(recipe)
    const file = new DOMParser().parseFromString(
      toSvg(draw(recipe, drawings), {
        title: name,
        id: 'stage',
        ...(background ? { background } : {}),
      }),
      'image/svg+xml',
    )
    stage.replaceChildren(document.importNode(file.documentElement, true))
    command.textContent = `pnpm draw "${text}"`
    history.replaceState(null, '', `#${encodeURIComponent(text)}`)
    // Not while someone's choosing one of them, or their colour picker would close
    if (!from || !every.contains(from)) showEvery()
  }

  const swatch = (label: string, value: string, change: (colour: string) => void) => {
    const input = el('input', { type: 'color', value })
    input.oninput = () => {
      change(input.value)
      show(input)
    }
    return el('label', {}, input, el('span', { textContent: label }))
  }

  /** Its colours before any swaps */
  const plainColours = () => coloursIn(draw({ ...recipe, swaps: {} }, drawings).marks)

  function showEvery() {
    every.replaceChildren(
      ...plainColours().map((colour, i) =>
        swatch(`Colour ${i + 1}`, recipe.swaps[colour] ?? colour, (now) => {
          if (now === colour) delete recipe.swaps[colour]
          else recipe.swaps[colour] = now
        }),
      ),
    )
  }

  function control({ word, name, range, choices, many, colour }: Part): HTMLElement {
    const set = (value: string | undefined) => {
      if (value === undefined) delete recipe.parts[word]
      else recipe.parts[word] = value
      show()
    }
    if (colour)
      return swatch(name, recipe.parts[word] ?? colour, (now) => {
        recipe.parts[word] = now
      })
    if (range) {
      const [least, most, usual] = range
      const input = el('input', {
        type: 'range',
        min: String(least),
        max: String(most),
        step: '0.05',
      })
      input.value = recipe.parts[word] ?? String(usual)
      input.oninput = () => set(input.value)
      return el('label', { className: 'slide' }, el('span', { textContent: name }), input)
    }
    const tick = (label: string, checked: boolean, change: (on: boolean) => void) => {
      const input = el('input', { type: 'checkbox', checked })
      input.onchange = () => change(input.checked)
      return el('label', { className: 'tick' }, input, el('span', { textContent: label }))
    }
    if (choices && many) {
      const now = () => (recipe.parts[word] ?? '').split('+').filter(Boolean)
      return el(
        'fieldset',
        {},
        el('legend', { textContent: name }),
        ...choices.map(({ id, name }) =>
          tick(name, now().includes(id), (on) => {
            const next = [...now().filter((each) => each !== id), ...(on ? [id] : [])]
            set(next.join('+') || undefined)
          }),
        ),
      )
    }
    if (choices) {
      const input = el('select')
      for (const { id, name } of choices)
        input.append(el('option', { value: id, textContent: name }))
      input.value = recipe.parts[word] ?? choices[0]?.id ?? ''
      input.onchange = () => set(input.value)
      return el('label', { className: 'pick' }, el('span', { textContent: name }), input)
    }
    return tick(name, word in recipe.parts, (on) => set(on ? '' : undefined))
  }

  /** Show the controls for the shape there is now */
  function change(next: Recipe) {
    recipe = next
    const shape = shapeOf(recipe.shape)
    // The coat goes first. Four-legged animals have older words for some patterns, so leave those
    // out unless this one has them already
    const coat = shape?.parts.filter(({ word }) => word.startsWith('pattern')) ?? []
    const rest =
      shape?.parts.filter(
        (part) =>
          !coat.includes(part) &&
          (recipe.shape !== 'quad' || !OLD.includes(part.word) || part.word in recipe.parts),
      ) ?? []
    const ticks = rest.filter(({ range, choices, colour }) => !range && !choices && !colour)
    base.textContent = baseName(recipe.shape)
    const set = (title: string, list: Part[], className = '') =>
      list.length
        ? [el('h3', { textContent: title }), el('div', { className }, ...list.map(control))]
        : []
    parts.replaceChildren(
      ...set('Coat', coat, 'coat'),
      ...set(
        coat.length ? 'Body' : 'Shape',
        rest.filter((part) => !ticks.includes(part)),
        'parts',
      ),
      ...set('Extras', ticks, 'ticks'),
    )
    for (const each of bases.querySelectorAll('button'))
      each.setAttribute('aria-pressed', String(each.dataset.shape === recipe.shape))
    colours.replaceChildren(
      ...(shape?.colours.map(([label, usual], i) =>
        swatch(label, recipe.colours[i] ?? usual, (now) => {
          // Colours go in order, so any before it need writing out too
          for (let j = 0; j < i; j++) recipe.colours[j] ??= shape.colours[j]?.[1] ?? '#888888'
          recipe.colours[i] = now
        }),
      ) ?? []),
    )
    // Nothing else to choose from, so show them
    if (!shape?.colours.length) all.open = true
    show()
  }

  function surpriseMe() {
    // A tree has few choices, so the first try can be just what's there already
    const now = writeRecipe(recipe)
    let next = recipe
    const same = () => writeRecipe(next) === now || !draw(next, drawings).marks.length
    for (let i = 0; i < 20 && same(); i++)
      next = surprise(recipe.shape, Math.random, plainColours())
    change(next)
  }

  function open(text: string, called?: string) {
    const { recipe: next } = readRecipe(text)
    first = text
    name = called ?? baseName(next.shape)
    heading.textContent = name
    say('')
    change(next)
  }

  // Choosing where to start
  const search = el('input', { type: 'search', id: 'search', placeholder: 'Fox, heron, beetle…' })
  const group = el('select', { id: 'group' })
  group.append(el('option', { value: '', textContent: 'Everything' }))
  for (const each of new Set(alive.map((one) => one.group)))
    group.append(el('option', { value: each, textContent: each }))
  /** A picture to press, to start from it */
  const tile = (one: Base) => {
    const choose = button('', () => {
      open(one.recipe, one.name)
      heading.focus({ preventScroll: true })
      heading.scrollIntoView({ block: 'start' })
    })
    const thumb = toCanvas(draw(readRecipe(one.recipe).recipe, drawings), 128)
    thumb.setAttribute('aria-hidden', 'true')
    choose.append(thumb, el('span', { textContent: one.name }))
    return choose
  }

  // The bases, one kind at a time
  const kinds = el('div', { className: 'links kinds' })
  function showBases(kind: string) {
    for (const each of kinds.querySelectorAll('button'))
      each.setAttribute('aria-pressed', String(each.textContent === kind))
    bases.replaceChildren(
      ...BASES.filter((one) => one.group === kind).map((one) => {
        const made = tile(one)
        made.dataset.shape = one.recipe.split(' ')[0]
        made.setAttribute('aria-pressed', String(made.dataset.shape === recipe.shape))
        return made
      }),
    )
  }
  for (const kind of new Set(BASES.map((one) => one.group)))
    kinds.append(button(kind, () => showBases(kind)))

  const found = el('div', { className: 'found' })
  const more = button('Show more', () => list(true))
  let shown = 0
  function list(add = false) {
    const words = search.value.trim().toLowerCase()
    const matches = alive.filter(
      (one) =>
        (!group.value || one.group === group.value) &&
        `${one.name} ${one.scientific}`.toLowerCase().includes(words),
    )
    if (!add) {
      found.replaceChildren()
      shown = 0
    }
    for (const one of matches.slice(shown, shown + PAGE)) {
      found.append(tile(one))
    }
    shown = Math.min(matches.length, shown + PAGE)
    more.hidden = shown >= matches.length
    if (!matches.length)
      found.append(
        el('p', { className: 'soft', textContent: 'Nothing matches that. Try another word.' }),
      )
  }
  search.oninput = () => list()
  group.onchange = () => list()

  const heading = el('h2', { tabIndex: -1 })
  document.querySelector('#loading')?.remove()
  document.querySelector('#maker')?.append(
    el('section', { className: 'begin' }, el('h2', { textContent: 'Pick a base' }), kinds, bases),
    el(
      'div',
      { className: 'work' },
      el(
        'section',
        { className: 'made' },
        heading,
        stage,
        el(
          'div',
          { className: 'links' },
          button('Surprise me', surpriseMe),
          button('Start again', () => change(readRecipe(first).recipe)),
        ),
        el(
          'div',
          { className: 'links' },
          saveSvg,
          savePng,
          el('label', { htmlFor: 'size', className: 'unseen', textContent: 'PNG size' }),
          size,
        ),
        el(
          'div',
          { className: 'links' },
          el('label', { className: 'tick' }, behind, el('span', { textContent: 'Background' })),
          paper,
          copy('link', () => location.href),
        ),
        said,
      ),
      el(
        'section',
        { className: 'change' },
        el('h2', { textContent: 'Build it up' }),
        el('p', { className: 'soft' }, 'Base: ', base),
        parts,
        el('h3', { textContent: 'Colours' }),
        colours,
        all,
        el(
          'details',
          {},
          el('summary', { textContent: 'Make it from the command line' }),
          el('p', {
            textContent: 'In a copy of the life-games repository, this draws the same thing:',
          }),
          command,
          copy('command', () => command.textContent ?? ''),
        ),
      ),
    ),
    el(
      'section',
      { className: 'begin' },
      el('h2', { textContent: 'Or start from one in the game' }),
      el(
        'div',
        { className: 'links' },
        el('label', { htmlFor: 'search', className: 'unseen', textContent: 'Search' }),
        search,
        el('label', { htmlFor: 'group', className: 'unseen', textContent: 'Kind' }),
        group,
      ),
      found,
      more,
    ),
  )

  const fromAddress = () => {
    let text = ''
    try {
      text = decodeURIComponent(location.hash.slice(1))
    } catch {
      // Someone's cut the link short, so start as if there wasn't one
    }
    const known =
      alive.find((one) => one.recipe === text) ?? BASES.find((one) => one.recipe === 'pony')
    if (text && shapeOf(text.split(' ')[0] ?? ''))
      open(text, known?.recipe === text ? known.name : undefined)
    else if (known) open(known.recipe, known.name)
  }
  addEventListener('hashchange', fromAddress)
  fromAddress()
  showBases(shapeOf(recipe.shape)?.group ?? 'Mammals')
  list()
}

start().catch(() => {
  const loading = document.querySelector('#loading')
  if (loading) loading.textContent = 'The drawings didn’t load. Reload the page to try again.'
})
