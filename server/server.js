import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import 'dotenv/config';

const app = express();
app.use(cors());
app.use(express.json());
const SECRET = process.env.JWT_SECRET || 'blog-secret-key';

await mongoose.connect(process.env.MONGO_URI);
console.log('MongoDB connected');

const User = mongoose.model('User', new mongoose.Schema({
  name: String, email: { type: String, unique: true },
  password: String, avatar: { type: String, default: '' },
  role: { type: String, default: 'user' }
}));
const Post = mongoose.model('Post', new mongoose.Schema({
  title: String, content: String, tags: [String],
  image: { type: String, default: '' },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  comments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Comment' }]
}, { timestamps: true }));
const Comment = mongoose.model('Comment', new mongoose.Schema({
  text: String,
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true }));

const toUser = u => ({ id: u._id, _id: u._id, name: u.name, email: u.email, avatar: u.avatar, role: u.role });
const token = u => jwt.sign({ id: u._id }, SECRET);

function auth(req, res, next) {
  const h = req.headers.authorization;
  if (!h) return res.status(401).json({ message: 'No token' });
  try { req.userId = jwt.verify(h.split(' ')[1], SECRET).id; next(); }
  catch { return res.status(401).json({ message: 'Invalid token' }); }
}

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, avatar } = req.body;
  if (await User.findOne({ email })) return res.status(400).json({ message: 'User exists' });
  const u = await User.create({ name, email, avatar: avatar || '', password: await bcrypt.hash(password || '12345678', 10) });
  res.status(201).json({ user: toUser(u), token: token(u) });
});
app.post('/api/auth/google-login', async (req, res) => {
  const { name, email, avatar, role } = req.body;
  let u = await User.findOne({ email });
  if (!u) u = await User.create({ name, email, avatar: avatar || '', role: role || 'user', password: '' });
  else { u.name = name; u.avatar = avatar; await u.save(); }
  res.json({ user: toUser(u), token: token(u) });
});
app.post('/api/auth/login', async (req, res) => {
  const u = await User.findOne({ email: req.body.email });
  if (!u) return res.status(400).json({ message: 'Invalid credentials' });
  if (u.password && !(await bcrypt.compare(req.body.password, u.password)))
    return res.status(400).json({ message: 'Invalid credentials' });
  res.json({ user: toUser(u), token: token(u) });
});

app.post('/api/posts', auth, async (req, res) => {
  const p = await Post.create({ ...req.body, author: req.userId });
  res.status(201).json(p);
});
app.get('/api/posts', async (req, res) =>
  res.json(await Post.find().populate('author', 'name email avatar').sort({ createdAt: -1 })));
app.get('/api/posts/:id', async (req, res) => {
  const p = await Post.findById(req.params.id).populate('author', 'name email avatar');
  if (!p) return res.status(404).json({ message: 'Not found' });
  res.json(p);
});
app.put('/api/posts/:id', auth, async (req, res) =>
  res.json(await Post.findByIdAndUpdate(req.params.id, req.body, { new: true })));
app.delete('/api/posts/:id', auth, async (req, res) => {
  await Post.findByIdAndDelete(req.params.id);
  await Comment.deleteMany({ post: req.params.id });
  res.json({ message: 'Post deleted successfully' });
});
app.post('/api/posts/:id/like', auth, async (req, res) => {
  const p = await Post.findById(req.params.id);
  if (!p.likes.includes(req.userId)) { p.likes.push(req.userId); await p.save(); }
  res.json({ message: 'Post liked', totalLikes: p.likes.length });
});
app.post('/api/posts/:id/comments', auth, async (req, res) => {
  const c = await Comment.create({ text: req.body.text, post: req.params.id, author: req.userId });
  await Post.findByIdAndUpdate(req.params.id, { $push: { comments: c._id } });
  res.status(201).json(c);
});
app.get('/api/posts/:id/comments', async (req, res) =>
  res.json(await Comment.find({ post: req.params.id })));
app.delete('/api/comments/:id', auth, async (req, res) => {
  await Comment.findByIdAndDelete(req.params.id);
  res.json({ message: 'Comment deleted successfully' });
});

app.get('/api/users/me', auth, async (req, res) => {
  const u = await User.findById(req.userId);
  res.json({ ...toUser(u), postCount: await Post.countDocuments({ author: u._id }) });
});
app.put('/api/users/me', auth, async (req, res) =>
  res.json(toUser(await User.findByIdAndUpdate(req.userId, req.body, { new: true }))));
app.get('/api/users/me/posts', auth, async (req, res) =>
  res.json(await Post.find({ author: req.userId }).populate('author', 'name email avatar')));
app.get('/api/users/:id', async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: 'Not found' });
  res.json({ ...toUser(u), postCount: await Post.countDocuments({ author: u._id }) });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log('Server on ' + PORT));