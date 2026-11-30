/**
 * Xendit payment icon.
 * Uses the storefront navy/gold palette with a simple invoice/check motif so it
 * reads clearly next to the Midtrans icon in the payment selector.
 */
const XenditIcon = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      height="20"
      width="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-label="Xendit"
    >
      <rect
        x="4"
        y="3"
        width="16"
        height="18"
        rx="2.5"
        stroke="#0F3B59"
        strokeWidth="1.75"
      />
      <rect x="4" y="3" width="16" height="4" rx="2" fill="#0F3B59" />
      <path
        d="M8 12.5l2.2 2.2L16 9.5"
        stroke="#DBA12C"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 18h8"
        stroke="#0F3B59"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default XenditIcon
