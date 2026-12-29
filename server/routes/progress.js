const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getUserResumeSummary } = require('../services/resumeLearningService');

// GET /api/progress/resume - Authenticated Resume Learning summary & topic progress
router.get('/resume', auth, async (req, res) => {
  try {
    const summary = await getUserResumeSummary(req.userId);
    return res.json(summary);
  } catch (error) {
    if (error && error.statusCode) {
      return res.status(error.statusCode).json({ msg: error.message });
    }
    console.error('Resume progress error:', error.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

module.exports = router;
