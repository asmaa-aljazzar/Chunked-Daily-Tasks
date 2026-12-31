import Select from '../../ui/Select'
const inputClass =
  'mt-1 block w-full rounded-lg border border-[var(--admin-line)] bg-[var(--admin-canvas)] px-3 py-2'

export default function PlanFields({ plan }) {
  return (
    <>
      <label>Plan availability<Select name="is_active" defaultValue={plan?.is_active === false ? '0' : '1'} className={inputClass}><option value="1">Active</option><option value="0">Inactive</option></Select></label>
      <label>AI requests per user per day<input name="ai_daily_requests" type="number" min="0" max="1000" step="1" placeholder="Default: 5 free / 50 paid" defaultValue={plan?.features?.ai?.daily_requests ?? ''} className={inputClass} /></label>
      <label>Stripe recurring price ID<input name="stripe_price_id" defaultValue={plan?.stripe_price_id ?? ''} placeholder="price_…" pattern="price_[A-Za-z0-9]+" className={inputClass} /></label>
      <label>
        Plan name
        <input
          name="name"
          defaultValue={plan?.name ?? ''}
          placeholder="Premium Yearly"
          required
          className={inputClass}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label>
          Price
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            defaultValue={plan?.price ?? ''}
            required
            className={inputClass}
          />
        </label>

        <label>
          Currency
          <input
            name="currency"
            defaultValue={plan?.currency ?? 'JOD'}
            pattern="[A-Z]{3}"
            required
            className={inputClass}
          />
        </label>
      </div>

      <label>
        Billing interval
        <Select
          name="billing_interval"
          defaultValue={plan?.billing_interval ?? 'month'}
          className={inputClass}
        >
          <option value="month">Monthly</option>
          <option value="year">Yearly</option>
          <option value="none">No recurring billing</option>
        </Select>
      </label>
      <label>
        Habit freezes per month
        <input name="monthly_freezes" type="number" min="0" max="30" step="1"
          defaultValue={plan?.monthly_freezes ?? ''} placeholder={plan ? 'Set allowance' : 'Default for this plan'}
          required={Boolean(plan)} className={inputClass} />
      </label>
      <fieldset className="grid gap-3 rounded-lg border border-[var(--admin-line)] p-3">
        <legend className="px-1 text-sm font-semibold">Study together allowances</legend>
        <p className="m-0 text-xs">Paid subscriptions only. The room rollout limit may be lower than the plan allowance.</p>
        <label>Room creation
          <Select name="rooms_create" defaultValue={plan?.features?.rooms?.create === false ? '0' : '1'} className={inputClass}>
            <option value="1">Allowed</option><option value="0">Not included</option>
          </Select>
        </label>
        <label>Participants per room
          <input name="rooms_max_participants" type="number" required min="2" max="200" step="1" defaultValue={plan?.features?.rooms?.max_participants ?? 10} className={inputClass} />
        </label>
        <label>Custom camera backgrounds
          <Select name="camera_custom_backgrounds" defaultValue={plan?.features?.camera?.custom_backgrounds === false ? '0' : '1'} className={inputClass}>
            <option value="1">Included when available</option><option value="0">Not included</option>
          </Select>
        </label>
      </fieldset>
      <fieldset className="grid gap-3 rounded-lg border border-[var(--admin-line)] p-3">
        <legend className="px-1 text-sm font-semibold">Profile appearance</legend>
        <label>Animated profile frame<Select name="decorations_animated_frame" defaultValue={plan?.features?.decorations?.animated_frame === false ? '0' : '1'} className={inputClass}><option value="1">Included for paid plans</option><option value="0">Not included</option></Select></label>
        <label>Premium pet accessories<Select name="decorations_sprout_accessories" defaultValue={plan?.features?.decorations?.sprout_accessories === false ? '0' : '1'} className={inputClass}><option value="1">Included for paid plans</option><option value="0">Not included</option></Select></label>
        <label>Personal profile covers and decorations<Select name="decorations_custom" defaultValue={plan?.features?.decorations?.custom === false ? '0' : '1'} className={inputClass}><option value="1">Included for paid plans</option><option value="0">Not included</option></Select></label>
      </fieldset>
      <fieldset className="grid gap-3 rounded-lg border border-[var(--admin-line)] p-3">
        <legend className="px-1 text-sm font-semibold">Watch allowances</legend>
        <label>YouTube playlists<Select name="watch_playlists" defaultValue={plan?.features?.watch?.playlists === false ? '0' : '1'} className={inputClass}><option value="1">Included for paid plans</option><option value="0">Not included</option></Select></label>
        <label>Videos in a queue<input name="watch_max_videos" type="number" min="1" max="50" required defaultValue={plan?.features?.watch?.max_videos ?? 50} className={inputClass} /></label>
      </fieldset>
    </>
  )
}
