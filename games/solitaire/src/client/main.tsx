import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/jetbrains-mono/index.css'
import '@fontsource-variable/karla/index.css'
import { connectToLife, isFramed } from '@life-games/life/frame'
import { App } from './App'
import { createApi } from './api'
import { Message } from './Message'
import './styles.css'

const life = connectToLife(__LIFE_ORIGIN__)

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    {isFramed() ? (
      <App life={life} api={createApi(life)} />
    ) : (
      <Message title="Solitaire is played on Life">
        <a className="button" href={`${__LIFE_ORIGIN__}/games/solitaire`}>
          Play on Life
        </a>
      </Message>
    )}
  </StrictMode>,
)
