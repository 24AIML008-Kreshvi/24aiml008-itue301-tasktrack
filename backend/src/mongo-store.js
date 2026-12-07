import mongoose from 'mongoose'

export async function connectMongoStore(uri, options = {}) {
  if (!uri) throw new Error('MONGO_URI is required.')
  const connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 4000, ...options })
  try {
    await connection.asPromise()
    const User = connection.model('User', new mongoose.Schema({
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      passwordHash: { type: String, required: true },
    }))
    const Task = connection.model('Task', new mongoose.Schema({
      title: { type: String, required: true },
      description: String,
      assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
      status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending' },
      createdAt: { type: Date, default: Date.now },
    }))
    await User.init()

    function presentTask(doc, assignee) {
      const { _id, __v, assignedTo, ...fields } = doc.toObject()
      return {
        id: String(_id),
        ...fields,
        assignedTo: assignee ?? (assignedTo && { id: String(assignedTo._id), name: assignedTo.name, email: assignedTo.email }),
      }
    }

    return {
      async createUser(fields) {
        return User.create(fields)
      },
      async findUser(email) {
        return User.findOne({ email })
      },
      async findAssignee(id) {
        if (!mongoose.isObjectIdOrHexString(id)) return null
        const user = await User.findById(id).select('name email')
        return user && { id: user.id, name: user.name, email: user.email }
      },
      async listTasks() {
        const docs = await Task.find().sort({ createdAt: -1 }).populate('assignedTo', 'name email')
        return docs.map((doc) => presentTask(doc))
      },
      async createTask(fields, assignee) {
        const doc = await Task.create(fields)
        return presentTask(doc, assignee)
      },
      async updateTask(id, fields, onWrite) {
        if (!mongoose.isObjectIdOrHexString(id)) return null
        const doc = await Task.findByIdAndUpdate(id, fields, { returnDocument: 'after', runValidators: true })
        if (!doc) return null
        onWrite()
        await doc.populate('assignedTo', 'name email')
        return presentTask(doc)
      },
      async deleteTask(id) {
        if (!mongoose.isObjectIdOrHexString(id)) return false
        const result = await Task.deleteOne({ _id: id })
        return result.deletedCount === 1
      },
      async removeTestUser(id) {
        await Task.deleteMany({ assignedTo: id })
        await User.deleteOne({ _id: id })
      },
      close: () => connection.close(),
    }
  } catch (error) {
    await connection.close()
    throw error
  }
}
