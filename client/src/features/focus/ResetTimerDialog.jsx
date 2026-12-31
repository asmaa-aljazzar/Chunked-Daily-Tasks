import { useI18n } from '../locale/useI18n'
import Modal from '../../components/ui/Modal'

export default function ResetTimerDialog({ onClose, onRestart, busy = false }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  return <Modal title={uiT("Restart this session?")} mascot={null} className="max-w-md" onClose={onClose}>
    <p className="mt-3 text-sm">{uiT("Restart from the full duration, or keep the progress you have already made. Duration changes in settings automatically keep elapsed time.")}</p>
    <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="focus-room__secondary" disabled={busy} onClick={onClose}>{t("Keep progress")}</button><button type="button" className="focus-room__primary" disabled={busy} onClick={onRestart}>{uiT("Restart session")}</button></div>
  </Modal>
}
