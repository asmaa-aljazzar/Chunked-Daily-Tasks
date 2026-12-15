const inputClass =
  'mt-1 block w-full rounded-lg border border-[var(--admin-line)] bg-[var(--admin-canvas)] px-3 py-2'

export default function PlanFields({ plan }) {
  return (
    <>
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
        <select
          name="billing_interval"
          defaultValue={plan?.billing_interval ?? 'month'}
          className={inputClass}
        >
          <option value="month">Monthly</option>
          <option value="year">Yearly</option>
          <option value="none">No recurring billing</option>
        </select>
      </label>
      <label>
        Habit freezes per month
        <input name="monthly_freezes" type="number" min="0" max="30" step="1"
          defaultValue={plan?.monthly_freezes ?? ''} placeholder={plan ? 'Set allowance' : 'Default for this plan'}
          required={Boolean(plan)} className={inputClass} />
      </label>
    </>
  )
}
