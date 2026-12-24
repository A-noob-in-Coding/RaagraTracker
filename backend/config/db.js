const mongoose = require('mongoose')
require('dotenv').config()

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
  } catch (error) {
    console.error('Connection error:', error);
    process.exit(1); // Exit if connection fails
  }
}

module.exports = {connectDB};