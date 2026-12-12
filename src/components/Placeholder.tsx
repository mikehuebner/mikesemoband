import { cn } from 'cn'

// Dashed box marking where real photos or video will go.
export function Placeholder({
  label,
  className,
}: {
  label: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-lg border-2 border-dashed border-ink/50 bg-muted/60 p-4 text-center text-sm text-muted-foreground',
        className,
      )}
    >
      {label}
    </div>
  )
}
