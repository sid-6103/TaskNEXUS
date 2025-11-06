const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const Team = require('../models/Team');
const User = require('../models/User');

const addTestMember = async () => {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) {
      console.error('❌ MONGO_URI not found in environment variables');
      console.log('Please set MONGO_URI in .env file');
      process.exit(1);
    }
    
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('Connected to MongoDB');

    // Find or create a test user
    let testUser = await User.findOne({ email: 'testmember@example.com' });
    
    if (!testUser) {
      testUser = await User.create({
        name: 'Test Member',
        email: 'testmember@example.com',
        password: 'Test123456!', // This will be hashed by the model
        role: 'member'
      });
      console.log('✅ Created test user:', testUser.email);
    } else {
      console.log('✅ Found existing test user:', testUser.email);
    }

    // Find the alpha team
    const alphaTeam = await Team.findOne({ name: /alpha/i });
    
    if (!alphaTeam) {
      console.log('❌ Alpha team not found. Available teams:');
      const teams = await Team.find({}).select('name');
      teams.forEach(t => console.log('  -', t.name));
      process.exit(1);
    }

    console.log('✅ Found alpha team:', alphaTeam.name);

    // Check if test user is already a member
    const isAlreadyMember = alphaTeam.members.some(
      m => m.user.toString() === testUser._id.toString()
    );

    if (isAlreadyMember) {
      console.log('ℹ️  Test user is already a member of alpha team');
      
      // Show current member info
      const member = alphaTeam.members.find(
        m => m.user.toString() === testUser._id.toString()
      );
      console.log('   Current role:', member.role);
    } else {
      // Add test user as a member
      alphaTeam.members.push({
        user: testUser._id,
        role: 'member'
      });
      
      // Add team to user's teams
      if (!testUser.teams.includes(alphaTeam._id)) {
        testUser.teams.push(alphaTeam._id);
        await testUser.save();
      }
      
      await alphaTeam.save();
      console.log('✅ Added test user as member to alpha team');
    }

    // Show current team members
    const populatedTeam = await Team.findById(alphaTeam._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    console.log('\n📋 Alpha Team Members:');
    console.log('   Owner:', populatedTeam.owner.name, `(${populatedTeam.owner.email})`);
    populatedTeam.members.forEach(m => {
      console.log(`   - ${m.user.name} (${m.user.email}) - Role: ${m.role}`);
    });

    console.log('\n✅ Done!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
};

addTestMember();

