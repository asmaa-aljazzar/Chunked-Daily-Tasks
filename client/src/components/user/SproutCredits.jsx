import { useI18n } from '../../features/locale/useI18n'
export default function SproutCredits({className=''}) {
  const {t:uiT} = useI18n()

  const {t}=useI18n()
  return <p className={'m-0 '+className}>{uiT("Sprout:") + " "}<a className="underline" href="https://rive.app/marketplace/28531-53934-interactive-sprout-mascot-or-tamagotchi-mini-game/" target="_blank" rel="noreferrer">design-QYBVX</a> · <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. {t('Adapted by Chunked: new outfits, expressions and interactions.')}</p>
}
