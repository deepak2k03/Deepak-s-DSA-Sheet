const express = require('express');
const Topic = require('../models/Topic');
const Problem = require('../models/Problem');
const { getCanonicalTopicSlug } = require('../utils/topics');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [topics, problems] = await Promise.all([
      Topic.find({ isActive: true, isDeleted: { $ne: true } }).sort({ order: 1, name: 1 }).lean(),
      Problem.find({ isDeleted: { $ne: true } }).select('id topic order').sort({ order: 1, id: 1 }).lean(),
    ]);

    const counts = {};
    const firstProblemBySlug = {};
    for (const problem of problems) {
      const slug = getCanonicalTopicSlug(problem.topic);
      if (slug) {
        counts[slug] = (counts[slug] || 0) + 1;
        if (firstProblemBySlug[slug] === undefined && problem.id !== undefined) {
          firstProblemBySlug[slug] = problem.id;
        }
      }
    }

    return res.json(
      topics.map((topic) => {
        const canonical = getCanonicalTopicSlug(topic.slug);
        return {
          ...topic,
          problemCount: counts[canonical] || counts[topic.slug] || 0,
          firstProblemId: firstProblemBySlug[canonical] ?? firstProblemBySlug[topic.slug] ?? null,
        };
      }),
    );
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

module.exports = router;
