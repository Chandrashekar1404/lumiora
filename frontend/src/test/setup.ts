import '@testing-library/jest-dom/vitest'

// jsdom has <dialog> but not its methods. This covers what Dialog relies on:
// the open state and Escape asking to close through a cancelable 'cancel' event.
const proto = HTMLDialogElement.prototype
if (!proto.showModal) {
  const onEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
    const top = dialogs[dialogs.length - 1]
    if (top?.dispatchEvent(new Event('cancel', { cancelable: true }))) top.close()
  }
  document.addEventListener('keydown', onEscape)
  proto.showModal = function () {
    this.setAttribute('open', '')
  }
  proto.close = function () {
    if (!this.open) return
    this.removeAttribute('open')
    queueMicrotask(() => this.dispatchEvent(new Event('close')))
  }
}
