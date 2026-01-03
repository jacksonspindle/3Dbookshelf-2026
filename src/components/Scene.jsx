import { Suspense, useRef, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import Bookshelf3D from './Bookshelf3D'
import Book3D from './Book3D'
import useBookStore from '../store/bookStore'

function Books({ onBookClick }) {
  const books = useBookStore((state) => state.books)

  return (
    <group>
      {books.map((book) => (
        <Book3D
          key={book.id}
          book={book}
          onClick={onBookClick}
        />
      ))}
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

  // Get selected book from store
  const selectedBook = useBookStore((state) => state.selectedBook)

  // Track mouse position
  useEffect(() => {
    const handleMouseMove = (event) => {
      // Normalize mouse position to -1 to 1
      mouse.current.x = (event.clientX / window.innerWidth) * 2 - 1
      mouse.current.y = -(event.clientY / window.innerHeight) * 2 + 1
    }

    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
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
      // Normal browsing mode - follow mouse
      const baseY = 0.5 // Center height (adjusted to center on full shelf)
      const yRange = 3.5 // How much to move up/down (increased to see all shelves)
      const xRange = 1.2 // Subtle horizontal shift
      const zBase = 4.5 // Base distance from shelf

      // Target position
      targetPosition.current.set(
        mouse.current.x * xRange * 0.3, // Subtle X movement
        baseY + mouse.current.y * yRange, // Y follows mouse
        zBase - Math.abs(mouse.current.y) * 0.3 // Slightly closer when looking at edges
      )

      // Target look-at point (where the camera looks)
      targetLookAt.current.set(
        mouse.current.x * xRange * 0.5, // Look slightly in mouse direction
        baseY + mouse.current.y * yRange * 0.8, // Look at shelf level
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
