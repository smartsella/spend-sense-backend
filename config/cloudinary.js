import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';

// Configure Cloudinary using environment keys
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
});

/**
 * Upload a local file path to Cloudinary, falling back to local storage URL if keys are not configured.
 * @param {string} localFilePath Local path of the uploaded file on the server.
 * @returns {Promise<string>} Web-accessible path (either Cloudinary secure_url or local folder URL).
 */
export const uploadImageToPermanentStorage = async (localFilePath) => {
  const isCloudinaryConfigured =
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_CLOUD_NAME.trim() !== '' &&
    process.env.CLOUDINARY_CLOUD_NAME !== 'your_cloudinary_cloud_name' &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_KEY.trim() !== '' &&
    process.env.CLOUDINARY_API_KEY !== 'your_cloudinary_api_key' &&
    process.env.CLOUDINARY_API_SECRET &&
    process.env.CLOUDINARY_API_SECRET.trim() !== '' &&
    process.env.CLOUDINARY_API_SECRET !== 'your_cloudinary_api_secret';

  if (!isCloudinaryConfigured) {
    console.warn(
      'Cloudinary API keys are not configured or using placeholders in backend/.env. Falling back to permanent local disk storage.'
    );
    // Return the relative route to be stored in DB and served by express.static
    return localFilePath ? `/uploads/${localFilePath.split(/[\\/]/).pop()}` : '';
  }

  try {
    const result = await cloudinary.uploader.upload(localFilePath, {
      folder: 'spendsense_profile_photos',
      resource_type: 'image',
    });

    // Clean up temporary local file after successful upload to save storage
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }

    return result.secure_url;
  } catch (error) {
    console.error('Error uploading image to Cloudinary:', error.message);
    // Fall back to local path rather than crashing
    return `/uploads/${localFilePath.split(/[\\/]/).pop()}`;
  }
};
