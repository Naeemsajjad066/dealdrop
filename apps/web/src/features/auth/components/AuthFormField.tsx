import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';

interface AuthFormFieldProps {
  id: string;
  label: string;
  errorId?: string;
  errorMessage?: string;
  required?: boolean;
  children: ReactNode;
}

/**
 * Shared label + input + inline error wrapper for auth forms.
 */
export function AuthFormField({
  id,
  label,
  errorId,
  errorMessage,
  required = true,
  children,
}: AuthFormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {children}
      {errorMessage && (
        <p id={errorId ?? `${id}-error`} className="text-xs text-danger" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
