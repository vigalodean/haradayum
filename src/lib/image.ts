import imageCompression from "browser-image-compression";

export const ACCEPT = "image/jpeg,image/png,image/webp";

/** Shrinks a photo in the browser to 800 px and about 150 KB before upload. */
export async function shrink(file: File, maxPx = 800, maxKB = 150) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use a JPEG, PNG or WebP picture.");
  return imageCompression(file, {
    maxWidthOrHeight: maxPx,
    maxSizeMB: maxKB / 1024,
    fileType: "image/webp",
    useWebWorker: true,
  });
}
