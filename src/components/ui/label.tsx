"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Plain-text labels get consistent markers: a trailing "*" is shown as a red
 * required marker and a trailing "(optional)" in muted text.
 */
function decorate(children: React.ReactNode): React.ReactNode {
  if (typeof children !== "string") return children
  const required = children.match(/^(.*?)\s*\*$/)
  if (required) {
    return (
      <>
        {required[1]}
        <span className="text-destructive" aria-hidden="true">
          *
        </span>
      </>
    )
  }
  const optional = children.match(/^(.*?)\s*\((optional)\)$/i)
  if (optional) {
    return (
      <>
        {optional[1]}
        <span className="font-normal text-muted-foreground">({optional[2]})</span>
      </>
    )
  }
  return children
}

function Label({ className, children, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-1 text-sm leading-none font-medium text-foreground select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {decorate(children)}
    </label>
  )
}

export { Label }
