import { randomUUID } from 'node:crypto'

export function createMemoryStore() {
  const users = new Map()
  const tasks = new Map()

  return {
    createUser(fields) {
      if (users.has(fields.email)) throw Object.assign(new Error('Duplicate email'), { code: 11000 })
      const user = { ...fields, id: randomUUID() }
      users.set(user.email, user)
      return user
    },
    findUser: (email) => users.get(email),
    findAssignee: (id) => [...users.values()].find((user) => user.id === id),
    listTasks: () => [...tasks.values()],
    createTask(fields) {
      const task = {
        id: randomUUID(), priority: 'medium', status: 'pending', ...fields, createdAt: new Date(),
      }
      tasks.set(task.id, task)
      return task
    },
    updateTask(id, fields, onWrite) {
      if (!tasks.has(id)) return null
      const task = { ...tasks.get(id), ...fields }
      tasks.set(id, task)
      onWrite()
      return task
    },
    deleteTask: (id) => tasks.delete(id),
  }
}
