import { useState, useEffect } from 'react';

export default function Profile() {
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null'); }
    catch { return null; }
  });
  const [form, setForm] = useState({ name: saved?.name || '', avatar: saved?.avatar || '' });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetch('http://localhost:5000/api/users/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => {
        if (data.email) {
          setSaved(data);
          localStorage.setItem('user', JSON.stringify(data));
          setForm({ name: data.name || '', avatar: data.avatar || '' });
        }
      })
      .catch(() => {});
  }, []);

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const res = await fetch('http://localhost:5000/api/users/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (data.email) {
      localStorage.setItem('user', JSON.stringify(data));
      setSaved(data);
      alert('Profile updated!');
    }
  };

  if (!saved) return <div><h1>Profile</h1><p>Please login to view your profile.</p></div>;

  return (
    <div>
      <h1>Profile</h1>
      {saved.avatar && <img src={saved.avatar} alt="avatar" width="100" />}
      <h2>{saved.name}</h2>
      <p>{saved.email}</p>
      <p>Total Posts: 0</p>
      <form onSubmit={handleSubmit}>
        <label>Name</label>
        <input type="text" name="name" value={form.name} onChange={handleChange} required />
        <label>Avatar URL</label>
        <input type="text" name="avatar" value={form.avatar} onChange={handleChange} />
        <button type="submit">Update Profile</button>
      </form>
    </div>
  );
}
