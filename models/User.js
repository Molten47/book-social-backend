const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  // New Profile Fields
  name: {
    type: String,
    default: ''
  },
  bio: {
    type: String,
    default: '',
    maxlength: 500
  },
  location: {
    type: String,
    default: ''
  },
  website: {
    type: String,
    default: ''
  },
  avatar: {
    type: String,
    default: function() {
      // Generate initials from username
      return this.username.substring(0, 2).toUpperCase();
    }
  },
  // Profile Stats
  stats: {
    booksRead: {
      type: Number,
      default: 0
    },
    following: {
      type: Number,
      default: 0
    },
    followers: {
      type: Number,
      default: 0
    },
    reviews: {
      type: Number,
      default: 0
    }
  },
  // User relationships
  followingUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  followerUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    
  } catch (error) {
    
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Return public profile without sensitive data
userSchema.methods.toPublicJSON = function() {
  return {
    id: this._id,
    username: this.username,
    email: this.email,
    name: this.name || this.username,
    bio: this.bio,
    location: this.location,
    website: this.website,
    avatar: this.avatar,
    stats: this.stats,
    joined: this.createdAt.toLocaleDateString('en-US', { 
      month: 'long', 
      year: 'numeric' 
    })
  };
};

// Get full profile with additional data
userSchema.methods.toProfileJSON = function() {
  return {
    ...this.toPublicJSON(),
    followingCount: this.followingUsers.length,
    followersCount: this.followerUsers.length
  };
};

module.exports = mongoose.model('User', userSchema);