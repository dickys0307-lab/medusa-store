const PaymentTest = ({ className }: { className?: string }) => {
  return (
    <span
      className={`inline-flex items-center rounded-full border border-[#DBA12C]/40 bg-[#FDF3DE] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8A6414] ${
        className ?? ""
      }`}
    >
      <span className="mr-1 font-semibold">Attention:</span> For testing
      purposes only.
    </span>
  )
}

export default PaymentTest
