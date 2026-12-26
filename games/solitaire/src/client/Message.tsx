import type { ReactNode } from 'react'

/** A whole page that says one thing. */
export const Message = ({ title, children }: { title: string; children?: ReactNode }) => (
  <main className="message">
    <h1>{title}</h1>
    {children}
  </main>
)
