const mongoose = require('mongoose');

const moodEntrySchema = new mongoose.Schema({
  anonymousId: {
    type: String,
    required: true,
    index: true
  },
  mood: {
    type: String,
    required: true,
    enum: ['excellent', 'good', 'okay', 'bad', 'awful']
  },
  date: {
    type: Date,
    required: true,
    index: true
  },
  notes: {
    type: String,
    maxlength: 500,
    trim: true
  }
}, {
  timestamps: true
});

// Ensure one mood entry per day per user
moodEntrySchema.index({ anonymousId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('MoodEntry', moodEntrySchema);