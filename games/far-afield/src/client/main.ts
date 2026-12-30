import { connectToLife, isFramed } from '@life-games/life/frame'
import { createApi } from './api.ts'
import { openAtlas } from './atlas.ts'
import { button, el } from './dom.ts'
import './styles.css'

if (isFramed()) {
  const life = connectToLife(__LIFE_ORIGIN__)
  const api = createApi(life)
  void openAtlas(life).catch(() => {
    const again = button('Try again', () => location.reload())
    document
      .querySelector('#panel')
      ?.replaceChildren(el('p', { textContent: "The map didn't load." }), again)
  })

  const player = document.querySelector('#player') as HTMLElement
  const signIn = async () => {
    player.textContent = 'Signing in…'
    try {
      player.textContent = (await api.signIn()).displayName
    } catch {
      // Looking at the map doesn't need an account, so carry on without one
      player.replaceChildren(button('Sign in with Life', () => void signIn()))
    }
  }
  void signIn()
} else {
  document.body.replaceChildren(
    el(
      'main',
      { className: 'elsewhere' },
      el('h1', { textContent: 'Far Afield is played on Life' }),
      el('a', { href: `${__LIFE_ORIGIN__}/games/far-afield`, textContent: 'Play on Life' }),
    ),
  )
}
