import React, { useContext, useState } from 'react'
import { AuthContext } from './AuthContext.js'

const statusLabels = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
}

export const initialTasks = [
  { id: 1, title: 'Draft project plan', assignedTo: 'Demo Member', priority: 'high', status: 'pending' },
  { id: 2, title: 'Set up repository', assignedTo: 'Demo Member', priority: 'medium', status: 'completed' },
]

function StatusFilter({ value, onChange }) {
  return (
    <label>
      Filter by status
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="all">All statuses</option>
        {Object.entries(statusLabels).map(([status, label]) => (
          <option key={status} value={status}>{label}</option>
        ))}
      </select>
    </label>
  )
}

function TaskCard({ task, onComplete }) {
  const completed = task.status === 'completed'
  return (
    <article className="panel task">
      <div className="row">
        <h2>{task.title}</h2>
        <span className={completed ? 'badge completed' : 'badge'}>{statusLabels[task.status]}</span>
      </div>
      <p>Assignee: {task.assignedTo}</p>
      <p>Priority: {task.priority}</p>
      {!completed && <button className="secondary" onClick={() => onComplete(task.id)}>Mark Complete</button>}
    </article>
  )
}

function TaskForm({ onAdd }) {
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const [priority, setPriority] = useState('medium')
  const valid = Boolean(title.trim() && assignee.trim())

  function submit(event) {
    event.preventDefault()
    if (valid) onAdd({ title: title.trim(), assignedTo: assignee.trim(), priority })
  }

  return (
    <form className="panel task-form" onSubmit={submit}>
      <label>Title<input required value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Assignee<input required value={assignee} onChange={(event) => setAssignee(event.target.value)} /></label>
      <label>
        Priority
        <select value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
        </select>
      </label>
      {title.trim() && <p aria-live="polite">Preview: {title.trim()}</p>}
      <button disabled={!valid}>Add task</button>
    </form>
  )
}

export default function Tasks({ tasks, setTasks }) {
  const { user } = useContext(AuthContext)
  const [showForm, setShowForm] = useState(false)
  const [status, setStatus] = useState('all')
  const visibleTasks = tasks.filter((task) => status === 'all' || task.status === status)

  function addTask(fields) {
    const task = { ...fields, id: crypto.randomUUID(), status: 'pending' }
    setTasks((current) => [...current, task])
    setShowForm(false)
    setStatus('all')
  }

  function completeTask(id) {
    setTasks((current) => current.map((task) =>
      task.id === id ? { ...task, status: 'completed' } : task))
  }

  return (
    <>
      <div className="row page-heading">
        <div><h1>Tasks</h1><p>Signed in as {user.name}</p></div>
        <button aria-expanded={showForm} onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Hide form' : 'New task'}
        </button>
      </div>
      {showForm && <TaskForm onAdd={addTask} />}
      <StatusFilter value={status} onChange={setStatus} />
      <div className="task-list">
        {visibleTasks.map((task) => <TaskCard key={task.id} task={task} onComplete={completeTask} />)}
        {visibleTasks.length === 0 && <p>No tasks match this status.</p>}
      </div>
    </>
  )
}
