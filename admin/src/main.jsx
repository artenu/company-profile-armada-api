import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, redirect, RouterProvider } from 'react-router'
import { api } from './api'
import { AppLayout } from './components/AppLayout'
import { ArticleEditPage } from './pages/ArticleEditPage'
import { ArticleListPage } from './pages/ArticleListPage'
import { LoginPage } from './pages/LoginPage'
import './styles.css'

// Every page except Login needs a signed-in admin; the signed-in user is the layout's loader data.
async function requireUser() {
  try {
    return await api.me()
  } catch {
    throw redirect('/login')
  }
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    id: 'app',
    loader: requireUser,
    // Not again when only the query string changes (the article list's search and filters).
    shouldRevalidate: ({ currentUrl, nextUrl, defaultShouldRevalidate }) =>
      currentUrl.pathname === nextUrl.pathname ? false : defaultShouldRevalidate,
    element: <AppLayout />,
    children: [
      { index: true, element: <ArticleListPage /> },
      { path: 'articles/new', element: <ArticleEditPage /> },
      { path: 'articles/:id', element: <ArticleEditPage /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
