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
 const adminRoutes = require('./routes/adminRoutes');
 const rantRoutes = require('./routes/rantRoutes');
 const resourceRoutes = require('./routes/resourceRoutes');


// Initialize Express app
const app = express();

// Connect to Database
connectDB();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Allow for development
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
  max: parseInt(process.env.RATE_LIMIT_MAX || 10000),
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
 app.use('/api/admin', adminRoutes);
 app.use('/api/rants', rantRoutes);
  app.use('/api/resources', resourceRoutes);

// Resources endpoint (static for now)
app.get('/api/resources', (req, res) => {
  res.status(200).json({
    success: true,
    resources: {
      helplines: [
        {
          name: 'National Mental Health Helpline',
          number: '1660 0116600',
          description: 'Free 24/7 mental health support in Nepal',
          language: 'Nepali, English'
        },
        {
          name: 'Transcultural Psychosocial Organization (TPO)',
          number: '9851129968',
          description: 'Professional mental health services',
          language: 'Nepali, English'
        },
        {
          name: 'Police Emergency',
          number: '100',
          description: 'Emergency police services'
        },
        {
          name: 'Ambulance',
          number: '102',
          description: 'Emergency medical services'
        }
      ],
      articles: [
        {
          title: 'Understanding Depression',
          url: '/articles/depression',
          category: 'education'
        },
        {
          title: 'Coping with Anxiety',
          url: '/articles/anxiety',
          category: 'education'
        },
        {
          title: 'Self-Care Techniques',
          url: '/articles/self-care',
          category: 'wellness'
        }
      ],
      exercises: [
        {
          title: '5-Minute Breathing Exercise',
          duration: '5 minutes',
          type: 'breathing'
        },
        {
          title: 'Body Scan Meditation',
          duration: '10 minutes',
          type: 'meditation'
        },
        {
          title: 'Progressive Muscle Relaxation',
          duration: '15 minutes',
          type: 'relaxation'
        }
      ]
    }
  });
});

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, async () => {
  console.log('═══════════════════════════════════════');
  console.log(' Syncora API Server Started');
  console.log('═══════════════════════════════════════');
  console.log(` Server: http://localhost:${PORT}`);
  console.log(` Environment: ${process.env.NODE_ENV}`);
  console.log(` Started: ${new Date().toLocaleString()}`);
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