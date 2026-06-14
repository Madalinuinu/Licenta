const MAX_FILE_SIZE = 5 * 1024 * 1024
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const AVATAR_CROP_VIEWPORT_SIZE = 280
export const AVATAR_CROP_OUTPUT_SIZE = 128

export function validateImageFile(file) {
  if (!file) {
    throw new Error('No file selected.')
  }

  if (!ACCEPTED_TYPES.has(file.type)) {
    throw new Error('Use a JPG, PNG or WebP image.')
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Image must be under 5 MB.')
  }
}

export function readImageFileAsDataUrl(file) {
  validateImageFile(file)

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Could not read file.'))
    reader.readAsDataURL(file)
  })
}

export function loadImageFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read image.'))
    image.src = dataUrl
  })
}

export function getInitialCropZoom(image) {
  const minSide = Math.min(image.naturalWidth, image.naturalHeight)
  if (minSide <= 0) {
    return 1
  }
  return Math.max(1, AVATAR_CROP_VIEWPORT_SIZE / minSide)
}

export function exportCircularCrop({
  image,
  panX,
  panY,
  zoom,
  viewportSize = AVATAR_CROP_VIEWPORT_SIZE,
  outputSize = AVATAR_CROP_OUTPUT_SIZE,
}) {
  const canvas = document.createElement('canvas')
  canvas.width = outputSize
  canvas.height = outputSize
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Could not process image.')
  }

  const scale = outputSize / viewportSize
  const displayWidth = image.naturalWidth * zoom
  const displayHeight = image.naturalHeight * zoom
  const drawX = (viewportSize / 2 - displayWidth / 2 + panX) * scale
  const drawY = (viewportSize / 2 - displayHeight / 2 + panY) * scale

  context.beginPath()
  context.arc(outputSize / 2, outputSize / 2, outputSize / 2, 0, Math.PI * 2)
  context.closePath()
  context.clip()
  context.drawImage(image, drawX, drawY, displayWidth * scale, displayHeight * scale)

  return canvas.toDataURL('image/jpeg', 0.72)
}

export function compressDataUrlIfNeeded(dataUrl, maxLength = 120_000) {
  if (!dataUrl || dataUrl.length <= maxLength) {
    return dataUrl
  }

  const match = /^data:image\/(jpeg|png|webp);base64,(.+)$/i.exec(dataUrl)
  if (!match) {
    return dataUrl
  }

  const image = new Image()
  return new Promise((resolve, reject) => {
    image.onload = () => {
      try {
        let quality = 0.68
        let size = 96
        let result = exportCircularCrop({
          image,
          panX: 0,
          panY: 0,
          zoom: getInitialCropZoom(image),
          outputSize: size,
        })

        while (result.length > maxLength && quality > 0.4) {
          const canvas = document.createElement('canvas')
          canvas.width = size
          canvas.height = size
          const context = canvas.getContext('2d')
          if (!context) {
            break
          }
          context.drawImage(image, 0, 0, size, size)
          result = canvas.toDataURL('image/jpeg', quality)
          quality -= 0.08
          size = Math.max(64, size - 8)
        }

        resolve(result)
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = () => reject(new Error('Could not compress image.'))
    image.src = dataUrl
  })
}

export async function processProfilePictureFile(file) {
  const dataUrl = await readImageFileAsDataUrl(file)
  const image = await loadImageFromDataUrl(dataUrl)
  const zoom = getInitialCropZoom(image)
  return exportCircularCrop({ image, panX: 0, panY: 0, zoom })
}
