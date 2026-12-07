import { EventEmitter, once } from 'node:events'
import { setTimeout } from 'node:timers/promises'

export function createNotifier({ mode, delayMs, log }) {
  if (!['async', 'blocking'].includes(mode)) throw new Error('Invalid NOTIFICATION_MODE.')
  if (!Number.isSafeInteger(delayMs) || delayMs < 0) throw new Error('Invalid NOTIFICATION_DELAY_MS.')
  const emitter = new EventEmitter()

  function record(event, task) {
    log({
      event, mode, taskId: task.id, title: task.title,
      assignedUser: task.assignedTo?.name ?? task.assignedTo,
      createdAt: task.createdAt, timestamp: new Date().toISOString(),
    })
  }

  emitter.on('task-created', (task, response, onComplete) => {
    const notify = async () => {
      await setTimeout(delayMs)
      record('notification-completed', task)
    }

    if (mode === 'blocking') {
      notify().then(onComplete.resolve, onComplete.reject)
      return
    }

    // Start the asynchronous work only after the HTTP response has flushed.
    Promise.race([once(response, 'finish'), once(response, 'close')])
      .then(notify)
      .catch((error) => console.error('Task notification failed:', error.message))
  })

  return {
    afterSave(task, response) {
      response.once('finish', () => record('response-finished', task))
      if (mode === 'blocking') {
        return new Promise((resolve, reject) => {
          emitter.emit('task-created', task, response, { resolve, reject })
        })
      }
      emitter.emit('task-created', task, response)
    },
  }
}
