import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v4 as uuidv4 } from 'uuid'

// Shelf configuration constants
export const SHELF_CONFIG = {
  shelfWidth: 4.0,        // Width of each shelf in 3D units
  shelfHeight: 1.2,       // Height between shelves
  shelfDepth: 0.8,        // Depth of shelf (increased to fit books)
  shelfCount: 5,          // Number of shelves
  shelfThickness: 0.04,   // Thickness of shelf board
  bookSpacing: 0.02,      // Gap between books
  minBookWidth: 0.05,     // Minimum book width (thin book)
  maxBookWidth: 0.25,     // Maximum book width (thick book)
  maxBookHeight: 1.0,     // Maximum book height (fits within shelf)
  maxBookDepth: 0.7,      // Maximum book depth (must fit on shelf)
}

// Calculate book width based on page count (50-1000 pages)
export const calculateBookWidth = (pageCount) => {
  const minPages = 50
  const maxPages = 1000
  const clampedPages = Math.max(minPages, Math.min(maxPages, pageCount))
  const ratio = (clampedPages - minPages) / (maxPages - minPages)
  return SHELF_CONFIG.minBookWidth + ratio * (SHELF_CONFIG.maxBookWidth - SHELF_CONFIG.minBookWidth)
}

// Calculate book dimensions based on cover image aspect ratio
export const calculateBookDimensions = (book) => {
  const width = calculateBookWidth(book.pageCount)

  // Default dimensions if no cover image dimensions
  let height = 0.8
  let depth = 0.55

  if (book.coverWidth && book.coverHeight) {
    // Cover aspect ratio (width / height of the image)
    // For a book cover, width is smaller than height typically (e.g., 6x9 = 0.667)
    const coverAspectRatio = book.coverWidth / book.coverHeight

    // Maximum height that fits in the shelf with clearance
    const maxHeight = SHELF_CONFIG.shelfHeight - SHELF_CONFIG.shelfThickness - 0.12
    const maxDepth = SHELF_CONFIG.maxBookDepth

    // Start with max height and calculate corresponding depth
    height = Math.min(maxHeight, SHELF_CONFIG.maxBookHeight)
    depth = height * coverAspectRatio

    // If depth exceeds max, scale down both to maintain aspect ratio
    if (depth > maxDepth) {
      depth = maxDepth
      height = depth / coverAspectRatio
    }

    // Ensure minimum dimensions
    height = Math.max(0.4, height)
    depth = Math.max(0.25, depth)
  }

  return { width, height, depth }
}

// Calculate book position on shelves
const calculateBookPositions = (books) => {
  const { shelfWidth, shelfHeight, shelfThickness, bookSpacing, shelfCount } = SHELF_CONFIG
  const positionedBooks = []

  // Total height of bookshelf
  const totalHeight = shelfCount * shelfHeight
  const startY = -totalHeight / 2

  let currentShelf = 0
  let currentX = -shelfWidth / 2 + bookSpacing // Start from left edge

  for (const book of books) {
    const { width, height, depth } = calculateBookDimensions(book)

    // Check if book fits on current shelf
    if (currentX + width > shelfWidth / 2 - bookSpacing) {
      // Move to next shelf
      currentShelf++
      currentX = -shelfWidth / 2 + bookSpacing

      // If no more shelves available, stop adding books
      if (currentShelf >= shelfCount) {
        break
      }
    }

    // Calculate shelf surface Y position
    // Shelf boards are at: startY + i * shelfHeight for i = 0 to shelfCount
    // - i=0 is the bottom board
    // - i=shelfCount is the top board (roof)
    // Books on "shelf 0" (top visible shelf) sit on board at index (shelfCount-1)
    // Books on "shelf 1" sit on board at index (shelfCount-2), etc.
    const shelfBoardIndex = shelfCount - 1 - currentShelf
    const shelfBoardY = startY + shelfBoardIndex * shelfHeight
    const shelfSurfaceY = shelfBoardY + shelfThickness / 2

    // Book Y position: bottom of book sits on shelf surface
    const bookY = shelfSurfaceY + height / 2

    positionedBooks.push({
      ...book,
      position: {
        x: currentX + width / 2,
        y: bookY,
        z: 0,
      },
      width,
      height,
      depth,
      shelf: currentShelf,
    })

    currentX += width + bookSpacing
  }

  return positionedBooks
}

const useBookStore = create(
  persist(
    (set, get) => ({
      books: [],
      selectedBook: null,
      isAddModalOpen: false,

      // Open/close add book modal
      openAddModal: () => set({ isAddModalOpen: true }),
      closeAddModal: () => set({ isAddModalOpen: false }),

      // Select a book to view details
      selectBook: (bookId) => {
        const book = get().books.find(b => b.id === bookId)
        set({ selectedBook: book || null })
      },
      clearSelection: () => set({ selectedBook: null }),

      // Add a new book
      addBook: (bookData) => {
        const newBook = {
          id: uuidv4(),
          title: bookData.title,
          author: bookData.author,
          pageCount: bookData.pageCount || 200,
          description: bookData.description || '',
          coverImage: bookData.coverImage,
          spineImage: bookData.spineImage,
          backImage: bookData.backImage,
          coverWidth: bookData.coverWidth || null,
          coverHeight: bookData.coverHeight || null,
          color: bookData.color || '#8B4513',
          createdAt: new Date().toISOString(),
        }

        set((state) => {
          const updatedBooks = [...state.books, newBook]
          return {
            books: calculateBookPositions(updatedBooks),
            isAddModalOpen: false,
          }
        })
      },

      // Remove a book
      removeBook: (bookId) => {
        set((state) => {
          const filteredBooks = state.books.filter(b => b.id !== bookId)
          return {
            books: calculateBookPositions(filteredBooks),
            selectedBook: state.selectedBook?.id === bookId ? null : state.selectedBook,
          }
        })
      },

      // Reorder books (for drag and drop in future)
      reorderBooks: (fromIndex, toIndex) => {
        set((state) => {
          const updatedBooks = [...state.books]
          const [movedBook] = updatedBooks.splice(fromIndex, 1)
          updatedBooks.splice(toIndex, 0, movedBook)
          return { books: calculateBookPositions(updatedBooks) }
        })
      },

      // Sort books by author last name
      sortByAuthorLastName: () => {
        set((state) => {
          const sortedBooks = [...state.books].sort((a, b) => {
            // Extract last name (last word of author string)
            const getLastName = (author) => {
              if (!author) return ''
              const parts = author.trim().split(' ')
              return parts[parts.length - 1].toLowerCase()
            }
            const lastNameA = getLastName(a.author)
            const lastNameB = getLastName(b.author)
            return lastNameA.localeCompare(lastNameB)
          })
          return { books: calculateBookPositions(sortedBooks) }
        })
      },

      // Recalculate all positions
      recalculatePositions: () => {
        set((state) => ({
          books: calculateBookPositions(state.books)
        }))
      },
    }),
    {
      name: 'bookshelf-storage',
      partialize: (state) => ({
        books: state.books.map(book => ({
          id: book.id,
          title: book.title,
          author: book.author,
          pageCount: book.pageCount,
          description: book.description,
          coverImage: book.coverImage,
          spineImage: book.spineImage,
          backImage: book.backImage,
          coverWidth: book.coverWidth,
          coverHeight: book.coverHeight,
          color: book.color,
          createdAt: book.createdAt,
        }))
      }),
      // Merge function to calculate positions when rehydrating from storage
      merge: (persistedState, currentState) => {
        const books = persistedState?.books || []
        return {
          ...currentState,
          ...persistedState,
          books: calculateBookPositions(books),
        }
      },
    }
  )
)

export default useBookStore
