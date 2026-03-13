'use client'

import ScheduleGrid from '@/components/schedule/ScheduleGrid'

export default function PickupSchedulePage() {
  return (
    <ScheduleGrid
      mode="pickup"
      title="Pickup Schedule"
      subtitle="Manage pickup assignments by date and time slot"
    />
  )
}
