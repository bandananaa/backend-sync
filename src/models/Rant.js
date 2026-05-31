 const mongoose = require('mongoose');

// const rantSchema = new mongoose.Schema({
//   anonymousPostId: {
//     type: String,
//     required: true,
//     index: true
//   },
//   content: {
//     type: String,
//     required: true,
//     minlength: 10,
//     maxlength: 1000
//   },
//   tags: [{
//     type: String,
//     enum: ['venting', 'advice', 'support']
//   }],
//   isFlagged: {
//     type: Boolean,
//     default: false
//   },
//   isHidden: {
//     type: Boolean,
//     default: false
//   },
//   commentsCount: {
//     type: Number,
//     default: 0
//   }
// }, {
//   timestamps: true
// });

// rantSchema.index({ createdAt: -1 });
// rantSchema.index({ isHidden: 1, isFlagged: 1 });

// module.exports = mongoose.model('Rant', rantSchema);



const rantSchema = new mongoose.Schema({
  anonymousPostId: String,
  content: String,
  tags: [String],

  // Moderation
  isFlagged: { type: Boolean, default: false },
  isHidden: { type: Boolean, default: false },
  riskLevel: {
    type: String,
    enum: ['none', 'medium', 'high', 'critical'],
    default: 'none'
  },

  // Review system
  reviewStatus: {
    type: String,
    enum: ['pending', 'in_review', 'reviewed', 'action_taken'],
    default: 'pending'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  professionalNotes: String,

  commentsCount: { type: Number, default: 0 }

}, { timestamps: true });

rantSchema.index({ createdAt: -1 });
rantSchema.index({ isHidden: 1, isFlagged: 1 });

module.exports = mongoose.model('Rant', rantSchema);