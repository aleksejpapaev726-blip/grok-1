import React, { useState } from 'react';
import { postsApi, Post, Comment } from '../api';
import { useAuth } from '../context/AuthContext';

interface PostCardProps {
  post: Post;
  onDelete: (postId: number) => void;
  onUpdate: (post: Post) => void;
}

const PostCard: React.FC<PostCardProps> = ({ post, onDelete, onUpdate }) => {
  const { user } = useAuth();
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  const isOwner = user?.id === post.author.id;

  const handleLike = async () => {
    try {
      const response = await postsApi.toggleLike(post.id);
      onUpdate({
        ...post,
        isLiked: response.data.liked,
        likesCount: response.data.likesCount,
      });
    } catch (err) {
      console.error('Like error:', err);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Ви впевнені, що хочете видалити цю публікацію?')) return;
    try {
      await postsApi.delete(post.id);
      onDelete(post.id);
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const loadComments = async () => {
    if (showComments) {
      setShowComments(false);
      return;
    }

    setLoadingComments(true);
    try {
      const response = await postsApi.getComments(post.id);
      setComments(response.data.comments);
      setShowComments(true);
    } catch (err) {
      console.error('Load comments error:', err);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setSubmittingComment(true);
    try {
      const response = await postsApi.addComment(post.id, newComment.trim());
      setComments((prev) => [...prev, response.data.comment]);
      setNewComment('');
      onUpdate({ ...post, commentsCount: post.commentsCount + 1 });
    } catch (err) {
      console.error('Add comment error:', err);
    } finally {
      setSubmittingComment(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('uk-UA', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getAvatarUrl = (avatarPath: string | null) => {
    if (!avatarPath) return null;
    return avatarPath;
  };

  return (
    <div className="post-card">
      <div className="post-header">
        <div className="post-author">
          <div className="post-avatar">
            {getAvatarUrl(post.author.avatarPath) ? (
              <img src={getAvatarUrl(post.author.avatarPath)!} alt={post.author.displayName} />
            ) : (
              <div className="avatar-placeholder">
                {post.author.displayName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="post-author-info">
            <strong>{post.author.displayName}</strong>
            <span className="post-login">@{post.author.login}</span>
            <span className="post-date">{formatDate(post.createdAt)}</span>
          </div>
        </div>
        {isOwner && (
          <button className="btn btn-delete" onClick={handleDelete} title="Видалити">
            &#128465;
          </button>
        )}
      </div>

      <div className="post-content">
        <p>{post.content}</p>
        {post.imagePath && (
          <div className="post-image">
            <img src={post.imagePath} alt="Зображення публікації" />
          </div>
        )}
      </div>

      <div className="post-actions">
        <button
          className={`btn btn-action ${post.isLiked ? 'liked' : ''}`}
          onClick={handleLike}
        >
          {post.isLiked ? '\u2764\uFE0F' : '\u2661'} {post.likesCount > 0 ? post.likesCount : ''} Вподобати
        </button>
        <button className="btn btn-action" onClick={loadComments}>
          &#128172; {post.commentsCount > 0 ? post.commentsCount : ''} Коментарі
        </button>
      </div>

      {loadingComments && (
        <div className="comments-loading">
          <div className="spinner spinner-small"></div>
        </div>
      )}

      {showComments && (
        <div className="comments-section">
          {comments.length === 0 ? (
            <p className="no-comments">Поки що немає коментарів. Будьте першим!</p>
          ) : (
            <div className="comments-list">
              {comments.map((comment) => (
                <div key={comment.id} className="comment">
                  <div className="comment-avatar">
                    {getAvatarUrl(comment.author.avatarPath) ? (
                      <img src={getAvatarUrl(comment.author.avatarPath)!} alt={comment.author.displayName} />
                    ) : (
                      <div className="avatar-placeholder avatar-small">
                        {comment.author.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="comment-body">
                    <div className="comment-header">
                      <strong>{comment.author.displayName}</strong>
                      <span className="comment-date">{formatDate(comment.createdAt)}</span>
                    </div>
                    <p>{comment.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddComment} className="comment-form">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Написати коментар..."
              className="comment-input"
            />
            <button
              type="submit"
              className="btn btn-primary btn-small"
              disabled={submittingComment || !newComment.trim()}
            >
              {submittingComment ? '...' : 'Надіслати'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default PostCard;
