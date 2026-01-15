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
// forceBookToShelf: { bookId, shelf, insertIndex } - forces a book to a specific shelf and position
const calculateBookPositions = (books, forceBookToShelf = null) => {
  const { shelfWidth, shelfHeight, shelfThickness, bookSpacing, shelfCount } = SHELF_CONFIG

  // Total height of bookshelf
  const totalHeight = shelfCount * shelfHeight
  const startY = -totalHeight / 2

  // Helper to get Y position for a shelf
  const getShelfY = (shelfIndex, bookHeight) => {
    const shelfBoardIndex = shelfCount - 1 - shelfIndex
    const shelfBoardY = startY + shelfBoardIndex * shelfHeight
    const shelfSurfaceY = shelfBoardY + shelfThickness / 2
    return shelfSurfaceY + bookHeight / 2
  }

  // If forcing a book to a shelf with specific position
  if (forceBookToShelf) {
    const { bookId, shelf: targetShelf, insertIndex, targetX } = forceBookToShelf
    const forcedBook = books.find(b => b.id === bookId)
    if (!forcedBook) return calculateBookPositions(books) // Fallback

    // Calculate dimensions for the forced book
    const { width: forcedWidth, height: forcedHeight, depth: forcedDepth } = calculateBookDimensions(forcedBook)

    // Get other books - KEEP their existing shelf assignments (don't recalculate)
    const otherBooks = books.filter(b => b.id !== bookId)

    // Group books by their CURRENT shelf (preserving user's arrangement)
    const booksByShelf = {}
    for (let i = 0; i < shelfCount; i++) {
      booksByShelf[i] = []
    }

    for (const book of otherBooks) {
      const shelf = book.shelf !== undefined ? book.shelf : 0
      if (shelf < shelfCount) {
        // Keep existing dimensions or recalculate if missing
        const dims = book.width ? { width: book.width, height: book.height, depth: book.depth } : calculateBookDimensions(book)
        booksByShelf[shelf].push({
          ...book,
          ...dims
        })
      }
    }

    // Sort each shelf by X position to maintain order
    for (let i = 0; i < shelfCount; i++) {
      booksByShelf[i].sort((a, b) => (a.position?.x || 0) - (b.position?.x || 0))
    }

    // Check if target shelf is empty (no other books on it)
    const isEmptyShelf = booksByShelf[targetShelf].length === 0

    // Create the forced book entry with initial position
    const forcedBookEntry = {
      ...forcedBook,
      width: forcedWidth,
      height: forcedHeight,
      depth: forcedDepth,
      shelf: targetShelf,
      position: { x: 0, y: getShelfY(targetShelf, forcedHeight), z: 0 }
    }

    if (isEmptyShelf && targetX !== null) {
      // Empty shelf with a specific X position - place book exactly there
      // Clamp X to stay within shelf bounds
      const minX = -shelfWidth / 2 + bookSpacing + forcedWidth / 2
      const maxX = shelfWidth / 2 - bookSpacing - forcedWidth / 2
      const clampedX = Math.max(minX, Math.min(maxX, targetX))

      forcedBookEntry.position.x = clampedX
      booksByShelf[targetShelf].push(forcedBookEntry)
    } else {
      // Shelf has other books OR no specific X - use insertion logic
      // Figure out where to insert on the target shelf
      let insertPositionOnShelf = 0
      for (const b of booksByShelf[targetShelf]) {
        const globalIndex = books.findIndex(ob => ob.id === b.id)
        if (globalIndex < insertIndex) {
          insertPositionOnShelf++
        }
      }

      // Insert the forced book at the calculated position on the target shelf
      booksByShelf[targetShelf].splice(insertPositionOnShelf, 0, forcedBookEntry)

      // Recalculate X positions for the target shelf (pack books together)
      let x = -shelfWidth / 2 + bookSpacing
      for (const book of booksByShelf[targetShelf]) {
        book.position.x = x + book.width / 2
        x += book.width + bookSpacing
      }
    }

    // Build final result - keep other shelves as-is, use updated target shelf
    const result = []
    for (let shelfIdx = 0; shelfIdx < shelfCount; shelfIdx++) {
      for (const book of booksByShelf[shelfIdx]) {
        result.push({
          ...book,
          shelf: shelfIdx,
          position: {
            x: book.position.x,
            y: getShelfY(shelfIdx, book.height),
            z: 0
          }
        })
      }
    }

    return result
  }

  // Normal calculation - PRESERVE existing shelf assignments
  // Only use sequential fill for books without a shelf assignment (new books)

  // Separate books with and without shelf assignments
  const booksWithShelf = books.filter(b => b.shelf !== undefined)
  const booksWithoutShelf = books.filter(b => b.shelf === undefined)

  // Group existing books by their shelf
  const booksByShelf = {}
  for (let i = 0; i < shelfCount; i++) {
    booksByShelf[i] = []
  }

  for (const book of booksWithShelf) {
    const shelf = book.shelf < shelfCount ? book.shelf : 0
    const { width, height, depth } = calculateBookDimensions(book)
    booksByShelf[shelf].push({
      ...book,
      width,
      height,
      depth
    })
  }

  // Sort each shelf by X position to maintain order
  for (let i = 0; i < shelfCount; i++) {
    booksByShelf[i].sort((a, b) => (a.position?.x || 0) - (b.position?.x || 0))
  }

  // Place new books (without shelf) on first available shelf with space
  for (const book of booksWithoutShelf) {
    const { width, height, depth } = calculateBookDimensions(book)

    // Find a shelf with enough space
    let targetShelf = 0
    for (let s = 0; s < shelfCount; s++) {
      // Calculate current width used on this shelf
      let usedWidth = bookSpacing
      for (const b of booksByShelf[s]) {
        usedWidth += b.width + bookSpacing
      }

      if (usedWidth + width + bookSpacing <= shelfWidth) {
        targetShelf = s
        break
      }
    }

    booksByShelf[targetShelf].push({
      ...book,
      width,
      height,
      depth
    })
  }

  // Calculate positions for all books on all shelves
  const positionedBooks = []
  for (let shelfIdx = 0; shelfIdx < shelfCount; shelfIdx++) {
    let x = -shelfWidth / 2 + bookSpacing
    for (const book of booksByShelf[shelfIdx]) {
      positionedBooks.push({
        ...book,
        shelf: shelfIdx,
        position: {
          x: x + book.width / 2,
          y: getShelfY(shelfIdx, book.height),
          z: 0,
        },
      })
      x += book.width + bookSpacing
    }
  }

  return positionedBooks
}

const useBookStore = create(
  persist(
    (set, get) => ({
      books: [],
      selectedBook: null,
      isAddModalOpen: false,
      sortOption: 'dateAdded-desc', // Default sort

      // Drag and drop state
      draggingBook: null,
      dropTargetIndex: null,
      dropTargetShelf: null,
      dropTargetX: null, // X position where user wants to drop

      // Open/close add book modal
      openAddModal: () => set({ isAddModalOpen: true }),
      closeAddModal: () => set({ isAddModalOpen: false }),

      // Drag and drop actions
      startDragging: (bookId) => {
        const book = get().books.find(b => b.id === bookId)
        set({ draggingBook: book, selectedBook: null })
      },

      updateDropTarget: (targetIndex, targetShelf = null, targetX = null) => {
        set({ dropTargetIndex: targetIndex, dropTargetShelf: targetShelf, dropTargetX: targetX })
      },

      endDragging: () => {
        const { draggingBook, dropTargetIndex, dropTargetShelf, dropTargetX, books } = get()

        if (draggingBook && dropTargetIndex !== null && dropTargetShelf !== null) {
          const fromIndex = books.findIndex(b => b.id === draggingBook.id)
          const currentShelf = draggingBook.shelf

          // Check if actually moving to a different position or shelf
          const isMovingToNewPosition = fromIndex !== dropTargetIndex
          const isMovingToNewShelf = dropTargetShelf !== currentShelf

          if (fromIndex !== -1 && (isMovingToNewPosition || isMovingToNewShelf)) {
            // Use force parameter for ALL moves (both same-shelf and cross-shelf)
            // This ensures consistent positioning behavior
            const forceParam = {
              bookId: draggingBook.id,
              shelf: dropTargetShelf,
              insertIndex: dropTargetIndex,
              targetX: dropTargetX // Pass X position for free placement
            }

            set({
              books: calculateBookPositions(books, forceParam),
              draggingBook: null,
              dropTargetIndex: null,
              dropTargetShelf: null,
              dropTargetX: null
            })
            return
          }
        }

        set({ draggingBook: null, dropTargetIndex: null, dropTargetShelf: null, dropTargetX: null })
      },

      cancelDragging: () => {
        set({ draggingBook: null, dropTargetIndex: null, dropTargetShelf: null, dropTargetX: null })
      },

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
          // Additional metadata
          publishYear: bookData.publishYear || null,
          isbn: bookData.isbn || null,
          subjects: bookData.subjects || [],
          publisher: bookData.publisher || null,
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

      // Sort books by various options
      sortBooks: (sortOption) => {
        set((state) => {
          const sortedBooks = [...state.books].sort((a, b) => {
            switch (sortOption) {
              case 'title-asc':
                return (a.title || '').toLowerCase().localeCompare((b.title || '').toLowerCase())
              case 'title-desc':
                return (b.title || '').toLowerCase().localeCompare((a.title || '').toLowerCase())
              case 'author-asc': {
                const getLastName = (author) => {
                  if (!author) return ''
                  const parts = author.trim().split(' ')
                  return parts[parts.length - 1].toLowerCase()
                }
                return getLastName(a.author).localeCompare(getLastName(b.author))
              }
              case 'author-desc': {
                const getLastName = (author) => {
                  if (!author) return ''
                  const parts = author.trim().split(' ')
                  return parts[parts.length - 1].toLowerCase()
                }
                return getLastName(b.author).localeCompare(getLastName(a.author))
              }
              case 'dateAdded-asc':
                return new Date(a.createdAt) - new Date(b.createdAt)
              case 'dateAdded-desc':
                return new Date(b.createdAt) - new Date(a.createdAt)
              case 'pages-asc':
                return (a.pageCount || 0) - (b.pageCount || 0)
              case 'pages-desc':
                return (b.pageCount || 0) - (a.pageCount || 0)
              default:
                return 0
            }
          })
          return {
            books: calculateBookPositions(sortedBooks),
            sortOption
          }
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
          // Additional metadata
          publishYear: book.publishYear,
          isbn: book.isbn,
          subjects: book.subjects,
          publisher: book.publisher,
        })),
        sortOption: state.sortOption,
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
