/**
 * Midtrans payment icon.
 * Uses the brand navy (#0F3B59) with a subtle gold accent (#DBA12C) to stay
 * consistent with the storefront palette.
 *
 * Design: a simplified QR code / card hybrid representing the Snap popup
 * (QRIS, GoPay, VA, etc.) that Midtrans opens for the customer.
 */
const MidtransIcon = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      height="20"
      width="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-label="Midtrans"
    >
      {/* Card / window frame */}
      <rect
        x="2"
        y="4"
        width="20"
        height="16"
        rx="2.5"
        stroke="#0F3B59"
        strokeWidth="1.75"
      />
      {/* Top accent bar */}
      <rect x="2" y="4" width="20" height="4" rx="2" fill="#0F3B59" />
      {/* Gold dot — represents the "pay" action */}
      <circle cx="12" cy="12" r="2.5" fill="#DBA12C" />
      {/* QR grid dots — represents QRIS */}
      <circle cx="6.5" cy="16.5" r="1" fill="#0F3B59" />
      <circle cx="9" cy="16.5" r="1" fill="#0F3B59" />
      <circle cx="6.5" cy="18.5" r="1" fill="#0F3B59" />
    </svg>
  )
}

export default MidtransIcon
