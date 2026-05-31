const Keyword = require('../models/Keyword');

// Crisis keywords database (will also be stored in DB)
const CRISIS_KEYWORDS = {
  critical: {
    english: [
      'suicide', 'kill', 'suicidal', 'kill myself', 'end my life', 'take my own life',
      'dying wish', 'suicide plan', 'killing myself', 'not worth living',
      'better off dead', 'goodbye cruel world', 'final goodbye', 'want to die'
    ],
    nepali: ['marna', 'marnu', 'atmahatya', 'suicide garnu', 'jiwan sakaunu']
  },
  high: {
    english: [
      'self harm', 'self-harm', 'cut myself', 'hurt myself', 'harm myself',
      'overdose', 'too many pills', 'jump off', 'hanging', 'weapon',
      'cant go on', 'no point living', 'give up on life', 'end it all'
    ],
    nepali: ['aafailai chot', 'aafailai hani', 'dukha', 'pida dine']
  },
  medium: {
    english: [
      'hopeless', 'helpless', 'worthless', 'burden', 'pointless', 'trapped',
      'no way out', 'cant take it', 'unbearable pain', 'empty inside',
      'numb', 'alone forever', 'nobody cares', 'hate myself', 'wish i was dead',
      'disappear forever'
    ],
    nepali: ['nirash', 'asha chaina', 'bekar', 'bojh', 'kaam ko chaina']
  },
  none: {
    english: [
      'depressed', 'depression', 'anxious', 'anxiety', 'sad', 'very sad',
      'lonely', 'isolated', 'struggling', 'overwhelmed', 'stressed',
      'tired of life', 'giving up', 'cant cope', 'breaking down'
    ],
    nepali: ['udas', 'ekai', 'tanab', 'dukhi', 'chinta']
  }
};

/**
 * Normalize text for keyword matching
 */
function normalizeText(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, ' ') // Remove punctuation
    .replace(/\s+/g, ' '); // Normalize spaces
}

/**
 * Detect crisis keywords in text
 * @param {string} text - Journal entry content
 * @returns {Promise<Object>} Detection results
 */
async function detectCrisisKeywords(text) {
  const startTime = Date.now();
  
  try {
    const normalizedText = normalizeText(text);
    const detectedKeywords = [];
    let highestSeverity = 'none';
    
    // Get active keywords from database
    const dbKeywords = await Keyword.find({ isActive: true }).lean();
    
    // Create a map for faster lookup
    const keywordMap = {};
    dbKeywords.forEach(kw => {
      if (!keywordMap[kw.severity]) {
        keywordMap[kw.severity] = [];
      }
      keywordMap[kw.severity].push(kw.keyword.toLowerCase());
    });
    
    // Check for keywords in severity order (critical first)
    const severityOrder = ['critical', 'high', 'medium', 'low'];
    
    for (const severity of severityOrder) {
      const keywords = keywordMap[severity] || [];
      
      for (const keyword of keywords) {
        // Check if keyword exists in text
        const regex = new RegExp(`\\b${keyword.replace(/\s+/g, '\\s+')}\\b`, 'i');
        if (regex.test(normalizedText)) {
          detectedKeywords.push({
            keyword: keyword,
            severity: severity
          });
          
          // Update highest severity
          if (highestSeverity === 'none' || 
              severityOrder.indexOf(severity) < severityOrder.indexOf(highestSeverity)) {
            highestSeverity = severity;
          }
        }
      }
    }
    
    // Determine if entry should be flagged
    const shouldFlag = ['critical', 'high', 'medium'].includes(highestSeverity);
    
    const executionTime = Date.now() - startTime;
    
    return {
      hasKeywords: detectedKeywords.length > 0,
      keywords: detectedKeywords,
      highestSeverity: highestSeverity,
      riskLevel: highestSeverity === 'none' ? 'none' : highestSeverity,
      shouldFlag: shouldFlag,
      count: detectedKeywords.length,
      executionTime: executionTime
    };
    
  } catch (error) {
    console.error('Crisis detection error:', error);
    // Fail safe - flag for manual review
    return {
      hasKeywords: false,
      keywords: [],
      highestSeverity: 'medium',
      riskLevel: 'medium',
      shouldFlag: true,
      count: 0,
      error: error.message,
      executionTime: Date.now() - startTime
    };
  }
}

/**
 * Seed crisis keywords into database
 */
async function seedCrisisKeywords() {
  try {
    const existingCount = await Keyword.countDocuments();
    
    if (existingCount > 0) {
      console.log(`📊 Database already has ${existingCount} keywords`);
      return;
    }
    
    const keywordsToInsert = [];
    
    // Process all keywords
    for (const [severity, languages] of Object.entries(CRISIS_KEYWORDS)) {
      for (const [language, keywords] of Object.entries(languages)) {
        keywords.forEach(keyword => {
          keywordsToInsert.push({
            keyword: keyword.toLowerCase(),
            severity: severity,
            language: language,
            isActive: true
          });
        });
      }
    }
    
    await Keyword.insertMany(keywordsToInsert);
    console.log(`✅ Seeded ${keywordsToInsert.length} crisis keywords`);
    
  } catch (error) {
    console.error('Error seeding keywords:', error);
  }
}

/**
 * Get review timeframe based on risk level
 */
function getReviewTimeframe(riskLevel) {
  const timeframes = {
    critical: '1 hour',
    high: '24 hours',
    medium: '3 days',
    low: '1 week',
    none: 'N/A'
  };
  return timeframes[riskLevel] || 'Unknown';
}

module.exports = {
  detectCrisisKeywords,
  seedCrisisKeywords,
  getReviewTimeframe,
  CRISIS_KEYWORDS
};