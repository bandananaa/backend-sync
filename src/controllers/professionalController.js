const JournalEntry = require('../models/JournalEntry');
const User = require('../models/User');
const Rant = require('../models/Rant');

async function getFlaggedRants(req, res) {
  try {
    const rants = await Rant.find({ isFlagged: true })
      .sort({ riskLevel: -1, createdAt: -1 })
      .populate('reviewedBy', 'fullName')
      .lean();

    res.status(200).json({ success: true, rants });

  } catch (error) {
    console.error('Get flagged rants error:', error);
    res.status(500).json({
      error: 'Failed to fetch rants',
      message: error.message
    });
  }
}
async function getRantDetail(req, res) {
  try {
    const rant = await Rant.findById(req.params.id)
      .populate('reviewedBy', 'fullName email')
      .lean();

    if (!rant) {
      return res.status(404).json({
        error: 'Not found'
      });
    }

    if (rant.reviewStatus === 'pending') {
      await Rant.findByIdAndUpdate(rant._id, {
        reviewStatus: 'in_review'
      });
      rant.reviewStatus = 'in_review';
    }

    res.status(200).json({ success: true, rant });

  } catch (error) {
    console.error('Get rant detail error:', error);
    res.status(500).json({
      error: 'Failed to fetch rant',
      message: error.message
    });
  }
}
async function addRantNotes(req, res) {
  try {
    const rant = await Rant.findById(req.params.id);
    if (!rant) {
      return res.status(404).json({ error: 'Rant not found' });
    }

    const user = await User.findById(req.userId).select('fullName');

    const note = `[${new Date().toISOString()}] ${user.fullName}: ${req.body.notes}`;

    rant.professionalNotes = rant.professionalNotes
      ? rant.professionalNotes + '\n\n' + note
      : note;

    await rant.save();

    res.status(200).json({
      success: true,
      notes: rant.professionalNotes
    });

  } catch (error) {
    console.error('Add rant notes error:', error);
    res.status(500).json({
      error: 'Failed to add notes',
      message: error.message
    });
  }
}

async function reviewRant(req, res) {
  try {
    const rant = await Rant.findById(req.params.id);

    if (!rant) {
      return res.status(404).json({ error: 'Rant not found' });
    }

    const { decision, notes } = req.body;

    const user = await User.findById(req.userId).select('fullName');

    // Add review note
    const reviewNote = `[${new Date().toISOString()}] ${user.fullName} - REVIEWED: ${notes}`;

    rant.professionalNotes = rant.professionalNotes
      ? rant.professionalNotes + '\n\n' + reviewNote
      : reviewNote;

    rant.reviewStatus = decision || 'reviewed';
    rant.reviewedBy = req.userId;
    rant.reviewedAt = new Date();

    // 🔥 Key moderation logic
    if (decision === 'reviewed') {
      rant.isHidden = false; // safe → show
    }

    if (decision === 'action_taken') {
      rant.isHidden = true; // keep hidden
    }

    await rant.save();

    res.status(200).json({
      success: true,
      message: 'Rant reviewed successfully',
      rant: {
        id: rant._id,
        reviewStatus: rant.reviewStatus
      }
    });

  } catch (error) {
    console.error('Review rant error:', error);
    res.status(500).json({
      error: 'Failed to review rant',
      message: error.message
    });
  }
}
/**
 * Get flagged entries for professional review
 */
async function getFlaggedEntries(req, res) {
  try {
    res.set('Cache-Control', 'no-store');
    const { riskLevel, status, startDate, endDate, page = 1, limit = 20 } = req.query;

    // Build query
    const query = { isFlagged: true };

    if (riskLevel) {
      query.riskLevel = riskLevel;
    }

    if (status) {
      query.reviewStatus = status;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await JournalEntry.countDocuments(query);

    // Get entries sorted by risk level and date
    const entries = await JournalEntry.find(query)
      .select('title content mood riskLevel reviewStatus flaggedKeywords wordCount createdAt reviewedBy reviewedAt professionalNotes')
      .sort({ riskLevel: -1, createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip)
      .populate('reviewedBy', 'fullName email')
      .lean();

    // Format entries with preview
    const formattedEntries = entries.map(entry => ({
      id: entry._id,
      preview: entry.content.substring(0, 200) + (entry.content.length > 200 ? '...' : ''),
      riskLevel: entry.riskLevel,
      reviewStatus: entry.reviewStatus,
      keywordCount: entry.flaggedKeywords?.length || 0,
      keywords: entry.flaggedKeywords?.map(k => k.keyword).slice(0, 5) || [],
      wordCount: entry.wordCount,
      mood: entry.mood,
      createdAt: entry.createdAt,
      reviewedBy: entry.reviewedBy?.fullName || null,
      reviewedAt: entry.reviewedAt,
      hasNotes: !!entry.professionalNotes
    }));

    // Calculate summary statistics
    const summary = await calculateDashboardSummary();

    res.status(200).json({
      success: true,
      entries: formattedEntries,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / parseInt(limit))
      },
      summary: summary
    });

  } catch (error) {
    console.error('Get flagged entries error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Entries',
      message: error.message || 'An error occurred while retrieving flagged entries'
    });
  }
}

/**
 * Get single flagged entry details
 */
async function getFlaggedEntryDetail(req, res) {
  try {
    const { id } = req.params;

    const entry = await JournalEntry.findById(id)
      .populate('reviewedBy', 'fullName email credentials')
      .lean();

    if (!entry) {
      return res.status(404).json({
        error: 'Entry Not Found',
        message: 'Flagged entry not found'
      });
    }

    // Mark as in review if pending
    if (entry.reviewStatus === 'pending') {
      await JournalEntry.findByIdAndUpdate(id, {
        reviewStatus: 'in_review'
      });
      entry.reviewStatus = 'in_review';
    }

    res.status(200).json({
      success: true,
      entry: entry
    });

  } catch (error) {
    console.error('Get entry detail error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Entry',
      message: error.message || 'An error occurred while retrieving entry details'
    });
  }
}

/**
 * Add professional notes to entry
 */
async function addNotes(req, res) {
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const professionalId = req.userId;

    const entry = await JournalEntry.findById(id);

    if (!entry) {
      return res.status(404).json({
        error: 'Entry Not Found',
        message: 'Journal entry not found'
      });
    }

    // Append notes (keep history)
    const timestamp = new Date().toISOString();
    const professional = await User.findById(professionalId).select('fullName');
    const newNote = `[${timestamp}] ${professional.fullName}: ${notes}`;

    entry.professionalNotes = entry.professionalNotes 
      ? `${entry.professionalNotes}\n\n${newNote}`
      : newNote;

    await entry.save();

    res.status(200).json({
      success: true,
      message: 'Notes added successfully',
      notes: entry.professionalNotes
    });

  } catch (error) {
    console.error('Add notes error:', error);
    res.status(500).json({
      error: 'Failed to Add Notes',
      message: error.message || 'An error occurred while adding notes'
    });
  }
}

/**
 * Mark entry as reviewed
 */
async function markAsReviewed(req, res) {
  try {
    const { id } = req.params;
    const { decision, notes } = req.body;
    const professionalId = req.userId;

    const entry = await JournalEntry.findById(id);

    if (!entry) {
      return res.status(404).json({
        error: 'Entry Not Found',
        message: 'Journal entry not found'
      });
    }

    // Add final review notes
    const timestamp = new Date().toISOString();
    const professional = await User.findById(professionalId).select('fullName');
    const reviewNote = `[${timestamp}] ${professional.fullName} - REVIEWED: ${notes}`;

    entry.professionalNotes = entry.professionalNotes 
      ? `${entry.professionalNotes}\n\n${reviewNote}`
      : reviewNote;

    entry.reviewStatus = decision || 'reviewed';
    entry.reviewedBy = professionalId;
    entry.reviewedAt = new Date();

    await entry.save();

    res.status(200).json({
      success: true,
      message: 'Entry marked as reviewed',
      entry: {
        id: entry._id,
        reviewStatus: entry.reviewStatus,
        reviewedAt: entry.reviewedAt
      }
    });

  } catch (error) {
    console.error('Mark as reviewed error:', error);
    res.status(500).json({
      error: 'Failed to Update Status',
      message: error.message || 'An error occurred while updating review status'
    });
  }
}

/**
 * Get dashboard statistics
 */
async function getDashboardStats(req, res) {
  try {
    const { days = 30 } = req.query;

    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(days));

    // Calculate comprehensive statistics
    const stats = {
      flaggedEntries: await JournalEntry.countDocuments({
        isFlagged: true,
        createdAt: { $gte: daysAgo }
      }),
      byRiskLevel: {
        critical: await JournalEntry.countDocuments({
          isFlagged: true,
          riskLevel: 'critical',
          createdAt: { $gte: daysAgo }
        }),
        high: await JournalEntry.countDocuments({
          isFlagged: true,
          riskLevel: 'high',
          createdAt: { $gte: daysAgo }
        }),
        medium: await JournalEntry.countDocuments({
          isFlagged: true,
          riskLevel: 'medium',
          createdAt: { $gte: daysAgo }
        }),
        low: await JournalEntry.countDocuments({
          isFlagged: true,
          riskLevel: 'low',
          createdAt: { $gte: daysAgo }
        })
      },
      byStatus: {
        pending: await JournalEntry.countDocuments({
          isFlagged: true,
          reviewStatus: 'pending'
        }),
        in_review: await JournalEntry.countDocuments({
          isFlagged: true,
          reviewStatus: 'in_review'
        }),
        reviewed: await JournalEntry.countDocuments({
          isFlagged: true,
          reviewStatus: 'reviewed',
          createdAt: { $gte: daysAgo }
        }),
        action_taken: await JournalEntry.countDocuments({
          isFlagged: true,
          reviewStatus: 'action_taken',
          createdAt: { $gte: daysAgo }
        })
      }
    };

    // Calculate average review time for reviewed entries
    const reviewedEntries = await JournalEntry.find({
      isFlagged: true,
      reviewStatus: { $in: ['reviewed', 'action_taken'] },
      reviewedAt: { $exists: true },
      createdAt: { $gte: daysAgo }
    }).select('createdAt reviewedAt').lean();

    if (reviewedEntries.length > 0) {
      const totalTime = reviewedEntries.reduce((sum, entry) => {
        const timeDiff = entry.reviewedAt - entry.createdAt;
        return sum + timeDiff;
      }, 0);
      stats.averageReviewTime = Math.round(totalTime / reviewedEntries.length / (1000 * 60 * 60)); // hours
    } else {
      stats.averageReviewTime = 0;
    }

    // Professional's contribution
    const professionalStats = await JournalEntry.countDocuments({
      reviewedBy: req.userId,
      createdAt: { $gte: daysAgo }
    });
    stats.yourReviews = professionalStats;

    res.status(200).json({
      success: true,
      period: {
        days: parseInt(days),
        startDate: daysAgo,
        endDate: new Date()
      },
      statistics: stats
    });

  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({
      error: 'Failed to Calculate Statistics',
      message: error.message || 'An error occurred while calculating statistics'
    });
  }
}

/**
 * Helper: Calculate dashboard summary
 */
async function calculateDashboardSummary() {
  try {
    return {
      totalFlagged: await JournalEntry.countDocuments({ isFlagged: true }),
      critical: await JournalEntry.countDocuments({ 
        isFlagged: true, 
        riskLevel: 'critical' 
      }),
      pending: await JournalEntry.countDocuments({ 
        isFlagged: true, 
        reviewStatus: 'pending' 
      }),
      inReview: await JournalEntry.countDocuments({ 
        isFlagged: true, 
        reviewStatus: 'in_review' 
      })
    };
  } catch (error) {
    console.error('Calculate summary error:', error);
    return null;
  }
}

module.exports = {
  getFlaggedEntries,
  getFlaggedEntryDetail,
  addNotes,
  markAsReviewed,
  getDashboardStats,
  getFlaggedRants,
  getRantDetail,
  addRantNotes,
  reviewRant
};