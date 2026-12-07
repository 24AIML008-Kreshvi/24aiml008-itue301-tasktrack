import React, { lazy, Suspense } from 'react'

const DashboardPage = lazy(() => import('./Dashboard.jsx'))
const ActivityPage = lazy(() => import('./Activity.jsx'))

export function Dashboard(props) {
  return <Suspense fallback={<p role="status">Loading dashboard…</p>}><DashboardPage {...props} /></Suspense>
}

export function Activity(props) {
  return <Suspense fallback={<p role="status">Loading activity…</p>}><ActivityPage {...props} /></Suspense>
}
