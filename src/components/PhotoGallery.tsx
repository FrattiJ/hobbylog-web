'use client'

import { useState, useRef } from 'react'
import { accentVar } from './ui/accent'
import { Upload, Trash2, ImagePlus, X } from 'lucide-react'
import { insertPhoto, deletePhoto, type Photo } from '@/lib/db'
import { compressImageBlob } from '@/lib/image'
import { useToast } from './Toast'
import { useConfirm } from '@/components/ConfirmDialog'

interface PhotoGalleryProps {
  entryId: string
  accent: string
  photos: Photo[]
  onPhotosChange: (photos: Photo[]) => void
}

type PhotoType = 'progress' | 'completed'

function PhotoGrid({ items, label, onOpen, onDelete }: {
  items: Photo[]; label: string
  onOpen: (p: Photo) => void; onDelete: (id: string) => void
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      <p className="label" style={{ margin: '0 0 10px' }}>{label}</p>
      {items.length === 0 ? (
        <p className="hint">No photos yet.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
          {items.map((photo) => (
            <li key={photo.id} style={{ position: 'relative', aspectRatio: '4/3', background: 'var(--bg-base)', border: '1px solid var(--border-dim)', overflow: 'hidden' }}>
              <button type="button" onClick={() => onOpen(photo)} aria-label={photo.caption ? `Open photo: ${photo.caption}` : 'Open photo'}
                style={{ display: 'block', width: '100%', height: '100%', padding: 0, border: 'none', background: 'none', cursor: 'zoom-in' }}>
                <img src={photo.url} alt={photo.caption ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" decoding="async" />
              </button>
              {photo.caption && (
                <span style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '4px 6px', background: 'rgba(0,0,0,0.7)', fontSize: 13, color: '#f0f4f8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', pointerEvents: 'none' }}>
                  {photo.caption}
                </span>
              )}
              <button type="button" onClick={() => onDelete(photo.id)} aria-label="Delete this photo" title="Delete this photo"
                style={{ position: 'absolute', top: 4, right: 4, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, color: '#f0f4f8', background: 'rgba(8,10,14,0.75)', border: 'none', cursor: 'pointer' }}>
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function PhotoGallery({ entryId, accent, photos, onPhotosChange }: PhotoGalleryProps) {
  const [busy, setBusy] = useState(false)
  // The compressed photo awaiting upload, plus a local object URL to preview it.
  // The preview is not the thing that gets stored any more -- the Blob is -- so
  // the URL has to be handed back when we're done with it.
  const [pending, setPending] = useState<{ image: Blob; preview: string } | null>(null)
  const [caption, setCaption] = useState('')
  const [uploadType, setUploadType] = useState<PhotoType>('progress')
  const [lightbox, setLightbox] = useState<Photo | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { error: toastError } = useToast()
  const confirm = useConfirm()

  const progressPhotos = photos.filter((p) => p.photo_type === 'progress')
  const completedPhotos = photos.filter((p) => p.photo_type === 'completed')

  // Step 1: pick/take a photo → hold a preview (does NOT upload yet).
  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const image = await compressImageBlob(file)
      setPending({ image, preview: URL.createObjectURL(image) })
    } catch (err) {
      console.error('Photo processing failed:', err)
      toastError('Could not process that image — try another')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  function discard() {
    if (pending) URL.revokeObjectURL(pending.preview)
    setPending(null); setCaption('')
  }

  // Step 2: after adding a caption, upload it.
  async function upload() {
    if (!pending) return
    setBusy(true)
    try {
      const photo = await insertPhoto({ entry_id: entryId, image: pending.image, caption: caption.trim() || null, photo_type: uploadType })
      onPhotosChange([...photos, photo])
      discard()
    } catch (err) {
      console.error('Photo upload failed:', err)
      toastError('Upload failed — your photo was not saved')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id: string) {
    if (!(await confirm({ title: 'Delete this photo?', body: 'This cannot be undone.', confirmLabel: 'Delete Photo', danger: true }))) return
    try {
      await deletePhoto(id)
      onPhotosChange(photos.filter((p) => p.id !== id))
    } catch {
      toastError('Could not delete that photo — try again')
    }
  }

  return (
    <section className="card" aria-labelledby="photos-title" style={accentVar(accent)}>
      <h2 id="photos-title" className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <ImagePlus size={16} aria-hidden="true" /> Photos
      </h2>

      <PhotoGrid items={progressPhotos} label="Progress" onOpen={setLightbox} onDelete={handleDelete} />
      <PhotoGrid items={completedPhotos} label="Finished" onOpen={setLightbox} onDelete={handleDelete} />

      <div style={{ paddingTop: 16, borderTop: '1px solid var(--border-dim)' }}>
        <div className="field" style={{ marginBottom: 12 }}>
          <span className="label" id="photo-type">Add a photo of</span>
          <div className="chips" role="group" aria-labelledby="photo-type">
            {(['progress', 'completed'] as PhotoType[]).map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={uploadType === t} onClick={() => setUploadType(t)}>
                {t === 'completed' ? 'The finished piece' : 'Progress'}
              </button>
            ))}
          </div>
        </div>

        <input ref={inputRef} type="file" accept="image/*" hidden onChange={handleFileChange} />

        {pending ? (
          <>
            <img src={pending.preview} alt="" style={{ display: 'block', width: '100%', maxHeight: 240, objectFit: 'contain', background: 'var(--bg-base)', border: '1px solid var(--border-dim)', marginBottom: 12 }} loading="lazy" decoding="async" />
            <input type="text" className="input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Add a caption (optional)"
              spellCheck autoCapitalize="sentences" aria-label="Caption" style={{ marginBottom: 12 }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={upload} disabled={busy} style={{ flex: 1 }}>
                <Upload size={15} aria-hidden="true" /> {busy ? 'Uploading…' : 'Upload'}
              </button>
              <button type="button" className="btn" onClick={discard} disabled={busy}>Discard</button>
            </div>
          </>
        ) : (
          <button type="button" className="btn btn-block" onClick={() => inputRef.current?.click()} disabled={busy}>
            <ImagePlus size={16} aria-hidden="true" /> {busy ? 'Processing…' : 'Choose or Take a Photo'}
          </button>
        )}
      </div>

      {lightbox && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={lightbox.caption || 'Photo'} onMouseDown={(e) => { if (e.target === e.currentTarget) setLightbox(null) }}>
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setLightbox(null)} aria-label="Close" style={{ position: 'absolute', top: 16, right: 16 }}>
            <X size={20} aria-hidden="true" />
          </button>
          <div style={{ maxWidth: 800, width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <img src={lightbox.url} alt={lightbox.caption ?? ''} style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain' }} loading="lazy" decoding="async" />
            {lightbox.caption && <p style={{ fontSize: 14, color: 'var(--text-mid)', textAlign: 'center', margin: 0 }}>{lightbox.caption}</p>}
            <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, margin: 0 }}>
              <span className="tag" style={accentVar(lightbox.photo_type === 'completed' ? '#22c55e' : '#8691a1')}>{lightbox.photo_type === 'completed' ? 'Finished' : 'Progress'}</span>
              <span className="muted small">{new Date(lightbox.created_at).toLocaleDateString()}</span>
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
