// Keeps one failed model or fabric image from taking the whole room with it:
// that part shows `fallback` instead. Give it a key that changes with what it
// loads, so another choice gets a fresh try.
import { Component } from 'react'

export default class PartBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.warn('Room designer: a part of the room could not be loaded.', error)
    this.props.onFail?.()
  }

  render() {
    return this.state.failed ? this.props.fallback ?? null : this.props.children
  }
}
