import { forwardRef } from 'react';
import { clsx } from 'clsx';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement> {
  multiline?: boolean;
}

export const Input = forwardRef<
  HTMLInputElement & HTMLTextAreaElement,
  InputProps
>(({ className, multiline = false, ...props }, ref) => {
  const baseStyles =
    'flex w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:cursor-not-allowed disabled:opacity-60 placeholder:text-slate-400';

  if (multiline) {
    return (
      <textarea
        ref={ref as never}
        className={clsx(baseStyles, 'min-h-[120px]', className)}
        {...props}
      />
    );
  }

  return (
    <input ref={ref as never} className={clsx(baseStyles, className)} {...props} />
  );
});

Input.displayName = 'Input';
