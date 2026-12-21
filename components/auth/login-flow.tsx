"use client"

import { useRef, useState, type FormEvent } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { ArrowLeft, UserRound } from "lucide-react"
import { createUser, getUserByPhone } from "@/lib/supabase"
import Panel from "@/components/panel"

export function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, "")
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits
  return national.replace(/^(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3")
}

export default function LoginFlow({ onComplete }: { onComplete: (created: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const [register, setRegister] = useState(false)
  const [phone, setPhone] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const phoneInput = useRef<HTMLInputElement>(null)

  function changeOpen(value: boolean) {
    if (busy) return
    setOpen(value)
    setPhone("")
    setError("")
    setRegister(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const digits = formatPhone(phone).replace(/\D/g, "")
    if (digits.length !== 10) {
      setError("Enter a 10-digit US phone number.")
      return
    }
    const form = new FormData(event.currentTarget)
    const first = String(form.get("first") ?? "").trim()
    const last = String(form.get("last") ?? "").trim()
    if (register && (!first || !last)) {
      setError("Enter your first and last name.")
      return
    }

    setError("")
    setBusy(true)
    try {
      if (register) {
        await createUser(digits, first, last)
      } else if (!await getUserByPhone(digits)) {
        setPhone(formatPhone(digits))
        setRegister(true)
        return
      }
      setOpen(false)
      onComplete(register)
    } catch {
      setError(register
        ? "We couldn’t create your account. Try again or check your number."
        : "We couldn’t check that number. Try again, or keep browsing as a guest.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className="button secondary account-button" aria-label="Sign in">
          <UserRound size={17} aria-hidden="true" /><span>Sign in</span>
        </button>
      </Dialog.Trigger>
      <Panel className="login-panel" busy={busy}
        onOpenAutoFocus={event => { event.preventDefault(); phoneInput.current?.focus() }}
        title={register ? "Create your account" : "Sign in or create an account"}
        description={register
          ? <>Add your name to sign up with <span className="whitespace-nowrap">{phone}.</span></>
          : "Save your stations across devices with your phone number."}>
        <form onSubmit={submit} className="login-form" onChange={() => setError("")}>
          {register ? (
            <>
              <label>First name
                <input name="first" autoComplete="given-name" autoFocus required disabled={busy} />
              </label>
              <label>Last name
                <input name="last" autoComplete="family-name" required disabled={busy} />
              </label>
            </>
          ) : (
            <div className="phone-field">
              <label>Phone number
                <input ref={phoneInput} autoComplete="tel" type="tel" inputMode="tel" placeholder="(212) 555-0123"
                  value={phone} onChange={event => setPhone(event.target.value)}
                  onBlur={() => { if (/^1?\d{10}$/.test(phone.replace(/\D/g, ""))) setPhone(formatPhone(phone)) }}
                  disabled={busy} aria-describedby="phone-note" required />
              </label>
              <span className="note" id="phone-note">No verification code will be sent. Anyone who knows this number can access this account.</span>
            </div>
          )}
          {error && <p role="alert" className="form-error">{error}</p>}
          <button className="button primary" type="submit" disabled={busy}>
            {register ? (busy ? "Creating account…" : "Create account") : (busy ? "Checking…" : "Continue")}
          </button>
          {register ? (
            <button type="button" className="text-button" disabled={busy}
              onClick={() => { setRegister(false); setError(""); requestAnimationFrame(() => phoneInput.current?.select()) }}>
              <ArrowLeft size={16} /> Change number
            </button>
          ) : (
            <Dialog.Close type="button" className="text-button" disabled={busy}>Continue as guest</Dialog.Close>
          )}
        </form>
      </Panel>
    </Dialog.Root>
  )
}
