const textFieldSelector = [
  'input:not([type])', 'input[type="text"]', 'input[type="search"]',
  'input[type="email"]', 'input[type="url"]', 'input[type="tel"]',
  'input[type="password"]', 'input[type="number"]', 'textarea',
  '[contenteditable="true"]',
].join(', ')

function isEditableAndVisible(element) {
  return !element.matches(':disabled, [readonly], [aria-disabled="true"]')
    && element.tabIndex >= 0
    && !element.closest('[hidden], [inert], [aria-hidden="true"]')
    && element.getClientRects().length > 0
    && element.ownerDocument.defaultView.getComputedStyle(element).visibility === 'visible'
}

export function findInitialModalField(dialog) {
  if (!dialog) return null
  const fields = [...dialog.querySelectorAll(textFieldSelector)].filter(isEditableAndVisible)
  return fields.find((field) => field.hasAttribute('data-modal-autofocus')) ?? fields[0] ?? null
}

export function focusInitialModalField(dialog) {
  const field = findInitialModalField(dialog)
  if (!field) return false
  if (field.ownerDocument.activeElement !== field) field.focus({ preventScroll: true })
  return true
}
