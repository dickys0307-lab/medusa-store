"use client"

import Back from "@modules/common/icons/back"
import FastDelivery from "@modules/common/icons/fast-delivery"
import Refresh from "@modules/common/icons/refresh"

import Accordion from "./accordion"
import { HttpTypes } from "@medusajs/types"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const tabs = [
    {
      label: "Description",
      component: <DescriptionTab product={product} />,
    },
    {
      label: "Product Information",
      component: <ProductInfoTab product={product} />,
    },
    {
      label: "Shipping & Returns",
      component: <ShippingInfoTab />,
    },
  ]

  return (
    <div className="w-full">
      <Accordion type="multiple">
        {tabs.map((tab, i) => (
          <Accordion.Item
            key={i}
            title={tab.label}
            headingSize="medium"
            value={tab.label}
          >
            {tab.component}
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  )
}

const DescriptionTab = ({ product }: ProductTabsProps) => {
  return (
    <p className="whitespace-pre-line" data-testid="product-description">
      {product.description || "No description provided for this product."}
    </p>
  )
}

const ProductInfoTab = ({ product }: ProductTabsProps) => {
  const details = [
    { label: "Material", value: product.material || "—" },
    { label: "Country of origin", value: product.origin_country || "—" },
    { label: "Type", value: product.type?.value || "—" },
    { label: "Weight", value: product.weight ? `${product.weight} g` : "—" },
    {
      label: "Dimensions",
      value:
        product.length && product.width && product.height
          ? `${product.length}L x ${product.width}W x ${product.height}H`
          : "—",
    },
  ]

  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-3 xsmall:grid-cols-2">
      {details.map((detail) => (
        <div key={detail.label} className="flex flex-col gap-0.5">
          <dt className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0F3B59]">
            {detail.label}
          </dt>
          <dd className="text-sm text-[#5B7080]">{detail.value}</dd>
        </div>
      ))}
    </dl>
  )
}

const ShippingInfoTab = () => {
  const benefits = [
    {
      icon: <FastDelivery />,
      title: "Fast delivery",
      copy: "Your package will arrive in 3-5 business days at your pick-up location or in the comfort of your home.",
    },
    {
      icon: <Refresh />,
      title: "Simple exchanges",
      copy: "Is the fit not quite right? No worries — we'll exchange your product for a new one.",
    },
    {
      icon: <Back />,
      title: "Easy returns",
      copy: "Just return your product and we'll refund your money. No questions asked — we'll make it hassle-free.",
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4">
      {benefits.map((benefit) => (
        <div key={benefit.title} className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-circle bg-[#FDF3DE] text-[#0F3B59]">
            {benefit.icon}
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0F3B59]">
              {benefit.title}
            </span>
            <p className="max-w-sm text-sm text-[#5B7080]">{benefit.copy}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export default ProductTabs
