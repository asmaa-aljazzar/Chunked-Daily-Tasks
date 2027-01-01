import CountUp from '../../components/ui/CountUp'
import { useEffect, useState } from 'react'
import api from '../../api'
import AdminPageHeader from '../../components/admin/AdminPageHeader'
import RegistrationChart from '../../components/admin/overview/RegistrationChart'

const cards = [
  { title: 'Total users', key: 'total_users' },
  { title: 'New registrations', key: 'new_registrations' },
  { title: 'Active users', key: 'active_users' },
  { title: 'Paid subscribers', key: 'paid_subscribers' },
  { title: 'Open study rooms', key: 'open_rooms' },
  { title: 'Awaiting verification', key: 'unverified_users' },
]


export default function Overview() {
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    api.get('/api/admin/overview', { signal: request.signal })
      .then(({ data }) => { setOverview(data); setError('') })
      .catch(() => { if (!request.signal.aborted) setError('Could not load the overview.') })
    return () => request.abort()
  }, [attempt]);

  const registrations = overview?.registrations_by_day ?? []

  return (
    <div className="pb-6">
      <AdminPageHeader title="Overview" />
      {error && <p role="alert" className="mb-4 text-sm">{error}<button type="button" className="ms-3 underline" onClick={() => setAttempt(value => value + 1)}>Retry</button></p>}

      <section aria-label="Overview cards" className="grid gap-3 lg:grid-cols-3 lg:gap-5">
        {cards.map(({ title, key }) => (
          <article key={key} className="min-h-28 rounded-xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-3 sm:min-h-36 sm:p-5">
            <span aria-hidden="true" className="mb-4 block h-1 w-7 rounded-full bg-[var(--admin-gold)]" />
            <h2 className="m-0! text-sm! font-semibold! text-[var(--admin-muted)]!">{title}</h2>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              <span aria-hidden="true">
                {overview ? <CountUp value={overview[key] ?? 0} /> : <span className="block h-8 w-20 animate-pulse rounded-lg bg-[var(--admin-line)] motion-reduce:animate-none" />}
              </span>
              <span className="sr-only">
                {overview ? overview[key] : 'Loading'}
              </span>
            </p>
          </article>
        ))}
      </section>

      <RegistrationChart registrations={registrations} />

      <section aria-labelledby="recent-users-title" className="mt-6 overflow-hidden rounded-xl border border-[var(--admin-line)] bg-[var(--admin-surface)]">
        <h2 id="recent-users-title" className="m-0! px-3 py-4 text-xl! text-inherit! sm:px-5">
          Recent users
        </h2>
        <div className="admin-record-scroll admin-record-table" role="region" aria-labelledby="recent-users-title" tabIndex={0}>
          <table role="table" aria-labelledby="recent-users-title" className="w-full text-left text-xs sm:text-sm">
            <thead role="rowgroup" className="sticky top-0 z-10 border-y border-[var(--admin-line)] bg-[var(--admin-canvas)] text-[var(--admin-muted)]">
              <tr role="row">
                <th role="columnheader" scope="col" className="px-3 py-3 sm:px-5">Name</th>
                <th role="columnheader" scope="col" className="px-3 py-3 sm:px-5">Email</th>
                <th role="columnheader" scope="col" className="px-3 py-3 sm:px-5">Role</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {overview?.recent_users.map((user) => (
                <tr role="row" key={user.id} className="border-b border-[var(--admin-line)]">
                  <td role="cell" data-label="Name" className="px-3 py-3 sm:px-5">{user.name}</td>
                  <td role="cell" data-label="Email" className="px-3 py-3 sm:px-5">{user.email}</td>
                  <td role="cell" data-label="Role" className="px-3 py-3 sm:px-5">{user.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
