require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const { seedCrisisKeywords } = require('./crisisDetection');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log(' MongoDB Connected');
  } catch (error) {
    console.error(' MongoDB connection failed:', error);
    process.exit(1);
  }
};

/**
 * Seed test professional user
 */
async function seedTestUser() {
  try {
    const existingUser = await User.findOne({ email: 'professional@syncora.com' });
    
    if (existingUser) {
      console.log('📊 Test professional user already exists');
      return;
    }

    const testUser = new User({
      email: 'professional@syncora.com',
      password: 'Professional123!', // Will be hashed automatically
      fullName: 'Dr. Test Professional',
      credentials: 'PhD in Clinical Psychology',
      role: 'professional',
      isActive: true,
      isVerified: true,
      approvalStatus: 'approved'
    });

    await testUser.save();
    console.log('✅ Test professional user created');
    console.log('   Email: professional@syncora.com');
    console.log('   Password: Professional123!');

  } catch (error) {
    console.error('❌ Error seeding test user:', error);
  }
}

/**
 * Seed admin user
 */
async function seedAdminUser() {
  try {
    const existingAdmin = await User.findOne({ email: 'admin@syncora.com' });
    
    if (existingAdmin) {
      console.log('📊 Admin user already exists');
      return;
    }

    const adminUser = new User({
      email: 'admin@syncora.com',
      password: 'Admin123!', // Will be hashed automatically
      fullName: 'Syncora Administrator',
      credentials: 'System Administrator',
      role: 'admin',
      isActive: true,
      isVerified: true,
      approvalStatus: 'approved'
    });

    await adminUser.save();
    console.log('✅ Admin user created');
    console.log('   Email: admin@syncora.com');
    console.log('   Password: Admin123!');

  } catch (error) {
    console.error('❌ Error seeding admin user:', error);
  }
}

/**
 * Main seeding function
 */
async function seedDatabase() {
  console.log('═══════════════════════════════════════');
  console.log('🌱 Syncora Database Seeding');
  console.log('═══════════════════════════════════════');

  await connectDB();

  try {
    // Seed crisis keywords
    console.log('\n📝 Seeding crisis keywords...');
    await seedCrisisKeywords();

    // Seed test users
    console.log('\n👤 Seeding test users...');
    await seedTestUser();
    await seedAdminUser();

    console.log('\n═══════════════════════════════════════');
    console.log('✅ Database seeding completed successfully!');
    console.log('═══════════════════════════════════════');
    console.log('\n📋 Test Credentials:');
    console.log('Professional: professional@syncora.com / Professional123!');
    console.log('Admin: admin@syncora.com / Admin123!');
    console.log('\n💡 Use these credentials to test the professional dashboard');
    console.log('═══════════════════════════════════════\n');

  } catch (error) {
    console.error('❌ Seeding failed:', error);
  } finally {
    await mongoose.connection.close();
    console.log('Database connection closed');
    process.exit(0);
  }
}

// Run seeding if executed directly
if (require.main === module) {
  seedDatabase();
}

module.exports = { seedDatabase, seedTestUser, seedAdminUser };