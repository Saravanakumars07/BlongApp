import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || 'null'); }
  catch { return null; }
}

export default function Navbar() {
  const [user, setUser] = useState(() => getUser());
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { setUser(getUser()); }, [location.pathname]);

  // Also re-check when localStorage changes (cy.session restore)
  useEffect(() => {
    const onStorage = () => setUser(getUser());
    window.addEventListener('storage', onStorage);
    const id = setInterval(() => {
      const u = getUser();
      if (JSON.stringify(u) !== JSON.stringify(user)) setUser(u);
    }, 300);
    return () => { window.removeEventListener('storage', onStorage); clearInterval(id); };
  }, [user]);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    navigate('/login');
  };

  return (
    <nav>
      <NavLink to="/">Blog App</NavLink>
      <div className="nav-links">
        <NavLink to="/">Home</NavLink>
        {!user && <NavLink to="/login">Login</NavLink>}
        {!user && <NavLink to="/signup">Signup</NavLink>}
        {user && <NavLink to="/dashboard">Dashboard</NavLink>}
        {user && <NavLink to="/create">Create Post</NavLink>}
        <NavLink to="/profile">Profile</NavLink>
        {user && <span>{user.name}</span>}
        {user && <button onClick={logout}>Logout</button>}
      </div>
    </nav>
  );
}
