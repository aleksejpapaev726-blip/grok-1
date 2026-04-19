import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface User {
  id: number;
  login: string;
  email: string;
  displayName: string;
  avatarPath: string | null;
  createdAt?: string;
}

export interface Author {
  id: number;
  login: string;
  displayName: string;
  avatarPath: string | null;
}

export interface Post {
  id: number;
  content: string;
  imagePath: string | null;
  createdAt: string;
  author: Author;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
}

export interface Comment {
  id: number;
  content: string;
  createdAt: string;
  author: Author;
}

export const authApi = {
  register: (formData: FormData) =>
    api.post('/auth/register', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  login: (login: string, password: string) =>
    api.post('/auth/login', { login, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const postsApi = {
  getFeed: (page = 1, limit = 20) =>
    api.get(`/posts?page=${page}&limit=${limit}`),
  create: (formData: FormData) =>
    api.post('/posts', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  delete: (id: number) => api.delete(`/posts/${id}`),
  toggleLike: (id: number) => api.post(`/posts/${id}/like`),
  getComments: (id: number) => api.get(`/posts/${id}/comments`),
  addComment: (id: number, content: string) =>
    api.post(`/posts/${id}/comments`, { content }),
};

export default api;
