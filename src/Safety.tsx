import { Component, type ReactNode } from 'react'

/** Shows a way out instead of a blank page if a screen ever fails. */
export class Safety extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="app page empty">
        <h1>Something went wrong</h1>
        <p>Your trips are still saved on this phone.</p>
        <button
          className="btn"
          onClick={() => {
            location.hash = '/'
            location.reload()
          }}
        >
          Open Musafir again
        </button>
      </main>
    )
  }
}
