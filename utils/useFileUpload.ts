import { uploadReceipt } from "@/hooks/receipt/uploadReceipt";
import { useState } from "react";

interface FileLike {
  uri: string;
  type?: string;
  name?: string;
}

export function useFileUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const uploadFile = async (
    file: FileLike | null,
    folder: string = "uploads",
  ): Promise<string | null> => {
    if (!file) return null;

    // If already a remote key, return it unchanged
    if (!file.uri.startsWith("file://") && !file.uri.startsWith("content://")) {
      return file.uri;
    }

    setIsUploading(true);
    setUploadError(null);
    try {
      const key = await uploadReceipt(file.uri, folder);
      return key;
    } catch (err: any) {
      const msg = err.message || "Upload failed";
      setUploadError(msg);
      throw err;
    } finally {
      setIsUploading(false);
    }
  };

  return { uploadFile, isUploading, uploadError };
}
