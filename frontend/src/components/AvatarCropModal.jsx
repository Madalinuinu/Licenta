import { useEffect, useRef, useState } from 'react'
import {
  AVATAR_CROP_OUTPUT_SIZE,
  AVATAR_CROP_VIEWPORT_SIZE,
  exportCircularCrop,
  getInitialCropZoom,
  loadImageFromDataUrl,
} from '../utils/profilePicture.js'

export default function AvatarCropModal({ imageSrc, title = 'Adjust photo', onConfirm, onCancel }) {
  const [image, setImage] = useState(null)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [minZoom, setMinZoom] = useState(1)
  const [maxZoom, setMaxZoom] = useState(3)
  const [error, setError] = useState('')
  const dragRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    setError('')
    setImage(null)

    loadImageFromDataUrl(imageSrc)
      .then((loadedImage) => {
        if (cancelled) {
          return
        }
        const initialZoom = getInitialCropZoom(loadedImage)
        setImage(loadedImage)
        setPanX(0)
        setPanY(0)
        setZoom(initialZoom)
        setMinZoom(initialZoom)
        setMaxZoom(Math.max(initialZoom * 3, initialZoom + 0.5))
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError?.message ?? 'Could not load image.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [imageSrc])

  function clampPan(nextPanX, nextPanY, nextZoom) {
    if (!image) {
      return { x: nextPanX, y: nextPanY }
    }

    const displayWidth = image.naturalWidth * nextZoom
    const displayHeight = image.naturalHeight * nextZoom
    const maxPanX = Math.max(0, (displayWidth - AVATAR_CROP_VIEWPORT_SIZE) / 2)
    const maxPanY = Math.max(0, (displayHeight - AVATAR_CROP_VIEWPORT_SIZE) / 2)

    return {
      x: Math.min(maxPanX, Math.max(-maxPanX, nextPanX)),
      y: Math.min(maxPanY, Math.max(-maxPanY, nextPanY)),
    }
  }

  function handleZoomChange(event) {
    const nextZoom = Number(event.target.value)
    const clamped = clampPan(panX, panY, nextZoom)
    setZoom(nextZoom)
    setPanX(clamped.x)
    setPanY(clamped.y)
  }

  function handlePointerDown(event) {
    if (!image) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originPanX: panX,
      originPanY: panY,
    }
  }

  function handlePointerMove(event) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) {
      return
    }

    const deltaX = event.clientX - drag.startX
    const deltaY = event.clientY - drag.startY
    const clamped = clampPan(drag.originPanX + deltaX, drag.originPanY + deltaY, zoom)
    setPanX(clamped.x)
    setPanY(clamped.y)
  }

  function handlePointerUp(event) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) {
      return
    }
    dragRef.current = null
    event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function handleConfirm() {
    if (!image) {
      return
    }
    try {
      const dataUrl = exportCircularCrop({
        image,
        panX,
        panY,
        zoom,
        outputSize: AVATAR_CROP_OUTPUT_SIZE,
      })
      onConfirm?.(dataUrl)
    } catch (cropError) {
      setError(cropError?.message ?? 'Could not crop image.')
    }
  }

  const displayWidth = image ? image.naturalWidth * zoom : 0
  const displayHeight = image ? image.naturalHeight * zoom : 0
  const imageLeft = AVATAR_CROP_VIEWPORT_SIZE / 2 - displayWidth / 2 + panX
  const imageTop = AVATAR_CROP_VIEWPORT_SIZE / 2 - displayHeight / 2 + panY

  return (
    <div className="avatar-crop-overlay" onClick={onCancel}>
      <div className="avatar-crop-modal card" onClick={(event) => event.stopPropagation()}>
        <div className="avatar-crop-modal__header">
          <h3>{title}</h3>
          <button type="button" className="button-secondary button-small" onClick={onCancel}>
            Close
          </button>
        </div>

        {error && <p className="message error">{error}</p>}

        <p className="avatar-crop-modal__hint">Drag the photo to choose what appears in the circle.</p>

        <div
          className="avatar-crop-modal__viewport"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {image ? (
            <img
              src={imageSrc}
              alt=""
              className="avatar-crop-modal__image"
              draggable={false}
              style={{
                width: `${displayWidth}px`,
                height: `${displayHeight}px`,
                left: `${imageLeft}px`,
                top: `${imageTop}px`,
              }}
            />
          ) : (
            <p className="avatar-crop-modal__loading">Loading image...</p>
          )}
        </div>

        <label className="avatar-crop-modal__zoom">
          <span>Zoom</span>
          <input
            type="range"
            min={minZoom}
            max={maxZoom}
            step="0.01"
            value={zoom}
            onChange={handleZoomChange}
            disabled={!image}
          />
        </label>

        <div className="avatar-crop-modal__actions">
          <button type="button" className="button-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" onClick={handleConfirm} disabled={!image}>
            Save photo
          </button>
        </div>
      </div>
    </div>
  )
}
