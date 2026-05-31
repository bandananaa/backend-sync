const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  rantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Rant',
    required: true,
    index: true
  },
  anonymousCommenterId: {
    type: String,
    required: true
  },
  content: {
    type: String,
    required: true,
    minlength: 1,
    maxlength: 500,
    trim: true
  },
  isHidden: {
    type: Boolean,
    default: false
  },
  isFlagged: {
    type: Boolean,
    default: false
  },
  reportCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

commentSchema.index({ rantId: 1, createdAt: -1 });

module.exports = mongoose.model('Comment', commentSchema);