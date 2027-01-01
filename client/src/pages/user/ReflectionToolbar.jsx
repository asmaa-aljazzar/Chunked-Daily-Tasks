import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import DecorationSymbolPicker from '../../features/decorations/DecorationSymbolPicker'
import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import Select from '../../components/ui/Select'
import Icon from '../../components/ui/Icon'
import { ToolMenu } from './ReflectionMenus'
import { fonts, sizes, emojis, cursors } from './reflectionJournal'

export default function ReflectionToolbar({ locked, activeText, notebook, selectionStyle, styleSelection, colorSelection, swatch, insertListMarker, appendText, addImage, addDecoration, cursor, setCursor, mode, edit, textSettings }) {
  const {t:uiT} = useUiI18n()
  const [decorationOpen, setDecorationOpen] = useState(false)

  return <div className="reflection-desk-tools">
          <div className="reflection-toolbar">
            <Select className="reflection-font-family" aria-label={uiT("Font family for selected text")} value={selectionStyle('font', notebook.font)}
              disabled={locked} onChange={(event) => styleSelection('font', event.target.value)}>
              {Object.entries(fonts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
            <button className="reflection-text-trigger reflection-tool-trigger" type="button" popoverTarget="reflection-text-settings">{uiT("Text") + " "}<Icon name="chevron-down" size={13} />
            </button>
            <div id="reflection-text-settings" ref={textSettings} className="reflection-text-settings" popover="auto" aria-label={uiT("Text settings")}>
            <Select aria-label={uiT("Font size")} value={selectionStyle('size', 'auto')} disabled={locked}
              onChange={(event) => styleSelection('size', event.target.value === 'auto' ? null : Number(event.target.value))}>
              {Object.entries(sizes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
            <details className="reflection-ink-picker">
              <summary className="reflection-tool-trigger" aria-label={uiT("Ink color")}>
                <span className="reflection-ink-dot reflection-ink-current" style={{ backgroundColor: selectionStyle('color', swatch) }} />
              </summary>
              <div className="reflection-ink-options">
                {Object.entries({ Green: '#3b6959', Blue: '#315a91', Rose: '#a33b63', Brown: '#784c32', Violet: '#694787' }).map(([name, color]) =>
                  <button type="button" key={color} disabled={locked} aria-label={uiT("{value1} ink", {value1: name})} title={uiT("{value1} ink", {value1: name})}
                    onClick={() => colorSelection(color)}><span className="reflection-ink-dot" style={{ backgroundColor: color }} /></button>)}
                <input className="reflection-ink-swatch" type="color" aria-label={uiT("Custom ink")} value={swatch}
                  onChange={(event) => colorSelection(event.target.value)} disabled={locked} />
                <button type="button" disabled={locked} onClick={() => colorSelection(null)}>{uiT("Default ink")}</button>
              </div>
            </details>
            <button type="button" disabled={locked} aria-label={uiT("Bold")} aria-pressed={selectionStyle('bold', false)}
              onClick={() => styleSelection('bold', !selectionStyle('bold', false))}><strong>B</strong></button>
            <button type="button" disabled={locked} aria-label={uiT("Underline")} aria-pressed={selectionStyle('underline', false)}
              onClick={() => styleSelection('underline', !selectionStyle('underline', false))}><u>U</u></button>
            <button type="button" disabled={locked || !activeText} aria-label={uiT("Bulleted list")} onClick={() => insertListMarker(false)}>{uiT("• List")}</button>
            <button type="button" disabled={locked || !activeText} aria-label={uiT("Numbered list")} onClick={() => insertListMarker(true)}>{uiT("1. List")}</button>
            </div>
            <ToolMenu label={uiT("Add emoji")} value="🙂" choices={Object.fromEntries(emojis.map((emoji) => [emoji, emoji]))}
              disabled={locked || !activeText} onChoose={appendText} menuClassName="reflection-emoji-menu" />
            <button className="reflection-tool-trigger" type="button" aria-label={uiT("Add decoration icon")} title={uiT("Add decoration icon")} disabled={locked || notebook.content.length >= 35} onClick={() => setDecorationOpen(true)}><Icon name="sparkle" size={17}/><span className="sr-only">{uiT("Add decoration icon")}</span></button>
            {decorationOpen && <Modal title={uiT("Add decoration icon")} mascot={null} className="max-w-lg" onClose={() => setDecorationOpen(false)}><div className="mt-4"><DecorationSymbolPicker onChoose={symbol => { addDecoration(symbol); setDecorationOpen(false) }}/></div></Modal>}
            <label className="reflection-upload" title={uiT("Add image")}><Icon name="image" size={17} /><input aria-label={uiT("Add image")} type="file" accept="image/png,image/jpeg,image/webp"
              disabled={locked || notebook.content.filter((block) => block.type === 'image').length >= 3 || notebook.content.length >= 35} onChange={addImage} /></label>
            <div className="reflection-writing-options">
              <ToolMenu label={uiT("Writing cursor, {value1}", {value1: uiT(cursors[cursor])})} value={cursor === 'leaf' ? '🍃' : cursor === 'pen' ? '✍️' : <Icon name="pencil" size={16} />} choices={cursors} onChoose={setCursor} />
              {mode === 'ask' && <label className="reflection-ai-toggle"><input type="checkbox" role="switch" checked={notebook.ai_allowed}
                disabled={locked} onChange={(event) => edit({ ai_allowed: event.target.checked })} />{" " + uiT("Allow AI access")}</label>}
            </div>
          </div>

          </div>
}
