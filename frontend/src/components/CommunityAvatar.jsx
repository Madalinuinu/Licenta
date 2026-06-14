import { useRef, useState } from 'react'
import { readImageFileAsDataUrl, compressDataUrlIfNeeded } from '../utils/profilePicture.js'
import AvatarCropModal from './AvatarCropModal.jsx'

function GroupIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="16.5" cy="9.5" r="2.75" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M4.5 18.5c.8-2.6 2.6-4 4.5-4s3.7 1.4 4.5 4M13.5 18.5c.45-1.45 1.45-2.5 3-2.5s2.55 1.05 3 2.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function CommunityAvatar({
  name,
  pictureUrl,
  size = 'md',
  editable = false,
  showRemove = false,
  onPictureChange,
  onError,
  className = '',
  ariaLabel,
}) {
  const inputRef = useRef(null)
  const [isUploading, setIsUploading] = useState(false)
  const [cropImageSrc, setCropImageSrc] = useState('')
  const [localError, setLocalError] = useState('')

  const rootClassName = [
    'community-avatar',
    `community-avatar--${size}`,
    editable ? 'community-avatar--editable' : '',
    isUploading ? 'community-avatar--uploading' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  async function handleFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !editable) {
      return
    }

    try {
      const dataUrl = await readImageFileAsDataUrl(file)
      setLocalError('')
      setCropImageSrc(dataUrl)
    } catch (uploadError) {
      const message = uploadError?.message ?? 'Could not open image.'
      setLocalError(message)
      onError?.(message)
    }
  }

  async function handleCropConfirm(dataUrl) {
    setCropImageSrc('')
    setIsUploading(true)
    setLocalError('')
    try {
      const preparedDataUrl = await compressDataUrlIfNeeded(dataUrl)
      onPictureChange?.(preparedDataUrl)
    } catch (uploadError) {
      const message = uploadError?.message ?? 'Could not update community picture.'
      setLocalError(message)
      onError?.(message)
    } finally {
      setIsUploading(false)
    }
  }

  function handleRemove(event) {
    event.preventDefault()
    event.stopPropagation()
    if (!editable || isUploading) {
      return
    }
    setLocalError('')
    onPictureChange?.(null)
  }

  function handleClick(event) {
    if (!editable || isUploading) {
      return
    }
    event.stopPropagation()
    inputRef.current?.click()
  }

  const avatarContent = pictureUrl ? (
    <img src={pictureUrl} alt="" className="community-avatar__image" />
  ) : (
    <span className="community-avatar__fallback">
      <GroupIcon />
    </span>
  )

  if (editable) {
    return (
      <>
        <div className="community-avatar-wrap">
          <div className={rootClassName}>
            <button
              type="button"
              className="community-avatar__button"
              onClick={handleClick}
              disabled={isUploading}
              aria-label={ariaLabel ?? `Change picture for ${name || 'community'}`}
              title="Change community picture"
            >
              {avatarContent}
              <span className="community-avatar__overlay">
                {isUploading ? 'Saving...' : pictureUrl ? 'Change photo' : 'Add photo'}
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={handleFileChange}
            />
          </div>

          {showRemove && pictureUrl && (
            <button
              type="button"
              className="community-avatar__remove"
              onClick={handleRemove}
              disabled={isUploading}
            >
              Remove photo
            </button>
          )}

          {localError && <p className="community-avatar__error">{localError}</p>}
        </div>

        {cropImageSrc && (
          <AvatarCropModal
            imageSrc={cropImageSrc}
            title="Adjust community photo"
            onConfirm={handleCropConfirm}
            onCancel={() => setCropImageSrc('')}
          />
        )}
      </>
    )
  }

  return (
    <div className={rootClassName} aria-label={ariaLabel ?? name} role={ariaLabel || name ? 'img' : undefined}>
      {avatarContent}
    </div>
  )
}
