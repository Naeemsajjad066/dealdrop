import { forwardRef, type ChangeEvent } from 'react';
import { Input, type InputProps } from '@/components/ui/input';
import { cn } from '@/lib/cn';

/** Formats digits into groups: "1234 5678 9012 3456" (max 19 chars with spaces). */
function formatCardDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

/** Strips spaces, returns digits only. */
export function cardDigitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

interface CardNumberInputProps extends Omit<InputProps, 'onChange' | 'value'> {
  value: string;
  onChange: (digits: string) => void;
}

const CardNumberInput = forwardRef<HTMLInputElement, CardNumberInputProps>(
  ({ value, onChange, className, ...props }, ref) => {
    function handleChange(e: ChangeEvent<HTMLInputElement>) {
      const digits = cardDigitsOnly(e.target.value);
      onChange(digits);
    }

    return (
      <Input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="cc-number"
        placeholder="1234 5678 9012 3456"
        maxLength={19}
        value={formatCardDisplay(value)}
        onChange={handleChange}
        className={cn('font-mono tracking-widest', className)}
        {...props}
      />
    );
  },
);
CardNumberInput.displayName = 'CardNumberInput';

export { CardNumberInput };
