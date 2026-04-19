import React, { useState, useRef } from 'react';
import { postsApi, Post } from '../api';
import { useAuth } from '../context/AuthContext';

interface CreatePostProps {
  onPostCreated: (post: Post) => void;
}

const CreatePost: React.FC<CreatePostProps> = ({ onPostCreated }) => {
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setIsLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('content', content.trim());
      if (image) {
        formData.append('image', image);
      }

      const response = await postsApi.create(formData);
      onPostCreated(response.data.post);
      setContent('');
      removeImage();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      setError(axiosErr.response?.data?.error || 'Помилка при створенні публікації.');
    } finally {
      setIsLoading(false);
    }
  };

  const getAvatarUrl = (avatarPath: string | null) => {
    if (!avatarPath) return null;
    return avatarPath;
  };

  return (
    <div className="create-post-card">
      <form onSubmit={handleSubmit}>
        <div className="create-post-header">
          <div className="create-post-avatar">
            {user && getAvatarUrl(user.avatarPath) ? (
              <img src={getAvatarUrl(user!.avatarPath)!} alt={user!.displayName} />
            ) : (
              <div className="avatar-placeholder">
                {user?.displayName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Що у вас нового?"
            className="create-post-textarea"
            rows={3}
          />
        </div>

        {imagePreview && (
          <div className="image-preview-container">
            <img src={imagePreview} alt="Попередній перегляд" className="image-preview" />
            <button type="button" className="remove-image-btn" onClick={removeImage}>
              &#10005;
            </button>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <div className="create-post-actions">
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => fileInputRef.current?.click()}
          >
            &#128247; Фото
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageChange}
            accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
            style={{ display: 'none' }}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLoading || !content.trim()}
          >
            {isLoading ? 'Публікація...' : 'Опублікувати'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreatePost;
