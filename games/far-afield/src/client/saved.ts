import { MOST_GAMES } from '../play/games.ts'
import { button, count, el } from './dom.ts'
import type { Listed, Which } from './home.ts'
import { coins } from './panels.ts'

export const aboutGame = ({ animals, coins: has, at }: NonNullable<Listed['about']>) =>
  `${count(animals, 'animal')}, ${coins(has)}, last played ${new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`

/**
 * Everyone's games, for the title. `apart` is when each has a name of its own. Gives back which one
 * they picked, or nothing if they'd rather not.
 */
export function savedGames(
  games: Listed[],
  apart: boolean,
  done: (which?: Which) => void,
): HTMLElement {
  const isFull = !apart && games.length >= MOST_GAMES
  return el(
    'section',
    { className: 'saved', ariaLabel: 'Your games' },
    el('h3', { textContent: 'Your games' }),
    games.length
      ? el(
          'ul',
          {},
          ...games.map(({ id, name, about }) => {
            const pick = button('', () => done({ id }))
            pick.append(
              el('strong', { textContent: name || 'No name yet' }),
              el('span', { textContent: about ? aboutGame(about) : 'In the cloud' }),
            )
            return el('li', {}, pick)
          }),
        )
      : el('p', { textContent: 'You haven’t started one yet.' }),
    isFull &&
      el('p', {
        textContent: `You can have ${MOST_GAMES} games. To start another, delete one from its settings.`,
      }),
    !isFull && button('New game', () => done('new'), 'main'),
    button('Back', () => done(), 'quiet'),
  )
}
