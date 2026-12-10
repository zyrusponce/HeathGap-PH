import { priorityClassMeta } from '../../utils/priorityMeta'
import type { BackendPriorityClass } from '../../services/healthgapApi'
import { Badge } from './Badge'

export function PriorityBadge({ classification }: { classification: BackendPriorityClass }) {
  const meta = priorityClassMeta[classification]
  return (
    <Badge
      dot
      style={{
        color: meta.color,
        backgroundColor: meta.background,
        borderColor: `${meta.color}33`,
      }}
    >
      {classification}
    </Badge>
  )
}
