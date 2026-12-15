const SMALL_ENOUGH = 200_000; // characters of data URL
const MAX_SIDE = 1600;

type StoredFile = { mimeType: string; dataURL: string };

/**
 * A smaller copy of a photo or screenshot placed on the whiteboard. Drawings are
 * saved in one request, and the host refuses those over about 4.5 MB.
 * Returns the file as it is when there is nothing to gain.
 */
export async function shrinkImage<T extends StoredFile>(file: T): Promise<T> {
  if (
    file.dataURL.length < SMALL_ENOUGH ||
    !/^image\/(png|jpeg|webp)$/.test(file.mimeType)
  ) {
    return file;
  }
  try {
    const blob = await (await fetch(file.dataURL)).blob();
    const image = await createImageBitmap(blob);
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();

    // Browsers that can't write WebP answer with a PNG instead.
    const dataURL = canvas.toDataURL("image/webp", 0.8);
    if (dataURL.length >= file.dataURL.length) return file;
    return {
      ...file,
      dataURL,
      mimeType: dataURL.slice(5, dataURL.indexOf(";")),
    };
  } catch (err) {
    console.warn("Shrinking an image failed:", err);
    return file;
  }
}
