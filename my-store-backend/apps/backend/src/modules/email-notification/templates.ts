/**
 * HTML e-mail templates for the automatic Norda notifications.
 *
 * They intentionally use table-based layout + inline styles so they render
 * consistently in Gmail/Outlook/Apple Mail. The palette follows the Norda
 * brand tokens: Deep Navy #0B3B59, Warm Gold #D4A024 on a clean white canvas.
 */

export const NOTIFICATION_TYPES = [
  "order_placed",
  "payment_captured",
  "order_shipped",
  "order_canceled",
  "order_completed",
  "return_processed",
  "refund_processed",
  "dispute_update",
  "sample",
] as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

const BRAND = {
  navy: "#0B3B59",
  gold: "#D4A024",
  ink: "#171717",
  subtle: "#6B7280",
  hairline: "#ECECEB",
  canvas: "#F4F4F2",
  success: "#0F7B4F",
  warning: "#B7791F",
} as const

const FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif"

export type RenderedEmail = {
  subject: string
  html: string
  text: string
}

export type OrderLineItem = {
  title: string
  variant_title?: string | null
  quantity: number
  unit_price: number
  total: number
}

export const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

export const formatRupiah = (value: number): string =>
  `Rp ${Math.round(Number.isFinite(value) ? value : 0).toLocaleString("id-ID")}`

export const formatAmount = (value: number, currencyCode?: string | null): string => {
  const code = (currencyCode ?? "idr").toLowerCase()
  if (code === "idr") {
    return formatRupiah(value)
  }
  return `${code.toUpperCase()} ${Math.round(Number.isFinite(value) ? value : 0).toLocaleString("en-US")}`
}

export const formatDate = (value?: string | null): string => {
  if (!value) {
    return ""
  }

  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
}

const greeting = (name?: string | null): string => {
  const trimmed = (name ?? "").trim()
  return trimmed ? `Halo ${escapeHtml(trimmed)},` : "Halo,"
}

const renderButton = (label: string, url: string): string => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 6px;">
    <tr>
      <td align="center" style="border-radius:10px;background-color:${BRAND.gold};">
        <a href="${escapeHtml(url)}" target="_blank" style="display:inline-block;padding:13px 30px;font-family:${FONT};font-size:15px;font-weight:700;line-height:1;color:${BRAND.navy};text-decoration:none;border-radius:10px;">${escapeHtml(
          label
        )}</a>
      </td>
    </tr>
  </table>`

const renderSummaryRows = (
  rows: Array<{ label: string; value: string; strong?: boolean }>
): string => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;border-top:1px solid ${BRAND.hairline};">
    ${rows
      .map(
        (row) => `
    <tr>
      <td style="padding:8px 0;font-family:${FONT};font-size:14px;color:${BRAND.subtle};">${escapeHtml(
          row.label
        )}</td>
      <td align="right" style="padding:8px 0;font-family:${FONT};font-size:14px;color:${
        row.strong ? BRAND.ink : BRAND.subtle
      };font-weight:${row.strong ? 700 : 400};">${row.value}</td>
    </tr>`
      )
      .join("")}
  </table>`

const renderItemRows = (items: OrderLineItem[], currencyCode?: string | null): string => {
  if (!items.length) {
    return `<p style="font-family:${FONT};font-size:14px;color:${BRAND.subtle};">Tidak ada item.</p>`
  }

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;border-collapse:collapse;">
    <thead>
      <tr>
        <th align="left" style="padding:10px 0;border-bottom:1px solid ${BRAND.hairline};font-family:${FONT};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.subtle};">Produk</th>
        <th align="center" style="padding:10px 0;border-bottom:1px solid ${BRAND.hairline};font-family:${FONT};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.subtle};">Qty</th>
        <th align="right" style="padding:10px 0;border-bottom:1px solid ${BRAND.hairline};font-family:${FONT};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.subtle};">Harga</th>
      </tr>
    </thead>
    <tbody>
      ${items
        .map(
          (item) => `
      <tr>
        <td style="padding:12px 8px 12px 0;border-bottom:1px solid ${BRAND.hairline};font-family:${FONT};font-size:14px;color:${BRAND.ink};">
          ${escapeHtml(item.title)}
          ${
            item.variant_title
              ? `<br /><span style="font-size:12px;color:${BRAND.subtle};">${escapeHtml(
                  item.variant_title
                )}</span>`
              : ""
          }
        </td>
        <td align="center" style="padding:12px 0;border-bottom:1px solid ${BRAND.hairline};font-family:${FONT};font-size:14px;color:${BRAND.subtle};">${item.quantity}</td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid ${BRAND.hairline};font-family:${FONT};font-size:14px;color:${BRAND.ink};">${escapeHtml(
          formatAmount(item.total || item.unit_price * item.quantity, currencyCode)
        )}</td>
      </tr>`
        )
        .join("")}
    </tbody>
  </table>`
}

const renderStatusPill = (label: string, color: string): string => `
  <span style="display:inline-block;padding:6px 14px;border-radius:999px;background-color:${color}1A;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:0.4px;color:${color};text-transform:uppercase;">${escapeHtml(
    label
  )}</span>`

const renderLayout = (options: {
  preheader: string
  heading: string
  intro: string
  contentHtml: string
}): string => `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(options.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:${BRAND.canvas};">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:${BRAND.canvas};">${escapeHtml(
  options.preheader
)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${BRAND.canvas};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:${BRAND.navy};padding:24px 34px;">
              <span style="font-family:${FONT};font-size:20px;font-weight:700;letter-spacing:4px;color:#ffffff;">NORDA</span>
              <span style="font-family:${FONT};font-size:10px;font-weight:700;letter-spacing:2px;color:${BRAND.gold};text-transform:uppercase;">&nbsp;&nbsp;Curated Living</span>
            </td>
          </tr>
          <tr>
            <td style="padding:34px;">
              <h1 style="margin:0 0 14px;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:700;color:${BRAND.navy};">${escapeHtml(
  options.heading
)}</h1>
              ${options.intro}
              ${options.contentHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 34px 28px;border-top:1px solid ${BRAND.hairline};">
              <p style="margin:0 0 6px;font-family:${FONT};font-size:12px;line-height:1.6;color:${BRAND.subtle};">Anda menerima email ini karena aktivitas akun Anda di Norda.</p>
              <p style="margin:0;font-family:${FONT};font-size:12px;line-height:1.6;color:${BRAND.subtle};">&copy; ${new Date().getFullYear()} Norda. Semua hak dilindungi.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

const paragraph = (text: string, options?: { muted?: boolean }): string =>
  `<p style="margin:0 0 10px;font-family:${FONT};font-size:15px;line-height:1.65;color:${
    options?.muted ? BRAND.subtle : BRAND.ink
  };">${text}</p>`

/* -------------------------------------------------------------------------- */
/* 1. Order placed / awaiting payment                                          */
/* -------------------------------------------------------------------------- */

export type OrderPlacedEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  items: OrderLineItem[]
  subtotal: number
  shipping_total: number
  tax_total: number
  total: number
  currency_code?: string | null
  payment_method?: string | null
  orders_url: string
}

export const renderOrderPlacedEmail = (input: OrderPlacedEmailInput): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"
  const method = (input.payment_method ?? "").trim() || "Belum dipilih"

  const subject = `Pesanan ${orderNumber} diterima — menunggu pembayaran`

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill("Menunggu Pembayaran", BRAND.warning)}</p>
    ${renderItemRows(input.items, currency)}
    ${renderSummaryRows([
      { label: "Subtotal", value: escapeHtml(formatAmount(input.subtotal, currency)) },
      { label: "Pengiriman", value: escapeHtml(formatAmount(input.shipping_total, currency)) },
      ...(input.tax_total
        ? [{ label: "Pajak", value: escapeHtml(formatAmount(input.tax_total, currency)) }]
        : []),
      { label: "Total Tagihan", value: escapeHtml(formatAmount(input.total, currency)), strong: true },
    ])}
    <p style="margin:18px 0 0;font-family:${FONT};font-size:14px;line-height:1.65;color:${BRAND.ink};">
      Metode pembayaran: <strong>${escapeHtml(method)}</strong>
    </p>
    <p style="margin:6px 0 0;font-family:${FONT};font-size:14px;line-height:1.65;color:${BRAND.subtle};">
      Selesaikan pembayaran agar pesanan Anda segera kami proses.
    </p>
    ${renderButton("Lihat Pesanan Saya", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pesanan ${orderNumber} telah kami terima dan sedang menunggu pembayaran.`,
    "",
    ...input.items.map(
      (item) =>
        `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity} = ${formatAmount(
          item.total || item.unit_price * item.quantity,
          currency
        )}`
    ),
    "",
    `Total tagihan: ${formatAmount(input.total, currency)}`,
    `Metode pembayaran: ${method}`,
    "",
    `Lihat pesanan: ${input.orders_url}`,
  ].join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: `Pesanan ${orderNumber} menunggu pembayaran.`,
      heading: `Terima kasih, pesanan Anda sudah kami terima!`,
      intro: paragraph(greeting(input.customer_name)) + paragraph(
        `Pesanan <strong>${escapeHtml(orderNumber)}</strong> telah dibuat dan saat ini menunggu pembayaran.`
      ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 2. Payment captured / paid                                                  */
/* -------------------------------------------------------------------------- */

export type PaymentCapturedEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  items: OrderLineItem[]
  total_paid: number
  currency_code?: string | null
  payment_method?: string | null
  orders_url: string
}

export const renderPaymentCapturedEmail = (
  input: PaymentCapturedEmailInput
): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"
  const method = (input.payment_method ?? "").trim() || "Pembayaran online"

  const subject = `Pembayaran ${orderNumber} berhasil — pesanan sedang diproses`

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill("Lunas", BRAND.success)}</p>
    ${renderItemRows(input.items, currency)}
    ${renderSummaryRows([
      { label: "Metode Pembayaran", value: escapeHtml(method) },
      { label: "Total Dibayar", value: escapeHtml(formatAmount(input.total_paid, currency)), strong: true },
    ])}
    <p style="margin:18px 0 0;font-family:${FONT};font-size:14px;line-height:1.65;color:${BRAND.ink};">
      Pembayaran Anda telah kami terima. Pesanan sedang kami siapkan dan akan segera dikirim.
    </p>
    ${renderButton("Lihat Pesanan Saya", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pembayaran untuk pesanan ${orderNumber} BERHASIL. Pesanan Anda sedang diproses.`,
    "",
    ...input.items.map(
      (item) =>
        `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity}`
    ),
    "",
    `Total dibayar: ${formatAmount(input.total_paid, currency)}`,
    `Metode pembayaran: ${method}`,
    "",
    `Lihat pesanan: ${input.orders_url}`,
  ].join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: `Pembayaran ${orderNumber} berhasil dan pesanan sedang diproses.`,
      heading: `Pembayaran berhasil`,
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph(
          `Terima kasih! Pembayaran untuk pesanan <strong>${escapeHtml(orderNumber)}</strong> telah kami terima.`
        ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Order shipped / handed to the courier                                     */
/* -------------------------------------------------------------------------- */

export type OrderShippedEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  items: OrderLineItem[]
  courier_name?: string | null
  service?: string | null
  tracking_number?: string | null
  tracking_url?: string | null
  shipped_at?: string | null
  currency_code?: string | null
  orders_url: string
}

export const renderOrderShippedEmail = (
  input: OrderShippedEmailInput
): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"
  const courier = (input.courier_name ?? "").trim()
  const service = (input.service ?? "").trim()
  const courierLabel = [courier, service].filter(Boolean).join(" - ")
  const trackingNumber = (input.tracking_number ?? "").trim()
  const trackingUrl = (input.tracking_url ?? "").trim()
  const shippedDate = formatDate(input.shipped_at)

  const subject = trackingNumber
    ? `Pesanan ${orderNumber} sudah dikirim — resi ${trackingNumber}`
    : `Pesanan ${orderNumber} sudah dikirim`

  const trackingRows: Array<{ label: string; value: string; strong?: boolean }> = []
  if (courierLabel) {
    trackingRows.push({ label: "Kurir / Layanan", value: escapeHtml(courierLabel), strong: true })
  }
  if (trackingNumber) {
    trackingRows.push({ label: "Nomor Resi", value: escapeHtml(trackingNumber), strong: true })
  }
  if (shippedDate) {
    trackingRows.push({ label: "Tanggal Kirim", value: escapeHtml(shippedDate) })
  }

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill("Dikirim", BRAND.navy)}</p>
    ${
      trackingNumber
        ? paragraph(
            "Kabar baik! Pesanan Anda sedang dalam perjalanan. Gunakan nomor resi di bawah untuk melacak posisi paket."
          )
        : paragraph(
            "Kabar baik! Pesanan Anda sedang dalam perjalanan. Nomor resi akan kami infokan menyusul begitu tersedia."
          )
    }
    ${trackingRows.length ? renderSummaryRows(trackingRows) : ""}
    ${input.items.length ? renderItemRows(input.items, currency) : ""}
    ${trackingUrl ? renderButton("Lacak Paket", trackingUrl) : ""}
    ${renderButton("Lihat Pesanan Saya", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pesanan ${orderNumber} sudah dikirim.`,
    courierLabel ? `Kurir / Layanan: ${courierLabel}` : "",
    trackingNumber ? `Nomor Resi: ${trackingNumber}` : "Nomor resi akan diinfokan menyusul.",
    shippedDate ? `Tanggal Kirim: ${shippedDate}` : "",
    "",
    ...input.items.map(
      (item) =>
        `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity}`
    ),
    "",
    trackingUrl ? `Lacak paket: ${trackingUrl}` : "",
    `Lihat pesanan: ${input.orders_url}`,
  ]
    .filter(Boolean)
    .join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: trackingNumber
        ? `Pesanan ${orderNumber} dikirim${courierLabel ? ` via ${courierLabel}` : ""} — resi ${trackingNumber}.`
        : `Pesanan ${orderNumber} sudah dikirim.`,
      heading: "Pesanan Anda sedang dalam perjalanan",
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph(
          `Pesanan <strong>${escapeHtml(orderNumber)}</strong> telah kami serahkan ke kurir.`
        ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 3b. Order canceled                                                           */
/* -------------------------------------------------------------------------- */

export type OrderCanceledEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  items: OrderLineItem[]
  total?: number | null
  reason?: string | null
  currency_code?: string | null
  orders_url: string
}

export const renderOrderCanceledEmail = (
  input: OrderCanceledEmailInput
): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"
  const reason = (input.reason ?? "").trim()

  const subject = `Pesanan ${orderNumber} telah dibatalkan`

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill("Dibatalkan", BRAND.subtle)}</p>
    ${paragraph(
      "Pesanan Anda telah kami batalkan. Bila pembayaran sudah dilakukan, dana akan dikembalikan ke metode pembayaran asal sesuai kebijakan penyedia pembayaran."
    )}
    ${reason ? paragraph(`<strong>Alasan pembatalan:</strong> ${escapeHtml(reason)}`) : ""}
    ${input.items.length ? renderItemRows(input.items, currency) : ""}
    ${
      typeof input.total === "number"
        ? renderSummaryRows([
            {
              label: "Total Pesanan",
              value: escapeHtml(formatAmount(input.total, currency)),
              strong: true,
            },
          ])
        : ""
    }
    ${renderButton("Lihat Pesanan Saya", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pesanan ${orderNumber} telah dibatalkan.`,
    reason ? `Alasan pembatalan: ${reason}` : "",
    "",
    ...input.items.map(
      (item) =>
        `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity}`
    ),
    typeof input.total === "number" ? `Total: ${formatAmount(input.total, currency)}` : "",
    "",
    `Lihat pesanan: ${input.orders_url}`,
  ]
    .filter(Boolean)
    .join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: `Pesanan ${orderNumber} telah dibatalkan.`,
      heading: "Pesanan Anda dibatalkan",
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph(
          `Pesanan <strong>${escapeHtml(orderNumber)}</strong> telah dibatalkan.`
        ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 3c. Order completed                                                          */
/* -------------------------------------------------------------------------- */

export type OrderCompletedEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  items: OrderLineItem[]
  total?: number | null
  currency_code?: string | null
  review_url?: string | null
  orders_url: string
}

export const renderOrderCompletedEmail = (
  input: OrderCompletedEmailInput
): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"

  const subject = `Pesanan ${orderNumber} telah selesai — terima kasih!`

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill("Selesai", BRAND.success)}</p>
    ${paragraph(
      "Pesanan Anda telah selesai. Terima kasih telah berbelanja di Norda — kami harap Anda puas dengan produknya."
    )}
    ${input.items.length ? renderItemRows(input.items, currency) : ""}
    ${
      typeof input.total === "number"
        ? renderSummaryRows([
            {
              label: "Total Pesanan",
              value: escapeHtml(formatAmount(input.total, currency)),
              strong: true,
            },
          ])
        : ""
    }
    ${paragraph(
      "Bagikan pengalaman Anda dengan menulis ulasan untuk produk yang Anda beli."
    )}
    ${input.review_url ? renderButton("Tulis Ulasan", input.review_url) : ""}
    ${renderButton("Lihat Pesanan Saya", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pesanan ${orderNumber} telah selesai. Terima kasih telah berbelanja di Norda!`,
    "",
    ...input.items.map(
      (item) =>
        `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity}`
    ),
    typeof input.total === "number" ? `Total: ${formatAmount(input.total, currency)}` : "",
    "",
    input.review_url ? `Tulis ulasan: ${input.review_url}` : "",
    `Lihat pesanan: ${input.orders_url}`,
  ]
    .filter(Boolean)
    .join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: `Pesanan ${orderNumber} telah selesai.`,
      heading: "Pesanan Anda telah selesai",
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph(
          `Pesanan <strong>${escapeHtml(orderNumber)}</strong> telah selesai kami proses.`
        ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 4. Return processed (requested / received / canceled)                        */
/* -------------------------------------------------------------------------- */

type ReturnStatusPresentation = {
  label: string
  color: string
  nextStep: string
}

/** Maps a Medusa `ReturnStatus` (with a stage fallback) to customer-friendly copy. */
const presentReturnStatus = (
  status: string | null | undefined,
  stage: "requested" | "received" | undefined
): ReturnStatusPresentation => {
  const normalized = (status ?? stage ?? "").toLowerCase()

  switch (normalized) {
    case "received":
    case "partially_received":
      return {
        label: "Barang Retur Diterima",
        color: BRAND.success,
        nextStep:
          "Barang retur Anda telah kami terima. Proses pengembalian dana akan segera kami selesaikan.",
      }
    case "canceled":
      return {
        label: "Retur Dibatalkan",
        color: BRAND.subtle,
        nextStep:
          "Pengajuan retur dibatalkan. Jika ini tidak sesuai harapan Anda, silakan hubungi tim dukungan kami.",
      }
    case "open":
      return {
        label: "Retur Dibuka",
        color: BRAND.warning,
        nextStep:
          "Pengajuan retur Anda sedang ditinjau oleh tim kami. Kami akan mengabari Anda pada tahap berikutnya.",
      }
    case "requested":
    default:
      return {
        label: "Retur Diajukan",
        color: BRAND.warning,
        nextStep:
          "Pengajuan retur Anda telah kami terima dan sedang ditinjau. Kami akan mengabari Anda pada tahap berikutnya.",
      }
  }
}

export type ReturnProcessedEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  status?: string | null
  stage?: "requested" | "received"
  items: OrderLineItem[]
  refund_amount?: number | null
  currency_code?: string | null
  orders_url: string
}

export const renderReturnProcessedEmail = (
  input: ReturnProcessedEmailInput
): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"
  const presentation = presentReturnStatus(input.status, input.stage)
  const refund = typeof input.refund_amount === "number" ? input.refund_amount : undefined
  const hasRefund = refund !== undefined && refund > 0

  const subject = `Pembaruan retur pesanan ${orderNumber} — ${presentation.label}`

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill(presentation.label, presentation.color)}</p>
    ${paragraph(presentation.nextStep)}
    ${
      hasRefund
        ? renderSummaryRows([
            {
              label: "Total Dana Kembali",
              value: escapeHtml(formatAmount(refund as number, currency)),
              strong: true,
            },
          ])
        : ""
    }
    ${input.items.length ? renderItemRows(input.items, currency) : ""}
    ${renderButton("Lihat Pesanan Saya", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pembaruan retur untuk pesanan ${orderNumber}: ${presentation.label}.`,
    presentation.nextStep,
    hasRefund ? `Total dana kembali: ${formatAmount(refund as number, currency)}` : "",
    "",
    ...input.items.map(
      (item) =>
        `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity}`
    ),
    "",
    `Lihat pesanan: ${input.orders_url}`,
  ]
    .filter(Boolean)
    .join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: `Retur pesanan ${orderNumber}: ${presentation.label}.`,
      heading: "Pembaruan pengajuan retur",
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph(
          `Berikut pembaruan untuk pengajuan retur pesanan <strong>${escapeHtml(orderNumber)}</strong>.`
        ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 5. Refund processed (money returned to the customer)                         */
/* -------------------------------------------------------------------------- */

export type RefundProcessedEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  refund_amount: number
  currency_code?: string | null
  payment_method?: string | null
  note?: string | null
  orders_url: string
}

export const renderRefundProcessedEmail = (
  input: RefundProcessedEmailInput
): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"
  const method = (input.payment_method ?? "").trim()
  const note = (input.note ?? "").trim()

  const subject = `Dana ${formatAmount(input.refund_amount, currency)} untuk pesanan ${orderNumber} telah dikembalikan`

  const rows: Array<{ label: string; value: string; strong?: boolean }> = [
    {
      label: "Jumlah Dana Kembali",
      value: escapeHtml(formatAmount(input.refund_amount, currency)),
      strong: true,
    },
    ...(method ? [{ label: "Metode Pengembalian", value: escapeHtml(method) }] : []),
  ]

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill("Dana Dikembalikan", BRAND.success)}</p>
    ${paragraph(
      "Pengembalian dana untuk pesanan Anda telah kami proses. Dana akan masuk kembali ke metode pembayaran asal sesuai kebijakan penyedia pembayaran."
    )}
    ${renderSummaryRows(rows)}
    ${note ? paragraph(escapeHtml(note)) : ""}
    ${renderButton("Lihat Pesanan Saya", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pengembalian dana untuk pesanan ${orderNumber} telah diproses.`,
    `Jumlah: ${formatAmount(input.refund_amount, currency)}`,
    method ? `Metode: ${method}` : "",
    note ? `Catatan: ${note}` : "",
    "",
    "Dana dapat membutuhkan waktu 1-7 hari kerja untuk masuk kembali ke rekening/akun pembayaran Anda.",
    "",
    `Lihat pesanan: ${input.orders_url}`,
  ]
    .filter(Boolean)
    .join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: `Dana ${formatAmount(input.refund_amount, currency)} untuk pesanan ${orderNumber} telah dikembalikan.`,
      heading: "Pengembalian dana telah diproses",
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph(
          `Kami telah memproses pengembalian dana untuk pesanan <strong>${escapeHtml(orderNumber)}</strong>.`
        ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 6. Dispute / complaint status update                                        */
/* -------------------------------------------------------------------------- */

export const DISPUTE_EMAIL_STAGES = [
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "item_returning",
  "received",
  "refund_recorded",
  "resolved",
] as const
export type DisputeEmailStage = (typeof DISPUTE_EMAIL_STAGES)[number]

const DISPUTE_TYPE_LABEL: Record<string, string> = {
  return: "Retur Barang",
  refund: "Pengajuan Refund",
  complaint: "Komplain",
  cod_dispute: "Kendala COD",
}

const DISPUTE_RED = "#B42318"

const presentDisputeStage = (
  stage: DisputeEmailStage,
  isCod: boolean
): { label: string; color: string; nextStep: string } => {
  switch (stage) {
    case "submitted":
      return {
        label: "Diajukan",
        color: BRAND.warning,
        nextStep:
          "Pengajuan Anda sudah kami terima dan akan ditinjau tim kami. Kami akan mengabari Anda lewat email pada setiap pembaruan.",
      }
    case "under_review":
      return {
        label: "Sedang Ditinjau",
        color: BRAND.warning,
        nextStep:
          "Tim kami sedang meninjau pengajuan Anda. Mohon tunggu kabar berikutnya ya.",
      }
    case "approved":
      return {
        label: "Disetujui",
        color: BRAND.success,
        nextStep: isCod
          ? "Pengajuan Anda disetujui. Tim kami akan menindaklanjuti paket COD sesuai kebijakan."
          : "Pengajuan Anda disetujui. Silakan ikuti instruksi pengembalian barang, atau tunggu proses pengembalian dana kami.",
      }
    case "rejected":
      return {
        label: "Ditolak",
        color: DISPUTE_RED,
        nextStep:
          "Mohon maaf, pengajuan Anda belum dapat kami setujui. Silakan baca catatan kami di bawah untuk detailnya.",
      }
    case "item_returning":
      return {
        label: "Barang Dikirim Balik",
        color: BRAND.navy,
        nextStep:
          "Kami menunggu barang yang Anda kembalikan. Mohon kirimkan sesuai instruksi agar segera kami proses.",
      }
    case "received":
      return {
        label: "Barang Diterima",
        color: BRAND.success,
        nextStep:
          "Barang kembalian Anda telah kami terima. Proses pengembalian dana akan segera kami lakukan.",
      }
    case "refund_recorded":
      return {
        label: "Refund Tercatat",
        color: BRAND.success,
        nextStep: isCod
          ? "Pengembalian dana telah kami catat. Dana dapat membutuhkan waktu 1-7 hari kerja untuk Anda terima."
          : "Pengembalian dana telah kami proses. Dana akan masuk kembali ke metode pembayaran asal sesuai kebijakan penyedia pembayaran.",
      }
    case "resolved":
    default:
      return {
        label: "Selesai",
        color: BRAND.success,
        nextStep:
          "Pengajuan Anda telah selesai kami tangani. Terima kasih atas kesabarannya berbelanja di Norda.",
      }
  }
}

export type DisputeUpdateEmailInput = {
  customer_name?: string | null
  order_id: string
  order_display_id?: string | number | null
  dispute_id: string
  type: string
  resolution?: string | null
  stage: DisputeEmailStage
  is_cod?: boolean
  reason_detail?: string | null
  admin_note?: string | null
  rejection_reason?: string | null
  refund_amount?: number | null
  refund_method?: string | null
  refund_bank_name?: string | null
  refund_account_number?: string | null
  refund_account_holder?: string | null
  currency_code?: string | null
  orders_url: string
}

export const renderDisputeUpdateEmail = (
  input: DisputeUpdateEmailInput
): RenderedEmail => {
  const orderNumber = `#${input.order_display_id ?? input.order_id}`
  const currency = input.currency_code ?? "idr"
  const typeLabel = DISPUTE_TYPE_LABEL[input.type] ?? "Pengajuan"
  const presentation = presentDisputeStage(input.stage, Boolean(input.is_cod))

  const isRefund =
    input.stage === "refund_recorded" &&
    typeof input.refund_amount === "number" &&
    input.refund_amount > 0
  const method = (input.refund_method ?? "").trim()
  const reasonDetail = (input.reason_detail ?? "").trim()
  const adminNote = (input.admin_note ?? "").trim()
  const rejectionReason = (input.rejection_reason ?? "").trim()

  const subject =
    input.stage === "submitted"
      ? `Pengajuan ${typeLabel} untuk pesanan ${orderNumber} telah kami terima`
      : `Pembaruan ${typeLabel} pesanan ${orderNumber} — ${presentation.label}`

  const rows: Array<{ label: string; value: string; strong?: boolean }> = []
  if (isRefund) {
    rows.push({
      label: "Jumlah Dana Kembali",
      value: escapeHtml(formatAmount(input.refund_amount as number, currency)),
      strong: true,
    })
    if (method) {
      rows.push({ label: "Metode Pengembalian", value: escapeHtml(method) })
    }
    const bankName = (input.refund_bank_name ?? "").trim()
    const accountNumber = (input.refund_account_number ?? "").trim()
    const accountHolder = (input.refund_account_holder ?? "").trim()
    if (bankName) {
      rows.push({ label: "Bank Tujuan", value: escapeHtml(bankName) })
    }
    if (accountNumber) {
      rows.push({ label: "Nomor Rekening", value: escapeHtml(accountNumber), strong: true })
    }
    if (accountHolder) {
      rows.push({ label: "Atas Nama", value: escapeHtml(accountHolder) })
    }
  }

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill(presentation.label, presentation.color)}</p>
    ${paragraph(presentation.nextStep)}
    ${rows.length ? renderSummaryRows(rows) : ""}
    ${
      reasonDetail
        ? renderSummaryRows([
            { label: "Alasan Anda", value: escapeHtml(reasonDetail) },
          ])
        : ""
    }
    ${
      rejectionReason
        ? paragraph(
            `<strong>Catatan penolakan:</strong> ${escapeHtml(rejectionReason)}`
          )
        : ""
    }
    ${adminNote ? paragraph(`<strong>Catatan tim:</strong> ${escapeHtml(adminNote)}`) : ""}
    ${renderButton("Lihat Detail Pesanan", input.orders_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    `Pembaruan ${typeLabel} untuk pesanan ${orderNumber}: ${presentation.label}.`,
    presentation.nextStep,
    isRefund
      ? `Jumlah dana kembali: ${formatAmount(input.refund_amount as number, currency)}`
      : "",
    method ? `Metode: ${method}` : "",
    reasonDetail ? `Alasan Anda: ${reasonDetail}` : "",
    rejectionReason ? `Catatan penolakan: ${rejectionReason}` : "",
    adminNote ? `Catatan tim: ${adminNote}` : "",
    "",
    `Lihat pesanan: ${input.orders_url}`,
  ]
    .filter(Boolean)
    .join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: `${typeLabel} pesanan ${orderNumber}: ${presentation.label}.`,
      heading:
        input.stage === "submitted"
          ? "Pengajuan Anda telah diterima"
          : "Pembaruan pengajuan Anda",
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph(
          `Berikut pembaruan <strong>${escapeHtml(
            typeLabel
          )}</strong> untuk pesanan <strong>${escapeHtml(orderNumber)}</strong>.`
        ),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 8. Sample / test email                                                      */
/* -------------------------------------------------------------------------- */

export const renderSampleEmail = (input: {
  to: string
  storefront_url: string
}): RenderedEmail => {
  const subject = "Uji Coba Notifikasi Email Norda"
  const items: OrderLineItem[] = [
    { title: "Contoh Produk Norda", variant_title: "Contoh Varian", quantity: 1, unit_price: 150000, total: 150000 },
  ]

  const contentHtml = `
    ${renderItemRows(items, "idr")}
    ${renderSummaryRows([
      { label: "Subtotal", value: escapeHtml(formatRupiah(150000)) },
      { label: "Total", value: escapeHtml(formatRupiah(150000)), strong: true },
    ])}
    <p style="margin:18px 0 0;font-family:${FONT};font-size:14px;line-height:1.65;color:${BRAND.ink};">
      Email ini dikirim dari panel Admin Norda untuk memverifikasi konfigurasi SMTP dan tampilan template.
    </p>
    ${renderButton("Buka Storefront", input.storefront_url)}`

  return {
    subject,
    text: [
      "Ini adalah email uji coba notifikasi Norda.",
      `Tujuan: ${input.to}`,
      `Storefront: ${input.storefront_url}`,
    ].join("\n"),
    html: renderLayout({
      preheader: "Uji coba konfigurasi email Norda.",
      heading: "Konfigurasi email Norda berfungsi",
      intro: paragraph(`Email uji coba berhasil diproses ke <strong>${escapeHtml(input.to)}</strong>.`),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 9. Admin-created custom template                                            */
/* -------------------------------------------------------------------------- */

/** The placeholders an admin can use inside a custom subject/body. */
export const CUSTOM_TEMPLATE_PLACEHOLDERS = [
  "customer_name",
  "order_number",
  "order_id",
  "order_display_id",
  "status",
  "total",
  "subtotal",
  "currency",
  "items",
  "tracking_number",
  "courier",
  "courier_name",
  "refund_amount",
  "bank_name",
  "account_number",
  "account_holder",
  "rejection_reason",
  "storefront_url",
  "date",
] as const

const PLACEHOLDER_PATTERN = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g

export type CustomTemplateRecord = {
  name?: string | null
  subject: string
  body: string
}

/** Replaces `{{token}}` with the matching context value; unknown tokens are dropped. */
const substitutePlaceholders = (
  template: string,
  context: Record<string, string>
): string =>
  template.replace(PLACEHOLDER_PATTERN, (_match, token: string) => {
    const value = context[token.toLowerCase()]
    return value === undefined ? "" : value
  })

/**
 * Renders an admin-created template. The body is treated as plain text (any
 * HTML is escaped) where blank lines become paragraphs and single newlines
 * become `<br />`, then wrapped in the standard Norda layout.
 */
export const renderCustomEmail = (
  template: CustomTemplateRecord,
  context: Record<string, string>
): RenderedEmail => {
  const subject =
    substitutePlaceholders(template.subject ?? "", context).trim() || "Notifikasi Norda"
  const substitutedBody = substitutePlaceholders(template.body ?? "", context)

  const contentHtml = escapeHtml(substitutedBody)
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin:0 0 12px;font-family:${FONT};font-size:15px;line-height:1.65;color:${BRAND.ink};">${block.replace(
          /\n/g,
          "<br />"
        )}</p>`
    )
    .join("")

  return {
    subject,
    text: substitutedBody,
    html: renderLayout({
      preheader: subject,
      heading: template.name?.trim() || subject,
      intro: "",
      contentHtml,
    }),
  }
}
