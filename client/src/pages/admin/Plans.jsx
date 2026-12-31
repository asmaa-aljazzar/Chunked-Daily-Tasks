import { useCallback, useEffect, useRef, useState } from 'react'
import api, { ensureCsrfCookie } from '../../api'
import AdminDialog, { AdminDialogTitle } from '../../components/admin/AdminDialog'
import AdminLoading from '../../components/admin/AdminLoading'
import AdminPageHeader from '../../components/admin/AdminPageHeader'
import AdminPagination from '../../components/admin/AdminPagination'
import PlanFields from '../../components/admin/plans/PlanFields'

const secondaryButtonClass =
  'rounded-lg border border-[var(--admin-line)] px-3 py-2 text-sm hover:bg-[var(--admin-canvas)] disabled:opacity-40'

const primaryButtonClass =
  'rounded-lg bg-[var(--admin-gold)] px-4 py-2.5 text-sm font-semibold text-[#243b30] hover:brightness-95 disabled:opacity-50'

const panelClass =
  'min-w-0 rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-5'

export default function Plans() {
  const dialogRef = useRef(null)
  const [plansPage, setPlansPage] = useState(null)
  const [editingPlan, setEditingPlan] = useState(null)
  const [listError, setListError] = useState('')
  const [createError, setCreateError] = useState('')
  const [editError, setEditError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  const plans = plansPage?.data ?? []
  const currentPage = plansPage?.current_page ?? 1
  const lastPage = plansPage?.last_page ?? 1
  const isBusy = isLoading || isSaving

  const loadPlans = useCallback(async (page) => {
    setIsLoading(true)
    setListError('')

    try {
      const { data } = await api.get('/api/admin/plans', {
        params: { page },
      })
      setPlansPage(data)
    } catch {
      setListError('Could not load plans.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPlans(1)
  }, [loadPlans])

  useEffect(() => {
    const dialog = dialogRef.current

    if (editingPlan && !dialog.open) {
      dialog.showModal()
    } else if (!editingPlan && dialog.open) {
      dialog.close()
    }
  }, [editingPlan])

  async function savePlan(event, plan = null) {
    event.preventDefault()

    const form = event.currentTarget
    const payload = Object.fromEntries(new FormData(form))
    payload.is_active = payload.is_active === '1'
    payload.features = {
      ...(payload.ai_daily_requests !== '' ? { ai: { daily_requests: Number(payload.ai_daily_requests) } } : {}),
      rooms: { create: payload.rooms_create === '1', max_participants: Number(payload.rooms_max_participants) },
      camera: { custom_backgrounds: payload.camera_custom_backgrounds === '1' },
      decorations: { custom: payload.decorations_custom === '1', animated_frame: payload.decorations_animated_frame === '1', sprout_accessories: payload.decorations_sprout_accessories === '1' },
        watch: { playlists: payload.watch_playlists === '1', max_videos: Number(payload.watch_max_videos || 50) },
    }
    delete payload.ai_daily_requests
    delete payload.rooms_create
    delete payload.rooms_max_participants
    delete payload.camera_custom_backgrounds
    delete payload.decorations_custom
    delete payload.decorations_animated_frame
    delete payload.decorations_sprout_accessories
      delete payload.watch_playlists
      delete payload.watch_max_videos
    const setFormError = plan ? setEditError : setCreateError

    setFormError('')
    setIsSaving(true)

    try {
      await ensureCsrfCookie()

      if (plan) {
        await api.patch(`/api/admin/plans/${plan.id}`, payload)
        setEditingPlan(null)
      } else {
        await api.post('/api/admin/plans', payload)
        form.reset()
      }

      await loadPlans(plan ? currentPage : 1)
    } catch (error) {
      setFormError(error.response?.data?.message ?? 'Could not save the plan.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <AdminPageHeader title="Plans" />

      <div className="admin-plan-columns grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section className={panelClass + " admin-fill-panel"}>
          <h2 id="saved-plans-heading" className="m-0! mb-4! text-xl! text-inherit!">
            Saved plans
          </h2>

          {listError && <p role="alert" className="mb-3! text-sm">{listError}</p>}
          {isLoading && !plansPage && <AdminLoading label="Loading plans" />}
          {plansPage && plans.length === 0 && <p>No plans yet.</p>}
          <div
            role="region"
            aria-labelledby="saved-plans-heading"
            tabIndex={0}
            className="admin-record-scroll rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--admin-gold)]"
          >

            <ul className="divide-y divide-[var(--admin-line)] admin-record-list">
              {plans.map((plan) => (
                <li
                  key={plan.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                >
                  <span className="min-w-0 break-words font-medium">{plan.name}
                    <span className="block text-xs font-normal text-[var(--admin-muted)]">{plan.monthly_freezes ?? 'Default'} freezes/month</span>
                  </span>

                  <span className="whitespace-nowrap text-center font-semibold tabular-nums">
                    {plan.price}{' '}
                    <span className="text-xs font-normal text-[var(--admin-muted)]">
                      {plan.currency}
                    </span>
                  </span>

                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label={`Edit ${plan.name}`}
                    onClick={() => {
                      setEditError('')
                      setEditingPlan(plan)
                    }}
                    className={`${secondaryButtonClass} col-span-2 w-full sm:col-span-1 sm:w-auto sm:justify-self-end`}
                  >
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {plansPage && (
            <AdminPagination
              label="Plans pagination"
              page={currentPage}
              lastPage={lastPage}
              onPageChange={loadPlans}
              disabled={isBusy}
              loading={isLoading}
            />
          )}
        </section>

        <section className={panelClass}>
          <h2 className="m-0! mb-4! text-xl! text-inherit!">
            Create a plan
          </h2>

          <form onSubmit={savePlan} className="grid gap-4 text-sm">
            <PlanFields />
            {createError && <p role="alert">{createError}</p>}

            <button
              type="submit"
              disabled={isBusy}
              className={primaryButtonClass}
            >
              {isSaving && !editingPlan ? 'Saving…' : 'Create plan'}
            </button>
          </form>
        </section>
      </div>

      <AdminDialog
        dialogRef={dialogRef}
        labelledBy="edit-plan-title"
        size="max-w-md"
        busy={isSaving}
        onClose={() => setEditingPlan(null)}
      >
        {editingPlan && (
          <>
            <AdminDialogTitle id="edit-plan-title" className="m-0! text-2xl! text-inherit!">
              Edit plan
            </AdminDialogTitle>

            <form
              key={editingPlan.id}
              onSubmit={(event) => savePlan(event, editingPlan)}
              className="mt-4 grid gap-4 text-sm"
            >
              <PlanFields plan={editingPlan} />
              {editError && <p role="alert">{editError}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setEditingPlan(null)}
                  className={secondaryButtonClass}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className={primaryButtonClass}
                >
                  {isSaving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </>
        )}
      </AdminDialog>
    </>
  )
}
