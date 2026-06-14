import { useRef, useState } from 'react'
import { updateProfilePicture } from '../sportlinkApi.js'
import { readImageFileAsDataUrl, compressDataUrlIfNeeded } from '../utils/profilePicture.js'
import { saveCachedProfilePicture } from '../utils/profilePictureCache.js'
import AvatarCropModal from './AvatarCropModal.jsx'

export default function ProfileAvatar({
  name,
  profilePictureUrl,
  size = 'md',
  editable = false,
  showRemove = false,
  userId,
  onUpdated,
  onError,
  className = '',
  ariaLabel,
}) {
  const inputRef = useRef(null)
  const [isUploading, setIsUploading] = useState(false)
  const [cropImageSrc, setCropImageSrc] = useState('')
  const [localError, setLocalError] = useState('')

  const letter = (name ?? 'P').trim().charAt(0).toUpperCase() || 'P'
  const rootClassName = [
    'profile-avatar',
    `profile-avatar--${size}`,
    editable ? 'profile-avatar--editable' : '',
    isUploading ? 'profile-avatar--uploading' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  async function handleFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !editable || !userId) {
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
      const normalizedUserId = Number(userId)
      if (!Number.isInteger(normalizedUserId) || normalizedUserId <= 0) {
        throw new Error('Invalid user session. Log in again.')
      }

      const preparedDataUrl = await compressDataUrlIfNeeded(dataUrl)
      const response = await updateProfilePicture({
        userId: normalizedUserId,
        profilePictureUrl: preparedDataUrl,
      })

      const nextPictureUrl = response.profilePictureUrl ?? preparedDataUrl ?? null
      saveCachedProfilePicture(normalizedUserId, nextPictureUrl)
      onUpdated?.({ ...response, profilePictureUrl: nextPictureUrl })
    } catch (uploadError) {
      const message = uploadError?.message ?? 'Could not update profile picture.'
      setLocalError(message)
      onError?.(message)
    } finally {
      setIsUploading(false)
    }
  }

  async function handleRemove(event) {
    event.preventDefault()
    event.stopPropagation()
    if (!editable || !userId || isUploading) {
      return
    }

    const normalizedUserId = Number(userId)
    if (!Number.isInteger(normalizedUserId) || normalizedUserId <= 0) {
      onError?.('Invalid user session. Log in again.')
      return
    }

    setIsUploading(true)
    setLocalError('')
    try {
      const response = await updateProfilePicture({ userId: normalizedUserId, profilePictureUrl: null })
      saveCachedProfilePicture(normalizedUserId, null)
      onUpdated?.({ ...response, profilePictureUrl: null })
    } catch (removeError) {
      const message = removeError?.message ?? 'Could not remove profile picture.'
      setLocalError(message)
      onError?.(message)
    } finally {
      setIsUploading(false)
    }
  }

  function handleClick(event) {
    if (!editable || isUploading) {
      return
    }
    event.stopPropagation()
    inputRef.current?.click()
  }

  const avatarContent = profilePictureUrl ? (
    <img src={profilePictureUrl} alt="" className="profile-avatar__image" />
  ) : (
    <span className="profile-avatar__letter">{letter}</span>
  )

  if (editable) {
    return (
      <>
        <div className="profile-avatar-wrap">
          <div className={rootClassName}>
            <button
              type="button"
              className="profile-avatar__button"
              onClick={handleClick}
              disabled={isUploading}
              aria-label={ariaLabel ?? 'Change profile picture'}
              title="Change profile picture"
            >
              {avatarContent}
              <span className="profile-avatar__overlay">
                {isUploading ? 'Saving...' : 'Change photo'}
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

          {showRemove && profilePictureUrl && (
            <button
              type="button"
              className="profile-avatar__remove"
              onClick={handleRemove}
              disabled={isUploading}
            >
              Remove photo
            </button>
          )}

          {localError && <p className="profile-avatar__error">{localError}</p>}
        </div>

        {cropImageSrc && (
          <AvatarCropModal
            imageSrc={cropImageSrc}
            title="Adjust profile photo"
            onConfirm={handleCropConfirm}
            onCancel={() => setCropImageSrc('')}
          />
        )}
      </>
    )
  }

  return (
    <div className={rootClassName} aria-label={ariaLabel} role={ariaLabel ? 'img' : undefined}>
      {avatarContent}
    </div>
  )
}
