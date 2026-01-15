import { useRef, useState, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { TextureLoader } from 'three'
import * as THREE from 'three'
import useBookStore from '../store/bookStore'

// Extract dominant color from an image URL
const extractDominantColor = (imageUrl) => {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'Anonymous'

    img.onload = () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')

      // Use small size for performance
      const sampleSize = 50
      canvas.width = sampleSize
      canvas.height = sampleSize

      ctx.drawImage(img, 0, 0, sampleSize, sampleSize)

      try {
        const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize)
        const pixels = imageData.data

        // Collect colors with their saturation scores
        const colorBuckets = {}

        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i]
          const g = pixels[i + 1]
          const b = pixels[i + 2]

          // Skip light pixels more aggressively
          if (r > 170 && g > 170 && b > 170) continue
          // Skip very dark pixels
          if (r < 30 && g < 30 && b < 30) continue

          // Calculate saturation (how colorful vs gray)
          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const saturation = max === 0 ? 0 : (max - min) / max

          // Skip low saturation (grayish) colors more strictly
          if (saturation < 0.2) continue

          // Bucket colors to reduce noise (round to nearest 32)
          const bucketR = Math.round(r / 32) * 32
          const bucketG = Math.round(g / 32) * 32
          const bucketB = Math.round(b / 32) * 32
          const key = `${bucketR},${bucketG},${bucketB}`

          if (!colorBuckets[key]) {
            colorBuckets[key] = { r: 0, g: 0, b: 0, count: 0, saturation: 0 }
          }
          colorBuckets[key].r += r
          colorBuckets[key].g += g
          colorBuckets[key].b += b
          colorBuckets[key].count++
          colorBuckets[key].saturation += saturation
        }

        // Find the bucket with highest score (count * avg saturation)
        let bestBucket = null
        let bestScore = 0

        for (const key in colorBuckets) {
          const bucket = colorBuckets[key]
          const avgSaturation = bucket.saturation / bucket.count
          const score = bucket.count * avgSaturation
          if (score > bestScore) {
            bestScore = score
            bestBucket = bucket
          }
        }

        if (bestBucket && bestBucket.count > 0) {
          let r = Math.round(bestBucket.r / bestBucket.count)
          let g = Math.round(bestBucket.g / bestBucket.count)
          let b = Math.round(bestBucket.b / bestBucket.count)

          // Darken aggressively for spine (real spines are usually much darker)
          r = Math.max(0, Math.round(r * 0.45))
          g = Math.max(0, Math.round(g * 0.45))
          b = Math.max(0, Math.round(b * 0.45))

          // If still too light, darken more
          const brightness = (r * 299 + g * 587 + b * 114) / 1000
          if (brightness > 100) {
            r = Math.round(r * 0.6)
            g = Math.round(g * 0.6)
            b = Math.round(b * 0.6)
          }

          resolve(`#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`)
        } else {
          // Fallback to a nice dark color
          resolve('#3d2b1f')
        }
      } catch (e) {
        // CORS or other error - use dark fallback
        resolve('#3d2b1f')
      }
    }

    img.onerror = () => resolve('#3d2b1f')
    img.src = imageUrl
  })
}

// Create a placeholder texture with color
const createColorTexture = (color) => {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 256, 256)
  const texture = new THREE.CanvasTexture(canvas)
  return texture
}

// Create spine texture with title and author text
const createSpineTexture = (title, author, color) => {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  // Fill background with book color
  ctx.fillStyle = color
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Add slight gradient for depth
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0)
  gradient.addColorStop(0, 'rgba(0,0,0,0.1)')
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.1)')
  gradient.addColorStop(1, 'rgba(0,0,0,0.15)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Determine text color based on background brightness
  const r = parseInt(color.slice(1, 3), 16) || 128
  const g = parseInt(color.slice(3, 5), 16) || 128
  const b = parseInt(color.slice(5, 7), 16) || 128
  const brightness = (r * 299 + g * 587 + b * 114) / 1000
  const textColor = brightness > 128 ? '#1a1a1a' : '#f5f5f5'

  ctx.fillStyle = textColor
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Save context and rotate for vertical text
  ctx.save()
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate(-Math.PI / 2)

  // Truncate title if too long
  const maxTitleLength = 30
  let displayTitle = title || 'Untitled'
  if (displayTitle.length > maxTitleLength) {
    displayTitle = displayTitle.substring(0, maxTitleLength - 3) + '...'
  }

  // Draw title
  ctx.font = 'bold 28px Arial, sans-serif'
  ctx.fillText(displayTitle, 0, -12)

  // Draw author (smaller)
  if (author) {
    let displayAuthor = author
    if (displayAuthor.length > 25) {
      displayAuthor = displayAuthor.substring(0, 22) + '...'
    }
    ctx.font = '20px Arial, sans-serif'
    ctx.fillStyle = brightness > 128 ? '#444444' : '#cccccc'
    ctx.fillText(displayAuthor, 0, 18)
  }

  ctx.restore()

  const texture = new THREE.CanvasTexture(canvas)
  return texture
}

// Create texture from data URL or use fallback color
const useBookTexture = (imageData, fallbackColor) => {
  return useMemo(() => {
    if (imageData) {
      const loader = new TextureLoader()
      try {
        const texture = loader.load(imageData)
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
      } catch {
        return createColorTexture(fallbackColor)
      }
    }
    return createColorTexture(fallbackColor)
  }, [imageData, fallbackColor])
}

export default function Book3D({ book, onClick }) {
  const meshRef = useRef()
  const [hovered, setHovered] = useState(false)
  const [extractedColor, setExtractedColor] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const dragStartPos = useRef(null)
  const dragStartTime = useRef(null)
  const hasStartedStoreDrag = useRef(false) // Track if we've called startDragging

  // Animation state for smooth transitions
  const animationState = useRef({
    startX: book.position?.x || 0,
    startY: book.position?.y || 0,
    targetX: book.position?.x || 0,
    targetY: book.position?.y || 0,
    progress: 1, // 1 = complete, 0 = just started
    isAnimating: false,
    initialized: false // Track if we've set initial position
  })

  // Check if this book is currently selected and if any book is selected
  const selectedBook = useBookStore((state) => state.selectedBook)
  const draggingBook = useBookStore((state) => state.draggingBook)
  const books = useBookStore((state) => state.books)
  const startDragging = useBookStore((state) => state.startDragging)
  const endDragging = useBookStore((state) => state.endDragging)
  const cancelDragging = useBookStore((state) => state.cancelDragging)
  const updateDropTarget = useBookStore((state) => state.updateDropTarget)

  const isSelected = selectedBook?.id === book.id
  const anyBookSelected = selectedBook !== null
  const isBeingDragged = draggingBook?.id === book.id
  const anyBookDragging = draggingBook !== null

  // Track previous drag state to detect when drag ends
  const wasBeingDragged = useRef(isBeingDragged)

  // Calculate drop target when dragging - supports cross-shelf moves
  useEffect(() => {
    if (!isBeingDragged) {
      return
    }

    const currentX = book.position.x + dragOffset.x
    const currentY = book.position.y + dragOffset.y

    // Shelf configuration (must match bookStore.js)
    const shelfHeight = 1.2
    const shelfCount = 5
    const totalHeight = shelfCount * shelfHeight
    const startY = -totalHeight / 2

    // Find the nearest shelf based on Y position
    // Calculate center Y for each shelf and find the closest one
    let targetShelf = 0
    let minDistance = Infinity

    for (let s = 0; s < shelfCount; s++) {
      const shelfBoardIndex = shelfCount - 1 - s
      const shelfBoardY = startY + shelfBoardIndex * shelfHeight
      // Center of the usable shelf space (between this board and the one above)
      const shelfCenterY = shelfBoardY + shelfHeight / 2

      const distance = Math.abs(currentY - shelfCenterY)
      if (distance < minDistance) {
        minDistance = distance
        targetShelf = s
      }
    }

    // Get books on the target shelf (excluding the book being dragged)
    const shelfBooks = books.filter(b => b.shelf === targetShelf && b.id !== book.id)

    // Find insert position within this shelf based on X
    if (shelfBooks.length === 0) {
      // Empty shelf - pass the exact X position for free placement
      const booksOnPreviousShelves = books.filter(b => b.shelf < targetShelf && b.id !== book.id)
      const targetIndex = booksOnPreviousShelves.length
      // Pass currentX so the book can be placed exactly where the user drops it
      updateDropTarget(targetIndex, targetShelf, currentX)
      return
    }

    // Find where in the shelf to insert based on X position
    let insertAfterBook = null
    for (const b of shelfBooks) {
      if (currentX > b.position.x) {
        insertAfterBook = b
      }
    }

    if (insertAfterBook === null) {
      // Insert at the beginning of this shelf
      const firstBookOnShelf = shelfBooks[0]
      const targetIndex = books.findIndex(b => b.id === firstBookOnShelf.id)
      updateDropTarget(targetIndex, targetShelf, currentX)
    } else {
      // Insert after this book
      const targetIndex = books.findIndex(b => b.id === insertAfterBook.id) + 1
      updateDropTarget(targetIndex, targetShelf, currentX)
    }
  }, [isBeingDragged, dragOffset, book.position.x, book.position.y, book.shelf, books, updateDropTarget, book.id])

  // Extract dominant color from cover image
  useEffect(() => {
    if (book.coverImage) {
      extractDominantColor(book.coverImage).then((color) => {
        if (color) {
          setExtractedColor(color)
        }
      })
    }
  }, [book.coverImage])

  // Use extracted color, fallback to dark brown
  const spineColor = extractedColor || '#3d2b1f'

  // Safety check - if book doesn't have position, don't render
  if (!book.position) {
    return null
  }

  // Use dimensions from book (calculated in store based on cover aspect ratio)
  const width = book.width || 0.1
  const height = book.height || 0.8
  const depth = book.depth || 0.22

  // Load textures
  const coverTexture = useBookTexture(book.coverImage, book.color)
  const spineTexture = useMemo(() => {
    // If there's a custom spine image, use it; otherwise generate one with title/author
    if (book.spineImage) {
      const loader = new TextureLoader()
      try {
        const texture = loader.load(book.spineImage)
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
      } catch {
        return createSpineTexture(book.title, book.author, spineColor)
      }
    }
    return createSpineTexture(book.title, book.author, spineColor)
  }, [book.spineImage, book.title, book.author, spineColor])
  const backTexture = useBookTexture(book.backImage, spineColor)
  const sideTexture = useMemo(() => createColorTexture('#F5F5DC'), []) // Beige pages

  // Create materials for each face of the book
  // Order: right (+x), left (-x), top (+y), bottom (-y), front (+z), back (-z)
  // Reduced envMapIntensity to prevent environment from washing out colors
  // Dim other books when one is being dragged (but not the dragged book itself)
  const shouldDim = anyBookDragging && !isBeingDragged
  const opacity = shouldDim ? 0.5 : 1.0

  const materials = useMemo(() => [
    new THREE.MeshStandardMaterial({ map: coverTexture, envMapIntensity: 0.2, transparent: true, opacity }), // Right - Front Cover
    new THREE.MeshStandardMaterial({ map: backTexture, envMapIntensity: 0.2, transparent: true, opacity }),  // Left - Back Cover
    new THREE.MeshStandardMaterial({ map: sideTexture, envMapIntensity: 0.1, transparent: true, opacity }),  // Top - Pages
    new THREE.MeshStandardMaterial({ map: sideTexture, envMapIntensity: 0.1, transparent: true, opacity }),  // Bottom - Pages
    new THREE.MeshStandardMaterial({ map: spineTexture, envMapIntensity: 0.2, transparent: true, opacity }), // Front - Spine (facing viewer)
    new THREE.MeshStandardMaterial({ map: sideTexture, envMapIntensity: 0.1, transparent: true, opacity }), // Back - Pages
  ], [coverTexture, spineTexture, backTexture, sideTexture, opacity])

  // Animation for hover/selected/drag effect
  // Hover only works when no book is selected and not dragging
  const canHover = !anyBookSelected && !anyBookDragging
  const effectiveHover = hovered && canHover && !isSelected

  useFrame((_, delta) => {
    if (meshRef.current && book.position) {
      // Easing function for smoother motion (ease-out cubic)
      const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

      const anim = animationState.current

      // Initialize position on first frame (since we removed the position prop)
      if (!anim.initialized) {
        meshRef.current.position.x = book.position.x
        meshRef.current.position.y = book.position.y
        meshRef.current.position.z = book.position.z
        anim.targetX = book.position.x
        anim.targetY = book.position.y
        anim.initialized = true
      }

      // Detect if book was just dropped (drag state changed from true to false)
      const justDropped = wasBeingDragged.current && !isBeingDragged
      if (justDropped) {
        wasBeingDragged.current = false
      }
      if (isBeingDragged) {
        wasBeingDragged.current = true
      }

      // Detect position changes BEFORE any position updates
      const targetChanged =
        Math.abs(anim.targetX - book.position.x) > 0.001 ||
        Math.abs(anim.targetY - book.position.y) > 0.001

      if ((targetChanged || justDropped) && !isBeingDragged && !anim.isAnimating) {
        // Start new animation from current visual position
        anim.startX = meshRef.current.position.x
        anim.startY = meshRef.current.position.y
        anim.targetX = book.position.x
        anim.targetY = book.position.y
        anim.progress = 0
        anim.isAnimating = true
      }

      // Progress the animation (~0.4 seconds duration)
      if (anim.isAnimating && anim.progress < 1) {
        anim.progress = Math.min(1, anim.progress + delta * 2.5)
        if (anim.progress >= 1) {
          anim.isAnimating = false
        }
      }

      if (isBeingDragged) {
        // When dragging, move book with drag offset
        meshRef.current.position.x = THREE.MathUtils.lerp(
          meshRef.current.position.x,
          book.position.x + dragOffset.x,
          0.15
        )
        meshRef.current.position.y = THREE.MathUtils.lerp(
          meshRef.current.position.y,
          book.position.y + dragOffset.y,
          0.15
        )
        // Pull out and rotate slightly when dragging
        meshRef.current.position.z = THREE.MathUtils.lerp(
          meshRef.current.position.z,
          1.2,
          0.1
        )
        meshRef.current.rotation.y = THREE.MathUtils.lerp(
          meshRef.current.rotation.y,
          -0.3,
          0.1
        )
        meshRef.current.rotation.x = 0
      } else {
        // Handle X and Y position with smooth animation
        if (anim.isAnimating) {
          // During animation: interpolate from start to target using eased progress
          const easedT = easeOutCubic(anim.progress)
          meshRef.current.position.x = anim.startX + (anim.targetX - anim.startX) * easedT
          meshRef.current.position.y = anim.startY + (anim.targetY - anim.startY) * easedT
        } else {
          // After animation complete: use lerp for small adjustments
          meshRef.current.position.x = THREE.MathUtils.lerp(
            meshRef.current.position.x,
            book.position.x,
            0.1
          )
          meshRef.current.position.y = THREE.MathUtils.lerp(
            meshRef.current.position.y,
            book.position.y,
            0.1
          )
        }

        // Book should be pulled out if hovered (when allowed) OR selected
        const shouldPullOut = effectiveHover || isSelected

        // Pull book out from shelf (more when selected for better view)
        const targetZ = shouldPullOut ? (isSelected ? 1.5 : 0.8) : 0
        meshRef.current.position.z = THREE.MathUtils.lerp(
          meshRef.current.position.z,
          targetZ,
          0.08
        )

        // Rotate to show the cover (right face)
        // When selected: rotate to face camera directly (-90 degrees = -PI/2)
        // When hovered: slight rotation to show cover
        const targetRotY = isSelected ? -Math.PI / 2 : (effectiveHover ? -1.2 : 0)
        meshRef.current.rotation.y = THREE.MathUtils.lerp(
          meshRef.current.rotation.y,
          targetRotY,
          0.08
        )

        // No tilt when selected for cleaner view
        const targetRotX = effectiveHover ? 0.1 : 0
        meshRef.current.rotation.x = THREE.MathUtils.lerp(
          meshRef.current.rotation.x,
          targetRotX,
          0.08
        )
      }
    }
  })

  const handlePointerOver = (e) => {
    e.stopPropagation()
    setHovered(true)
    // Only show pointer cursor if no book is selected and not dragging
    if (!anyBookSelected && !anyBookDragging) {
      document.body.style.cursor = 'pointer'
    }
  }

  const handlePointerOut = (e) => {
    e.stopPropagation()
    setHovered(false)
    if (!isDragging) {
      document.body.style.cursor = 'auto'
    }
  }

  // Handle global pointer events for smooth dragging
  useEffect(() => {
    if (!isDragging) return

    const handleGlobalPointerMove = (e) => {
      if (!dragStartPos.current) return

      // Convert screen coordinates to approximate 3D world movement
      // Scale factor to convert pixels to 3D units
      // Increased for easier cross-shelf dragging (100px = 1 unit)
      const scaleFactor = 0.01
      const deltaX = (e.clientX - dragStartPos.current.screenX) * scaleFactor
      const deltaY = -(e.clientY - dragStartPos.current.screenY) * scaleFactor
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)

      // Start actual dragging after moving a threshold distance
      if (distance > 0.05 && !hasStartedStoreDrag.current) {
        startDragging(book.id)
        hasStartedStoreDrag.current = true
      }

      // Always update drag offset once we've started moving
      if (distance > 0.05) {
        setDragOffset({ x: deltaX, y: deltaY })
      }
    }

    const handleGlobalPointerUp = (e) => {
      const timeDelta = Date.now() - (dragStartTime.current || 0)

      // Calculate distance from start position (don't rely on dragOffset state)
      let distance = 0
      if (dragStartPos.current) {
        const scaleFactor = 0.01
        const deltaX = (e.clientX - dragStartPos.current.screenX) * scaleFactor
        const deltaY = -(e.clientY - dragStartPos.current.screenY) * scaleFactor
        distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)
      }

      // If it was a short click without much movement, treat as click
      if (timeDelta < 200 && distance < 0.1) {
        onClick?.(book.id)
      } else if (hasStartedStoreDrag.current) {
        // End the drag - use ref instead of potentially stale isBeingDragged
        endDragging()
      }

      setIsDragging(false)
      setDragOffset({ x: 0, y: 0 })
      dragStartPos.current = null
      dragStartTime.current = null
      hasStartedStoreDrag.current = false
      document.body.style.cursor = 'auto'
    }

    window.addEventListener('pointermove', handleGlobalPointerMove)
    window.addEventListener('pointerup', handleGlobalPointerUp)

    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove)
      window.removeEventListener('pointerup', handleGlobalPointerUp)
    }
    // Only re-run when isDragging changes - other values are accessed via refs or are stable
  }, [isDragging, book.id, onClick, startDragging, endDragging])

  const handlePointerDown = (e) => {
    e.stopPropagation()
    // Don't start drag if a book is selected (viewing details)
    if (anyBookSelected) return

    // Store both 3D point and screen coordinates
    dragStartPos.current = {
      x: e.point.x,
      y: e.point.y,
      screenX: e.clientX,
      screenY: e.clientY
    }
    dragStartTime.current = Date.now()
    setIsDragging(true)
    document.body.style.cursor = 'grabbing'
  }

  return (
    <mesh
      ref={meshRef}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onPointerDown={handlePointerDown}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[width, height, depth]} />
      {materials.map((material, index) => (
        <primitive key={index} object={material} attach={`material-${index}`} />
      ))}
    </mesh>
  )
}
