"use client"

import { getXenditOrderBySession } from "@lib/data/xendit"
import { Button } from "@medusajs/ui"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

type StoredXenditSession = {
  orderId?: string | null
  cartId?: string | null
  status?: string
}

const readStoredSession = (sessionId: string): StoredXenditSession | null => {
  if (typeof window === "undefined") {
    return null
  }

  try {
    const raw = window.localStorage.getItem(`xendit:session:${sessionId}`)
    return raw ? (JSON.parse(raw) as StoredXenditSession) : null
  } catch {
    return null
  }
}

const rememberOrderId = (sessionId: string, orderId: string) => {
  if (typeof window === "undefined") {
    return
  }

  try {
    const previous = readStoredSession(sessionId) ?? {}
    window.localStorage.setItem(
      `xendit:session:${sessionId}`,
      JSON.stringify({ ...previous, orderId, status: "success" })
    )
  } catch {
    // Ignore storage failures; the redirect still works without it.
  }
}

const XenditReturnClient = ({ countryCode }: { countryCode: string }) => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const sessionId = searchParams.get("session_id") ?? ""
  const status = searchParams.get("status") ?? ""
  const [resolved, setResolved] = useState(false)
  const [attempts, setAttempts] = useState(0)

  useEffect(() => {
    if (!sessionId || status === "failed") {
      setResolved(true)
      return
    }

    let cancelled = false
    let timer: number | null = null
    let count = 0

    const resolveOrder = async () => {
      const stored = readStoredSession(sessionId)

      if (stored?.orderId) {
        router.replace(`/${countryCode}/order/${stored.orderId}/confirmed`)
        return
      }

      const orderId = await getXenditOrderBySession(sessionId)

      if (cancelled) {
        return
      }

      if (orderId) {
        rememberOrderId(sessionId, orderId)
        router.replace(`/${countryCode}/order/${orderId}/confirmed`)
        return
      }

      count += 1
      setAttempts(count)

      if (count < 12) {
        timer = window.setTimeout(resolveOrder, 2500)
        return
      }

      setResolved(true)
    }

    void resolveOrder()

    return () => {
      cancelled = true
      if (timer !== null) {
        window.clearTimeout(timer)
      }
    }
  }, [countryCode, router, sessionId, status])

  if (!sessionId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-[#0F3B59]">
          Missing payment session
        </h1>
        <p className="mt-3 text-sm text-[#5B7080]">
          We could not identify your Xendit payment. Return to checkout and try
          again.
        </p>
        <Link href={`/${countryCode}/checkout`} className="mt-6 inline-block">
          <Button variant="secondary">Back to checkout</Button>
        </Link>
      </div>
    )
  }

  if (!resolved) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-[#0F3B59]">
          Memeriksa pembayaran Anda...
        </h1>
        <p className="mt-3 text-sm text-[#5B7080]">
          Jangan tutup halaman ini. Kami sedang mencocokkan pembayaran Xendit
          dengan pesanan Anda.
        </p>
        <p className="mt-2 text-xs text-[#8A9AA8]" role="status">
          Pemeriksaan {Math.max(attempts, 1)} dari 12
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-xl font-semibold text-[#0F3B59]">
        {status === "failed"
          ? "Pembayaran belum berhasil"
          : "Pembayaran sedang diverifikasi"}
      </h1>
      <p className="mt-3 text-sm text-[#5B7080]">
        Jangan melakukan pembayaran kedua. Jika pembayaran sudah berhasil,
        pesanan akan muncul di halaman pesanan setelah konfirmasi Xendit selesai.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href={`/${countryCode}/order`}>
          <Button variant="secondary">Lihat pesanan</Button>
        </Link>
        <Link href={`/${countryCode}/checkout`}>
          <Button variant="primary">Kembali ke checkout</Button>
        </Link>
      </div>
    </div>
  )
}

export default XenditReturnClient
