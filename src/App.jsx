import { useState } from 'react'
import Scene from './components/Scene'
import AddBookModal from './components/AddBookModal'
import BookDetails from './components/BookDetails'
import useBookStore from './store/bookStore'
import './App.css'

const SORT_OPTIONS = [
  { value: 'title-asc', label: 'Title A-Z' },
  { value: 'title-desc', label: 'Title Z-A' },
  { value: 'author-asc', label: 'Author A-Z' },
  { value: 'author-desc', label: 'Author Z-A' },
  { value: 'dateAdded-desc', label: 'Recently Added' },
  { value: 'dateAdded-asc', label: 'Oldest First' },
  { value: 'pages-desc', label: 'Most Pages' },
  { value: 'pages-asc', label: 'Fewest Pages' },
]

function App() {
  const { openAddModal, books, sortBooks, sortOption } = useBookStore()
  const [isFilterOpen, setIsFilterOpen] = useState(false)

  const handleSortChange = (option) => {
    sortBooks(option)
    setIsFilterOpen(false)
  }

  const currentSortLabel = SORT_OPTIONS.find(opt => opt.value === sortOption)?.label || 'Sort'

  return (
    <div className="app">
      {/* Background gradient */}
      <div className="background-gradient" />

      {/* 3D Scene */}
      <main className="scene-container">
        <Scene />

        {/* Scene Controls - Top Right */}
        <div className="scene-controls">
          {/* Book count badge */}
          <div className="control-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span>{books.length}</span>
          </div>

          {/* Filter/Sort dropdown */}
          <div className="filter-container">
            <button
              className={`control-btn ${isFilterOpen ? 'active' : ''}`}
              onClick={() => setIsFilterOpen(!isFilterOpen)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 6h18M3 12h12M3 18h6" />
              </svg>
              <span>{currentSortLabel}</span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={`chevron ${isFilterOpen ? 'open' : ''}`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {isFilterOpen && (
              <>
                <div className="filter-backdrop" onClick={() => setIsFilterOpen(false)} />
                <div className="filter-dropdown">
                  <div className="filter-section">
                    <span className="filter-label">Sort by</span>
                    {SORT_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        className={`filter-option ${sortOption === option.value ? 'active' : ''}`}
                        onClick={() => handleSortChange(option.value)}
                      >
                        {sortOption === option.value && (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                        <span>{option.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Add Book button */}
          <button className="control-btn primary" onClick={openAddModal}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>Add</span>
          </button>
        </div>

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
