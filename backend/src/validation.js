export class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function fieldError(message) {
  throw new HttpError(400, 'INVALID_INPUT', message)
}

const taskKeys = ['title', 'description', 'assignedTo', 'priority', 'status']

export function readTaskFields(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    fieldError('Provide a JSON object containing task fields.')
  }
  const keys = Object.keys(body)
  if (keys.length === 0 || keys.some((key) => !taskKeys.includes(key))) {
    fieldError('Provide supported task fields.')
  }

  const fields = {}
  for (const key of ['title', 'assignedTo']) {
    if (partial && !Object.hasOwn(body, key)) continue
    if (typeof body[key] !== 'string' || !body[key].trim()) {
      fieldError(`${key} is required and must be a nonempty string.`)
    }
    fields[key] = body[key].trim()
  }

  if (Object.hasOwn(body, 'description')) {
    if (typeof body.description !== 'string') fieldError('description must be a string.')
    fields.description = body.description.trim()
  }
  if (Object.hasOwn(body, 'priority')) {
    if (!['low', 'medium', 'high'].includes(body.priority)) fieldError('Invalid priority.')
    fields.priority = body.priority
  }
  if (Object.hasOwn(body, 'status')) {
    if (!['pending', 'in_progress', 'completed'].includes(body.status)) fieldError('Invalid status.')
    fields.status = body.status
  }
  return fields
}
