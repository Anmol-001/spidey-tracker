const MAX_DIMENSION = 2048;

/**
 * Re-encodes a photo as a JPEG at most 2048px on its longest side. Drawing it on a canvas
 * drops EXIF metadata (GPS position, device details) and keeps phone photos under the
 * server's 5 MB upload limit; it also accepts any format the browser can decode.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} is not an image this browser can read.`);
  });
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot process photos.');
  // Transparent areas would otherwise turn black in a JPEG
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`Could not process ${file.name}.`))),
      'image/jpeg',
      0.85,
    ),
  );
}
