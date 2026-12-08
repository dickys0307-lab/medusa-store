import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  FocusModal,
  Heading,
  Label,
  Select,
  StatusBadge,
  Table,
  Text,
  Textarea,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

/**
 * Admin moderation panel for verified product reviews & star ratings.
 *
 * Lists every review with status / rating filters, opens a detail modal and
 * lets the admin publish / hide a review, reply as the seller, or delete spam.
 */

type ReviewStatus = "published" | "pending_review" | "hidden"

type ProductReview = {
  id: string
  product_id: string
  variant_id: string | null
  customer_id: string
  order_id: string
  order_display_id: number | null
  rating: number
  title: string | null
  comment: string
  status: ReviewStatus
  is_verified_purchase: boolean
  reviewer_name: string | null
  variant_title: string | null
  admin_reply: string | null
  admin_replied_at: string | null
  created_at: string
}

const STATUS_LABEL: Record<ReviewStatus, string> = {
  published: "Tampil",
  pending_review: "Menunggu Moderasi",
  hidden: "Disembunyikan",
}

const STATUS_COLOR: Record<ReviewStatus, "green" | "orange" | "grey"> = {
  published: "green",
  pending_review: "orange",
  hidden: "grey",
}

const StarIcon = ({ className }: { className?: string }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden
  >
    <path d="M12 2 15.09 8.26 22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </svg>
)

export const config = defineRouteConfig({
  label: "Reviews & Ratings",
  icon: StarIcon,
  rank: 38,
})

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—"

const Stars = ({ rating }: { rating: number }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${rating} dari 5`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <StarIcon
        key={star}
        className={star <= rating ? "text-ui-tag-orange-icon" : "text-ui-fg-muted"}
      />
    ))}
    <Text size="xsmall" className="ml-1 tabular-nums">
      {rating}/5
    </Text>
  </span>
)

const fetchJson = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  })

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      (payload as { message?: string } | null)?.message ??
        "Permintaan ke server gagal."
    )
  }

  return payload as T
}

const ReviewsPage = () => {
  const queryClient = useQueryClient()

  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [ratingFilter, setRatingFilter] = useState<string>("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [replyDraft, setReplyDraft] = useState("")

  const queryParams = new URLSearchParams()
  if (statusFilter !== "all") queryParams.set("status", statusFilter)
  if (ratingFilter !== "all") queryParams.set("rating", ratingFilter)
  queryParams.set("limit", "200")
  const listQueryString = queryParams.toString()

  const listQuery = useQuery({
    queryKey: ["reviews", listQueryString],
    queryFn: () =>
      fetchJson<{ reviews: ProductReview[]; count: number }>(
        `/admin/reviews?${listQueryString}`
      ),
  })

  const detailQuery = useQuery({
    queryKey: ["review", selectedId],
    enabled: Boolean(selectedId),
    queryFn: () => fetchJson<{ review: ProductReview }>(`/admin/reviews/${selectedId}`),
  })

  const reviews = listQuery.data?.reviews ?? []
  const review = detailQuery.data?.review

  const closeModal = () => {
    setSelectedId(null)
    setReplyDraft("")
  }

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["reviews"] })
    queryClient.invalidateQueries({ queryKey: ["review", selectedId] })
  }

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      fetchJson<{ review: ProductReview }>(`/admin/reviews/${selectedId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success("Ulasan berhasil diperbarui.")
      invalidate()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteMutation = useMutation({
    mutationFn: () =>
      fetchJson<{ id: string }>(`/admin/reviews/${selectedId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      toast.success("Ulasan dihapus.")
      queryClient.invalidateQueries({ queryKey: ["reviews"] })
      closeModal()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const openDetail = (item: ProductReview) => {
    setSelectedId(item.id)
    setReplyDraft(item.admin_reply ?? "")
  }

  const handleSaveReply = () => {
    updateMutation.mutate({ admin_reply: replyDraft.trim() || null })
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Reviews &amp; Ratings</Heading>
        <Text className="mt-1" size="small" leading="compact">
          Tinjau ulasan &amp; rating bintang dari pembelian terverifikasi.
          Tampilkan/sembunyikan ulasan, balas sebagai penjual, atau hapus ulasan
          bermasalah.
        </Text>
      </div>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Label size="xsmall" weight="plus">
            Status
          </Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <Select.Trigger className="w-[190px]">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="all">Semua Status</Select.Item>
              {(Object.keys(STATUS_LABEL) as ReviewStatus[]).map((status) => (
                <Select.Item key={status} value={status}>
                  {STATUS_LABEL[status]}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>

        <div className="flex flex-col gap-y-1">
          <Label size="xsmall" weight="plus">
            Rating
          </Label>
          <Select value={ratingFilter} onValueChange={setRatingFilter}>
            <Select.Trigger className="w-[160px]">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="all">Semua Rating</Select.Item>
              {[5, 4, 3, 2, 1].map((rating) => (
                <Select.Item key={rating} value={String(rating)}>
                  {rating} Bintang
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>

        <Text size="small" leading="compact" className="ml-auto text-ui-fg-subtle">
          Total: <span className="font-semibold">{reviews.length}</span>
        </Text>
      </div>

      <div className="px-6 py-4">
        {listQuery.isLoading ? (
          <Text size="small">Memuat ulasan…</Text>
        ) : reviews.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            Belum ada ulasan yang cocok dengan filter ini.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Produk</Table.HeaderCell>
                <Table.HeaderCell>Rating</Table.HeaderCell>
                <Table.HeaderCell>Ulasan</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Balasan</Table.HeaderCell>
                <Table.HeaderCell>Tanggal</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {reviews.map((item) => (
                <Table.Row key={item.id}>
                  <Table.Cell>
                    <Text size="small" leading="compact" weight="plus">
                      {item.reviewer_name || "Pelanggan Norda"}
                    </Text>
                    <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
                      {item.product_id}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Stars rating={item.rating} />
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small" leading="compact">
                      {item.comment.length > 60
                        ? `${item.comment.slice(0, 60)}…`
                        : item.comment}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge color={STATUS_COLOR[item.status]}>
                        {STATUS_LABEL[item.status]}
                      </StatusBadge>
                      {item.is_verified_purchase && (
                        <Badge size="2xsmall" color="green">
                          Terverifikasi
                        </Badge>
                      )}
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
                      {item.admin_reply ? "Ada" : "—"}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="xsmall" leading="compact">
                      {formatDate(item.created_at)}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() => openDetail(item)}
                    >
                      Tinjau
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </div>

      <FocusModal
        open={Boolean(selectedId)}
        onOpenChange={(open) => (!open ? closeModal() : undefined)}
      >
        <FocusModal.Content>
          <div className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>Tinjau Ulasan</Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-6 overflow-auto">
              {detailQuery.isLoading || !review ? (
                <Text size="small">Memuat detail ulasan…</Text>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge color={STATUS_COLOR[review.status]}>
                      {STATUS_LABEL[review.status]}
                    </StatusBadge>
                    {review.is_verified_purchase && (
                      <Badge size="2xsmall" color="green">
                        Pembelian Terverifikasi
                      </Badge>
                    )}
                    <Stars rating={review.rating} />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Pengulas
                      </Text>
                      <Text size="small" weight="plus">
                        {review.reviewer_name || "Pelanggan Norda"}
                      </Text>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {review.customer_id}
                      </Text>
                    </div>
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Pesanan
                      </Text>
                      <Text size="small" weight="plus">
                        #{review.order_display_id ?? "—"}
                      </Text>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {review.order_id}
                      </Text>
                    </div>
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Produk
                      </Text>
                      <Text size="small" weight="plus">
                        {review.product_id}
                      </Text>
                      {review.variant_title && (
                        <Text size="xsmall" className="text-ui-fg-subtle">
                          {review.variant_title}
                        </Text>
                      )}
                    </div>
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Ditulis
                      </Text>
                      <Text size="small" weight="plus">
                        {formatDate(review.created_at)}
                      </Text>
                    </div>
                  </div>

                  <div className="bg-ui-bg-subtle rounded-lg px-4 py-3">
                    {review.title && (
                      <Text size="small" weight="plus">
                        {review.title}
                      </Text>
                    )}
                    <Text size="small" className="mt-1 whitespace-pre-line">
                      {review.comment}
                    </Text>
                  </div>

                  {/* Moderation */}
                  <div className="border-ui-border-base rounded-lg border px-4 py-4">
                    <Text size="small" weight="plus">
                      Moderasi
                    </Text>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={updateMutation.isPending || review.status === "published"}
                        onClick={() => updateMutation.mutate({ status: "published" })}
                      >
                        Tampilkan
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={updateMutation.isPending || review.status === "hidden"}
                        onClick={() => updateMutation.mutate({ status: "hidden" })}
                      >
                        Sembunyikan
                      </Button>
                      <Button
                        size="small"
                        variant="danger"
                        isLoading={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate()}
                      >
                        Hapus Ulasan
                      </Button>
                    </div>
                  </div>

                  {/* Seller reply */}
                  <div className="flex flex-col gap-y-2">
                    <Label size="small" weight="plus">
                      Balasan Penjual (opsional)
                    </Label>
                    <Textarea
                      value={replyDraft}
                      onChange={(event) => setReplyDraft(event.target.value)}
                      placeholder="Tulis balasan singkat sebagai penjual…"
                      rows={3}
                    />
                    <div className="flex items-center justify-end">
                      <Button
                        size="small"
                        variant="primary"
                        isLoading={updateMutation.isPending}
                        onClick={handleSaveReply}
                      >
                        Simpan Balasan
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>

      <Toaster />
    </Container>
  )
}

export default ReviewsPage
