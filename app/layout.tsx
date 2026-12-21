import type React from "react"
import type { Metadata, Viewport } from "next"
import ServiceWorker from "@/components/service-worker"
import "./globals.css"

export const metadata: Metadata = {
  title: "NYC Subway Tracker",
  description: "Track personalized NYC subway arrivals in real-time",
  manifest: "/manifest.json",
  icons: {
    icon: "/train.svg",
    apple: "/train-180.png",
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(max-width: 760px)", color: "#141921" },
    { media: "(min-width: 761px)", color: "#ffffff" },
  ],
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>
        {children}
        {process.env.NODE_ENV === "production" && <ServiceWorker />}
      </body>
    </html>
  )
}
