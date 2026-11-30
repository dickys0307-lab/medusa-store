import { Metadata } from "next"

import { BRAND_GOLD, BRAND_NAVY, BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes, guides, and stories from the workshop.",
}

// Static editorial previews — wire to a CMS when one is available.
const POSTS = [
  {
    id: "materials",
    category: "Materials",
    date: "March 2026",
    title: "Why we choose natural fibres over synthetics",
    excerpt:
      "A short guide to the materials we lean on, how they age, and why they feel better over time.",
  },
  {
    id: "care",
    category: "Care",
    date: "February 2026",
    title: "Making everyday essentials last longer",
    excerpt:
      "Small habits that keep the things you use most in good shape for years to come.",
  },
  {
    id: "behind",
    category: "Behind the scenes",
    date: "January 2026",
    title: "Inside a smaller, slower product catalogue",
    excerpt:
      "How we decide what makes the cut — and what we quietly leave out.",
  },
]

export default function BlogPage() {
  return (
    <div className="content-container pb-14 pt-6 small:pb-20 small:pt-10">
      <header className="mb-10 flex flex-col items-center gap-y-3 text-center">
        <span
          className="inline-flex items-center gap-3 text-xsmall-regular uppercase tracking-[0.3em]"
          style={{ color: BRAND_NAVY }}
        >
          <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
          The journal
        </span>
        <h1 className="text-3xl-regular small:text-4xl font-semibold text-black">
          Blog
        </h1>
        <p className="max-w-lg text-base" style={{ color: BRAND_SLATE }}>
          Notes on materials, care, and the thinking behind what we make.
        </p>
      </header>

      <ul className="grid grid-cols-1 xsmall:grid-cols-2 medium:grid-cols-3 gap-5">
        {POSTS.map((post) => (
          <li key={post.id}>
            <article
              className="flex h-full flex-col gap-y-4 rounded-large border bg-white p-6"
              style={{ borderColor: BRAND_WARM_GRAY }}
            >
              <span
                className="h-1 w-12 rounded-circle"
                style={{ backgroundColor: BRAND_GOLD }}
              />
              <span
                className="text-xsmall-regular uppercase tracking-[0.2em]"
                style={{ color: BRAND_NAVY }}
              >
                {post.category}
              </span>
              <h2 className="text-base-semi leading-snug text-black">
                {post.title}
              </h2>
              <p className="text-small-regular" style={{ color: BRAND_SLATE }}>
                {post.excerpt}
              </p>
              <span
                className="mt-auto pt-2 text-xsmall-regular uppercase tracking-[0.2em]"
                style={{ color: BRAND_SLATE }}
              >
                {post.date}
              </span>
            </article>
          </li>
        ))}
      </ul>
    </div>
  )
}
