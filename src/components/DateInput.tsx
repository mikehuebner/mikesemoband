import { startOfToday } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { useState, type ComponentProps } from 'react';

import { Calendar } from '@/components/ui/calendar';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

// A text field with a calendar button (shadcn's "Input" date picker). The value
// stays plain text, so "sometime in June" is fine too; picking a day writes it
// out as "Sat, March 14, 2027". Arrow Down in the field opens the calendar.
export function DateInput({
  value,
  onPick,
  className,
  disabled,
  ...input
}: Omit<ComponentProps<'input'>, 'value'> & {
  value: string;
  onPick: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>();
  // Read when the calendar opens, not while rendering.
  const [today, setToday] = useState<Date>();
  const picked = toDate(value);

  const show = (next: boolean) => {
    if (next) {
      setToday(startOfToday());
      setMonth(picked ?? new Date());
    }
    setOpen(next);
  };

  return (
    <InputGroup className={className}>
      <InputGroupInput
        {...input}
        value={value}
        disabled={disabled}
        placeholder="Pick a date or type one"
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            show(true);
          }
        }}
      />
      <InputGroupAddon align="inline-end">
        <Popover open={open} onOpenChange={show}>
          <PopoverTrigger
            render={<InputGroupButton variant="ghost" size="icon-sm" aria-label="Pick a date" disabled={disabled} />}
          >
            <CalendarIcon />
          </PopoverTrigger>
          <PopoverContent
            aria-label="Pick a date"
            className="w-auto overflow-hidden border-2 border-ink p-0 shadow-[3px_3px_0_var(--ink)] ring-0"
            align="end"
            alignOffset={-8}
            sideOffset={10}
          >
            <Calendar
              mode="single"
              selected={picked}
              month={month}
              onMonthChange={setMonth}
              startMonth={today}
              disabled={today && { before: today }}
              onSelect={(day) => {
                if (day) onPick(format(day));
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
    </InputGroup>
  );
}

const format = (day: Date) =>
  day.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

// The day the text names, if the browser reads it as today or later. Only used to
// open the calendar there; Chrome reads "June 5" as 2001, which this drops.
// "2027-03-14" alone would parse as UTC midnight (the 13th here), so read it as local.
function toDate(text: string) {
  const t = text.trim();
  const day = new Date(/^\d{4}-\d\d-\d\d$/.test(t) ? `${t}T00:00` : t);
  return day >= startOfToday() ? day : undefined;
}
