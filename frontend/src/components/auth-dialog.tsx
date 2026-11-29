import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { useState } from "react"
import { Controller, useForm, type Control, type FieldPath, type FieldValues } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/lib/auth"
import { errorMessage } from "@/lib/errors"

export type AuthMode = "signin" | "register"

// Rules mirror the API's DTOs (RegisterUserDto, SignInUserDto).
const signInSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
})
const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.email("Enter a valid email").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
})

const COPY: Record<AuthMode, { title: string; description: string }> = {
  signin: { title: "Sign In", description: "Welcome back. Sign in to buy and sell." },
  register: { title: "Create an Account", description: "Free, and lets you buy and list your own gear." },
}

export function AuthDialog({
  open,
  onOpenChange,
  initialMode,
  reason,
  onSuccess,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialMode: AuthMode
  /** Shown instead of the default description, e.g. why sign-in is needed. */
  reason?: string
  onSuccess: () => void
}) {
  // The provider re-keys this component on every open, so each opening starts fresh in initialMode.
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [busy, setBusy] = useState(false)

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{COPY[mode].title}</DialogTitle>
          <DialogDescription>{reason ?? COPY[mode].description}</DialogDescription>
        </DialogHeader>
        {/* keyed: switching modes starts a fresh form */}
        {mode === "signin" ? (
          <SignInForm key="signin" onBusyChange={setBusy} onSuccess={onSuccess} />
        ) : (
          <RegisterForm key="register" onBusyChange={setBusy} onSuccess={onSuccess} />
        )}
        <p className="text-center text-sm text-muted-foreground">
          {mode === "signin" ? "New here?" : "Already have an account?"}{" "}
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode(mode === "signin" ? "register" : "signin")}
            className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none disabled:opacity-50"
          >
            {mode === "signin" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </DialogContent>
    </Dialog>
  )
}

type FormProps = { onBusyChange: (busy: boolean) => void; onSuccess: () => void }

function SignInForm({ onBusyChange, onSuccess }: FormProps) {
  const auth = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  })

  async function onSubmit(values: z.infer<typeof signInSchema>) {
    setServerError(null)
    onBusyChange(true)
    try {
      await auth.signIn(values.email, values.password)
      onBusyChange(false)
      onSuccess()
    } catch (error) {
      onBusyChange(false)
      setServerError(errorMessage(error, "Sign in failed"))
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
        <TextField control={form.control} name="password" label="Password" type="password" autoComplete="current-password" />
        {serverError && <FieldError>{serverError}</FieldError>}
        <SubmitButton pending={form.formState.isSubmitting} label="Sign In" pendingLabel="Signing In…" />
      </FieldGroup>
    </form>
  )
}

function RegisterForm({ onBusyChange, onSuccess }: FormProps) {
  const auth = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  })

  async function onSubmit(values: z.infer<typeof registerSchema>) {
    setServerError(null)
    onBusyChange(true)
    try {
      await auth.register(values.name.trim(), values.email, values.password)
      onBusyChange(false)
      toast.success(`Welcome, ${values.name.trim()}!`)
      onSuccess()
    } catch (error) {
      onBusyChange(false)
      setServerError(errorMessage(error, "Couldn’t create the account"))
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <TextField control={form.control} name="name" label="Name" autoComplete="name" placeholder="Shown on your listings…" />
        <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
        <TextField control={form.control} name="password" label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters…" />
        {serverError && <FieldError>{serverError}</FieldError>}
        <SubmitButton pending={form.formState.isSubmitting} label="Create Account" pendingLabel="Creating Account…" />
      </FieldGroup>
    </form>
  )
}

function TextField<T extends FieldValues>({
  control,
  name,
  label,
  type = "text",
  autoComplete,
  placeholder,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  type?: string
  autoComplete: string
  placeholder?: string
}) {
  const id = `auth-${name}`
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input
            id={id}
            type={type}
            autoComplete={autoComplete}
            spellCheck={type === "email" ? false : undefined}
            placeholder={placeholder}
            aria-invalid={fieldState.invalid}
            {...field}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  )
}

function SubmitButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
      {pending ? pendingLabel : label}
    </Button>
  )
}
