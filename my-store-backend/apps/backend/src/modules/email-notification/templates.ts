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
  "abandoned_cart",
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
/* 3. Abandoned cart reminder                                                  */
/* -------------------------------------------------------------------------- */

export type AbandonedCartEmailInput = {
  customer_name?: string | null
  items: OrderLineItem[]
  subtotal: number
  currency_code?: string | null
  cart_url: string
}

export const renderAbandonedCartEmail = (
  input: AbandonedCartEmailInput
): RenderedEmail => {
  const currency = input.currency_code ?? "idr"
  const subject = "Produk di keranjang Anda masih menunggu"

  const contentHtml = `
    <p style="margin:18px 0 0;">${renderStatusPill("Belum Checkout", BRAND.warning)}</p>
    ${renderItemRows(input.items, currency)}
    ${renderSummaryRows([
      { label: "Subtotal Keranjang", value: escapeHtml(formatAmount(input.subtotal, currency)), strong: true },
    ])}
    <p style="margin:18px 0 0;font-family:${FONT};font-size:14px;line-height:1.65;color:${BRAND.subtle};">
      Stok produk favorit cepat habis. Selesaikan pesanan Anda sekarang sebelum kehabisan.
    </p>
    ${renderButton("Lanjutkan Checkout", input.cart_url)}`

  const text = [
    greeting(input.customer_name),
    "",
    "Produk di keranjang Anda masih menunggu. Lanjutkan checkout sebelum kehabisan.",
    "",
    ...input.items.map(
      (item) =>
        `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity} = ${formatAmount(
          item.total || item.unit_price * item.quantity,
          currency
        )}`
    ),
    "",
    `Subtotal: ${formatAmount(input.subtotal, currency)}`,
    "",
    `Lanjutkan checkout: ${input.cart_url}`,
  ].join("\n")

  return {
    subject,
    text,
    html: renderLayout({
      preheader: "Keranjang Anda belum diselesaikan.",
      heading: "Keranjang Anda masih menunggu",
      intro:
        paragraph(greeting(input.customer_name)) +
        paragraph("Sepertinya Anda belum menyelesaikan pesanan. Kami simpan produk pilihan Anda."),
      contentHtml,
    }),
  }
}

/* -------------------------------------------------------------------------- */
/* 4. Sample / test email                                                      */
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
