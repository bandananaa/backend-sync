const Rant = require('../models/Rant');
const Comment = require('../models/Comment');
const { generateAnonymousPostId } = require('../utils/anonymousId');
const { detectCrisisKeywords } = require('../utils/crisisDetection');

/**
 * Create anonymous post/rant
 */
async function createRant(req, res) {
  try {
    const { content, tags } = req.body;

    const anonymousId = req.anonymousId;

    // Detect crisis keywords
    const detection = await detectCrisisKeywords(content);

    // Generate unique anonymous post ID
    const anonymousPostId = generateAnonymousPostId(anonymousId, content);

    // Create rant
    // const rant = new Rant({
    //   anonymousPostId: anonymousPostId,
    //   content: content,
    //   tags: tags || [],
    //   isFlagged: detection.shouldFlag,
    //   isHidden: detection.riskLevel === 'critical' // Auto-hide critical posts
    // });
const rant = new Rant({
  anonymousPostId,
  content,
  tags: tags || [],

  isFlagged: detection.shouldFlag,
  isHidden: detection.riskLevel === 'critical',
  riskLevel: detection.riskLevel,

  reviewStatus: detection.shouldFlag ? 'pending' : null
});
    await rant.save();

    res.status(201).json({
      success: true,
      message: detection.riskLevel === 'critical' 
        ? 'Post created but hidden for review due to concerning content'
        : 'Post created successfully',
      rant: {
        id: rant._id,
        anonymousPostId: rant.anonymousPostId,
        tags: rant.tags,
        createdAt: rant.createdAt,
        isHidden: rant.isHidden
      }
    });

  } catch (error) {
    console.error('Create rant error:', error);
    res.status(500).json({
      error: 'Failed to Create Post',
      message: error.message || 'An error occurred while creating post'
    });
  }
}

/**
 * Get community feed
 */
async function getCommunityFeed(req, res) {
  try {
    const { filter = 'recent', page = 1, limit = 20, tag } = req.query;

    // Build query
    const query = {
      isHidden: false
    };

    if (tag) {
      query.tags = tag;
    }

    // Determine sort order
    let sort = { createdAt: -1 }; // Default: recent
    if (filter === 'popular') {
      sort = { commentsCount: -1, createdAt: -1 };
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Rant.countDocuments(query);

    // Get rants
    const rants = await Rant.find(query)
      .sort(sort)
      .limit(parseInt(limit))
      .skip(skip)
      .lean();

    res.status(200).json({
      success: true,
      rants: rants,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Get community feed error:', error);
    res.status(500).json({
      error: 'Failed to Load Feed',
      message: error.message || 'An error occurred while loading community feed'
    });
  }
}

/**
 * Get single rant with comments
 */
async function getRant(req, res) {
  try {
    const { id } = req.params;

    const rant = await Rant.findById(id).lean();

    if (!rant) {
      return res.status(404).json({
        error: 'Post Not Found',
        message: 'Community post not found'
      });
    }

    if (rant.isHidden) {
      return res.status(403).json({
        error: 'Post Hidden',
        message: 'This post has been hidden for review'
      });
    }

    // Get comments
    const comments = await Comment.find({
      rantId: id,
      isHidden: false
    })
    .sort({ createdAt: 1 })
    .lean();

    res.status(200).json({
      success: true,
      rant: rant,
      comments: comments
    });

  } catch (error) {
    console.error('Get rant error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Post',
      message: error.message || 'An error occurred while retrieving post'
    });
  }
}
//get rant by user id - for moderation purposes
// async function getRantsByUserId(req, res) {
//   try {
//     const { anonymousId } = req.query;

//     const rants = await Rant.find({
//       anonymousPostId: new RegExp(`^${anonymousId}-`),
//     })
//     .sort({ createdAt: -1 })
//     .lean();

//     res.status(200).json({
//       success: true,
//       rants: rants
//     });

//   } catch (error) {
//     console.error('Get rants by user ID error:', error);
//     res.status(500).json({
//       error: 'Failed to Retrieve Posts',
//       message: error.message || 'An error occurred while retrieving posts'
//     });
//   }
// }
//get rants bu annonymous post id for moderation purposes
async function getRantsByUserId(req, res) {
  try {
    const { anonymousId } = req.params;

    const rants = await Rant.find({
      anonymousPostId: anonymousId,
    })
    .sort({ createdAt: -1 })
    .lean();

    res.status(200).json({
      success: true,
      rants: rants
    });

  } catch (error) {
    console.error('Get rants by user ID error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Posts',
      message: error.message || 'An error occurred while retrieving posts'
    });
  }
}

/**
 * Add comment to rant
 */
/**
 * Add comment to rant
 */
async function addComment(req, res) {
  try {
    const { id } = req.params;
    console.log('Adding comment to rant ID:', req); // Log the rant ID being commented on
    const { content } = req.body;
    const anonymousId = req.anonymousId;

    // Check if rant exists
    const rant = await Rant.findById(id);

    if (!rant) {
      return res.status(404).json({
        error: 'Post Not Found',
        message: 'Community post not found'
      });
    }

    if (rant.isHidden) {
      return res.status(403).json({
        error: 'Cannot Comment',
        message: 'This post is not accepting comments'
      });
    }

    // Detect harmful content in comment
    const detection = await detectCrisisKeywords(content);

    // Generate anonymous commenter ID
    const anonymousCommenterId = generateAnonymousPostId(anonymousId, content + Date.now());

    // Create comment
    const comment = new Comment({
      rantId: id,
      anonymousCommenterId: anonymousCommenterId,
      content: content,
      isFlagged: detection.shouldFlag,
      isHidden: detection.riskLevel === 'critical'
    });

    await comment.save();

    // Update comment count
    if (!comment.isHidden) {
      rant.commentsCount += 1;
      await rant.save();
    }

    res.status(201).json({
      success: true,
      message: comment.isHidden 
        ? 'Comment submitted for review'
        : 'Comment added successfully',
      comment: {
        id: comment._id,
        anonymousCommenterId: comment.anonymousCommenterId,
        content: comment.content,
        createdAt: comment.createdAt,
        isHidden: comment.isHidden
      }
    });

  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({
      error: 'Failed to Add Comment',
      message: error.message || 'An error occurred while adding comment'
    });
  }
}

/**
 * Report rant or comment
 */
async function reportContent(req, res) {
  try {
    const { type, id } = req.params;
    const { reason } = req.body;

    if (type === 'rant') {
      const rant = await Rant.findById(id);
      
      if (!rant) {
        return res.status(404).json({
          error: 'Post Not Found',
          message: 'Community post not found'
        });
      }

      rant.isFlagged = true;
      await rant.save();

    } else if (type === 'comment') {
      const comment = await Comment.findById(id);
      
      if (!comment) {
        return res.status(404).json({
          error: 'Comment Not Found',
          message: 'Comment not found'
        });
      }

      comment.isFlagged = true;
      comment.reportCount += 1;

      // Auto-hide if multiple reports
      if (comment.reportCount >= 3) {
        comment.isHidden = true;
      }

      await comment.save();
    }

    res.status(200).json({
      success: true,
      message: 'Content reported successfully. Our team will review it.'
    });

  } catch (error) {
    console.error('Report content error:', error);
    res.status(500).json({
      error: 'Failed to Report Content',
      message: error.message || 'An error occurred while reporting content'
    });
  }
}

module.exports = {
  createRant,
  getCommunityFeed,
  getRant,
  addComment,
  reportContent,
  getRantsByUserId
};