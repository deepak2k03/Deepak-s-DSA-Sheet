require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { createGlobalCorsOptions } = require('./utils/corsConfig');
const seedDefaultTopics = require('./utils/seedDefaultTopics');
const seedDefaultVisualizers = require('./utils/seedDefaultVisualizers');
const seedThreePillarVisualizers = require('./utils/seedThreePillarVisualizers');
const { globalRateLimiter } = require('./utils/rateLimiter');
const { startR2DeletionRetryWorker } = require('./services/profilePictureStorage');

const app = express();

// Trust first reverse-proxy hop (Render / Cloudflare) so req.ip & rate limiters reflect real client IPs
app.set('trust proxy', 1);

app.use(express.json());
app.use(cors(createGlobalCorsOptions()));
app.use(globalRateLimiter);

// Lightweight health-check endpoint for UptimeRobot and deployment verification
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', version: '2.1-order-fix' });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/coding-profiles', require('./routes/codingProfiles'));
app.use('/api/problems', require('./routes/problems'));
app.use('/api/progress', require('./routes/progress'));
app.use('/api/topics', require('./routes/topics'));
app.use('/api/visualizers', require('./routes/visualizers'));
app.use('/api/admin', require('./routes/admin'));

const PORT = process.env.PORT || 5000;

const startServer = async () => {
	await connectDB();
	await seedDefaultTopics();
	await seedDefaultVisualizers();
	await seedThreePillarVisualizers();
	startR2DeletionRetryWorker();

	app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};

startServer().catch((error) => {
	console.error(`Failed to start server: ${error.message}`);
	process.exit(1);
});