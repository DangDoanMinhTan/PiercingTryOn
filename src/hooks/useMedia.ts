import { useCallback, useEffect, useState } from 'react'

export type SourceKind = 'webcam' | 'image'

/** Feeds the tracker: live webcam into the <video>, or an uploaded portrait as an <img>. */
export function useMedia(videoRef: React.RefObject<HTMLVideoElement>) {
  const [kind, setKind] = useState<SourceKind | null>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const stopCamera = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    ;(v.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop())
    v.srcObject = null
  }, [videoRef])

  const startWebcam = useCallback(async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      })
      const v = videoRef.current!
      stopCamera()
      v.srcObject = stream
      await v.play()
      setImage(null)
      setSize({ w: v.videoWidth, h: v.videoHeight })
      setKind('webcam')
    } catch (e) {
      setError(`Camera unavailable (${e instanceof Error ? e.message : e}). Upload a portrait instead.`)
    }
  }, [stopCamera, videoRef])

  const loadImage = useCallback(
    async (file: File) => {
      setError(null)
      const url = URL.createObjectURL(file)
      try {
        const img = new Image()
        img.src = url
        await img.decode()
        stopCamera()
        setImage(img)
        setSize({ w: img.naturalWidth, h: img.naturalHeight })
        setKind('image')
      } catch {
        setError('That file could not be read as an image.')
      } finally {
        URL.revokeObjectURL(url) // decoded bitmap stays valid
      }
    },
    [stopCamera],
  )

  useEffect(() => stopCamera, [stopCamera])

  return { kind, image, size, error, startWebcam, loadImage }
}
