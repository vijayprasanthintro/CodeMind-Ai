const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { getOrCreateSettings } = require('../services/settingsService');
const { connectDB, disconnectDB } = require('../config/db');
const env = require('../config/env');

const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || '');
const name = String(process.env.ADMIN_NAME || 'Platform Administrator').trim();

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('ADMIN_EMAIL must be a valid email address');
}
if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  throw new Error('ADMIN_PASSWORD must be 8-128 characters and contain a letter and a number');
}
if (name.length < 2 || name.length > 60) {
  throw new Error('ADMIN_NAME must be 2-60 characters');
}

async function seedAdmin() {
  await connectDB();

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  let user = await User.findOne({ email }).select('+passwordHash');
  if (user) {
    user.name = name;
    user.passwordHash = passwordHash;
    user.role = 'admin';
    user.isActive = true;
    await User.updateOne(
      { _id: user._id },
      { $set: { name, passwordHash, role: 'admin', isActive: true } }
    );
  } else {
    user = await User.collection.insertOne({
      name,
      email,
      passwordHash,
      role: 'admin',
      isActive: true,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    user = await User.findById(user.insertedId).select('+passwordHash');
  }

  await getOrCreateSettings(user._id);
  return user;
}

seedAdmin()
  .then(async (user) => {
    console.log(`Admin account seeded: ${user.email}`);
    await disconnectDB();
  })
  .catch(async (error) => {
    console.error(`Failed to seed admin account: ${error.message}`);
    await disconnectDB();
    process.exit(1);
  });
