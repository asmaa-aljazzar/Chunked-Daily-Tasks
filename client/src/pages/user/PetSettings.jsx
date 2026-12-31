import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import SproutWardrobe from '../../features/decorations/SproutWardrobe'
import { useI18n } from '../../features/locale/useI18n'
import './settings.css'

export default function PetSettings() {
  const {t}=useI18n()
  return <div className="settings-page pet-settings-page">
    <header className="profile-page__heading">
      <div><h1 className="m-0 text-xl font-semibold">{t('Pet settings')}</h1><p className="mt-1 text-sm text-muted">{t('Dress up and play with your little companion.')}</p></div>
      <Link to="/profile" className="profile-page__action"><Icon name="left" size={17}/>{t('My profile')}</Link>
    </header>
    <section className="pet-settings-page__wardrobe" aria-label={t('Pet wardrobe')}><SproutWardrobe initialOpen standalone/></section>
  </div>
}
