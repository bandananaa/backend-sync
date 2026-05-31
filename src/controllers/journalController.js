


// ============================================================================
// FILE: src/controllers/journalController.js
// ============================================================================
const JournalEntry = require('../models/JournalEntry');
const { detectCrisisKeywords } = require('../utils/crisisDetection');

/**
 * Create new journal entry
 */
async function createEntry(req, res) {
  try {
    const { title, content, mood, entryType } = req.body;
    const anonymousId = req.anonymousId;

    // Detect crisis keywords
    const detection = await detectCrisisKeywords(content);

    // Create entry
    const entry = new JournalEntry({
      anonymousId: anonymousId,
      title: title || '',
      content: content,
      mood: mood || null,
      entryType: entryType || 'private',
      isFlagged: detection.shouldFlag,
      flaggedKeywords: detection.keywords,
      riskLevel: detection.riskLevel,
      reviewStatus: detection.shouldFlag ? 'pending' : 'reviewed'
    });

    await entry.save();

    res.status(201).json({
      success: true,
      message: 'Journal entry created successfully',
      entry: {
        id: entry._id,
        title: entry.title,
        wordCount: entry.wordCount,
        mood: entry.mood,
        createdAt: entry.createdAt,
        detection: {
          isFlagged: detection.shouldFlag,
          riskLevel: detection.riskLevel,
          keywordCount: detection.count
        }
      }
    });

  } catch (error) {
    console.error('Create entry error:', error);
    res.status(500).json({
      error: 'Failed to Create Entry',
      message: error.message || 'An error occurred while creating journal entry'
    });
  }
}

/**
 * Get all journal entries for user
 */
async function getEntries(req, res) {
  try {
    const anonymousId = req.anonymousId;
    const { mood, startDate, endDate, page = 1, limit = 20 } = req.query;

    // Build query
    const query = {
      anonymousId: anonymousId,
      isDeleted: false,
      entryType: 'private'
    };

    // Filter by mood
    if (mood) {
      query.mood = mood;
    }

    // Filter by date range
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await JournalEntry.countDocuments(query);

    // Get entries
    const entries = await JournalEntry.find(query)
      .select('title content mood wordCount createdAt')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip)
      .lean();

    // Format entries with preview
    const formattedEntries = entries.map(entry => ({
      id: entry._id,
      title: entry.title,
      preview: entry.content.substring(0, 100) + (entry.content.length > 100 ? '...' : ''),
      mood: entry.mood,
      wordCount: entry.wordCount,
      date: entry.createdAt
    }));

    res.status(200).json({
      success: true,
      entries: formattedEntries,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Get entries error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Entries',
      message: error.message || 'An error occurred while retrieving journal entries'
    });
  }
}

/**
 * Get single journal entry
 */
// async function getEntry(req, res) {
//   try {
//     const  id  = req.params.id;
//     const anonymousId = req.anonymousId;

//     const entry = await JournalEntry.findOne({
//       _id: id,
//       anonymousId: anonymousId,
//       isDeleted: false
//     }).lean();
// console.log("REQUESTED ID =", req.params.id);

//     if (!entry) {
//       return res.status(404).json({
//         error: 'Entry Not Found',
//         message: 'Journal entry not found or you do not have permission to access it'
//       });
//     }

//     res.status(200).json({
//       success: true,
//       entry: entry
//     });

//   } catch (error) {
//     console.error('Get entry error:', error);
//     res.status(500).json({
//       error: 'Failed to Retrieve Entry',
//       message: error.message || 'An error occurred while retrieving journal entry'
//     });
//   }
// }
const mongoose = require('mongoose');

async function getEntry(req, res) {
  try {
    const id = req.params.id;
    const anonymousId = req.anonymousId;

    console.log("REQUESTED ID =", id);

    // Validate ObjectId BEFORE querying
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: 'Invalid ID',
        message: 'The provided journal entry ID is not valid'
      });
    }

    const entry = await JournalEntry.findOne({
      _id: id,
      anonymousId,
      isDeleted: false
    }).lean();

    if (!entry) {
      return res.status(404).json({
        error: 'Entry Not Found',
        message: 'Journal entry not found or you do not have permission to access it'
      });
    }

    return res.status(200).json({
      success: true,
      entry
    });

  } catch (error) {
    console.error('Get entry error:', error);

    return res.status(500).json({
      error: 'Failed to Retrieve Entry',
      message: error.message || 'An error occurred while retrieving journal entry'
    });
  }
}

/**
 * Update journal entry
 */
async function updateEntry(req, res) {
  try {
    const { id } = req.params;
    const { title, content, mood } = req.body;
    const anonymousId = req.anonymousId;

    // Find entry
    const entry = await JournalEntry.findOne({
      _id: id,
      anonymousId: anonymousId,
      isDeleted: false
    });

    if (!entry) {
      return res.status(404).json({
        error: 'Entry Not Found',
        message: 'Journal entry not found or you do not have permission to modify it'
      });
    }

    // Update fields
    if (title !== undefined) entry.title = title;
    if (mood !== undefined) entry.mood = mood;

    // If content changed, re-run detection
    if (content !== undefined && content !== entry.content) {
      entry.content = content;
      
      const detection = await detectCrisisKeywords(content);
      entry.isFlagged = detection.shouldFlag;
      entry.flaggedKeywords = detection.keywords;
      entry.riskLevel = detection.riskLevel;
      entry.reviewStatus = detection.shouldFlag ? 'pending' : 'reviewed';
    }

    await entry.save();

    res.status(200).json({
      success: true,
      message: 'Journal entry updated successfully',
      entry: {
        id: entry._id,
        title: entry.title,
        wordCount: entry.wordCount,
        mood: entry.mood,
        updatedAt: entry.updatedAt
      }
    });

  } catch (error) {
    console.error('Update entry error:', error);
    res.status(500).json({
      error: 'Failed to Update Entry',
      message: error.message || 'An error occurred while updating journal entry'
    });
  }
}

/**
 * Delete journal entry (soft delete)
 */
async function deleteEntry(req, res) {
  try {
    const { id } = req.params;
    const anonymousId = req.anonymousId;

    const entry = await JournalEntry.findOne({
      _id: id,
      anonymousId: anonymousId,
      isDeleted: false
    });

    if (!entry) {
      return res.status(404).json({
        error: 'Entry Not Found',
        message: 'Journal entry not found or already deleted'
      });
    }

    // Soft delete
    entry.isDeleted = true;
    entry.deletedAt = new Date();
    await entry.save();

    res.status(200).json({
      success: true,
      message: 'Journal entry deleted successfully'
    });

  } catch (error) {
    console.error('Delete entry error:', error);
    res.status(500).json({
      error: 'Failed to Delete Entry',
      message: error.message || 'An error occurred while deleting journal entry'
    });
  }
}

/**
 * Search journal entries
 */
async function searchEntries(req, res) {
  try {
    const { query } = req.query;
    const anonymousId = req.anonymousId;

    if (!query || query.trim().length === 0) {
      return res.status(400).json({
        error: 'Search Query Required',
        message: 'Please provide a search query'
      });
    }

    // Search in title and content
    const entries = await JournalEntry.find({
      anonymousId: anonymousId,
      isDeleted: false,
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { content: { $regex: query, $options: 'i' } }
      ]
    })
    .select('title content mood wordCount createdAt')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

    res.status(200).json({
      success: true,
      query: query,
      count: entries.length,
      entries: entries
    });

  } catch (error) {
    console.error('Search entries error:', error);
    res.status(500).json({
      error: 'Search Failed',
      message: error.message || 'An error occurred while searching entries'
    });
  }
}

module.exports = {
  createEntry,
  getEntries,
  getEntry,
  updateEntry,
  deleteEntry,
  searchEntries
};
