import Select from '../../ui/Select'
import AdminPagination from '../AdminPagination'
import ThemeCard from './ThemeCard'
import { fieldClass, secondaryButtonClass } from './themeAdminStyles'

export default function AdminThemeGallery({ gallery, onPreview }) {
  const {
    themesPage, plans, plansError, setPage, filters, isLoadingThemes, galleryError, themes,
    pageThemeIds, allPageSelected, selectionMode, selectedThemeIds, setSelectedThemeIds,
    bulkError, isBulkBusy, toggleSelection, handleFilterThemes, requestThemeAction, confirmDelete,
  } = gallery
  return (
      <section
        aria-labelledby="saved-themes-heading"
        className="admin-fill-panel admin-themes-panel rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-4 sm:p-5"
      >
        <h2 id="saved-themes-heading" className="m-0! mb-4! text-xl! text-inherit!">
          Saved themes
        </h2>

        <form
          onSubmit={handleFilterThemes}
          className="mb-5 grid max-w-3xl items-end gap-3 text-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_9rem_9rem_auto]"
        >
          <label>
            Search by name
            <input
              name="search"
              placeholder="Cozy night"
              maxLength={100}
              className={fieldClass}
            />
          </label>

          <label>
            Theme access
            <Select name="tier" className={fieldClass}>
              <option value="">All themes</option>
              <option value="all">All users</option>
              <option value="premium">Premium (any paid plan)</option>
              <option value="individual">Individual purchase</option>
              {plans.map((plan) => (
                <option key={plan.id} value={`plan:${plan.id}`}>
                  {plan.name}{plan.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </Select>
          </label>

          <label>
            Availability
            <Select name="status" className={fieldClass}>
              <option value="">All statuses</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </Select>
          </label>

          <button type="submit" className={secondaryButtonClass}>
            Apply filters
          </button>
        </form>

        {plansError && <p role="alert" className="mb-3 text-sm text-[var(--admin-danger,#a34f43)]">{plansError}</p>}
        {galleryError && <p role="alert">{galleryError}</p>}
        {bulkError && <p role="alert" className="mb-3 text-sm text-[var(--admin-danger,#a34f43)]">{bulkError}</p>}
        {!isLoadingThemes && !galleryError && themes.length === 0 && (
          <p>{filters.search || filters.tier || filters.status ? 'No matching themes.' : 'No themes yet.'}</p>
        )}

        {selectionMode && <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--admin-line)] p-3">
          <label className="mr-auto inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={allPageSelected} onChange={(event) => {
              setSelectedThemeIds((current) => event.target.checked
                ? [...new Set([...current, ...pageThemeIds])]
                : current.filter((id) => !pageThemeIds.includes(id)))
            }} aria-label="Select all themes on this page" />
            Select page
          </label>
          <span className="text-xs text-[var(--admin-muted)]">{selectedThemeIds.length} selected</span>
          <button type="button" disabled={!selectedThemeIds.length || isBulkBusy} onClick={() => requestThemeAction('enable', selectedThemeIds)}
            className={secondaryButtonClass}>Enable selected</button>
          <button type="button" disabled={!selectedThemeIds.length || isBulkBusy} onClick={() => requestThemeAction('disable', selectedThemeIds)}
            className={secondaryButtonClass}>Disable selected</button>
        </div>}

        <div className="admin-record-scroll admin-theme-gallery" role="region" aria-labelledby="saved-themes-heading" tabIndex={0}>
          <ul
            aria-busy={isLoadingThemes}
            className="mt-3 grid grid-cols-1 gap-3 ps-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {isLoadingThemes && !themesPage
              ? [1, 2, 3, 4].map((slot) => (
                <li
                  key={`placeholder-${slot}`}
                  aria-hidden="true"
                  className="flex h-32 min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--admin-line)] bg-[var(--admin-canvas)] px-4 py-3"
                >
                  <span className="block h-4 max-w-full rounded-full bg-current/10" style={{ width: '6rem' }} />
                  <span className="size-7 shrink-0 rounded-lg bg-current/10" />
                </li>
              ))
              : themes.map((theme) => (
                <ThemeCard
                  key={theme.id}
                  theme={theme}
                  selectionMode={selectionMode}
                  selected={selectedThemeIds.includes(theme.id)}
                  onSelect={toggleSelection}
                  busy={isBulkBusy}
                  onDelete={confirmDelete}
                  onEnable={(item) => requestThemeAction(item.is_active ? 'disable' : 'enable', [item])}
                  onPreview={(mode) => onPreview(theme, mode)}
                />
              ))}
          </ul>
        </div>

        {themesPage?.last_page > 1 && (
          <AdminPagination
            label="Themes pagination"
            page={themesPage.current_page}
            lastPage={themesPage.last_page}
            onPageChange={setPage}
            disabled={isLoadingThemes}
          />
        )}
      </section >
  )
}
