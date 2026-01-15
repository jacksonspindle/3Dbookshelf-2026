import { useState, useEffect, useRef } from 'react'
import useBookStore from '../store/bookStore'
import './BookDetails.css'

export default function BookDetails() {
  const { selectedBook, clearSelection, removeBook } = useBookStore()
  const [isClosing, setIsClosing] = useState(false)
  const [displayedBook, setDisplayedBook] = useState(null)
  const panelRef = useRef(null)

  // Track when selectedBook changes
  useEffect(() => {
    if (selectedBook) {
      // Opening - store the book data and reset closing state
      setDisplayedBook(selectedBook)
      setIsClosing(false)
    } else if (displayedBook && !isClosing) {
      // Closing - trigger the close animation
      setIsClosing(true)
    }
  }, [selectedBook])

  // Handle animation end
  const handleAnimationEnd = () => {
    if (isClosing) {
      setIsClosing(false)
      setDisplayedBook(null)
    }
  }

  // Don't render if no book to display
  if (!displayedBook) return null

  const handleRemove = () => {
    if (window.confirm(`Are you sure you want to remove "${displayedBook.title}" from your shelf?`)) {
      removeBook(displayedBook.id)
    }
  }

  return (
    <div className={`book-details-overlay ${isClosing ? 'closing' : ''}`}>
      <div
        ref={panelRef}
        className={`book-details-panel ${isClosing ? 'closing' : ''}`}
        onAnimationEnd={handleAnimationEnd}
      >
        <button className="details-close-btn" onClick={clearSelection}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <div className="book-details-content">
          {/* Book cover preview */}
          <div className="book-cover-section">
            {displayedBook.coverImage ? (
              <img
                src={displayedBook.coverImage}
                alt={displayedBook.title}
                className="book-cover-large"
              />
            ) : (
              <div
                className="book-cover-placeholder"
                style={{ backgroundColor: displayedBook.color }}
              >
                <span>{displayedBook.title.charAt(0)}</span>
              </div>
            )}
          </div>

          {/* Book information */}
          <div className="book-info-section">
            <h2 className="book-title">{displayedBook.title}</h2>
            <p className="book-author">by {displayedBook.author}</p>

            <div className="book-meta">
              {displayedBook.pageCount && (
                <div className="meta-item">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  </svg>
                  <span>{displayedBook.pageCount} pages</span>
                </div>
              )}
              {displayedBook.publishYear && (
                <div className="meta-item">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                  <span>Published {displayedBook.publishYear}</span>
                </div>
              )}
              {displayedBook.publisher && (
                <div className="meta-item">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                    <polyline points="9 22 9 12 15 12 15 22"></polyline>
                  </svg>
                  <span>{displayedBook.publisher}</span>
                </div>
              )}
              <div className="meta-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>Shelf {displayedBook.shelf + 1}</span>
              </div>
              <div className="meta-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                <span>Added {new Date(displayedBook.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Subjects/Genres */}
            {displayedBook.subjects && displayedBook.subjects.length > 0 && (
              <div className="book-subjects">
                <h3>Genres</h3>
                <div className="subjects-list">
                  {displayedBook.subjects.slice(0, 6).map((subject, index) => (
                    <span key={index} className="subject-tag">{subject}</span>
                  ))}
                </div>
              </div>
            )}

            {displayedBook.description && (
              <div className="book-description">
                <h3>Description</h3>
                <p>{displayedBook.description}</p>
              </div>
            )}

            {/* Image gallery */}
            {(displayedBook.coverImage || displayedBook.spineImage || displayedBook.backImage) && (
              <div className="book-gallery">
                <h3>Book Images</h3>
                <div className="gallery-images">
                  {displayedBook.coverImage && (
                    <div className="gallery-item">
                      <img src={displayedBook.coverImage} alt="Front Cover" />
                      <span>Front</span>
                    </div>
                  )}
                  {displayedBook.spineImage && (
                    <div className="gallery-item">
                      <img src={displayedBook.spineImage} alt="Spine" />
                      <span>Spine</span>
                    </div>
                  )}
                  {displayedBook.backImage && (
                    <div className="gallery-item">
                      <img src={displayedBook.backImage} alt="Back Cover" />
                      <span>Back</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="book-actions">
              <button className="action-btn remove" onClick={handleRemove}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                Remove from Shelf
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
