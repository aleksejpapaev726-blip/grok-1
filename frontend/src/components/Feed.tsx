import React, { useState, useEffect, useCallback } from 'react';
import { postsApi, Post } from '../api';
import CreatePost from './CreatePost';
import PostCard from './PostCard';

const Feed: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState('');

  const loadPosts = useCallback(async (pageNum: number) => {
    try {
      setLoading(true);
      const response = await postsApi.getFeed(pageNum);
      setPosts(response.data.posts);
      setTotalPages(response.data.pagination.totalPages);
      setError('');
    } catch {
      setError('Помилка при завантаженні стрічки.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(page);
  }, [page, loadPosts]);

  const handlePostCreated = (newPost: Post) => {
    setPosts((prev) => [newPost, ...prev]);
  };

  const handlePostDeleted = (postId: number) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handlePostUpdated = (updatedPost: Post) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === updatedPost.id ? updatedPost : p))
    );
  };

  return (
    <div className="feed-container">
      <CreatePost onPostCreated={handlePostCreated} />

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="feed-loading">
          <div className="spinner"></div>
          <p>Завантаження стрічки...</p>
        </div>
      ) : posts.length === 0 ? (
        <div className="feed-empty">
          <p>&#128240;</p>
          <h3>Стрічка порожня</h3>
          <p>Будьте першим, хто напише публікацію!</p>
        </div>
      ) : (
        <>
          <div className="posts-list">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDelete={handlePostDeleted}
                onUpdate={handlePostUpdated}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                className="btn btn-secondary"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                &#8592; Попередня
              </button>
              <span className="page-info">
                Сторінка {page} з {totalPages}
              </span>
              <button
                className="btn btn-secondary"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Наступна &#8594;
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Feed;
