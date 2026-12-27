import './Select.css'
import { Children, cloneElement, isValidElement } from 'react'
import { useI18n } from '../../features/locale/useI18n'

// Use native select props and <option> children so forms keep keyboard support.
// Its shared CSS also styles the open picker in supporting browsers.
export default function Select({ className = '', children, ...props }) {
  const { t } = useI18n()
  function translateOptions(items) {
    return Children.map(items, (item) => {
      if (!isValidElement(item)) return item
      if (item.type === 'optgroup') return cloneElement(item, { label: t(item.props.label) }, translateOptions(item.props.children))
      if (item.type !== 'option' || /^\d+$/.test(String(item.props.value)) || typeof item.props.children !== 'string') return item
      return cloneElement(item, undefined, t(item.props.children))
    })
  }
  return (
    <select {...props} className={`chunked-select ${className}`}>
      {translateOptions(children)}
    </select>
  )
}
