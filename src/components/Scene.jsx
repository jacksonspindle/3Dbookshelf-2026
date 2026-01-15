import { Suspense, useRef, useEffect, useMemo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import Bookshelf3D from './Bookshelf3D'
import Book3D from './Book3D'
import useBookStore from '../store/bookStore'

// Drop indicator that shows where the book will be placed
function DropIndicator({ position, height }) {
  const indicatorRef = useRef()

  // Animate the indicator with a pulse effect
  useFrame(({ clock }) => {
    if (indicatorRef.current) {
      const scale = 1 + Math.sin(clock.elapsedTime * 4) * 0.15
      indicatorRef.current.scale.x = scale
      indicatorRef.current.scale.z = scale
    }
  })

  if (!position) return null

  return (
    <group position={[position.x, position.y, position.z + 0.6]}>
      {/* Main indicator bar */}
      <mesh ref={indicatorRef}>
        <boxGeometry args={[0.04, height, 0.04]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.9} />
      </mesh>
      {/* Glow effect */}
      <mesh>
        <boxGeometry args={[0.12, height, 0.12]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.2} />
      </mesh>
    </group>
  )
}

function Books({ onBookClick }) {
  const books = useBookStore((state) => state.books)
  const draggingBook = useBookStore((state) => state.draggingBook)
  const dropTargetIndex = useBookStore((state) => state.dropTargetIndex)
  const dropTargetShelf = useBookStore((state) => state.dropTargetShelf)
  const dropTargetX = useBookStore((state) => state.dropTargetX)

  // Calculate drop indicator position - handles cross-shelf drops
  const dropIndicatorPosition = useMemo(() => {
    if (!draggingBook || dropTargetIndex === null) return null

    // Shelf configuration (must match bookStore.js)
    const shelfHeight = 1.2
    const shelfCount = 5
    const shelfWidth = 4.0
    const shelfThickness = 0.04
    const bookSpacing = 0.02
    const totalHeight = shelfCount * shelfHeight
    const startY = -totalHeight / 2

    // Helper to get shelf Y position
    const getShelfY = (shelfIndex) => {
      const shelfBoardIndex = shelfCount - 1 - shelfIndex
      const shelfBoardY = startY + shelfBoardIndex * shelfHeight
      return shelfBoardY + shelfThickness / 2 + 0.4 // Approximate book center height
    }

    // Use dropTargetShelf for cross-shelf drops
    const targetShelf = dropTargetShelf !== null ? dropTargetShelf : null

    // If we have an explicit target shelf, calculate position based on that shelf
    if (targetShelf !== null) {
      const shelfY = getShelfY(targetShelf)

      // Get books on the target shelf (excluding the dragged book)
      const booksOnShelf = books
        .filter(b => b.shelf === targetShelf && b.id !== draggingBook.id)
        .sort((a, b) => a.position.x - b.position.x)

      if (booksOnShelf.length === 0) {
        // Empty shelf - show indicator at the exact X position where user is dragging
        const indicatorX = dropTargetX !== null ? dropTargetX : (-shelfWidth / 2 + bookSpacing + 0.05)
        return {
          x: indicatorX,
          y: shelfY,
          z: 0
        }
      }

      // Find where we're inserting based on dropTargetIndex
      // Count how many books on this shelf come before the dropTargetIndex
      let insertPosition = 0
      for (const b of booksOnShelf) {
        const globalIndex = books.findIndex(ob => ob.id === b.id)
        if (globalIndex < dropTargetIndex) {
          insertPosition++
        }
      }

      if (insertPosition === 0) {
        // Inserting at the beginning of the shelf
        const firstBook = booksOnShelf[0]
        return {
          x: firstBook.position.x - firstBook.width / 2 - 0.05,
          y: shelfY,
          z: 0
        }
      } else if (insertPosition >= booksOnShelf.length) {
        // Inserting at the end of the shelf
        const lastBook = booksOnShelf[booksOnShelf.length - 1]
        return {
          x: lastBook.position.x + lastBook.width / 2 + 0.05,
          y: shelfY,
          z: 0
        }
      } else {
        // Inserting between books
        const bookBefore = booksOnShelf[insertPosition - 1]
        return {
          x: bookBefore.position.x + bookBefore.width / 2 + 0.05,
          y: shelfY,
          z: 0
        }
      }
    }

    // Fallback: use the old logic for same-shelf drags
    const targetBook = books[dropTargetIndex]

    if (!targetBook) {
      const lastBook = books[books.length - 1]
      if (!lastBook) {
        return {
          x: -shelfWidth / 2 + 0.1,
          y: getShelfY(0),
          z: 0
        }
      }
      return {
        x: lastBook.position.x + lastBook.width / 2 + 0.05,
        y: lastBook.position.y,
        z: 0
      }
    }

    return {
      x: targetBook.position.x - targetBook.width / 2 - 0.05,
      y: targetBook.position.y,
      z: 0
    }
  }, [books, draggingBook, dropTargetIndex, dropTargetShelf, dropTargetX])

  const indicatorHeight = useMemo(() => {
    if (dropTargetIndex === null || !books.length) return 0.8
    // Use dragging book's height for the indicator
    if (draggingBook?.height) return draggingBook.height
    const targetBook = books[dropTargetIndex] || books[books.length - 1]
    return targetBook?.height || 0.8
  }, [books, dropTargetIndex, draggingBook])

  return (
    <group>
      {books.map((book) => (
        <Book3D
          key={book.id}
          book={book}
          onClick={onBookClick}
        />
      ))}
      <DropIndicator position={dropIndicatorPosition} height={indicatorHeight} />
    </group>
  )
}

function LoadingFallback() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#888" />
    </mesh>
  )
}

// Custom camera controller that follows mouse or focuses on selected book
function CameraController() {
  const { camera } = useThree()
  const mouse = useRef({ x: 0, y: 0.5 }) // Start near top
  const targetPosition = useRef(new THREE.Vector3(0, 2, 4.5))
  const targetLookAt = useRef(new THREE.Vector3(0, 1, 0))
  const currentLookAt = useRef(new THREE.Vector3(0, 1, 0))

  // Zoom state for 2-finger scroll
  const zoomLevel = useRef(1.0) // 1.0 = default, lower = zoomed in
  const MIN_ZOOM = 0.65  // Closest zoom (65% of default distance)
  const MAX_ZOOM = 1.0   // Can't zoom out past default

  // Get selected book from store
  const selectedBook = useBookStore((state) => state.selectedBook)

  // Track mouse position and 2-finger scroll for zoom
  useEffect(() => {
    const handleMouseMove = (event) => {
      // Normalize mouse position to -1 to 1
      mouse.current.x = (event.clientX / window.innerWidth) * 2 - 1
      mouse.current.y = -(event.clientY / window.innerHeight) * 2 + 1
    }

    // Handle 2-finger scroll (wheel event) for zoom
    const handleWheel = (event) => {
      // Prevent default scroll behavior
      event.preventDefault()

      // deltaY > 0 = scroll down = zoom out (but capped at default)
      // deltaY < 0 = scroll up = zoom in (closer to books)
      const zoomSpeed = 0.001
      const newZoom = zoomLevel.current + (event.deltaY * zoomSpeed)

      // Clamp zoom level - only allow zooming IN, not past default
      zoomLevel.current = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom))
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('wheel', handleWheel, { passive: false })

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('wheel', handleWheel)
    }
  }, [])

  useFrame(() => {
    // Check if a book is selected - if so, zoom in on it
    if (selectedBook && selectedBook.position) {
      const bookPos = selectedBook.position
      const bookPulledOutZ = bookPos.z + 1.5  // Where the book will be when pulled out

      // Position camera directly in front of the book
      // But look at a point to the RIGHT of the book - this shifts the book to the LEFT of the frame
      targetPosition.current.set(
        bookPos.x,        // Directly in front of book (X aligned)
        bookPos.y,        // Same height as book center
        bookPulledOutZ + 1.8  // In front of the pulled-out book
      )

      // Look at a point to the RIGHT of the book
      // This causes the book to appear on the LEFT side of the screen
      targetLookAt.current.set(
        bookPos.x + 0.5,  // Look slightly to the right of the book
        bookPos.y,
        bookPulledOutZ
      )

      // Smooth interpolation for zoom-in effect
      camera.position.lerp(targetPosition.current, 0.025)

      // Smoothly lerp the look-at point too
      currentLookAt.current.lerp(targetLookAt.current, 0.025)
      camera.lookAt(currentLookAt.current)
    } else {
      // Normal browsing mode - follow mouse with scroll zoom support
      const baseY = 0.5 // Center height (adjusted to center on full shelf)
      const yRangeDefault = 3.5 // How much to move up/down at default zoom
      const xRange = 1.2 // Subtle horizontal shift
      const zBaseDefault = 4.5 // Default distance from shelf

      // Apply zoom level to Z distance (lower zoomLevel = closer to shelf)
      const zBase = zBaseDefault * zoomLevel.current

      // INCREASE Y range when zoomed in so user can still see full bookshelf
      // At zoom 1.0: yRange = 3.5, at zoom 0.65: yRange = 3.5 / 0.65 = 5.4
      const effectiveYRange = yRangeDefault / zoomLevel.current

      // INCREASE X range when zoomed in so user can pan horizontally across shelf
      const effectiveXRange = xRange / zoomLevel.current

      // Target position
      targetPosition.current.set(
        mouse.current.x * effectiveXRange * 0.3, // Subtle X movement
        baseY + mouse.current.y * effectiveYRange, // Y follows mouse - full range when zoomed
        zBase - Math.abs(mouse.current.y) * 0.2 // Slightly closer when looking at edges
      )

      // Target look-at point (where the camera looks)
      targetLookAt.current.set(
        mouse.current.x * effectiveXRange * 0.5, // Look slightly in mouse direction
        baseY + mouse.current.y * effectiveYRange * 0.8, // Look at shelf level
        0
      )

      // Smoothly interpolate camera position
      camera.position.lerp(targetPosition.current, 0.03)

      // Smoothly lerp the look-at point
      currentLookAt.current.lerp(targetLookAt.current, 0.03)
      camera.lookAt(currentLookAt.current)
    }
  })

  return null
}


export default function Scene() {
  const selectBook = useBookStore((state) => state.selectBook)
  const clearSelection = useBookStore((state) => state.clearSelection)
  const selectedBook = useBookStore((state) => state.selectedBook)

  const handleBookClick = (bookId) => {
    selectBook(bookId)
  }

  const handlePointerMissed = () => {
    // Clear selection when clicking on empty space (only if a book is selected)
    if (selectedBook) {
      clearSelection()
    }
  }

  return (
    <Canvas
      onPointerMissed={handlePointerMissed}
      shadows
      camera={{
        position: [0, 2.5, 4.5],
        fov: 50,
        near: 0.1,
        far: 100,
      }}
      style={{ background: 'transparent' }}
    >
      {/* Lighting - reduced ambient for richer colors */}
      <ambientLight intensity={0.2} />
      <directionalLight
        position={[5, 5, 5]}
        intensity={0.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={20}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight
        position={[-3, 3, 2]}
        intensity={0.2}
      />
      <pointLight position={[0, 2, 4]} intensity={0.4} />

      {/* Environment for reflections - reduced intensity */}
      <Environment preset="apartment" environmentIntensity={0.3} />

      <Suspense fallback={<LoadingFallback />}>
        {/* The bookshelf structure */}
        <Bookshelf3D />

        {/* All the books */}
        <Books onBookClick={handleBookClick} />
      </Suspense>

      {/* Shadow catcher */}
      <ContactShadows
        position={[0, -3.5, 0]}
        opacity={0.4}
        scale={10}
        blur={2}
        far={4}
      />

      {/* Mouse-following camera controller */}
      <CameraController />
    </Canvas>
  )
}
