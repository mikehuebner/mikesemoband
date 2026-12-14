// Shrinks a photo on the phone before it's uploaded: phone photos are 3–12 MB, and the site
// never shows anything wider than 1200px. Re-encoding as JPEG also drops the EXIF data
// (location, camera) and turns HEIC and PNG into the one format the server takes.
const MAX_SIDE = 2000;
const QUALITY = 0.85;

export async function shrinkPhoto(file: Blob) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  // JPEG has no transparency; without a fill, see-through parts of a PNG come out black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Encode failed'))), 'image/jpeg', QUALITY),
  );
}
