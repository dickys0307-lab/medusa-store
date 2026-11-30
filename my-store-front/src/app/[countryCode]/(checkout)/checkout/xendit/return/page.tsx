import { Suspense } from "react"

import XenditReturnClient from "./xendit-return-client"

type Props = {
  params: Promise<{ countryCode: string }>
}

const LoadingReturn = () => (
  <div className="mx-auto max-w-xl px-4 py-16 text-center text-sm text-[#5B7080]">
    Memeriksa pembayaran Xendit...
  </div>
)

export default async function XenditReturnPage({ params }: Props) {
  const { countryCode } = await params

  return (
    <Suspense fallback={<LoadingReturn />}>
      <XenditReturnClient countryCode={countryCode} />
    </Suspense>
  )
}
