import type { ReactNode } from "react"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

interface FormFieldProps {
  label: ReactNode
  /** id of the control, so clicking the label focuses it. */
  htmlFor?: string
  required?: boolean
  /** Helper text shown under the control when there is no error. */
  hint?: ReactNode
  error?: string
  className?: string
  children: ReactNode
}

/** Label, control, then either the error or the hint: the same in every form. */
export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  const messageId = htmlFor ? `${htmlFor}-message` : undefined
  return (
    <div className={cn("grid min-w-0 content-start gap-2", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children}
      {error ? (
        <p id={messageId} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** A titled group of fields inside a larger form. */
export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string
  description?: string
  children: ReactNode
  className?: string
}) {
  return (
    <fieldset className={cn("grid min-w-0 gap-4", className)}>
      <div className="space-y-0.5 border-b pb-2">
        <legend className="text-sm font-semibold text-foreground">{title}</legend>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </fieldset>
  )
}
