"use client"

import { useEffect } from "react"

export default function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    function register() {
      navigator.serviceWorker.register("/sw.js").catch(error => {
        console.warn("Offline access is unavailable", error)
      })
    }
    if (document.readyState === "complete") register()
    else window.addEventListener("load", register, { once: true })
    return () => window.removeEventListener("load", register)
  }, [])

  return null
}
