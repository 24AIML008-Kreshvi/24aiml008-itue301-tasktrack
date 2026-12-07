import React from 'react'

export default function Dashboard({ tasks }) {
  const completed = tasks.filter((task) => task.status === 'completed').length
  return (
    <section className="panel">
      <h1>Dashboard</h1>
      <p>{tasks.length} total tasks</p>
      <p>{completed} completed</p>
      <p>{tasks.length - completed} open</p>
    </section>
  )
}
