import { apiUrl } from '../config';
import { getStoredToken, type ProfilePictureInfo } from './auth';

export interface ProfilePictureUploadResponse {
  success: boolean;
  message: string;
  profilePicture: ProfilePictureInfo | null;
}

const buildAuthHeaderRecord = (): Record<string, string> => {
  const token = getStoredToken() || '';
  return {
    'x-auth-token': token,
    Authorization: `Bearer ${token}`,
  };
};

export const uploadProfilePictureApi = async (
  imageBlob: Blob
): Promise<ProfilePictureUploadResponse> => {
  const formData = new FormData();
  const ext = imageBlob.type === 'image/png' ? 'png' : 'webp';
  formData.append('image', imageBlob, `profile-picture.${ext}`);

  let response: Response;
  try {
    response = await fetch(apiUrl('/api/users/me/profile-picture'), {
      method: 'PUT',
      headers: buildAuthHeaderRecord(),
      body: formData,
    });
  } catch {
    throw new Error('Unable to update your profile picture. Please try again.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your session has expired. Please log in again.');
    }
    if (response.status === 429) {
      throw new Error(data.message || data.msg || 'Too many upload attempts. Please try again later.');
    }
    if (response.status >= 500) {
      throw new Error('Unable to update your profile picture. Please try again.');
    }
    throw new Error(
      data.message || data.msg || 'Unable to update your profile picture. Please try again.'
    );
  }

  return {
    success: Boolean(data.success),
    message: data.message || data.msg || 'Profile picture updated successfully.',
    profilePicture: data.profilePicture || null,
  };
};

export const removeProfilePictureApi = async (): Promise<ProfilePictureUploadResponse> => {
  let response: Response;
  try {
    response = await fetch(apiUrl('/api/users/me/profile-picture'), {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...buildAuthHeaderRecord(),
      },
    });
  } catch {
    throw new Error('Unable to remove your profile picture. Please try again.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your session has expired. Please log in again.');
    }
    if (response.status === 429) {
      throw new Error(data.message || data.msg || 'Too many upload attempts. Please try again later.');
    }
    throw new Error('Unable to remove your profile picture. Please try again.');
  }

  return {
    success: Boolean(data.success),
    message: data.message || data.msg || 'Profile picture removed successfully.',
    profilePicture: null,
  };
};
