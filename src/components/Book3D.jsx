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

  // Check if this book is currently selected and if any book is selected
  const selectedBook = useBookStore((state) => state.selectedBook)
  const isSelected = selectedBook?.id === book.id
  const anyBookSelected = selectedBook !== null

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
  const materials = useMemo(() => [
    new THREE.MeshStandardMaterial({ map: coverTexture, envMapIntensity: 0.2 }), // Right - Front Cover
    new THREE.MeshStandardMaterial({ map: backTexture, envMapIntensity: 0.2 }),  // Left - Back Cover
    new THREE.MeshStandardMaterial({ map: sideTexture, envMapIntensity: 0.1 }),  // Top - Pages
    new THREE.MeshStandardMaterial({ map: sideTexture, envMapIntensity: 0.1 }),  // Bottom - Pages
    new THREE.MeshStandardMaterial({ map: spineTexture, envMapIntensity: 0.2 }), // Front - Spine (facing viewer)
    new THREE.MeshStandardMaterial({ map: sideTexture, envMapIntensity: 0.1 }), // Back - Pages
  ], [coverTexture, spineTexture, backTexture, sideTexture])

  // Animation for hover/selected effect - pull out and rotate to show cover
  // Hover only works when no book is selected
  const canHover = !anyBookSelected || isSelected
  const effectiveHover = hovered && canHover && !isSelected

  useFrame(() => {
    if (meshRef.current) {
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
  })

  const handlePointerOver = (e) => {
    e.stopPropagation()
    setHovered(true)
    // Only show pointer cursor if no book is selected
    if (!anyBookSelected) {
      document.body.style.cursor = 'pointer'
    }
  }

  const handlePointerOut = (e) => {
    e.stopPropagation()
    setHovered(false)
    document.body.style.cursor = 'auto'
  }

  const handleClick = (e) => {
    e.stopPropagation()
    onClick?.(book.id)
  }

  return (
    <mesh
      ref={meshRef}
      position={[book.position.x, book.position.y, book.position.z]}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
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
