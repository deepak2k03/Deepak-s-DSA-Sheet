const mongoose = require('mongoose');

const problemSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true }, // The ID (1, 2, 3...)
  title: { type: String, required: true },
  link: { type: String, required: true },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  topic: { type: String, default: 'arrays' }, // 'arrays', 'strings', etc.
  tutorialLink: String,
  solutionLink: String,
  githubLink: String,
  videoSolutionUrl: String,
  visualizerSlug: { type: String, trim: true, default: '' },
  hasVisualizer: { type: Boolean, default: false },
  approaches: [{
    id: String,
    title: String,
    algorithm: String,
    timeComplexity: String,
    spaceComplexity: String,
    codeSnippets: [{
      language: String,
      code: String
    }]
  }],
  externalReferences: [{
    platform: { type: String, enum: ['LEETCODE', 'GFG', 'CODEFORCES'], required: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    externalProblemId: { type: String, trim: true, default: '' },
    sourceUrl: { type: String, trim: true, default: '' },
    verifiedMapping: { type: Boolean, default: true },
  }],
  order: { type: Number, default: 0 },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });


problemSchema.index({ isDeleted: 1, order: 1, id: 1 });
problemSchema.index({ topic: 1, isDeleted: 1, order: 1 });
problemSchema.index({ 'externalReferences.platform': 1, 'externalReferences.slug': 1 });

module.exports = mongoose.model('Problem', problemSchema);