import type { Alive } from './alive.ts'

/** The ones this repository keeps as SVGs, ready to use, by the folder they're in */
export const KEPT = {
  animals: `
    lion plains-zebra northern-giraffe african-elephant-savanna leopard
    white-rhinoceros cheetah eastern-grey-squirrel vervet-monkey impala
    red-fox european-badger european-hedgehog red-deer harbour-seal
    common-kingfisher european-robin atlantic-puffin western-barn-owl golden-eagle
    mute-swan mandarin-duck greater-flamingo common-ostrich grey-crowned-crane
    lilac-breasted-roller eurasian-hoopoe grey-parrot marabou-stork peregrine-falcon
    nile-crocodile leopard-tortoise green-sea-turtle common-adder jackson-s-chameleon
    common-frog short-beaked-common-dolphin painted-reed-frog peacock-butterfly seven-spot-ladybird
    citrus-swallowtail common-blue stag-beetle common-garden-spider garden-snail
    european-shore-crab whale-shark northern-pike rainbow-trout moon-jellyfish`
    .trim()
    .split(/\s+/),
  trees: `
    english-oak silver-birch scots-pine weeping-willow horse-chestnut
    baobab umbrella-thorn coconut-palm jacaranda dragon-tree`
    .trim()
    .split(/\s+/),
}

export type Folder = keyof typeof KEPT
export const FOLDERS = Object.keys(KEPT) as Folder[]

/** Everything in one folder, in order */
export const keptIn = (folder: Folder, alive: Alive[]): Alive[] =>
  KEPT[folder].map((id) => {
    const found = alive.find((each) => each.id === id)
    if (!found) throw new Error(`There's nothing called “${id}” to keep.`)
    return found
  })

const ACROSS = 5
const [START, END] = ['<!-- pictures -->', '<!-- /pictures -->']

/** The README, with its tables of pictures made again */
export function withPictures(readme: string, alive: Alive[]): string {
  const tables = FOLDERS.map((folder) => {
    const cells = keptIn(folder, alive).map(({ id, name }) => {
      const file = `${folder}/${id}.svg`
      return `<td align="center" width="20%"><a href="${file}"><img src="${file}" alt="" height="90"><br>${name}</a><br><code>${id}</code></td>`
    })
    const rows = Array.from({ length: Math.ceil(cells.length / ACROSS) }, (_, i) =>
      ['<tr>', ...cells.slice(i * ACROSS, (i + 1) * ACROSS), '</tr>'].join('\n'),
    )
    const heading = folder === 'animals' ? 'Animals' : 'Trees'
    return [`### ${heading}`, '', '<table>', ...rows, '</table>'].join('\n')
  })
  const [before, rest] = readme.split(START)
  const after = rest?.split(END)[1]
  if (after === undefined) throw new Error(`The README needs ${START} and ${END}.`)
  return `${before}${START}\n\n${tables.join('\n\n')}\n\n${END}${after}`
}
