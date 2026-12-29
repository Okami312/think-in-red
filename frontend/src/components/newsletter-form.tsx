import { useId, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function NewsletterForm() {
  const id = useId()
  const [email, setEmail] = useState("")

  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!EMAIL_PATTERN.test(email.trim())) {
      toast.error("Enter a valid email address.")
      return
    }
    toast.success("You’re on the demo list — no emails will be sent.")
    setEmail("")
  }

  return (
    <form aria-label="Newsletter signup" className="w-full max-w-md sm:justify-self-end" onSubmit={subscribe} noValidate>
      <div className="mb-2 flex flex-wrap items-center gap-4">
        <span className="font-space-grotesk text-xs tracking-[0.25em] uppercase">Newsletter</span>
        <label htmlFor={id} className="text-xs font-semibold tracking-[0.12em] uppercase">
          Email address
        </label>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className="h-11 rounded-full border-primary/30 bg-white/70 px-4 text-sm text-primary placeholder:text-primary/50 focus-visible:border-primary focus-visible:ring-primary/30 sm:w-auto sm:flex-1 dark:border-primary/30 dark:bg-white/70 dark:text-primary dark:placeholder:text-primary/50"
        />
        <Button type="submit" size="lg" className="h-11 shrink-0 rounded-full px-6">
          Subscribe
        </Button>
      </div>
    </form>
  )
}
