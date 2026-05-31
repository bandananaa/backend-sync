
const mongoose = require('mongoose');

const keywordSchema = new mongoose.Schema({
  keyword: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  severity: {
    type: String,
    required: true,
    enum: ['low', 'medium', 'high', 'critical']
  },
  language: {
    type: String,
    required: true,
    enum: ['english', 'nepali'],
    default: 'english'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  addedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

keywordSchema.index({ keyword: 1, isActive: 1 });
keywordSchema.index({ severity: 1 });

module.exports = mongoose.model('Keyword', keywordSchema);