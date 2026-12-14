import { History } from 'lucide-react'
import { useActivity } from '@/core/activity/activityStore'
import { Badge, Card, EmptyState, PersonChip } from '@/components/ui'
import { PageHeader } from '@/layout/PageHeader'
import { formatDate } from '@/core/utils'

export function ActivityPage() {
  const entries = useActivity((s) => s.entries)
  return (
    <>
      <PageHeader
        title="Activity log"
        description="Every change made in the app, across all modules"
        icon={History}
        tone="gray"
      />
      <div className="px-8 py-6">
        <Card padded={false}>
          {entries.length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="Changes made anywhere in the app will appear here."
            />
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-500">
                  <th className="px-4 py-2 font-medium">When</th>
                  <th className="px-4 py-2 font-medium">Who</th>
                  <th className="px-4 py-2 font-medium">Module</th>
                  <th className="px-4 py-2 font-medium">Action</th>
                  <th className="px-4 py-2 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2 text-ink-500">{formatDate(e.at, 'd MMM, HH:mm')}</td>
                    <td className="px-4 py-2">
                      <PersonChip userId={e.userId} />
                    </td>
                    <td className="px-4 py-2">
                      <Badge tone="blue">{e.module}</Badge>
                    </td>
                    <td className="px-4 py-2">
                      {e.action} <span className="text-ink-400">{e.entity}</span>
                    </td>
                    <td className="px-4 py-2 text-ink-500">{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  )
}
