// The booking form on /book: three short steps, then Turnstile and Send.
// Posts to /api/contact (src/server/contact.ts), which re-checks everything with
// the same rules (src/lib/contact.ts).
import { useForm, useSelector } from '@tanstack/react-form'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { DateInput } from '#/components/DateInput'
import { Button, buttonVariants } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import {
  contactSchema,
  isGig,
  KIND,
  LIMITS,
  needsMessage,
  TURNSTILE_ACTION,
  validateContact,
  type ContactField,
  type ContactInput,
  type ContactRequest,
  type ContactResponse,
  type Kind,
} from '#/lib/contact'
import { useTheme } from '#/lib/theme'

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

let scriptLoad: Promise<Turnstile> | undefined
// Load api.js once per page, straight from Cloudflare (their docs: never proxy or cache it).
function loadTurnstile() {
  scriptLoad ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile)
    const s = document.createElement('script')
    s.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () =>
      window.turnstile
        ? resolve(window.turnstile)
        : reject(new Error('turnstile missing'))
    s.onerror = () => {
      scriptLoad = undefined
      reject(new Error('turnstile failed to load'))
    }
    document.head.appendChild(s)
  })
  return scriptLoad
}

let keyLoad: Promise<string> | undefined
// Fetched once per page, so toggling the theme doesn't ask again.
function loadSiteKey() {
  keyLoad ??= fetch('/api/contact', { headers: { Accept: 'application/json' } })
    .then((res) => res.json() as Promise<{ siteKey?: string }>)
    .then(({ siteKey }) => {
      if (!siteKey) throw new Error('no site key configured')
      return siteKey
    })
    .catch((err: unknown) => {
      keyLoad = undefined
      throw err
    })
  return keyLoad
}

type Step = 'kind' | 'details' | 'you'
const STEPS: Step[] = ['kind', 'details', 'you']
// The fields each step owns: checked on Continue, and used to find the step behind a server error.
const OWNS: Record<Step, ContactField[]> = {
  kind: ['kind'],
  details: ['when', 'where', 'message'],
  you: ['name', 'email'],
}
const EMPTY: ContactInput = {
  kind: '',
  when: '',
  where: '',
  message: '',
  name: '',
  email: '',
}
const FIELD = 'h-11 border-2 border-ink bg-card text-base'

export function BookingForm() {
  // Every change re-runs the shared rules over the whole form. Errors show once a
  // field is touched: typed in, or checked by Continue.
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onChange: contactSchema },
  })
  const values = useSelector(form.store, (s) => s.values)
  const meta = useSelector(form.store, (s) => s.fieldMeta)
  const errorOf = (f: ContactField) =>
    meta[f]?.isTouched
      ? ((meta[f].errors[0] as { message?: string } | undefined)?.message ??
        '')
      : ''
  const [step, setStep] = useState<Step>('kind')
  const [website, setWebsite] = useState('') // honeypot
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>(
    'idle',
  )
  const [notice, setNotice] = useState('')
  const [token, setToken] = useState('')
  const [widgetError, setWidgetError] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)

  const at = STEPS.indexOf(step)
  const last = step === 'you'
  const sending = status === 'sending'
  const sent = status === 'sent'
  const gig = isGig(values.kind)
  const theme = useTheme()

  // Rendered from the first step (hidden until the last) so the token is usually
  // ready by then. Keyed on `sent`: sending → error keeps the widget and resets it.
  // Re-rendered when the theme toggle flips, so it matches the page.
  useEffect(() => {
    if (sent || !theme) return
    let cancelled = false
    ;(async () => {
      try {
        const [siteKey, ts] = await Promise.all([loadSiteKey(), loadTurnstile()])
        if (cancelled || !box.current) return
        widget.current = ts.render(box.current, {
          sitekey: siteKey,
          action: TURNSTILE_ACTION,
          theme,
          size: 'flexible',
          callback: (t: string) => {
            setToken(t)
            setWidgetError('')
          },
          'expired-callback': () => setToken(''),
          'error-callback': () => {
            setToken('')
            setWidgetError(
              'The "are you human" check hit a snag. It will retry; reload if it keeps failing.',
            )
          },
        })
      } catch {
        if (!cancelled)
          setWidgetError(
            "The form can't send right now. Try again later, or email us.",
          )
      }
    })()
    return () => {
      cancelled = true
      if (widget.current) window.turnstile?.remove(widget.current)
      widget.current = null
      setToken('')
    }
  }, [sent, theme])

  // Touches `fields` so their errors show, and returns the ones with an error.
  const check = (fields: ContactField[]) => {
    for (const f of fields)
      form.setFieldMeta(f, (m) => ({ ...m, isTouched: true }))
    form.validate('change')
    return fields.filter((f) => form.getFieldMeta(f)?.errors.length)
  }

  // Focus follows the step: the field to fix, else the first field on desktop, else
  // the heading (so phones don't pop the keyboard up on every step).
  function go(to: Step, field?: ContactField) {
    setStep(to)
    requestAnimationFrame(() => {
      const panel = document.getElementById(`bk-step-${to}`)
      const el = field
        ? document.getElementById(`bk-${field}`)
        : matchMedia('(pointer: fine)').matches
          ? panel?.querySelector<HTMLElement>('input, textarea, button')
          : panel?.querySelector<HTMLElement>('h2')
      el?.focus({ preventScroll: true })
      panel?.scrollIntoView({
        block: 'nearest',
        // An explicit behavior overrides the reduced-motion `scroll-behavior` in CSS.
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      })
    })
  }

  // Show the first step with an error, focus its field and jiggle what's wrong there.
  function reveal(bad: ContactField[]) {
    const to = STEPS.find((s) => OWNS[s].some((f) => bad.includes(f)))
    if (!to) return
    const here = OWNS[to].filter((f) => bad.includes(f))
    go(to, here[0])
    requestAnimationFrame(() => {
      for (const f of here) jiggle(document.getElementById(`bk-${f}`))
    })
  }

  function pick(kind: Kind) {
    form.setFieldValue('kind', kind)
    go('details')
  }

  function next() {
    if (sending) return
    if (last) return void submit()
    const bad = check(OWNS[step])
    if (bad.length) return reveal(bad)
    go(STEPS[at + 1])
  }

  async function submit() {
    const bad = check(STEPS.flatMap((s) => OWNS[s]))
    const { data, valid } = validateContact(values)
    if (!valid) return reveal(bad)
    if (!token) {
      // Keep a load failure's message: it says more than this one would.
      setWidgetError((e) => e || 'Finish the "are you human" check first.')
      jiggle(box.current)
      return
    }

    setStatus('sending')
    setNotice('')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          ...data,
          token,
          website,
        } satisfies ContactRequest),
      })
      const body = (await res
        .json()
        .catch(() => null)) as ContactResponse | null
      if (res.ok && body?.ok) {
        setToken('') // spent
        setStatus('sent')
        return
      }
      if (body && !body.ok && body.fields) {
        const fields = body.fields
        const bad = Object.keys(fields) as ContactField[]
        // Marked as the form's own errors so the next change re-checks them.
        for (const f of bad) {
          form.setFieldMeta(f, (m) => ({
            ...m,
            isTouched: true,
            errorMap: { ...m.errorMap, onChange: [{ message: fields[f] }] },
            errorSourceMap: { ...m.errorSourceMap, onChange: 'form' },
          }))
        }
        reveal(bad)
      }
      setNotice(
        body && !body.ok
          ? body.error
          : `Something went wrong (${res.status}). Try again.`,
      )
      setStatus('error')
    } catch {
      setNotice("Couldn't reach us. Check your connection and try again.")
      setStatus('error')
    }
    // Tokens are single use: any server answer spends it.
    setToken('')
    if (widget.current) window.turnstile?.reset(widget.current)
  }

  // Props for a text field: value, change, limits and its error wiring.
  const field = (name: Exclude<ContactField, 'kind'>) => ({
    id: `bk-${name}`,
    name,
    value: values[name],
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => form.setFieldValue(name, e.target.value),
    maxLength: LIMITS[name],
    disabled: sending,
    'aria-invalid': errorOf(name) ? true : undefined,
    'aria-describedby': errorOf(name) ? `bk-${name}-err` : undefined,
  })

  const done = sent && (
    <div
      role="status"
      className="flex animate-in flex-col items-start gap-3 py-4 duration-500 fade-in zoom-in-95 motion-reduce:animate-none"
    >
      <h2 className="font-display text-3xl">
        <span className="inline-block animate-scrawl motion-reduce:animate-none">
          <span className="highlight animate-swipe motion-reduce:animate-none">
            Got it!
          </span>
        </span>
      </h2>
      <p className="text-lg">
        Thanks, {values.name.trim()}. We&apos;ll write back to{' '}
        <strong>{values.email.trim()}</strong> soon.
      </p>
      <Link to="/" className={cn(buttonVariants({ size: 'lg' }), 'mt-2')}>
        Back home
      </Link>
    </div>
  )

  const title: Record<Step, string> = {
    kind: "What's the occasion?",
    details: gig ? 'Tell us about it' : "What's on your mind?",
    you: 'Where do we write back?',
  }

  // Every step stays mounted, parked off to the left (done) or right (to come),
  // so moving forward slides the whole row left and going back slides it right.
  // Only the current one takes up room, and the row's height springs between steps.
  const panel = (s: Step, body: ReactNode) => {
    const i = STEPS.indexOf(s)
    return (
      <div
        id={`bk-step-${s}`}
        inert={i !== at}
        className={cn(
          'flex flex-col gap-4 duration-300 ease-out motion-reduce:transition-none',
          // Leaving keeps `visible` until it has faded; arriving turns visible at
          // once so its field can take focus straight away, and its rows rise in
          // one after another as the card grows to fit them.
          i === at
            ? 'stagger-in transition-[translate,opacity]'
            : 'pointer-events-none invisible absolute inset-x-2 top-2 opacity-0 transition-[translate,opacity,visibility]',
          i < at && '-translate-x-16',
          i > at && 'translate-x-16',
        )}
      >
        <h2 tabIndex={-1} className="font-display text-2xl outline-none">
          <span className="sr-only">
            Step {i + 1} of {STEPS.length}:{' '}
          </span>
          {title[s]}
        </h2>
        {body}
      </div>
    )
  }

  return (
    <AutoHeight change={sent}>
      {done || (
        <form
          noValidate
          aria-busy={sending}
          onSubmit={(e) => {
            e.preventDefault()
            next()
          }}
          // ⌘/Ctrl+Enter moves on from anywhere, including the message box,
          // where a plain Enter adds a new line.
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return
            if (e.nativeEvent.isComposing) return
            e.preventDefault()
            next()
          }}
          className="relative flex flex-col gap-5"
        >
          {/* The bar is the only visible progress; screen readers get the step count.
              The fill slides in from the left (translate, not width, so it stays on the GPU). */}
          <div
            aria-hidden
            className="h-2.5 overflow-hidden rounded-full border-2 border-ink"
          >
            <div
              className="h-full rounded-full bg-highlighter transition-[translate] duration-500 ease-out motion-reduce:transition-none"
              style={{ translate: `${((at + 1) / STEPS.length - 1) * 100}%` }}
            />
          </div>

          <AutoHeight change={step}>
            {panel(
              'kind',
              <>
                <div
                  id="bk-kind"
                  aria-describedby={errorOf('kind') ? 'bk-kind-err' : undefined}
                  tabIndex={-1}
                  role="group"
                  aria-label={title.kind}
                  className="grid gap-2.5 outline-none sm:grid-cols-2"
                >
                  {(Object.keys(KIND) as Kind[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={values.kind === k}
                      onClick={() => pick(k)}
                      className={cn(
                        'rounded-lg border-2 border-ink px-4 py-3 text-left font-display text-lg tracking-wide shadow-[3px_3px_0_var(--ink)] transition-[background-color,translate,box-shadow] outline-none hover:-translate-y-0.5 hover:shadow-[4px_5px_0_var(--ink)] focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px active:shadow-[1px_1px_0_var(--ink)] motion-reduce:transition-none',
                        values.kind === k
                          ? 'bg-highlighter text-ink'
                          : 'bg-card hover:bg-muted',
                      )}
                    >
                      {KIND[k]}
                    </button>
                  ))}
                </div>
                <ErrorLine id="bk-kind-err" text={errorOf('kind')} closed="-mt-4" />
              </>,
            )}
            {panel(
              'details',
              <>
                {gig && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="When?" optional htmlFor="bk-when">
                      <DateInput
                        {...field('when')}
                        onPick={(text) => form.setFieldValue('when', text)}
                        className={FIELD}
                      />
                      <ErrorLine id="bk-when-err" text={errorOf('when')} />
                    </Field>
                    <Field label="Where?" optional htmlFor="bk-where">
                      <Input
                        {...field('where')}
                        placeholder="Venue, neighborhood or city"
                        className={FIELD}
                      />
                      <ErrorLine id="bk-where-err" text={errorOf('where')} />
                    </Field>
                  </div>
                )}
                <Field
                  label={
                    needsMessage(values.kind) ? 'Your message' : 'Anything else?'
                  }
                  optional={!needsMessage(values.kind)}
                  htmlFor="bk-message"
                >
                  <Textarea
                    {...field('message')}
                    placeholder={
                      values.kind === 'hi'
                        ? 'Say hi, request a song, tell us about your emo phase…'
                        : values.kind === 'other'
                          ? 'Tell us what you have in mind…'
                          : 'Set length, other bands on the bill, budget, sound system…'
                    }
                    className={cn(FIELD, 'h-36 resize-none [field-sizing:fixed]')}
                  />
                  <ErrorLine id="bk-message-err" text={errorOf('message')} />
                </Field>
              </>,
            )}
            {panel(
              'you',
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" htmlFor="bk-name">
                    <Input
                      {...field('name')}
                      autoComplete="name"
                      className={FIELD}
                    />
                    <ErrorLine id="bk-name-err" text={errorOf('name')} />
                  </Field>
                  <Field label="Email" htmlFor="bk-email">
                    <Input
                      {...field('email')}
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      className={FIELD}
                    />
                    <ErrorLine id="bk-email-err" text={errorOf('email')} />
                  </Field>
                </div>
                <Recap values={values} onChange={() => go('kind')} />
                {/* Mounted with the step from the start, so the check can finish while people type. */}
                <div className="flex flex-col gap-1">
                  <div ref={box} className="min-h-[65px]" />
                  <ErrorLine text={widgetError} alert closed="-mt-1" />
                </div>
              </>,
            )}
          </AutoHeight>

          {/* Honeypot: hidden from people and screen readers; bots that fill every field get dropped. */}
          <div aria-hidden className="absolute -left-[10000px] size-px overflow-hidden">
            <label>
              Website
              <input
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </label>
          </div>

          {/* Step 1 moves on as soon as you pick, so it needs no buttons. */}
          {at > 0 && (
            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={sending}
                onClick={() => go(STEPS[at - 1])}
              >
                Back
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={sending}
                className="min-w-32 text-lg"
              >
                {sending ? 'Sending…' : last ? 'Send it!' : 'Next'}
              </Button>
            </div>
          )}
          <ErrorLine
            text={status === 'error' ? notice : ''}
            alert
            closed="-mt-5"
          />
        </form>
      )}
    </AutoHeight>
  )
}

function Field({
  label,
  htmlFor,
  optional,
  children,
}: {
  label: string
  htmlFor: string
  optional?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-base">
        {label}
        {optional && (
          <span className="font-normal text-muted-foreground">(optional)</span>
        )}
      </Label>
      {children}
    </div>
  )
}

// Always mounted, so a live region exists before its text does and the line can
// open and close its height. While closing it keeps the last message (hidden from
// screen readers) so there's something to fold away. `closed` cancels the parent's
// gap, so a hidden line takes no room. A new message scribbles in again.
function ErrorLine({
  id,
  text,
  alert,
  closed = '-mt-1.5',
}: {
  id?: string
  text: string
  alert?: boolean
  closed?: string
}) {
  const [last, setLast] = useState(text)
  if (text && text !== last) setLast(text)
  return (
    <div
      className={cn(
        'grid transition-[grid-template-rows,margin,opacity] duration-300 ease-out motion-reduce:transition-none',
        text ? 'grid-rows-[1fr]' : cn('grid-rows-[0fr] opacity-0', closed),
      )}
    >
      <p
        id={id}
        role={alert ? 'alert' : undefined}
        className="min-h-0 overflow-hidden font-display text-base text-destructive"
      >
        {text ? (
          <span
            key={text}
            className="inline-block origin-left animate-scrawl motion-reduce:animate-none"
          >
            {text}
          </span>
        ) : (
          <span aria-hidden>{last}</span>
        )}
      </p>
    </div>
  )
}

// Springs to its content's new height when `change` changes (a new step, the
// thank-you note), so whatever sits below rides along instead of jumping. The rest
// of the time it's plain auto height: content that animates its own height (an
// error line opening) is followed exactly, not chased. A spring, not a CSS
// transition, so a change mid-flight retargets without losing speed.
// `overflow-clip`, not hidden: a hidden box can still be scrolled by
// scrollIntoView or focus. The padding (cancelled by the negative margin) keeps
// shadows and focus rings unclipped; `relative` anchors parked step panels.
function AutoHeight({
  change,
  children,
}: {
  change: unknown
  children: ReactNode
}) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const hold = useRef<() => void>(null)
  useEffect(() => {
    const box = outer.current
    const el = inner.current
    if (!box || !el) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let height = el.offsetHeight
    let target = height
    let speed = 0
    let frame = 0
    let then = 0
    const step = (now: number) => {
      const dt = then ? Math.min((now - then) / 1000, 1 / 30) : 1 / 60
      then = now
      speed += (SPRING.stiffness * (target - height) - SPRING.damping * speed) * dt
      height += speed * dt
      if (Math.abs(target - height) < 0.5 && Math.abs(speed) < 10) {
        height = target
        speed = 0
        frame = 0
        box.style.height = '' // back to auto
      } else {
        box.style.height = `${height}px`
        frame = requestAnimationFrame(step)
      }
    }
    // Runs before paint, right after React swaps the content: pin the old height,
    // then spring to the new one.
    hold.current = () => {
      target = el.offsetHeight
      if (still.matches || (!frame && target === height)) {
        height = target
        return
      }
      box.style.height = `${height}px`
      if (!frame) {
        then = 0
        frame = requestAnimationFrame(step)
      }
    }
    const ro = new ResizeObserver(() => {
      target = el.offsetHeight
      if (!frame) height = target
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(frame)
      hold.current = null
    }
  }, [])
  useLayoutEffect(() => hold.current?.(), [change])
  return (
    <div ref={outer} className="-m-2 overflow-clip">
      <div ref={inner} className="relative p-2">
        {children}
      </div>
    </div>
  )
}

// Quick, settling with a small visible bounce (damping ratio ~0.7).
const SPRING = { stiffness: 520, damping: 32 }

const JIGGLE: Keyframe[] = [
  { transform: 'none' },
  { transform: 'translateX(-6px) rotate(-1.5deg)' },
  { transform: 'translateX(5px) rotate(1deg)' },
  { transform: 'translateX(-4px) rotate(-0.5deg)' },
  { transform: 'translateX(2px)' },
  { transform: 'none' },
]
// "Nope" wiggle on whatever needs fixing. Tailwind moves things with `translate`,
// not `transform`, so this never fights a hover or press style.
function jiggle(el: Element | null) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  el.animate(JIGGLE, { duration: 420, easing: 'ease-out' })
}

// What they're sending, in one line, with a way back to change it.
function Recap({
  values,
  onChange,
}: {
  values: ContactInput
  onChange: () => void
}) {
  if (!values.kind) return null
  const parts = [
    KIND[values.kind],
    ...(isGig(values.kind) ? [values.when, values.where] : []),
  ]
    .map((p) => p.trim())
    .filter(Boolean)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-2 border-dashed border-ink/40 px-3 py-2">
      <span className="text-sm text-muted-foreground">You&apos;re sending:</span>
      <span className="font-medium">{parts.join(' · ')}</span>
      <button
        type="button"
        onClick={onChange}
        className="ml-auto text-sm text-pen-purple underline underline-offset-4"
      >
        Change
      </button>
    </div>
  )
}
