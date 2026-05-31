

// ============================================================================
// FILE: src/controllers/moodController.js
// ============================================================================
const MoodEntry = require('../models/MoodEntry');

/**
 * Log daily mood
 */
async function logMood(req, res) {
  try {
    const { mood, notes } = req.body;
    const anonymousId = req.anonymousId;

    // Get today's date (start of day)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Check if mood already exists for today
    let moodEntry = await MoodEntry.findOne({
      anonymousId: anonymousId,
      date: today
    });

    if (moodEntry) {
      // Update existing mood
      moodEntry.mood = mood;
      if (notes !== undefined) moodEntry.notes = notes;
      await moodEntry.save();

      return res.status(200).json({
        success: true,
        message: 'Mood updated successfully',
        mood: moodEntry
      });
    }

    // Create new mood entry
    moodEntry = new MoodEntry({
      anonymousId: anonymousId,
      mood: mood,
      date: today,
      notes: notes || ''
    });

    await moodEntry.save();

    res.status(201).json({
      success: true,
      message: 'Mood logged successfully',
      mood: moodEntry
    });

  } catch (error) {
    console.error('Log mood error:', error);
    res.status(500).json({
      error: 'Failed to Log Mood',
      message: error.message || 'An error occurred while logging mood'
    });
  }
}

/**
 * Get mood history
 */
async function getMoodHistory(req, res) {
  try {
    const anonymousId = req.anonymousId;
    const { startDate, endDate, days = 30 } = req.query;

    // Build date range query
    const query = { anonymousId: anonymousId };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    } else {
      // Default: last N days
      const daysAgo = new Date();
      daysAgo.setDate(daysAgo.getDate() - parseInt(days));
      query.date = { $gte: daysAgo };
    }

    // Get mood entries
    const moods = await MoodEntry.find(query)
      .sort({ date: -1 })
      .lean();

    // Calculate statistics
    const stats = calculateMoodStats(moods);

    res.status(200).json({
      success: true,
      count: moods.length,
      moods: moods,
      statistics: stats
    });

  } catch (error) {
    console.error('Get mood history error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Mood History',
      message: error.message || 'An error occurred while retrieving mood history'
    });
  }
}

/**
 * Get mood statistics
 */
async function getMoodStatistics(req, res) {
  try {
    const anonymousId = req.anonymousId;
    const { days = 30 } = req.query;

    // Get moods for specified period
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(days));

    const moods = await MoodEntry.find({
      anonymousId: anonymousId,
      date: { $gte: daysAgo }
    })
    .sort({ date: 1 })
    .lean();

    if (moods.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No mood data available for this period',
        statistics: null
      });
    }

    // Calculate comprehensive statistics
    const stats = calculateDetailedStats(moods);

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
    console.error('Get mood statistics error:', error);
    res.status(500).json({
      error: 'Failed to Calculate Statistics',
      message: error.message || 'An error occurred while calculating statistics'
    });
  }
}

/**
 * Get mood calendar view (for month display)
 */
async function getMoodCalendar(req, res) {
  try {
    const anonymousId = req.anonymousId;
    const { year, month } = req.query;

    // Default to current month
    const targetYear = year ? parseInt(year) : new Date().getFullYear();
    const targetMonth = month ? parseInt(month) - 1 : new Date().getMonth();

    // Get first and last day of month
    const startDate = new Date(targetYear, targetMonth, 1);
    const endDate = new Date(targetYear, targetMonth + 1, 0);

    const moods = await MoodEntry.find({
      anonymousId: anonymousId,
      date: { $gte: startDate, $lte: endDate }
    })
    .sort({ date: 1 })
    .lean();

    // Create calendar object
    const calendar = {};
    moods.forEach(mood => {
      const day = mood.date.getDate();
      calendar[day] = {
        mood: mood.mood,
        notes: mood.notes
      };
    });

    res.status(200).json({
      success: true,
      year: targetYear,
      month: targetMonth + 1,
      calendar: calendar,
      totalEntries: moods.length
    });

  } catch (error) {
    console.error('Get mood calendar error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Calendar',
      message: error.message || 'An error occurred while retrieving calendar'
    });
  }
}

/**
 * Helper: Calculate basic mood statistics
 */
function calculateMoodStats(moods) {
  if (moods.length === 0) return null;

  const moodValues = {
    'excellent': 5,
    'good': 4,
    'okay': 3,
    'bad': 2,
    'awful': 1
  };

  // Count each mood
  const distribution = {
    excellent: 0,
    good: 0,
    okay: 0,
    bad: 0,
    awful: 0
  };

  let sum = 0;
  moods.forEach(mood => {
    distribution[mood.mood]++;
    sum += moodValues[mood.mood];
  });

  // Find most common mood (mode)
  const mostCommon = Object.keys(distribution).reduce((a, b) => 
    distribution[a] > distribution[b] ? a : b
  );

  // Calculate average
  const average = (sum / moods.length).toFixed(2);

  return {
    totalDays: moods.length,
    distribution: distribution,
    mostCommon: mostCommon,
    averageScore: average
  };
}

/**
 * Helper: Calculate detailed statistics
 */
function calculateDetailedStats(moods) {
  const moodValues = {
    'excellent': 5,
    'good': 4,
    'okay': 3,
    'bad': 2,
    'awful': 1
  };

  // Basic distribution
  const distribution = {
    excellent: 0,
    good: 0,
    okay: 0,
    bad: 0,
    awful: 0
  };

  let sum = 0;
  const scores = [];

  moods.forEach(mood => {
    distribution[mood.mood]++;
    const score = moodValues[mood.mood];
    sum += score;
    scores.push(score);
  });

  // Calculate average
  const average = (sum / moods.length).toFixed(2);

  // Find most common mood
  const mostCommon = Object.keys(distribution).reduce((a, b) => 
    distribution[a] > distribution[b] ? a : b
  );

  // Calculate current streak
  let currentStreak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < moods.length; i++) {
    const moodDate = new Date(moods[i].date);
    moodDate.setHours(0, 0, 0, 0);
    
    const daysDiff = Math.floor((today - moodDate) / (1000 * 60 * 60 * 24));
    
    if (daysDiff === i) {
      currentStreak++;
    } else {
      break;
    }
  }

  // Weekly pattern analysis
  const weekdayMoods = Array(7).fill(0).map(() => []);
  moods.forEach(mood => {
    const day = new Date(mood.date).getDay();
    weekdayMoods[day].push(moodValues[mood.mood]);
  });

  const weekdayAverages = weekdayMoods.map(dayMoods => {
    if (dayMoods.length === 0) return null;
    return (dayMoods.reduce((a, b) => a + b, 0) / dayMoods.length).toFixed(2);
  });

  return {
    totalDays: moods.length,
    distribution: distribution,
    distributionPercentage: Object.keys(distribution).reduce((acc, key) => {
      acc[key] = ((distribution[key] / moods.length) * 100).toFixed(1);
      return acc;
    }, {}),
    mostCommon: mostCommon,
    averageScore: average,
    currentStreak: currentStreak,
    weekdayPattern: {
      sunday: weekdayAverages[0],
      monday: weekdayAverages[1],
      tuesday: weekdayAverages[2],
      wednesday: weekdayAverages[3],
      thursday: weekdayAverages[4],
      friday: weekdayAverages[5],
      saturday: weekdayAverages[6]
    }
  };
}

module.exports = {
  logMood,
  getMoodHistory,
  getMoodStatistics,
  getMoodCalendar
};


// ============================================================================
// FILE: src/controllers/professionalController.js
// ============================================================================
const JournalEntry = require('../models/JournalEntry');
const User = require('../models/User');

/**
 * Get flagged entries for professional review
 */
async function getFlaggedEntries(req, res) {
  try {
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
    daysAgo.setDate













// ============================================================================
// COMPLETE src/server.js for reference
// ============================================================================
/*
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/database');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { seedCrisisKeywords } = require('./utils/crisisDetection');

// Import routes
const authRoutes = require('./routes/authRoutes');
const journalRoutes = require('./routes/journalRoutes');
const moodRoutes = require('./routes/moodRoutes');
const professionalRoutes = require('./routes/professionalRoutes');
const rantRoutes = require('./routes/rantRoutes');
const resourceRoutes = require('./routes/resourceRoutes');

// Initialize Express app
const app = express();

// Connect to Database
connectDB();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://syncora.com', 'https://app.syncora.com']
    : '*',
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || 15) * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX || 100),
  message: {
    error: 'Too Many Requests',
    message: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'OK',
    message: 'Syncora API is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/moods', moodRoutes);
app.use('/api/professional', professionalRoutes);
app.use('/api/rants', rantRoutes);
app.use('/api/resources', resourceRoutes);

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, async () => {
  console.log('═══════════════════════════════════════');
  console.log('🚀 Syncora API Server Started');
  console.log('═══════════════════════════════════════');
  console.log(`📍 Server: http://localhost:${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV}`);
  console.log(`⏰ Started: ${new Date().toLocaleString()}`);
  console.log('═══════════════════════════════════════');
  
  // Seed crisis keywords on startup
  try {
    await seedCrisisKeywords();
  } catch (error) {
    console.error('Failed to seed keywords:', error);
  }
});

// Handle server errors
server.on('error', (error) => {
  if (error.syscall !== 'listen') {
    throw error;
  }

  switch (error.code) {
    case 'EACCES':
      console.error(`Port ${PORT} requires elevated privileges`);
      process.exit(1);
      break;
    case 'EADDRINUSE':
      console.error(`Port ${PORT} is already in use`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\nSIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = app;
*/