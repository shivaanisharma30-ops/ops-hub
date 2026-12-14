import { Badge, Card } from '@/components/ui'
import { intervalLabel, REMINDER_CATEGORIES } from '@/core/reminders/categories'
import { useReminders } from '@/core/reminders/reminderStore'

export function CategoriesPage() {
  const items = useReminders((s) => s.items)
  return (
    <Card title="Default alert intervals by category" padded={false}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-500">
            <th className="px-4 py-2 font-medium">Category</th>
            <th className="px-4 py-2 font-medium">Alerts before due date</th>
            <th className="px-4 py-2 text-right font-medium">Open reminders</th>
          </tr>
        </thead>
        <tbody>
          {REMINDER_CATEGORIES.map((c) => (
            <tr key={c.id} className="border-b border-line last:border-0">
              <td className="px-4 py-2.5 font-medium">{c.label}</td>
              <td className="px-4 py-2.5">
                <div className="flex flex-wrap gap-1">
                  {c.intervals.map((i) => (
                    <Badge key={i} tone="blue">
                      {intervalLabel(i)}
                    </Badge>
                  ))}
                </div>
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums">
                {items.filter((r) => r.category === c.id && r.status === 'open').length}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
