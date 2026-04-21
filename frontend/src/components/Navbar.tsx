import React from 'react';
import { useAuth } from '../context/AuthContext';

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const getAvatarUrl = (avatarPath: string | null) => {
    if (!avatarPath) return null;
    return avatarPath;
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-brand">
          <span className="navbar-logo">&#128172;</span>
          <h1>СоцМережа</h1>
        </div>
        {user && (
          <div className="navbar-user">
            <div className="navbar-avatar">
              {getAvatarUrl(user.avatarPath) ? (
                <img src={getAvatarUrl(user.avatarPath)!} alt={user.displayName} />
              ) : (
                <div className="avatar-placeholder">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <span className="navbar-username">{user.displayName}</span>
            <button onClick={handleLogout} className="btn btn-logout">
              Вийти
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
