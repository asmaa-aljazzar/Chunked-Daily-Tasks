import SproutMascot from '../user/SproutMascot'

export default function AdminPageHeader({ title, children }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h1 className="m-0! text-3xl! text-inherit! sm:text-5xl!">{title}</h1>
        <SproutMascot />
      </div>
      {children}
    </header>
  )
}
