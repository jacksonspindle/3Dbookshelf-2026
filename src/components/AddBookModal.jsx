import { useState, useRef } from 'react'
import useBookStore from '../store/bookStore'
import BookSearch from './BookSearch'
import './AddBookModal.css'

const BOOK_COLORS = [
  '#8B4513', // Saddle Brown
  '#A0522D', // Sienna
  '#D2691E', // Chocolate
  '#800020', // Burgundy
  '#1B4D3E', // Brunswick Green
  '#191970', // Midnight Blue
  '#4B0082', // Indigo
  '#2F4F4F', // Dark Slate Gray
  '#8B0000', // Dark Red
  '#006400', // Dark Green
]

function ImageUpload({ label, value, onChange, placeholder, onDimensionsChange }) {
  const inputRef = useRef(null)

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        const dataUrl = reader.result

        // Get image dimensions
        if (onDimensionsChange) {
          const img = new Image()
          img.onload = () => {
            onDimensionsChange(img.width, img.height)
          }
          img.src = dataUrl
        }

        onChange(dataUrl)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleRemove = () => {
    onChange(null)
    if (onDimensionsChange) {
      onDimensionsChange(null, null)
    }
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  return (
    <div className="image-upload">
      <label>{label}</label>
      <div className="upload-area">
        {value ? (
          <div className="preview-container">
            <img src={value} alt={label} className="preview-image" />
            <button type="button" className="remove-btn" onClick={handleRemove}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        ) : (
          <div
            className="upload-placeholder"
            onClick={() => inputRef.current?.click()}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
            <span>{placeholder}</span>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      </div>
    </div>
  )
}

export default function AddBookModal() {
  const { isAddModalOpen, closeAddModal, addBook } = useBookStore()

  const [mode, setMode] = useState('search') // 'search' or 'manual'

  const [formData, setFormData] = useState({
    title: '',
    author: '',
    pageCount: 200,
    description: '',
    coverImage: null,
    spineImage: null,
    backImage: null,
    coverWidth: null,
    coverHeight: null,
    color: BOOK_COLORS[0],
  })

  const [errors, setErrors] = useState({})

  const resetForm = () => {
    setFormData({
      title: '',
      author: '',
      pageCount: 200,
      description: '',
      coverImage: null,
      spineImage: null,
      backImage: null,
      coverWidth: null,
      coverHeight: null,
      color: BOOK_COLORS[0],
    })
    setErrors({})
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'pageCount' ? parseInt(value) || 0 : value,
    }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
  }

  const handleImageChange = (field) => (value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleCoverDimensionsChange = (width, height) => {
    setFormData((prev) => ({
      ...prev,
      coverWidth: width,
      coverHeight: height,
    }))
  }

  const handleColorSelect = (color) => {
    setFormData((prev) => ({ ...prev, color }))
  }

  const validate = () => {
    const newErrors = {}
    if (!formData.title.trim()) {
      newErrors.title = 'Title is required'
    }
    if (!formData.author.trim()) {
      newErrors.author = 'Author is required'
    }
    if (formData.pageCount < 10 || formData.pageCount > 2000) {
      newErrors.pageCount = 'Page count must be between 10 and 2000'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (validate()) {
      addBook(formData)
      resetForm()
    }
  }

  const handleClose = () => {
    closeAddModal()
    resetForm()
    setMode('search')
  }

  // Handle book selected from search
  const handleBookSelect = (bookData) => {
    addBook(bookData)
    resetForm()
    setMode('search')
  }

  if (!isAddModalOpen) return null

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add New Book</h2>
          <button className="close-btn" onClick={handleClose}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        {/* Mode tabs */}
        <div className="mode-tabs">
          <button
            type="button"
            className={`mode-tab ${mode === 'search' ? 'active' : ''}`}
            onClick={() => setMode('search')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"></circle>
              <path d="M21 21l-4.35-4.35"></path>
            </svg>
            Search Online
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'manual' ? 'active' : ''}`}
            onClick={() => setMode('manual')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
            Manual Entry
          </button>
        </div>

        {/* Search mode */}
        {mode === 'search' && (
          <BookSearch
            onBookSelect={handleBookSelect}
            onCancel={handleClose}
          />
        )}

        {/* Manual entry mode */}
        {mode === 'manual' && (
          <form onSubmit={handleSubmit} className="modal-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="title">Book Title *</label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Enter book title"
                  className={errors.title ? 'error' : ''}
                />
                {errors.title && <span className="error-text">{errors.title}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="author">Author *</label>
                <input
                  type="text"
                  id="author"
                  name="author"
                  value={formData.author}
                  onChange={handleInputChange}
                  placeholder="Enter author name"
                  className={errors.author ? 'error' : ''}
                />
                {errors.author && <span className="error-text">{errors.author}</span>}
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="pageCount">Number of Pages *</label>
                <input
                  type="number"
                  id="pageCount"
                  name="pageCount"
                  value={formData.pageCount}
                  onChange={handleInputChange}
                  min="10"
                  max="2000"
                  className={errors.pageCount ? 'error' : ''}
                />
                {errors.pageCount && <span className="error-text">{errors.pageCount}</span>}
                <span className="helper-text">Book thickness is based on page count</span>
              </div>

              <div className="form-group">
                <label>Book Color (Fallback)</label>
                <div className="color-picker">
                  {BOOK_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`color-swatch ${formData.color === color ? 'selected' : ''}`}
                      style={{ backgroundColor: color }}
                      onClick={() => handleColorSelect(color)}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="description">Description (Optional)</label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder="Enter a brief description of the book"
                rows="3"
              />
            </div>

            <div className="image-uploads">
              <ImageUpload
                label="Front Cover"
                value={formData.coverImage}
                onChange={handleImageChange('coverImage')}
                onDimensionsChange={handleCoverDimensionsChange}
                placeholder="Upload cover"
              />
              <ImageUpload
                label="Spine"
                value={formData.spineImage}
                onChange={handleImageChange('spineImage')}
                placeholder="Upload spine"
              />
              <ImageUpload
                label="Back Cover"
                value={formData.backImage}
                onChange={handleImageChange('backImage')}
                placeholder="Upload back"
              />
            </div>

            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={handleClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Add to Shelf
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
