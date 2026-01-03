import { useState, useCallback } from 'react'
import {
  searchBooks,
  getCoverUrl,
  fetchCoverAsDataUrl,
  getBookDetails,
  generateSpineImage,
  generateBackCover,
} from '../services/bookApi'
import './BookSearch.css'

// Debounce helper
function debounce(func, wait) {
  let timeout
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout)
      func(...args)
    }
    clearTimeout(timeout)
    timeout = setTimeout(later, wait)
  }
}

// Book color based on subject/genre
const getBookColor = (subjects = []) => {
  const subjectStr = subjects.join(' ').toLowerCase()

  if (subjectStr.includes('fiction') || subjectStr.includes('novel')) return '#800020'
  if (subjectStr.includes('science')) return '#1B4D3E'
  if (subjectStr.includes('history')) return '#8B4513'
  if (subjectStr.includes('biography')) return '#191970'
  if (subjectStr.includes('philosophy')) return '#4B0082'
  if (subjectStr.includes('art')) return '#D2691E'
  if (subjectStr.includes('cook') || subjectStr.includes('food')) return '#A0522D'
  if (subjectStr.includes('business') || subjectStr.includes('finance')) return '#2F4F4F'

  return '#8B4513' // Default brown
}

export default function BookSearch({ onBookSelect, onCancel }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedBook, setSelectedBook] = useState(null)
  const [importing, setImporting] = useState(false)

  // Debounced search
  const performSearch = useCallback(
    debounce(async (searchQuery) => {
      if (!searchQuery || searchQuery.length < 2) {
        setResults([])
        return
      }

      setLoading(true)
      setError(null)

      try {
        const books = await searchBooks(searchQuery, 12)
        setResults(books)
      } catch (err) {
        setError('Failed to search books. Please try again.')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }, 400),
    []
  )

  const handleQueryChange = (e) => {
    const value = e.target.value
    setQuery(value)
    performSearch(value)
  }

  const handleSelectBook = async (book) => {
    setSelectedBook(book)
    setImporting(true)
    setError(null)

    try {
      // Fetch additional details if needed
      let description = ''
      try {
        const details = await getBookDetails(book.key)
        description = details.description || ''
      } catch {
        // Details fetch failed, continue without description
      }

      // Get the book color based on subjects
      const color = getBookColor(book.subjects)

      // Fetch cover image and convert to data URL
      let coverData = null
      if (book.coverId) {
        coverData = await fetchCoverAsDataUrl(book.coverId)
      }

      // Generate spine and back cover
      const authorName = book.authors?.[0] || 'Unknown Author'
      const spineImage = generateSpineImage(book.title, authorName, color)
      const backImage = generateBackCover(description, color)

      // Prepare book data for the form
      const bookData = {
        title: book.title,
        author: authorName,
        pageCount: book.pageCount || 200,
        description: description,
        coverImage: coverData?.dataUrl || null,
        coverWidth: coverData?.width || null,
        coverHeight: coverData?.height || null,
        spineImage: spineImage,
        backImage: backImage,
        color: color,
      }

      onBookSelect(bookData)
    } catch (err) {
      setError('Failed to import book. Please try again.')
      console.error(err)
      setImporting(false)
      setSelectedBook(null)
    }
  }

  return (
    <div className="book-search">
      <div className="search-header">
        <h3>Search for a Book</h3>
        <p>Search by title or author to automatically fill in book details</p>
      </div>

      <div className="search-input-container">
        <svg className="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="M21 21l-4.35-4.35"></path>
        </svg>
        <input
          type="text"
          value={query}
          onChange={handleQueryChange}
          placeholder="Search by title or author..."
          className="search-input"
          autoFocus
        />
        {loading && <div className="search-spinner" />}
      </div>

      {error && (
        <div className="search-error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          {error}
        </div>
      )}

      {importing && selectedBook && (
        <div className="importing-overlay">
          <div className="importing-content">
            <div className="importing-spinner" />
            <p>Importing "{selectedBook.title}"...</p>
            <span>Fetching cover image and generating book...</span>
          </div>
        </div>
      )}

      <div className="search-results">
        {results.length === 0 && query.length >= 2 && !loading && (
          <div className="no-results">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
            </svg>
            <p>No books found for "{query}"</p>
            <span>Try a different search term</span>
          </div>
        )}

        {results.map((book) => (
          <div
            key={book.key}
            className="search-result-item"
            onClick={() => handleSelectBook(book)}
          >
            <div className="result-cover">
              {book.coverId ? (
                <img
                  src={getCoverUrl(book.coverId, 'M')}
                  alt={book.title}
                  loading="lazy"
                />
              ) : (
                <div className="no-cover">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  </svg>
                </div>
              )}
            </div>
            <div className="result-info">
              <h4 className="result-title">{book.title}</h4>
              <p className="result-author">
                {book.authors?.join(', ') || 'Unknown Author'}
              </p>
              <div className="result-meta">
                {book.firstPublishYear && (
                  <span className="meta-tag">{book.firstPublishYear}</span>
                )}
                {book.pageCount && (
                  <span className="meta-tag">{book.pageCount} pages</span>
                )}
              </div>
            </div>
            <div className="result-action">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </div>
          </div>
        ))}
      </div>

      <div className="search-footer">
        <button className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <span className="powered-by">
          Powered by <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library</a>
        </span>
      </div>
    </div>
  )
}
