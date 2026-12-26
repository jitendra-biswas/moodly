import { Buffer } from "node:buffer";
import { logServerError, requireUser } from "@/lib/moodly-api";
import { isSameOriginRequest } from "@/lib/request-security";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const IMAGE_SIGNATURES = {
  "image/jpeg": (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/webp": (bytes) => bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP",
  "image/avif": (bytes) => bytes.subarray(4, 8).toString("ascii") === "ftyp"
    && ["avif", "avis", "mif1", "msf1"].includes(bytes.subarray(8, 12).toString("ascii")),
};

function errorResponse(message, status) {
  return Response.json({ error: message }, { status });
}

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return errorResponse("This upload request isn’t allowed.", 403);
  }
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const publicKey = process.env.UPLOADCARE_PUBLIC_KEY;
  if (!publicKey) {
    return errorResponse("Image uploads aren’t configured yet.", 503);
  }
  const rawCdnBase = (process.env.UPLOADCARE_CDN_BASE_URL || "https://ucarecdn.com").trim();
  let cdnOrigin;
  try {
    const cdnUrl = new URL(rawCdnBase.includes("://") ? rawCdnBase : `https://${rawCdnBase}`);
    if (cdnUrl.protocol !== "https:") throw new Error("HTTPS required");
    cdnOrigin = cdnUrl.origin;
  } catch {
    return errorResponse("Image CDN domain isn’t configured correctly.", 503);
  }

  const requestLength = Number(request.headers.get("content-length") || 0);
  if (requestLength > MAX_FILE_SIZE + 64 * 1024) {
    return errorResponse("Choose an image smaller than 5 MB.", 413);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return errorResponse("Choose a valid image file to upload.", 400);
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_FILE_SIZE) {
    return errorResponse("Choose an image smaller than 5 MB.", 400);
  }

  const isImageType = Object.hasOwn(IMAGE_SIGNATURES, file.type);
  const signature = Buffer.from(await file.slice(0, 16).arrayBuffer());
  if (!isImageType || !IMAGE_SIGNATURES[file.type](signature)) {
    return errorResponse("Choose a JPEG, PNG, WebP, or AVIF image.", 415);
  }

  const uploadForm = new FormData();
  uploadForm.set("UPLOADCARE_PUB_KEY", publicKey);
  uploadForm.set("UPLOADCARE_STORE", "auto");
  uploadForm.set("file", file, file.name);

  let uploadResponse;
  try {
    uploadResponse = await fetch("https://upload.uploadcare.com/base/", {
      method: "POST",
      body: uploadForm,
    });
  } catch (error) {
    logServerError("Uploadcare request failed", error);
    return errorResponse("The image service couldn’t be reached. Please try again.", 502);
  }

  if (!uploadResponse.ok) {
    console.error("Uploadcare rejected an image upload:", uploadResponse.status);
    return errorResponse("The image couldn’t be uploaded. Please try again.", 502);
  }

  let uploadedFiles;
  try {
    uploadedFiles = await uploadResponse.json();
  } catch (error) {
    logServerError("Uploadcare returned an invalid response", error);
    return errorResponse("The image service returned an invalid response.", 502);
  }

  if (typeof uploadedFiles.file !== "string" || !/^[0-9a-f-]{36}$/i.test(uploadedFiles.file)) {
    console.error("Uploadcare response did not include a valid file UUID.");
    return errorResponse("The image service returned an invalid file reference.", 502);
  }

  return Response.json({ avatar_url: `${cdnOrigin}/${uploadedFiles.file}/` });
}
