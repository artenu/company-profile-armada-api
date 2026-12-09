import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { api } from '../api'
import { Pagination } from '../components/Pagination'
import { articleState, formatDate } from '../dates'
import { rememberListSearch } from '../listState'

// The whole list comes from the API at once (a company site has tens of articles, not thousands):
// search, filters, sort and pages are worked out here, and kept in the URL.
const DEFAULTS = { q: '', status: 'all', from: '', to: '', sort: 'newest', page: '1', size: '10' }
const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'expired', label: 'Expired' },
]
const STATE_LABELS = { published: 'Published', draft: 'Draft', expired: 'Expired' }
const SORTS = [
  { value: 'newest', label: 'Date: newest first' },
  { value: 'oldest', label: 'Date: oldest first' },
  { value: 'updated', label: 'Last edited' },
  { value: 'title', label: 'Title: A–Z' },
]
const PAGE_SIZES = ['10', '20', '50']

const byDate = (direction) => (a, b) => {
  // Undated articles go last either way, like on the website.
  if (a.date === b.date) return a.articleId - b.articleId
  if (!a.date) return 1
  if (!b.date) return -1
  return a.date < b.date ? -direction : direction
}
const COMPARE = {
  newest: byDate(-1),
  oldest: byDate(1),
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  title: (a, b) => a.en.title.localeCompare(b.en.title, 'en', { sensitivity: 'base' }),
}

/** Reads the list settings from the URL, ignoring values that aren't allowed. */
function useListParams() {
  const [params, setParams] = useSearchParams()
  const read = (key, allowed) => {
    const value = params.get(key) ?? DEFAULTS[key]
    return !allowed || allowed.includes(value) ? value : DEFAULTS[key]
  }
  const settings = {
    q: read('q'),
    status: read('status', STATUSES.map((s) => s.value)),
    from: /^\d{4}-\d{2}-\d{2}$/.test(read('from')) ? read('from') : '',
    to: /^\d{4}-\d{2}-\d{2}$/.test(read('to')) ? read('to') : '',
    sort: read('sort', SORTS.map((s) => s.value)),
    page: Math.max(1, Number.parseInt(read('page'), 10) || 1),
    size: Number(read('size', PAGE_SIZES)),
  }

  /** Changes some settings. Anything but the page itself sends the list back to page 1. */
  function update(changes) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        const all = 'page' in changes ? changes : { ...changes, page: 1 }
        for (const [key, value] of Object.entries(all)) {
          if (String(value) === DEFAULTS[key]) next.delete(key)
          else next.set(key, String(value))
        }
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  return [settings, update]
}

export function ArticleListPage() {
  const location = useLocation()
  const [articles, setArticles] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [publishing, setPublishing] = useState(false)
  const [settings, update] = useListParams()
  const { q, status, from, to, sort, page, size } = settings
  // The search box answers each keystroke itself and reaches the URL after a short pause.
  const [query, setQuery] = useState(q)

  useEffect(() => {
    if (query === q) return
    const timer = setTimeout(() => update({ q: query }), 250)
    return () => clearTimeout(timer)
  }, [query]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.listArticles().then(setArticles, (e) => setError(e.message))
  }, [])

  useEffect(() => {
    rememberListSearch(location.search)
  }, [location.search])

  const counts = useMemo(() => {
    const result = { all: 0, published: 0, draft: 0, expired: 0 }
    for (const article of articles ?? []) {
      result.all += 1
      result[articleState(article)] += 1
    }
    return result
  }, [articles])

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return (articles ?? [])
      .filter((article) => {
        if (status !== 'all' && articleState(article) !== status) return false
        if ((from || to) && !article.date) return false
        if (from && article.date < from) return false
        if (to && article.date > to) return false
        if (words.length === 0) return true
        const haystack = [
          article.en.title,
          article.id.title,
          article.en.category,
          article.id.category,
          article.slug,
        ]
          .join(' ')
          .toLowerCase()
        return words.every((word) => haystack.includes(word))
      })
      .sort(COMPARE[sort])
  }, [articles, q, status, from, to, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / size))
  const currentPage = Math.min(page, pageCount)
  const firstIndex = (currentPage - 1) * size
  const rows = filtered.slice(firstIndex, firstIndex + size)
  const filtersActive = Boolean(q || from || to || status !== 'all')

  async function handleDelete(article) {
    const ok = confirm(
      `Delete "${article.en.title}"?\n\nIt disappears from the website at the next Publish. This cannot be undone.`,
    )
    if (!ok) return
    try {
      await api.deleteArticle(article.articleId)
      setArticles((list) => list.filter((a) => a.articleId !== article.articleId))
      setNotice('Article deleted. Click "Publish to website" to remove it from the site.')
    } catch (e) {
      setError(e.message)
    }
  }

  async function handlePublish() {
    setPublishing(true)
    setError('')
    try {
      await api.publish()
      setNotice('Website update started. The changes are live in about 3–5 minutes.')
    } catch (e) {
      setError(e.message)
    } finally {
      setPublishing(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Insights articles</h1>
          <p className="muted">
            Saved changes reach the website only after <strong>Publish to website</strong>.
          </p>
        </div>
        <div className="actions">
          <button type="button" className="button" onClick={handlePublish} disabled={publishing}>
            {publishing ? 'Starting…' : 'Publish to website'}
          </button>
          <Link to="/articles/new" className="button primary">
            + New article
          </Link>
        </div>
      </div>

      {notice && <p className="notice">{notice}</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {articles === null && !error && <p className="muted">Loading…</p>}
      {articles?.length === 0 && (
        <div className="card empty">
          <p>No articles yet.</p>
          <Link to="/articles/new" className="button primary">
            + Write the first one
          </Link>
        </div>
      )}

      {articles?.length > 0 && (
        <div className="card list">
          <div className="toolbar">
            <div className="segmented" role="group" aria-label="Status">
              {STATUSES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={status === option.value}
                  onClick={() => update({ status: option.value })}
                >
                  {option.label}
                  <span className="count">{counts[option.value]}</span>
                </button>
              ))}
            </div>

            <div className="filters">
              <label className="filter search">
                <span className="sr-only">Search</span>
                <input
                  type="search"
                  value={query}
                  placeholder="Search title, category or slug…"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <label className="filter">
                <span>From</span>
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => update({ from: e.target.value })}
                />
              </label>
              <label className="filter">
                <span>To</span>
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => update({ to: e.target.value })}
                />
              </label>
              <label className="filter">
                <span>Sort</span>
                <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
                  {SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {filtersActive && (
            <div className="filter-summary">
              <span>
                {filtered.length} of {articles.length} articles match
                {(from || to) && ' · articles without a date are hidden while filtering by date'}
              </span>
              <button
                type="button"
                className="button small ghost"
                onClick={() => {
                  setQuery('')
                  update({ q: '', status: 'all', from: '', to: '' })
                }}
              >
                Clear filters
              </button>
            </div>
          )}

          {rows.length === 0 ? (
            <p className="empty">No articles match these filters.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th className="cell-no">No.</th>
                  <th>Article</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((article, index) => (
                  <tr key={article.articleId}>
                    {/* Row number, continues across pages and follows the current sort */}
                    <td className="cell-no">{firstIndex + index + 1}</td>
                    <td className="cell-title">
                      <Link to={`/articles/${article.articleId}`} className="title-link">
                        {article.en.title}
                      </Link>
                      {article.featured && <span className="badge featured">Featured</span>}
                      <div className="muted small">
                        {article.id.title} · /news/{article.slug}
                      </div>
                    </td>
                    <td className="cell-date" data-label="Date">
                      {article.date ? (
                        <span className="nowrap">{formatDate(article.date)}</span>
                      ) : (
                        <span className="muted">No date</span>
                      )}
                      <div className="muted small nowrap">Edited {formatDate(article.updatedAt)}</div>
                    </td>
                    <td className="cell-status" data-label="Status">
                      <span className={`badge ${articleState(article)}`}>
                        {STATE_LABELS[articleState(article)]}
                      </span>
                      {article.expiresOn && article.status === 'published' && (
                        <div className="muted small nowrap">
                          {article.expired ? 'Since' : 'Until'} {formatDate(article.expiresOn)}
                        </div>
                      )}
                    </td>
                    <td className="cell-actions">
                      <div className="row-actions">
                        <Link to={`/articles/${article.articleId}`} className="button small">
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="button small danger"
                          onClick={() => handleDelete(article)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="list-footer">
            <p className="muted small">
              {filtered.length === 0
                ? 'No results'
                : `Showing ${firstIndex + 1}–${firstIndex + rows.length} of ${filtered.length}`}
            </p>
            <label className="filter inline">
              <span>Rows per page</span>
              <select value={String(size)} onChange={(e) => update({ size: e.target.value })}>
                {PAGE_SIZES.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <Pagination
              page={currentPage}
              pageCount={pageCount} onChange={(p) => {
                update({ page: p })
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          </div>
        </div>
      )}
    </>
  )
}
