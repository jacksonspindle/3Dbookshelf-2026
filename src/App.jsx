import Scene from './components/Scene'
import AddBookModal from './components/AddBookModal'
import BookDetails from './components/BookDetails'
import useBookStore from './store/bookStore'
import './App.css'

function App() {
  const { openAddModal, books, sortByAuthorLastName } = useBookStore()

  return (
    <div className="app">
      {/* Background gradient */}
      <div className="background-gradient" />

      {/* Header */}
      <header className="app-header">
        <div className="logo">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
          <h1>3D Bookshelf</h1>
        </div>
        <div className="header-info">
          <span className="book-count">{books.length} books</span>
          <button className="sort-btn" onClick={sortByAuthorLastName} title="Sort by author last name">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M3 12h12M3 18h6" />
            </svg>
            <span>Sort A-Z</span>
          </button>
        </div>
      </header>

      {/* 3D Scene */}
      <main className="scene-container">
        <Scene />

        {/* Controls hint */}
        <div className="controls-hint">
          <div className="hint-item">
            <span className="hint-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </span>
            <span>Move mouse to browse</span>
          </div>
          <div className="hint-item">
            <span className="hint-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 15l-2 5L9 9l11 4-5 2z" />
              </svg>
            </span>
            <span>Hover to preview</span>
          </div>
          <div className="hint-item">
            <span className="hint-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
              </svg>
            </span>
            <span>Click for details</span>
          </div>
        </div>
      </main>

      {/* Add Book Button */}
      <button className="add-book-btn" onClick={openAddModal}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
        <span>Add Book</span>
      </button>

      {/* Empty state message */}
      {books.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <h2>Your bookshelf is empty</h2>
          <p>Add your first book to get started</p>
        </div>
      )}

      {/* Modals */}
      <AddBookModal />
      <BookDetails />
    </div>
  )
}

export default App
