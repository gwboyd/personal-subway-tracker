"use client"

import * as Dialog from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { useRef, type ComponentPropsWithoutRef, type PointerEvent, type ReactNode } from "react"

type PanelProps = Pick<ComponentPropsWithoutRef<typeof Dialog.Content>,
  "onOpenAutoFocus" | "onCloseAutoFocus" | "onEscapeKeyDown"> & {
  children: ReactNode
  className?: string
  title: ReactNode
  description: ReactNode
  busy?: boolean
}

// On iOS the keyboard can shrink only the visual viewport. Keep the input
// and the bottom of the scrollable results inside the visible part of it.
function followKeyboard(panel: HTMLDivElement | null) {
  const viewport = window.visualViewport
  if (!panel || !viewport || !panel.querySelector("input")) return
  const reposition = () => {
    const inset = window.innerHeight - viewport.height - viewport.offsetTop
    const keyboard = viewport.scale === 1 && window.innerHeight - viewport.height > 80
    panel.toggleAttribute("data-short", viewport.height < 300 && viewport.scale === 1)
    panel.style.setProperty("--keyboard", keyboard ? Math.max(0, inset) + "px" : "0px")
    panel.style.setProperty("--visible-height", keyboard ? viewport.height + "px" : "100dvh")
  }
  reposition()
  viewport.addEventListener("resize", reposition)
  viewport.addEventListener("scroll", reposition)
  return () => {
    viewport.removeEventListener("resize", reposition)
    viewport.removeEventListener("scroll", reposition)
  }
}

export default function Panel({ className = "", title, description, busy, children, ...props }: PanelProps) {
  const close = useRef<HTMLButtonElement>(null)
  const start = useRef(0)

  function drag(event: PointerEvent<HTMLDivElement>) {
    const heading = event.currentTarget
    const panel = heading.parentElement
    if (!panel) return
    if (event.type === "pointerdown") {
      if (busy || !event.isPrimary || event.button !== 0 || (event.target as Element).closest("button")
        || getComputedStyle(heading).touchAction !== "none") return
      heading.setPointerCapture(event.pointerId)
      start.current = event.clientY
      return
    }
    if (!heading.hasPointerCapture(event.pointerId)) return
    const distance = Math.max(0, event.clientY - start.current)
    if (event.type === "pointermove") {
      panel.style.translate = "0 " + distance + "px"
    } else {
      panel.style.removeProperty("translate")
      if (event.type === "pointerup" && distance > 70) close.current?.click()
    }
  }

  return (
    <Dialog.Portal>
      <Dialog.Overlay className="panel-backdrop" />
      <Dialog.Content ref={followKeyboard} {...props} className={`panel ${className}`}>
        <div className="panel-heading" onPointerDown={drag} onPointerMove={drag} onPointerUp={drag} onPointerCancel={drag}>
          <Dialog.Title className="panel-title">{title}</Dialog.Title>
          <Dialog.Description className="panel-description">{description}</Dialog.Description>
          <Dialog.Close ref={close} aria-label="Close" className="icon-button panel-close" disabled={busy}>
            <X aria-hidden="true" size={21} /><span>Close</span>
          </Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  )
}
