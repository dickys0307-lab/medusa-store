const Radio = ({ checked, 'data-testid': dataTestId }: { checked: boolean, 'data-testid'?: string }) => {
  return (
    <>
      <button
        type="button"
        role="radio"
        aria-checked="true"
        data-state={checked ? "checked" : "unchecked"}
        className="group relative flex h-5 w-5 items-center justify-center outline-none"
        data-testid={dataTestId || 'radio-button'}
      >
        <div className="flex h-[14px] w-[14px] items-center justify-center rounded-full border border-[#C7D2DA] bg-white transition-all group-hover:border-[#0F3B59] group-data-[state=checked]:border-[#0F3B59] group-data-[state=checked]:bg-[#0F3B59] group-focus:ring-2 group-focus:ring-[#0F3B59]/30 group-disabled:!bg-[#E2E8F0]">
          {checked && (
            <span
              data-state={checked ? "checked" : "unchecked"}
              className="group flex items-center justify-center"
            >
              <div className="h-1.5 w-1.5 rounded-full bg-white group-disabled:bg-[#A9B8C3]"></div>
            </span>
          )}
        </div>
      </button>
    </>
  )
}

export default Radio
