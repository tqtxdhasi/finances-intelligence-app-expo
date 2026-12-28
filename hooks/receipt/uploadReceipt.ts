import { AwsClient } from "aws4fetch";
import { File } from "expo-file-system";

const accountId = process.env.EXPO_PUBLIC_CLOUDFLARE_ACCOUNT_ID;
const bucketName = process.env.EXPO_PUBLIC_CLOUDFLARE_R2_BUCKET_NAME;
const accessKeyId = process.env.EXPO_PUBLIC_CLOUDFLARE_ACCESS_KEY_ID;
const secretAccessKey = process.env.EXPO_PUBLIC_CLOUDFLARE_SECRET_ACCESS_KEY;

if (!accountId || !bucketName || !accessKeyId || !secretAccessKey) {
  throw new Error(
    "Missing R2 configuration. Please set EXPO_PUBLIC_CLOUDFLARE_ACCOUNT_ID, EXPO_PUBLIC_CLOUDFLARE_R2_BUCKET_NAME, EXPO_PUBLIC_CLOUDFLARE_ACCESS_KEY_ID, EXPO_PUBLIC_CLOUDFLARE_SECRET_ACCESS_KEY.",
  );
}

const aws = new AwsClient({
  accessKeyId,
  secretAccessKey,
  region: "auto",
  service: "s3",
});

export const uploadReceipt = async (
  localUri: string,
  folder: string = "receipts",
): Promise<string> => {
  const file = new File(localUri);

  const filename = file.name || localUri.split("/").pop() || "file.jpg";
  const ext = filename.includes(".") ? filename.split(".").pop() : "jpg";
  const fileKey = `${folder}/${Date.now()}-${Math.random().toString(36).substr(2, 6)}.${ext}`;

  const url = `https://${bucketName}.${accountId}.r2.cloudflarestorage.com/${fileKey}`;

  // File extends Blob: aws4fetch hashes it via arrayBuffer(), and
  // expo/fetch accepts Blob bodies.
  const uploadResponse = await aws.fetch(url, {
    method: "PUT",
    body: file,
    headers: {
      "Content-Type": file.type || `image/${ext}`,
    },
  });

  if (!uploadResponse.ok) {
    const errorText = await uploadResponse.text();
    throw new Error(
      `R2 upload failed (${uploadResponse.status}): ${errorText}`,
    );
  }

  return fileKey;
};
