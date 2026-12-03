"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

type MessageScrollerProps = React.ComponentProps<"div"> & {
  scrollTo?: unknown
}

function MessageScroller({ className, children, scrollTo, ...props }: MessageScrollerProps) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const node = ref.current
    if (node) node.scrollTop = node.scrollHeight
  }, [scrollTo])

  return (
    <div
      ref={ref}
      data-slot="message-scroller"
      className={cn("flex-1 min-h-0 overflow-y-auto", className)}
      {...props}
    >
      {children}
    </div>
  )
}

export { MessageScroller }
