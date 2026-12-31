import { useEffect, useState } from 'react'

export default function useMediaUrl(media) {
  const file = media.source === 'device' ? media.file : null
  const [local, setLocal] = useState(null)
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setLocal({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])
  return file ? local?.file === file ? local.url : null : media.url
}
