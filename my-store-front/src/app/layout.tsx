import { getBaseURL } from "@lib/util/env"
import { Metadata } from "next"
import NavigationProgress from "@modules/layout/components/navigation-progress"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light">
      <body className="bg-white text-black">
        <NavigationProgress />
        <main className="relative bg-white">{props.children}</main>
      </body>
    </html>
  )
}
