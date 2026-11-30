const ErrorMessage = ({
  error,
  "data-testid": dataTestid,
}: {
  error?: string | null
  "data-testid"?: string
}) => {
  if (!error) {
    return null
  }

  return (
    <div
      className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#DBA12C]/40 bg-[#FDF3DE] px-3.5 py-2.5 text-sm text-[#8A6414]"
      data-testid={dataTestid}
    >
      <span
        aria-hidden
        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#DBA12C]"
      />
      <span>{error}</span>
    </div>
  )
}

export default ErrorMessage
