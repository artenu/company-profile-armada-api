import { useState } from 'react'
import { api } from '@/lib/api'

// Uploads right away; the article stores the returned { src, width, height }.
export function CoverField({ cover, onChange }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function handleFile(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    setError('')
    try {
      onChange(await api.uploadImage(file))
    } catch (e) {
      setError(
        e.status === 413 ? 'The image is larger than 10 MB: make it smaller first.' : e.message,
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="cover-field">
      <div className="cover-preview">
        {cover ? <img src={cover.src} alt="" /> : <span className="muted">No cover image</span>}
      </div>
      <div>
        <label className="button">
          {uploading ? 'Uploading…' : cover ? 'Replace cover image' : 'Upload cover image'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFile}
            disabled={uploading}
            hidden
          />
        </label>
        <p className="hint">
          Landscape JPG, PNG or WebP, under 10 MB. Saved as WebP, at most 1600 px wide.
          {cover && ` Current: ${cover.width} × ${cover.height} px.`}
        </p>
        {error && <p className="alert small">{error}</p>}
      </div>
    </div>
  )
}
