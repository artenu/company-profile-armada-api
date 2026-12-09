import { useEffect, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { BlockEditor } from '../components/BlockEditor'
import { CoverField } from '../components/CoverField'
import { formatDate, nextDay, todayInJakarta } from '../dates'
import { articleListPath } from '../listState'

const LANGUAGES = { en: 'English', id: 'Bahasa Indonesia' }
const EMPTY_TEXT = { title: '', category: '', excerpt: '', body: [] }
// The server's limits (src/articles/article.schema.ts), counted after trimming like the server does.
const TEXT_LIMITS = { title: 200, category: 80, excerpt: 600 }

function CharCount({ value = '', max }) {
  const length = value.trim().length
  const over = length > max
  return (
    <span className={over ? 'char-count over' : 'char-count'} aria-live={over ? 'polite' : 'off'}>
      {length} / {max}
      {over && ` · ${length - max} too many`}
    </span>
  )
}

function emptyArticle() {
  return {
    slug: '',
    date: todayInJakarta(),
    expiresOn: null,
    featured: false,
    status: 'draft',
    cover: null,
    en: EMPTY_TEXT,
    id: EMPTY_TEXT,
  }
}

// "ARMADA Hadiri Breakbulk Asia 2026!" → "armada-hadiri-breakbulk-asia-2026"
function toSlug(text) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}

export function ArticleEditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [article, setArticle] = useState(id ? null : emptyArticle)
  const [saved, setSaved] = useState(id ? null : JSON.stringify(emptyArticle()))
  const [locale, setLocale] = useState('en')
  const [errors, setErrors] = useState([])
  const [saving, setSaving] = useState(false)
  const [slugTouched, setSlugTouched] = useState(Boolean(id))
  // A published article keeps its slug: its URL is live (the API refuses a change too).
  const [slugLocked, setSlugLocked] = useState(false)
  const leaving = useRef(false)

  useEffect(() => {
    if (!id) return
    api.getArticle(id).then(
      (loaded) => {
        setArticle(loaded)
        setSaved(JSON.stringify(loaded))
        setSlugLocked(loaded.status === 'published')
      },
      (e) => setErrors(e.messages ?? [e.message]),
    )
  }, [id])

  const dirty = article !== null && JSON.stringify(article) !== saved
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (confirm('Leave this page? Your unsaved changes will be lost.')) blocker.proceed()
    else blocker.reset()
  }, [blocker])

  if (!article) {
    return errors.length > 0 ? <p className="alert">{errors.join('\n')}</p> : <p className="muted">Loading…</p>
  }

  const set = (field, value) => setArticle((a) => ({ ...a, [field]: value }))
  function setText(field, value) {
    setArticle((a) => {
      const next = { ...a, [locale]: { ...a[locale], [field]: value } }
      // A new article's slug follows its English title until the slug is edited by hand.
      if (locale === 'en' && field === 'title' && !slugTouched) next.slug = toSlug(value)
      return next
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors([])
    try {
      if (id) await api.updateArticle(id, article)
      else await api.createArticle(article)
      leaving.current = true
      navigate(articleListPath(), {
        state: { notice: 'Saved. Click "Publish to website" when you want it on the site.' },
      })
    } catch (e) {
      setErrors(e.messages ?? [e.message])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSaving(false)
    }
  }

  const text = article[locale]
  // Worked out here too, so the hint follows the date while it is being changed.
  const expiresOn = article.expiresOn || null
  const pastTakeDown = expiresOn !== null && expiresOn <= todayInJakarta()

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="page-head">
        <div>
          <Link to={articleListPath()} className="back">
            ← All articles
          </Link>
          <h1>{id ? 'Edit article' : 'New article'}</h1>
        </div>
        <div className="actions">
          <button className="button primary" disabled={saving || !dirty}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="alert" role="alert">
          <strong>Please fix:</strong>
          <ul>
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="card">
        <h2>Settings (both languages)</h2>
        <div className="grid">
          <label className="field">
            Slug (the URL: /news/…)
            <input
              value={article.slug}
              readOnly={slugLocked}
              onChange={(e) => {
                setSlugTouched(true)
                set('slug', e.target.value)
              }}
              placeholder="armada-breakbulk-asia-2026"
            />
            <span className="hint">
              {slugLocked
                ? 'Locked: this article is published, so its URL must not change.'
                : 'Lowercase letters, numbers and dashes. Cannot change after publishing.'}
            </span>
          </label>
          <label className="field">
            Publication date
            <input type="date" value={article.date ?? ''} onChange={(e) => set('date', e.target.value)} />
            <span className="hint">Leave empty if there is no date yet: the site then shows none.</span>
          </label>
          <label className="field">
            Take down on (optional)
            <input
              type="date"
              value={article.expiresOn ?? ''}
              min={article.date ? nextDay(article.date) : undefined}
              onChange={(e) => set('expiresOn', e.target.value)}
            />
            {pastTakeDown && article.status === 'published' ? (
              <span className="hint warning">
                Taken down since {formatDate(expiresOn)}: not on the website. Clear the date or pick
                a later one to bring it back.
              </span>
            ) : (
              <span className="hint">
                {expiresOn
                  ? `Removed from the website from ${formatDate(expiresOn)} (00:00 WIB), automatically. It stays here in the CMS.`
                  : 'Leave empty to keep the article on the website with no end date.'}
              </span>
            )}
          </label>
          <label className="field">
            Status
            <select value={article.status} onChange={(e) => set('status', e.target.value)}>
              <option value="draft">Draft (not on the website)</option>
              <option value="published">Published (on the website after Publish)</option>
            </select>
          </label>
          <label className="field checkbox">
            <input
              type="checkbox"
              checked={article.featured}
              onChange={(e) => set('featured', e.target.checked)}
            />
            Featured: the lead story on the Insights page (the newest featured article is used)
          </label>
        </div>
        <CoverField cover={article.cover} onChange={(cover) => set('cover', cover)} />
      </section>

      <div className="tabs" role="tablist">
        {Object.entries(LANGUAGES).map(([code, name]) => (
          <button
            type="button"
            role="tab"
            key={code}
            aria-selected={locale === code}
            className={locale === code ? 'tab active' : 'tab'}
            onClick={() => setLocale(code)}
          >
            {name}
          </button>
        ))}
      </div>

      <section className="card tab-panel" key={locale}>
        <label className="field">
          <span className="field-label">
            Title <CharCount value={text.title} max={TEXT_LIMITS.title} />
          </span>
          <input value={text.title} onChange={(e) => setText('title', e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">
            Category <CharCount value={text.category} max={TEXT_LIMITS.category} />
          </span>
          <input
            value={text.category}
            onChange={(e) => setText('category', e.target.value)}
            placeholder={locale === 'en' ? 'Industry Events' : 'Kegiatan Industri'}
          />
        </label>
        <label className="field">
          <span className="field-label">
            Excerpt (1–2 sentences: the card text and the article's opening paragraph)
            <CharCount value={text.excerpt} max={TEXT_LIMITS.excerpt} />
          </span>
          <textarea rows={3} value={text.excerpt} onChange={(e) => setText('excerpt', e.target.value)} />
        </label>
        <BlockEditor blocks={text.body} onChange={(body) => setText('body', body)} />
      </section>
    </form>
  )
}
