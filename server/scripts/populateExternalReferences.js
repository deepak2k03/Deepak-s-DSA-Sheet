const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Problem = require('../models/Problem');
const {
  extractExternalReferencesFromUrl,
  mergeExternalReferences,
} = require('../utils/externalProblemMapper');

const planExternalReferencePopulation = (problems) => {
  const updates = [];
  const unmapped = [];

  for (const problem of problems) {
    if (!problem || problem.isDeleted) continue;

    const candidateUrls = [problem.link, problem.solutionLink, problem.tutorialLink].filter(Boolean);
    const derived = [];
    for (const url of candidateUrls) {
      derived.push(...extractExternalReferencesFromUrl(url));
    }

    const existing = Array.isArray(problem.externalReferences) ? problem.externalReferences : [];
    const nextRefs = mergeExternalReferences(existing, derived);

    if (nextRefs.length === 0) {
      unmapped.push({
        id: problem.id,
        title: problem.title,
        link: problem.link,
      });
      continue;
    }

    const changed = JSON.stringify(existing.map((r) => ({
      platform: r.platform,
      slug: r.slug,
      externalProblemId: r.externalProblemId || '',
    }))) !== JSON.stringify(nextRefs.map((r) => ({
      platform: r.platform,
      slug: r.slug,
      externalProblemId: r.externalProblemId || '',
    })));

    if (changed) {
      updates.push({
        problemObjectId: problem._id,
        problemId: problem.id,
        title: problem.title,
        externalReferences: nextRefs,
      });
    }
  }

  return { updates, unmapped };
};

const run = async () => {
  const apply = process.argv.includes('--apply');
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required to run populateExternalReferences migration');
  }

  await mongoose.connect(process.env.MONGO_URI);
  try {
    const problems = await Problem.find({}).lean();
    const { updates, unmapped } = planExternalReferencePopulation(problems);

    console.log(
      `[populateExternalReferences] totalProblems=${problems.length}, plannedUpdates=${updates.length}, unmapped=${unmapped.length}, mode=${apply ? 'APPLY' : 'DRY_RUN'}`
    );

    if (apply && updates.length > 0) {
      const ops = updates.map((u) => ({
        updateOne: {
          filter: { _id: u.problemObjectId },
          update: { $set: { externalReferences: u.externalReferences } },
        },
      }));
      await Problem.bulkWrite(ops);
      console.log(`[populateExternalReferences] Applied ${updates.length} updates.`);
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  run().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  planExternalReferencePopulation,
  run,
};
