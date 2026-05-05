import { supabase, supabaseAdmin } from "./supabase";

const BUCKET_NAME = "documents";
const QUARANTINE_BUCKET = "quarantine";

/**
 * Generates a presigned URL for a document.
 * @param path The storage path of the document (inside the 'documents' bucket)
 * @param expiresIn Time in seconds until the URL expires (default 900s = 15m)
 */
export async function getPresignedUrl(path: string, expiresIn: number = 900) {
  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .createSignedUrl(path, expiresIn);

  if (error) {
    console.error("Error generating signed URL:", error);
    throw error;
  }

  return data.signedUrl;
}

/**
 * Uploads a file to a specific bucket.
 */
export async function uploadDocument(
  path: string, 
  file: File | Buffer | ArrayBuffer, 
  bucket: string = BUCKET_NAME,
  contentType?: string
) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, {
      upsert: true,
      cacheControl: "3600",
      contentType: contentType,
    });

  if (error) {
    console.error(`Error uploading document to ${bucket}:`, error);
    throw error;
  }

  return data;
}

/**
 * Uploads a file specifically to the quarantine bucket for AV scanning.
 */
export async function uploadToQuarantine(path: string, file: File | ArrayBuffer) {
  return uploadDocument(path, file, QUARANTINE_BUCKET);
}

/**
 * Deletes a document from storage. 
 * Use supabaseAdmin for cleanup if needed.
 */
async function deleteDocument(path: string) {
  const { error } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .remove([path]);

  if (error) {
    console.error("Error deleting document:", error);
    throw error;
  }
}

/**
 * Downloads a document's content from storage.
 */
export async function downloadDocument(path: string, bucket: string = BUCKET_NAME): Promise<Buffer> {
  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .download(path);

  if (error) {
    console.error(`Error downloading document ${path} from ${bucket}:`, error);
    throw error;
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Moves a document from quarantine to the permanent documents bucket.
 * Uses a download-upload-delete cycle as inter-bucket move is not natively supported.
 */
export async function moveFromQuarantine(path: string, newPath?: string) {
  const targetPath = newPath || path;
  
  // 1. Download from quarantine
  const buffer = await downloadDocument(path, QUARANTINE_BUCKET);
  
  // 2. Upload to documents using admin client for guaranteed access
  const { error: uploadError } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .upload(targetPath, buffer, { 
      upsert: true,
      contentType: "application/pdf" // Simplified, but could be dynamic
    });
    
  if (uploadError) {
    console.error("Error moving to documents bucket:", uploadError);
    throw uploadError;
  }
  
  // 3. Remove from quarantine using admin client
  const { error: removeError } = await supabaseAdmin.storage
    .from(QUARANTINE_BUCKET)
    .remove([path]);
    
  if (removeError) {
    console.warn("Warning: Failed to remove file from quarantine after move:", removeError);
  }
  
  return targetPath;
}
