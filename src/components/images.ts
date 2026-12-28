import type { ReferenceImage } from "@/lib/session/request";

const MAX_SIDE = 1600;

/** Shrinks a picture in the browser, so it is cheaper to send and within provider limits. */
export async function toReferenceImage(file: File): Promise<ReferenceImage> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file is not a picture the browser can read.");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser could not process the picture.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { mediaType: "image/jpeg", data: canvas.toDataURL("image/jpeg", 0.85).split(",")[1] };
}
