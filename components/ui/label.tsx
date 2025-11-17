import { clsx } from 'clsx';

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  optional?: boolean;
}

export function Label({ className, children, optional, ...props }: LabelProps) {
  return (
    <label
      className={clsx(
        'text-sm font-medium text-slate-700 flex items-center gap-1',
        className
      )}
      {...props}
    >
      {children}
      {optional ? (
        <span className="text-xs font-normal text-slate-400">(optional)</span>
      ) : null}
    </label>
  );
}
