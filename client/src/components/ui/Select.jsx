import './Select.css'
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '../../features/locale/useI18n'
import Icon from './Icon'
import { findSelectOption, moveSelectOption, selectPlacement } from './selectNavigation'

function plainText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (isValidElement(value)) return plainText(value.props.children)
  return Array.isArray(value) ? value.map(plainText).join('') : ''
}

// Keep the existing option-based API and a hidden native form field for
// FormData, required validation, defaultValue, reset and real change events.
// Only the accessible, themed combobox and listbox are visible to users.
export default function Select({ className = '', children, value, defaultValue, onChange, disabled, required, name, id, form, style, hoverLabel, 'aria-label': ariaLabel, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, 'aria-invalid': invalid, ...props }) {
  const { t } = useI18n()
  const uid = useId()
  const button = useRef(null)
  const native = useRef(null)
  const list = useRef(null)
  const root = useRef(null)
  const hint = useRef(null)
  const search = useRef({ text: '', time: 0 })
  const [open, setOpen] = useState(false)
  const [hintOpen,setHintOpen]=useState(false)
  const [active, setActive] = useState(-1)
  const [localValue, setLocalValue] = useState(defaultValue)
  const [validationError, setValidationError] = useState(false)
  const options = []
  function collect(items, group = null, groupDisabled = false) {
    Children.forEach(items, (item) => {
      if (!isValidElement(item)) return
      if (item.type === 'optgroup') return collect(item.props.children, t(item.props.label), groupDisabled || item.props.disabled)
      if (item.type !== 'option') return
      const rawText = plainText(item.props.children)
      const optionValue = String(item.props.value ?? rawText)
      const label = typeof item.props.children === 'string' && !/^\d+$/.test(optionValue) ? t(rawText) : item.props.children
      options.push({ value: optionValue, label, text: plainText(label), disabled: Boolean(groupDisabled || item.props.disabled), group })
    })
  }
  collect(children)
  const controlled = value !== undefined
  const requestedValue = controlled ? value : localValue
  const selected = options.findIndex((option) => option.value === String(requestedValue ?? ''))
  const selectedIndex = selected === -1 ? options.findIndex((option) => !option.disabled) : selected
  const selectedValue = options[selectedIndex]?.value ?? ''
  const menuId = uid + '-options'
  const triggerId = id || uid
  const menuOpen = open && !disabled && options.length > 0
  const hintId=uid+'-hint'
  const showHint=Boolean(hoverLabel && hintOpen && !menuOpen && !disabled)

  useEffect(() => {
    const owner = native.current?.form
    if (!owner) return
    const reset = () => {
      setLocalValue(defaultValue)
      setValidationError(false)
      setOpen(false)
    }
    owner.addEventListener('reset', reset)
    return () => owner.removeEventListener('reset', reset)
  }, [defaultValue, form])

  useLayoutEffect(() => {
    if(!showHint)return
    const popup=hint.current, anchor=button.current
    if(!popup||!anchor)return
    if(typeof popup.showPopover==='function') popup.showPopover()
    function position(){
      if(!popup.isConnected||!anchor.isConnected)return
      const rect=anchor.getBoundingClientRect(), width=popup.offsetWidth,height=popup.offsetHeight
      if(rect.bottom<0||rect.top>innerHeight){setHintOpen(false);return}
      popup.style.left=Math.max(12,Math.min(rect.left+rect.width/2-width/2,innerWidth-width-12))+'px'
      popup.style.top=(rect.top-height-7>=12?rect.top-height-7:Math.max(12,Math.min(rect.bottom+7,innerHeight-height-12)))+'px'
    }
    position()
    window.addEventListener('resize',position)
    window.addEventListener('scroll',position,true)
    return()=>{if(typeof popup.hidePopover==='function')popup.hidePopover();window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true)}
  },[showHint,hoverLabel])

  useLayoutEffect(() => {
    if (!menuOpen) return
    const popup = list.current
    const anchor = button.current
    // Top-layer popovers avoid clipping in scrolling cards and native dialogs.
    if (typeof popup.showPopover === 'function') popup.showPopover()
    function position() {
      if (!anchor.isConnected || !popup.isConnected) return
      const rect = anchor.getBoundingClientRect()
      const desiredHeight = Math.min(288, popup.scrollHeight + 2, window.innerHeight * 0.6)
      const bounds = selectPlacement(rect, window.innerWidth, window.innerHeight, desiredHeight, getComputedStyle(anchor).direction === 'rtl')
      for (const [key, amount] of Object.entries(bounds)) popup.style[key] = amount + 'px'
    }
    position()
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    function scroll(event) {
      if (!popup.contains(event.target)) position()
    }
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', scroll, true)
    const viewport = window.visualViewport
    viewport?.addEventListener('resize', position)
    return () => {
      if (typeof popup.hidePopover === 'function') popup.hidePopover()
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', scroll, true)
      viewport?.removeEventListener('resize', position)
    }
  }, [menuOpen, options.length])

  useLayoutEffect(() => {
    if (!menuOpen) return
    const popup = list.current
    const highlighted = popup?.querySelector('[data-highlighted="true"]')
    if (!popup || !highlighted) return
    const itemBounds = highlighted.getBoundingClientRect()
    const listBounds = popup.getBoundingClientRect()
    if (itemBounds.top < listBounds.top) popup.scrollTop -= listBounds.top - itemBounds.top
    if (itemBounds.bottom > listBounds.bottom) popup.scrollTop += itemBounds.bottom - listBounds.bottom
  }, [menuOpen, active])

  function show(index = selectedIndex) {
    if (disabled || !options.length) return
    setActive(index >= 0 && !options[index]?.disabled ? index : moveSelectOption(options, -1, 1))
    setHintOpen(false)
    setOpen(true)
  }

  function choose(index) {
    const option = options[index]
    if (!option || option.disabled || disabled) return
    setOpen(false)
    setValidationError(false)
    button.current?.focus({ preventScroll: true })
    if (option.value === selectedValue) return
    native.current.value = option.value
    native.current.dispatchEvent(new Event('change', { bubbles: true }))
  }

  function keyboard(event) {
    if (disabled) return
    const { key } = event
    if (key === 'Escape' && showHint) {
      event.preventDefault();event.stopPropagation();setHintOpen(false)
    } else if (key === 'Escape' && menuOpen) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    } else if (key === 'Tab') {
      setOpen(false)
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      const direction = key === 'ArrowDown' ? 1 : -1
      if (menuOpen) setActive(moveSelectOption(options, active, direction))
      else show(selectedIndex < 0 && direction === -1 ? moveSelectOption(options, 0, -1) : selectedIndex)
    } else if (key === 'Home' || key === 'End') {
      event.preventDefault()
      const index = key === 'Home' ? moveSelectOption(options, -1, 1) : moveSelectOption(options, 0, -1)
      if (menuOpen) setActive(index)
      else show(index)
    } else if ((key === 'Enter' || key === ' ') && menuOpen) {
      event.preventDefault()
      choose(active)
    } else if (key.length === 1 && key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      const now = Date.now()
      const previous = now - search.current.time < 650 ? search.current.text : ''
      let term = previous + key
      let match = findSelectOption(options, term, term.length > 1 ? (menuOpen ? active : selectedIndex) - 1 : menuOpen ? active : selectedIndex)
      if (match < 0 && previous) { term = key; match = findSelectOption(options, term, menuOpen ? active : selectedIndex) }
      search.current = { text: term, time: now }
      if (match >= 0) {
        if (menuOpen) setActive(match)
        else show(match)
      }
    }
  }

  return <span ref={root} className="chunked-select-root">
    <button {...props} ref={button} id={triggerId} type="button" role="combobox" aria-haspopup="listbox"
      aria-label={ariaLabel} aria-labelledby={labelledBy} aria-describedby={[describedBy,showHint?hintId:null].filter(Boolean).join(' ') || undefined}
      aria-expanded={menuOpen} aria-controls={menuOpen ? menuId : undefined} aria-required={required || undefined}
      aria-invalid={invalid || validationError || undefined}
      aria-activedescendant={menuOpen && options[active] ? menuId + '-' + active : undefined}
      className={`chunked-select ${className}`} style={style} disabled={disabled}
      onClick={(event) => { event.preventDefault(); if (menuOpen) setOpen(false); else show() }}
      onKeyDown={keyboard} onBlur={() => {setOpen(false);setHintOpen(false)}}
      onPointerEnter={event=>{if(hoverLabel&&event.pointerType==='mouse')setHintOpen(true)}} onPointerLeave={event=>{if(event.pointerType==='mouse')setHintOpen(false)}}
      onFocus={event=>{if(hoverLabel&&event.currentTarget.matches(':focus-visible'))setHintOpen(true)}}>
      <span className="chunked-select-value">{options[selectedIndex]?.label ?? ''}</span>
      <Icon name="chevron-down" size={15} className="chunked-select-chevron" />
    </button>
    {showHint&&<span ref={hint} id={hintId} role="tooltip" popover="manual" className="chunked-select-tooltip">{hoverLabel}</span>}
    <select ref={native} hidden tabIndex={-1} aria-hidden="true" className="chunked-select-native" name={name} form={form}
      disabled={disabled} required={required} value={selectedValue}
      onInvalid={(event) => { event.preventDefault(); setValidationError(true); button.current?.focus(); show() }}
      onChange={(event) => {
        if (!controlled) setLocalValue(event.target.value)
        onChange?.(event)
      }}>
      {options.map((option, index) => <option key={index} value={option.value} disabled={option.disabled}>{option.text}</option>)}
    </select>
    {menuOpen && <span ref={list} id={menuId} role="listbox" aria-label={ariaLabel} aria-labelledby={labelledBy || (!ariaLabel ? triggerId : undefined)}
      popover="manual" className="chunked-select-popup" onMouseDown={(event) => event.preventDefault()}>
      {options.map((option, index) => <span key={index} className="chunked-select-entry">
        {option.group && option.group !== options[index - 1]?.group && <span className="chunked-select-group" role="presentation">{option.group}</span>}
        <span id={menuId + '-' + index} role="option" aria-selected={selectedIndex === index} aria-disabled={option.disabled || undefined}
          data-highlighted={index === active} className="chunked-select-option"
          onPointerMove={(event) => { if (event.pointerType === 'mouse' && !option.disabled) setActive(index) }}
          onClick={(event) => { event.preventDefault(); event.stopPropagation(); choose(index) }}>
          <span className="chunked-select-option-label">{option.label}</span>
          {selectedIndex === index && <Icon name="check" size={14} className="chunked-select-check" />}
        </span>
      </span>)}
    </span>}
  </span>
}
