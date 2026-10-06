import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// 外部URLをCloudinaryにアップロードして永続URL（secure_url）を返す
export async function uploadToCloudinary(
  imageUrl: string,
  publicId?: string
): Promise<string> {
  const result = await cloudinary.uploader.upload(imageUrl, {
    folder: "beelog",
    public_id: publicId,
    overwrite: false,
  });
  return result.secure_url;
}

// 取得・検証済みの画像バッファをCloudinaryにアップロードして永続URLを返す。
// overwrite: false なので同じ public_id は既存の画像をそのまま返す（容量が増えない）。
export function uploadBufferToCloudinary(
  buffer: Buffer,
  publicId: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "beelog", public_id: publicId, overwrite: false },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Cloudinary returned no result"));
          return;
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}
