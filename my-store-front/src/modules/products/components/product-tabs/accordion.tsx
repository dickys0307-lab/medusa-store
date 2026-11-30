import { clx } from "@medusajs/ui"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import React from "react"

type AccordionItemProps = AccordionPrimitive.AccordionItemProps & {
  title: string
  subtitle?: string
  description?: string
  required?: boolean
  tooltip?: string
  forceMountContent?: true
  headingSize?: "small" | "medium" | "large"
  customTrigger?: React.ReactNode
  complete?: boolean
  active?: boolean
  triggerable?: boolean
  children: React.ReactNode
}

type AccordionProps =
  | (AccordionPrimitive.AccordionSingleProps &
      React.RefAttributes<HTMLDivElement>)
  | (AccordionPrimitive.AccordionMultipleProps &
      React.RefAttributes<HTMLDivElement>)

const Accordion: React.FC<AccordionProps> & {
  Item: React.FC<AccordionItemProps>
} = ({ children, ...props }) => {
  return (
    <AccordionPrimitive.Root {...props}>{children}</AccordionPrimitive.Root>
  )
}

/**
 * Title size presets. `headingSize` is a styling-only prop, so it must be
 * consumed here — if it stays in `...props` it is spread onto the Radix DOM
 * node and React logs an "unknown prop" warning.
 */
const HEADING_SIZE_CLASS: Record<
  NonNullable<AccordionItemProps["headingSize"]>,
  string
> = {
  small: "text-[10px]",
  medium: "text-[11px]",
  large: "text-xs",
}

const Item: React.FC<AccordionItemProps> = ({
  title,
  subtitle,
  description,
  children,
  className,
  headingSize = "medium",
  customTrigger = undefined,
  forceMountContent = undefined,
  ...props
}) => {
  return (
    <AccordionPrimitive.Item
      {...props}
      className={clx(
        "group border-b border-[#E2E8F0] first:border-t",
        className
      )}
    >
      <AccordionPrimitive.Header>
        <AccordionPrimitive.Trigger className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DBA12C] focus-visible:ring-offset-2">
          <span className="flex flex-col gap-0.5">
            <span
              className={clx(
                HEADING_SIZE_CLASS[headingSize],
                "font-semibold uppercase tracking-[0.16em] text-[#0F3B59]"
              )}
            >
              {title}
            </span>
            {subtitle && (
              <span className="text-xs text-[#5B7080]">{subtitle}</span>
            )}
          </span>
          {customTrigger || <MorphingTrigger />}
        </AccordionPrimitive.Trigger>
      </AccordionPrimitive.Header>
      <AccordionPrimitive.Content
        forceMount={forceMountContent}
        className={clx(
          "radix-state-closed:animate-accordion-close radix-state-open:animate-accordion-open radix-state-closed:pointer-events-none overflow-hidden"
        )}
      >
        <div className="pb-5 text-sm leading-6 text-[#5B7080]">
          {description && <p>{description}</p>}
          <div className="w-full">{children}</div>
        </div>
      </AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  )
}

Accordion.Item = Item

const MorphingTrigger = () => {
  return (
    <span className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-circle border border-[#E2E8F0] text-[#0F3B59] transition-colors duration-300 group-hover:border-[#0F3B59] group-data-[state=open]:border-[#0F3B59] group-data-[state=open]:bg-[#0F3B59] group-data-[state=open]:text-white">
      <span className="absolute h-[1.5px] w-3 rounded-circle bg-current transition-transform duration-300 group-data-[state=open]:rotate-180" />
      <span className="absolute h-3 w-[1.5px] rounded-circle bg-current transition-transform duration-300 group-data-[state=open]:rotate-180 group-data-[state=open]:scale-y-0" />
    </span>
  )
}

export default Accordion
