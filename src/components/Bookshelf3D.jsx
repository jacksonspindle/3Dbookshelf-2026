import { useMemo } from 'react'
import * as THREE from 'three'
import { SHELF_CONFIG } from '../store/bookStore'

// Wood texture color
const WOOD_COLOR = '#5D4037'
const WOOD_DARK = '#3E2723'

export default function Bookshelf3D() {
  const {
    shelfWidth,
    shelfHeight,
    shelfDepth,
    shelfCount,
    shelfThickness,
  } = SHELF_CONFIG

  const woodMaterial = useMemo(() =>
    new THREE.MeshStandardMaterial({
      color: WOOD_COLOR,
      roughness: 0.8,
      metalness: 0.1,
    }), [])

  const darkWoodMaterial = useMemo(() =>
    new THREE.MeshStandardMaterial({
      color: WOOD_DARK,
      roughness: 0.7,
      metalness: 0.1,
    }), [])

  const sideWidth = 0.08
  const backThickness = 0.04

  // Calculate total height
  const totalHeight = shelfCount * shelfHeight
  const startY = -totalHeight / 2

  // Total width including sides
  const totalWidth = shelfWidth + sideWidth * 2

  // Generate shelf positions (only interior shelves, not top/bottom which are part of frame)
  const shelves = useMemo(() => {
    const result = []
    // Start from 1 to shelfCount-1 for interior shelves
    // 0 is bottom, shelfCount is top (both are frame pieces)
    for (let i = 0; i <= shelfCount; i++) {
      result.push({
        y: startY + i * shelfHeight,
      })
    }
    return result
  }, [shelfCount, startY, shelfHeight])

  return (
    <group>
      {/* Horizontal shelf boards - fit between side panels */}
      {shelves.map((shelf, index) => (
        <mesh
          key={`shelf-${index}`}
          position={[0, shelf.y, 0]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[shelfWidth, shelfThickness, shelfDepth]} />
          <primitive object={woodMaterial} attach="material" />
        </mesh>
      ))}

      {/* Left side panel - positioned outside the shelf area */}
      <mesh
        position={[
          -shelfWidth / 2 - sideWidth / 2,
          startY + totalHeight / 2,
          0
        ]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[sideWidth, totalHeight + shelfThickness, shelfDepth]} />
        <primitive object={darkWoodMaterial} attach="material" />
      </mesh>

      {/* Right side panel - positioned outside the shelf area */}
      <mesh
        position={[
          shelfWidth / 2 + sideWidth / 2,
          startY + totalHeight / 2,
          0
        ]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[sideWidth, totalHeight + shelfThickness, shelfDepth]} />
        <primitive object={darkWoodMaterial} attach="material" />
      </mesh>

      {/* Back panel - behind everything */}
      <mesh
        position={[0, startY + totalHeight / 2, -shelfDepth / 2 - backThickness / 2]}
        receiveShadow
      >
        <boxGeometry args={[totalWidth, totalHeight + shelfThickness, backThickness]} />
        <primitive object={darkWoodMaterial} attach="material" />
      </mesh>

      {/* Top cap - same width as total bookshelf */}
      <mesh
        position={[0, startY + totalHeight + shelfThickness / 2 + 0.03, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[totalWidth + 0.02, 0.06, shelfDepth + 0.02]} />
        <primitive object={darkWoodMaterial} attach="material" />
      </mesh>

      {/* Bottom base - same width as total bookshelf */}
      <mesh
        position={[0, startY - shelfThickness / 2 - 0.04, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[totalWidth + 0.04, 0.08, shelfDepth + 0.04]} />
        <primitive object={darkWoodMaterial} attach="material" />
      </mesh>
    </group>
  )
}
