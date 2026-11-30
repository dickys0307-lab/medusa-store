import React from "react"

import { IconProps } from "types/icon"

const Cart: React.FC<IconProps> = ({
  size = "20",
  color = "currentColor",
  ...attributes
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...attributes}
    >
      <path
        d="M1.667 2.5h2.05l1.98 9.24a1.25 1.25 0 0 0 1.22.99h7.17a1.25 1.25 0 0 0 1.22-.98l1.03-4.96H4.717"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="7.917" cy="16.667" r="1.25" fill={color} />
      <circle cx="14.583" cy="16.667" r="1.25" fill={color} />
    </svg>
  )
}

export default Cart
