import { supabase, supabaseAdmin } from "./supabase";

const BUCKET_NAME = "documents";
const QUARANTINE_BUCKET = "quarantine";
export const DEMAND_ATTACHMENTS_BUCKET = "demand-attachments";

/**
 * Generates a presigned URL for a document.
 * @param path The storage path of the document
 * @param bucket The bucket name (default 'documents')
 * @param expiresIn Time in seconds until the URL expires (default 900s = 15m)
 */
export async function getPresignedUrl(path: string, bucket: string = BUCKET_NAME, expiresIn: number = 900) {
  // Use admin client if available (server-side) to bypass RLS for signed URLs
  const client = supabaseAdmin || supabase;
  const { data, error } = await client.storage
    .from(bucket)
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
  // If on server side and admin is available, use it for guaranteed access
  if (typeof window === 'undefined') {
    const client = supabaseAdmin || supabase;
    const { data, error } = await client.storage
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

  // ON CLIENT SIDE:
  // We use our API proxy to upload via supabaseAdmin, because the 'supabase' anon client
  // doesn't have the user's session from NextAuth, and RLS would block it.
  const formData = new FormData();
  if (file instanceof File) {
    formData.append('file', file);
  } else {
    // Convert Buffer/ArrayBuffer to Blob/File for FormData
    const blob = new Blob([file as BlobPart], { type: contentType || 'application/octet-stream' });
    formData.append('file', blob, path.split('/').pop());
  }
  formData.append('path', path);
  formData.append('bucket', bucket);

  const response = await fetch('/api/storage/upload', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Upload failed via proxy');
  }

  return response.json();
}

/**
 * Uploads a file using the admin client. SERVER-SIDE ONLY.
 */
export async function uploadDocumentAdmin(
  path: string, 
  file: File | Buffer | ArrayBuffer, 
  bucket: string = BUCKET_NAME,
  contentType?: string
) {
  if (!supabaseAdmin) {
    throw new Error("supabaseAdmin is not initialized (missing service key)");
  }

  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .upload(path, file, {
      upsert: true,
      cacheControl: "3600",
      contentType: contentType,
    });

  if (error) {
    console.error(`Error uploading document via admin to ${bucket}:`, error);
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
export async function deleteDocument(path: string, bucket: string = BUCKET_NAME) {
  const { error } = await supabaseAdmin.storage
    .from(bucket)
    .remove([path]);

  if (error) {
    console.error(`Error deleting document from ${bucket}:`, error);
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
