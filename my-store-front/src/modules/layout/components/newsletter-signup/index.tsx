"use client"

import { useState } from "react"
import { toast } from "@medusajs/ui"

import { BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"

const NewsletterSignup = () => {
  const [email, setEmail] = useState("")
  const t = useTranslations()

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!email.trim()) {
      return
    }

    toast.success(t.newsletter.thanks)
    setEmail("")
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full items-center gap-x-2">
      <label htmlFor="footer-newsletter-email" className="sr-only">
        {t.newsletter.emailAria}
      </label>
      <input
        id="footer-newsletter-email"
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder={t.newsletter.placeholder}
        className="h-11 w-full rounded-circle border bg-white px-4 text-small-regular outline-none transition-colors focus:border-[#0F3B59]"
        style={{ borderColor: BRAND_WARM_GRAY }}
      />
      <button
        type="submit"
        aria-label={t.newsletter.subscribe}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-circle text-white transition-opacity hover:opacity-90"
        style={{ backgroundColor: BRAND_NAVY }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden
        >
          <path
            d="M5 12h14M13 6l6 6-6 6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </form>
  )
}

export default NewsletterSignup
