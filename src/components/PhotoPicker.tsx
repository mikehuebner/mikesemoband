// The "add a photo" button on the backstage Photos and Members pages, and the upload behind it.
import { cn } from 'cn';
import type { ReactNode } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { shrinkPhoto } from '@/lib/image-upload';
import type { Result } from '@/server/photos';
import { uploadPhotoFn } from '@/server/photos.functions';

// A file input dressed as a button. On a phone it offers the camera roll and the camera.
export function PhotoPicker({
  multiple,
  disabled,
  onPick,
  children,
}: {
  multiple?: boolean;
  disabled?: boolean;
  onPick: (files: File[]) => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        buttonVariants({ variant: 'outline', size: 'lg' }),
        'cursor-pointer has-disabled:pointer-events-none has-disabled:opacity-50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
      )}
    >
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          // Cleared so picking the same photo again still counts as a change.
          e.target.value = '';
          if (files.length) onPick(files);
        }}
      />
      {children}
    </label>
  );
}

// Shrinks and uploads each photo in turn, stopping at the first that fails. With `member`,
// the photo becomes that member's. On a failure, says how many got in, so nobody re-adds those.
export async function uploadPhotos(files: File[], member?: number): Promise<Result> {
  for (const [i, file] of files.entries()) {
    const res = await uploadOne(file, member).catch((): Result => ({ ok: false, error: "Couldn't upload." }));
    if (!res.ok) return { ok: false, error: i ? `${res.error} The first ${i} went in.` : res.error };
  }
  return { ok: true };
}

async function uploadOne(file: File, member?: number): Promise<Result> {
  const photo = await shrinkPhoto(file).catch(() => null);
  if (!photo) return { ok: false, error: `Couldn't open ${file.name}. Try a JPEG or PNG.` };
  const form = new FormData();
  form.append('photo', photo, 'photo.jpg');
  if (member !== undefined) form.append('member', String(member));
  return uploadPhotoFn({ data: form });
}
