import { cn } from 'cn';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';

import { Switch } from '@/components/ui/switch';
import { HOVER_WASH, usePress } from '@/lib/list-motion';

// A row in a list with a toggle switch at the end. The row is a label, so tapping the song
// name flips the switch too, which is easier to hit on a phone.
export function SwitchRow({
  on,
  note,
  disabled,
  onClick,
  className,
  children,
}: {
  on: boolean;
  note?: string;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  const press = usePress();
  return (
    <motion.label
      {...(disabled ? {} : press)}
      className={cn(
        'flex w-full cursor-pointer items-center gap-3 px-2 py-2 transition-colors has-disabled:cursor-default',
        !disabled && HOVER_WASH,
        className,
      )}
    >
      <span className={cn('flex-1', !on && 'text-muted-foreground')}>
        {children}
        {note && <span className="block text-sm">{note}</span>}
      </span>
      <Switch size="lg" checked={on} disabled={disabled} onCheckedChange={onClick} />
    </motion.label>
  );
}
