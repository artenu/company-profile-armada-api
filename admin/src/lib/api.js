// Every call goes to the same origin as the page, so the browser sends the session cookie itself.

export class ApiError extends Error {
  constructor(status, messages) {
    super(messages.join('\n'))
    this.status = status
    this.messages = messages
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const isFile = body instanceof FormData
  const response = await fetch(`/api${path}`, {
    method,
    headers: body && !isFile ? { 'Content-Type': 'application/json' } : undefined,
    body: body && !isFile ? JSON.stringify(body) : body,
  })
  if (response.status === 204) return null

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    // NestJS sends `message` as one string, or as a list for validation errors.
    const messages = [data.message ?? `Request failed (${response.status})`].flat()
    throw new ApiError(response.status, messages)
  }
  return data
}

export const api = {
  signIn: (email, password) =>
    request('/auth/sign-in', { method: 'POST', body: { email, password } }),
  signOut: () => request('/auth/sign-out', { method: 'POST' }),
  me: () => request('/auth/me'),

  listArticles: () => request('/admin/articles'),
  getArticle: (id) => request(`/admin/articles/${id}`),
  createArticle: (article) => request('/admin/articles', { method: 'POST', body: article }),
  updateArticle: (id, article) =>
    request(`/admin/articles/${id}`, { method: 'PUT', body: article }),
  deleteArticle: (id) => request(`/admin/articles/${id}`, { method: 'DELETE' }),
  publish: () => request('/admin/publish', { method: 'POST' }),

  uploadImage: (file) => {
    const form = new FormData()
    form.append('image', file)
    return request('/admin/uploads', { method: 'POST', body: form })
  },
}
