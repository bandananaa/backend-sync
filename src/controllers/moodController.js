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