import React from 'react'

export default function Activity({ tasks }) {
  return (
    <section className="panel">
      <h1>Activity</h1>
      {tasks.length > 0 ? (
        <ul>
          {[...tasks].reverse().map((task) => <li key={task.id}>{task.title}</li>)}
        </ul>
      ) : <p>No tasks yet.</p>}
    </section>
  )
}
