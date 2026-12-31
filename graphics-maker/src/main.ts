import '@fontsource-variable/national-park/index.css'
import '../../games/far-afield/src/client/styles.css'
import './maker.css'
import type { Drawings } from '../../games/far-afield/src/art/beasts.ts'
import { type Part, SHAPES } from '../../games/far-afield/src/art/shapes.ts'
import { button, el } from '../../games/far-afield/src/client/dom.ts'
import type { Alive } from './alive.ts'
import { aboutOf } from './files.ts'
import { toCanvas } from './picture.ts'
import { coloursIn, draw, type Recipe, readRecipe, shapeOf, writeRecipe } from './recipe.ts'
import { surprise } from './surprise.ts'
import { toSvg } from './svg.ts'

const PAGE = 36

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
  let recipe: Recipe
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
  const parts = el('div', { className: 'parts' })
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

  function control({ word, name, range, choices, many }: Part): HTMLElement {
    const set = (value: string | undefined) => {
      if (value === undefined) delete recipe.parts[word]
      else recipe.parts[word] = value
      show()
    }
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
    const ticks = shape?.parts.filter(({ range, choices }) => !range && !choices) ?? []
    parts.replaceChildren(
      ...(shape?.parts.filter((part) => !ticks.includes(part)).map(control) ?? []),
      ...(ticks.length ? [el('div', { className: 'ticks' }, ...ticks.map(control))] : []),
    )
    if (!shape?.parts.length)
      parts.append(
        el('p', {
          className: 'soft',
          textContent: 'This one’s drawn by hand, so you can only change its colours.',
        }),
      )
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
    for (let i = 0; i < 20 && writeRecipe(next) === now; i++)
      next = surprise(recipe.shape, Math.random, plainColours())
    change(next)
  }

  function open(text: string, called?: string) {
    const { recipe: next } = readRecipe(text)
    first = text
    name = called ?? shapeOf(next.shape)?.name ?? ''
    heading.textContent = name
    say('')
    change(next)
  }

  // Choosing where to start
  const search = el('input', { type: 'search', id: 'search', placeholder: 'Fox, heron, beetle…' })
  const group = el('select', { id: 'group' })
  const blank = Object.entries(SHAPES).map(([id, shape]) => ({
    name: shape.name,
    scientific: '',
    group: 'Blank shapes',
    recipe: id,
  }))
  const everything = [...alive, ...blank]
  group.append(el('option', { value: '', textContent: 'Everything' }))
  for (const each of new Set(everything.map((one) => one.group)))
    group.append(el('option', { value: each, textContent: each }))
  const found = el('div', { className: 'found' })
  const more = button('Show more', () => list(true))
  let shown = 0
  function list(add = false) {
    const words = search.value.trim().toLowerCase()
    const matches = everything.filter(
      (one) =>
        (!group.value || one.group === group.value) &&
        `${one.name} ${one.scientific}`.toLowerCase().includes(words),
    )
    if (!add) {
      found.replaceChildren()
      shown = 0
    }
    for (const one of matches.slice(shown, shown + PAGE)) {
      const choose = button('', () => {
        open(one.recipe, one.name)
        heading.focus({ preventScroll: true })
        heading.scrollIntoView({ block: 'start' })
      })
      const thumb = toCanvas(draw(readRecipe(one.recipe).recipe, drawings), 128)
      thumb.setAttribute('aria-hidden', 'true')
      choose.append(thumb, el('span', { textContent: one.name }))
      found.append(choose)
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
        el('h2', { textContent: 'Change it' }),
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
      el('h2', { textContent: 'Start from something else' }),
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
      alive.find((one) => one.recipe === text) ??
      alive.find((one) => one.id === 'common-kingfisher')
    if (text && shapeOf(text.split(' ')[0] ?? ''))
      open(text, known?.recipe === text ? known.name : undefined)
    else if (known) open(known.recipe, known.name)
  }
  addEventListener('hashchange', fromAddress)
  fromAddress()
  list()
}

start().catch(() => {
  const loading = document.querySelector('#loading')
  if (loading) loading.textContent = 'The drawings didn’t load. Reload the page to try again.'
})
