// Open Library API Service
// Documentation: https://openlibrary.org/dev/docs/api/search

const SEARCH_BASE_URL = 'https://openlibrary.org/search.json'
const COVERS_BASE_URL = 'https://covers.openlibrary.org/b'
const BOOKS_BASE_URL = 'https://openlibrary.org'

/**
 * Search for books by query (title, author, or general search)
 * @param {string} query - Search query
 * @param {number} limit - Maximum results to return
 * @returns {Promise<Array>} Array of book results
 */
export async function searchBooks(query, limit = 20) {
  if (!query || query.trim().length < 2) {
    return []
  }

  try {
    const params = new URLSearchParams({
      q: query,
      limit: limit.toString(),
      fields: 'key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,publisher,subject',
    })

    const response = await fetch(`${SEARCH_BASE_URL}?${params}`)

    if (!response.ok) {
      throw new Error(`Search failed: ${response.status}`)
    }

    const data = await response.json()

    return (data.docs || []).map(doc => ({
      key: doc.key, // e.g., "/works/OL45883W"
      title: doc.title,
      authors: doc.author_name || [],
      firstPublishYear: doc.first_publish_year,
      coverId: doc.cover_i,
      isbn: doc.isbn?.[0] || null,
      pageCount: doc.number_of_pages_median || null,
      publishers: doc.publisher || [],
      subjects: doc.subject?.slice(0, 5) || [],
    }))
  } catch (error) {
    console.error('Book search error:', error)
    throw error
  }
}

/**
 * Get cover image URL for a book
 * @param {number|string} coverId - Open Library cover ID
 * @param {string} size - 'S', 'M', or 'L'
 * @returns {string|null} Cover image URL
 */
export function getCoverUrl(coverId, size = 'L') {
  if (!coverId) return null
  return `${COVERS_BASE_URL}/id/${coverId}-${size}.jpg`
}

/**
 * Get cover image URL by ISBN
 * @param {string} isbn - ISBN-10 or ISBN-13
 * @param {string} size - 'S', 'M', or 'L'
 * @returns {string|null} Cover image URL
 */
export function getCoverUrlByIsbn(isbn, size = 'L') {
  if (!isbn) return null
  return `${COVERS_BASE_URL}/isbn/${isbn}-${size}.jpg`
}

/**
 * Fetch detailed book information from a work
 * @param {string} workKey - Work key (e.g., "/works/OL45883W")
 * @returns {Promise<Object>} Detailed book data
 */
export async function getBookDetails(workKey) {
  try {
    const response = await fetch(`${BOOKS_BASE_URL}${workKey}.json`)

    if (!response.ok) {
      throw new Error(`Failed to fetch book details: ${response.status}`)
    }

    const data = await response.json()

    return {
      title: data.title,
      description: typeof data.description === 'string'
        ? data.description
        : data.description?.value || '',
      subjects: data.subjects?.slice(0, 10) || [],
      covers: data.covers || [],
    }
  } catch (error) {
    console.error('Get book details error:', error)
    throw error
  }
}

/**
 * Convert an image URL to a data URL (base64)
 * This is needed to store the image in localStorage
 * @param {string} url - Image URL
 * @returns {Promise<{dataUrl: string, width: number, height: number}|null>}
 */
export async function imageUrlToDataUrl(url) {
  if (!url) return null

  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'

    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height

      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)

      try {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
        resolve({
          dataUrl,
          width: img.width,
          height: img.height,
        })
      } catch (error) {
        console.error('Failed to convert image to data URL:', error)
        resolve(null)
      }
    }

    img.onerror = () => {
      console.error('Failed to load image:', url)
      resolve(null)
    }

    img.src = url
  })
}

/**
 * Fetch a book's cover and convert to data URL
 * @param {number|string} coverId - Open Library cover ID
 * @returns {Promise<{dataUrl: string, width: number, height: number}|null>}
 */
export async function fetchCoverAsDataUrl(coverId) {
  const url = getCoverUrl(coverId, 'L')
  if (!url) return null
  return imageUrlToDataUrl(url)
}

/**
 * Create a simple colored spine image as data URL
 * @param {string} title - Book title for the spine
 * @param {string} author - Author name
 * @param {string} color - Background color
 * @returns {string} Data URL of generated spine image
 */
export function generateSpineImage(title, author, color = '#8B4513') {
  const canvas = document.createElement('canvas')
  // Spine is tall and narrow
  canvas.width = 100
  canvas.height = 400

  const ctx = canvas.getContext('2d')

  // Background
  ctx.fillStyle = color
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Add slight gradient for depth
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0)
  gradient.addColorStop(0, 'rgba(0,0,0,0.2)')
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.1)')
  gradient.addColorStop(1, 'rgba(0,0,0,0.2)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Text settings
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Save context for rotation
  ctx.save()

  // Rotate for vertical text (spine text reads bottom to top)
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate(-Math.PI / 2)

  // Title
  ctx.font = 'bold 24px Arial, sans-serif'
  const maxWidth = canvas.height - 40
  const truncatedTitle = title.length > 30 ? title.substring(0, 27) + '...' : title
  ctx.fillText(truncatedTitle, 0, -15, maxWidth)

  // Author
  ctx.font = '16px Arial, sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  const truncatedAuthor = author.length > 25 ? author.substring(0, 22) + '...' : author
  ctx.fillText(truncatedAuthor, 0, 15, maxWidth)

  ctx.restore()

  return canvas.toDataURL('image/jpeg', 0.9)
}

/**
 * Generate a simple back cover
 * @param {string} description - Book description
 * @param {string} color - Background color
 * @returns {string} Data URL of generated back cover
 */
export function generateBackCover(description, color = '#8B4513') {
  const canvas = document.createElement('canvas')
  canvas.width = 400
  canvas.height = 600

  const ctx = canvas.getContext('2d')

  // Background
  ctx.fillStyle = color
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Add subtle texture
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  gradient.addColorStop(0, 'rgba(0,0,0,0.1)')
  gradient.addColorStop(1, 'rgba(0,0,0,0.2)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Description text
  if (description) {
    ctx.fillStyle = '#FFFFFF'
    ctx.font = '16px Arial, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'

    // Word wrap
    const words = description.split(' ')
    const lines = []
    let currentLine = ''
    const maxWidth = canvas.width - 60
    const lineHeight = 24
    const maxLines = 20

    for (const word of words) {
      const testLine = currentLine + (currentLine ? ' ' : '') + word
      const metrics = ctx.measureText(testLine)

      if (metrics.width > maxWidth) {
        lines.push(currentLine)
        currentLine = word
        if (lines.length >= maxLines) break
      } else {
        currentLine = testLine
      }
    }
    if (currentLine && lines.length < maxLines) {
      lines.push(currentLine)
    }

    // Draw lines
    const startY = 40
    lines.forEach((line, i) => {
      ctx.fillText(line, 30, startY + i * lineHeight)
    })
  }

  return canvas.toDataURL('image/jpeg', 0.9)
}
