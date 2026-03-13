'use client'

import ScheduleGrid from '@/components/schedule/ScheduleGrid'

export default function DeliverySchedulePage() {
  return (
    <ScheduleGrid
      mode="delivery"
      title="Delivery Schedule"
      subtitle="Manage delivery assignments for completed orders"
    />
  )
}
