/** How full the bar is once the page's own code is here. Until then, the styles fill it slowly */
const CODE = 0.4

/** Show how much has come, out of `total` bytes. Give `came` each piece's size as it lands. */
export function meter(total: number, show: (part: number) => void) {
  let got = 0
  return {
    came(bytes: number) {
      got += bytes
      // Never full until everything's ready to use
      show(Math.min(0.99, got / total))
    },
    done: () => show(1),
  }
}

/** The bar on the title, which is in the page before any code is. */
export function loadingBar(bar: HTMLElement) {
  const fill = bar.querySelector('.fill') as HTMLElement
  const words = bar.querySelector('p') as HTMLElement
  // Carry on from wherever the styles had got to
  fill.style.scale = getComputedStyle(fill).scale
  fill.style.animation = 'none'
  void fill.offsetWidth
  const show = (part: number) => {
    const full = CODE + (1 - CODE) * part
    const percent = Math.round(full * 100)
    fill.style.scale = `${full} 1`
    bar.setAttribute('aria-valuenow', `${percent}`)
    words.textContent = `Loading… ${percent}%`
  }
  show(0)
  return {
    show,
    say: (text: string) => {
      words.textContent = text
    },
  }
}

/** Get a file from the seeds, hearing about each piece of it as it lands. */
export async function getFile<T>(name: string, came?: (bytes: number) => void): Promise<T> {
  const response = await fetch(`/seeds/${name}.json`)
  if (!response.ok) throw new Error(`Couldn't get ${name}`)
  if (!came || !response.body) return response.json()
  const heard = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(piece, on) {
      came(piece.length)
      on.enqueue(piece)
    },
  })
  return new Response(response.body.pipeThrough(heard)).json()
}
