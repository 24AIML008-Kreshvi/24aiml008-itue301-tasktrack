import React, { useContext, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Tasks, { initialTasks } from './Tasks.jsx'
import { Activity, Dashboard } from '#route-pages'

import { AuthContext } from './AuthContext.js'

function NavBar({ user, onLogout }) {
  return (
    <header className="topbar">
      <nav aria-label="Main navigation">
        <Link className="brand" to="/">TaskTrack</Link>
        {user ? (
          <>
            <NavLink to="/tasks">Tasks</NavLink>
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/activity">Activity</NavLink>
            <button className="secondary" onClick={onLogout}>Log out</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Register</NavLink>
          </>
        )}
      </nav>
    </header>
  )
}

function ProtectedRoutes() {
  const { token } = useContext(AuthContext)
  const { pathname } = useLocation()

  return token ? <Outlet /> : <Navigate to="/login" state={{ from: pathname }} replace />
}

function Login() {
  const { token, startDemo } = useContext(AuthContext)
  const { state } = useLocation()

  if (token) {
    const destination = ['/tasks', '/dashboard', '/activity'].includes(state?.from)
      ? state.from : '/tasks'
    return <Navigate to={destination} replace />
  }

  return (
    <section className="panel auth">
      <h1>Log in</h1>
      <p>Start a temporary session to try the task board.</p>
      <button onClick={startDemo}>Start demo session</button>
    </section>
  )
}

function Register() {
  return (
    <section className="panel auth">
      <h1>Register</h1>
      <p>Account registration will be available when the API is connected.</p>
    </section>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [tasks, setTasks] = useState(initialTasks)
  const user = session?.user ?? null
  const token = session?.token ?? null

  function startDemo() {
    setTasks(initialTasks)
    setSession({ user: { name: 'Demo Member' }, token: 'local-demo-session' })
  }

  return (
    <AuthContext.Provider value={{ user, token, startDemo }}>
      <NavBar user={user} onLogout={() => setSession(null)} />
      <main>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/tasks" element={<Tasks tasks={tasks} setTasks={setTasks} />} />
            <Route path="/dashboard" element={<Dashboard tasks={tasks} />} />
            <Route path="/activity" element={<Activity tasks={tasks} />} />
          </Route>
          <Route path="*" element={<Navigate to="/tasks" replace />} />
        </Routes>
      </main>
    </AuthContext.Provider>
  )
}
