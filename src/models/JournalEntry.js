const mongoose = require('mongoose');

const journalEntrySchema = new mongoose.Schema({
  anonymousId: {
    type: String,
    required: true,
    index: true
  },
  title: {
    type: String,
    maxlength: 200,
    trim: true
  },
  content: {
    type: String,
    required: [true, 'Content is required'],
    minlength: [10, 'Content must be at least 10 characters'],
    maxlength: [10000, 'Content cannot exceed 10,000 characters']
  },
  mood: {
    type: String,
    enum: ['excellent', 'good', 'okay', 'bad', 'awful', null],
    default: null
  },
  entryType: {
    type: String,
    enum: ['private', 'anonymous_post'],
    default: 'private'
  },
  isFlagged: {
    type: Boolean,
    default: false,
    index: true
  },
  flaggedKeywords: [{
    keyword: String,
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical']
    }
  }],
  riskLevel: {
    type: String,
    enum: ['none', 'low', 'medium', 'high', 'critical'],
    default: 'none',
    index: true
  },
  reviewStatus: {
    type: String,
    enum: ['pending', 'in_review', 'reviewed', 'action_taken'],
    default: 'pending',
    index: true
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  professionalNotes: {
    type: String,
    maxlength: 1000
  },
  wordCount: {
    type: Number,
    default: 0
  },
  isDeleted: {
    type: Boolean,
    default: false,
    index: true
  },
  deletedAt: Date
}, {
  timestamps: true
});

// Calculate word count before saving
journalEntrySchema.pre('save', function(next) {
  if (this.isModified('content')) {
    this.wordCount = this.content.trim().split(/\s+/).length;
  }
  next();
});

// Index for efficient queries
journalEntrySchema.index({ anonymousId: 1, createdAt: -1 });
journalEntrySchema.index({ isFlagged: 1, riskLevel: -1 });

module.exports = mongoose.model('JournalEntry', journalEntrySchema);