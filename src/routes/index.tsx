import { createFileRoute } from '@tanstack/react-router'
import { BandsintownWidget } from '#/components/BandsintownWidget'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-4xl font-bold">Mike's Emo Band</h1>
      <h2 className="mt-8 mb-4 text-2xl font-semibold">Upcoming shows</h2>
      <BandsintownWidget />
    </main>
  )
}
