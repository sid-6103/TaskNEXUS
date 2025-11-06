const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const User = require('../models/User');

const resetAdminPassword = async () => {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!mongoUri) {
      console.error('❌ MONGO_URI not found in environment variables');
      process.exit(1);
    }
    
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 30000,
    });
    console.log('✅ Connected to MongoDB');

    // Find admin user
    let admin = await User.findOne({ email: 'admin@tasknexus.com' });
    
    if (!admin) {
      console.log('ℹ️  Admin user not found. Creating new admin user...');
      admin = await User.create({
        name: 'Admin',
        email: 'admin@tasknexus.com',
        password: 'Admin123456!',
        role: 'admin',
        isActive: true
      });
      console.log('✅ Admin user created successfully!');
    } else {
      console.log('ℹ️  Admin user found. Resetting password...');
      // Update password (it will be hashed by the pre-save hook)
      admin.password = 'Admin123456!';
      admin.role = 'admin';
      admin.isActive = true;
      await admin.save();
      console.log('✅ Admin password reset successfully!');
    }

    console.log('\n📋 Admin Credentials:');
    console.log('   Email: admin@tasknexus.com');
    console.log('   Password: Admin123456!');
    console.log('\n⚠️  IMPORTANT: Please change the password after first login!');
    console.log('\n✅ Done!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.message.includes('whitelist')) {
      console.error('\n⚠️  MongoDB Atlas IP Whitelist Issue:');
      console.error('   Your IP address is not whitelisted in MongoDB Atlas.');
      console.error('   Please whitelist your IP in MongoDB Atlas Network Access.');
    }
    process.exit(1);
  }
};

resetAdminPassword();




