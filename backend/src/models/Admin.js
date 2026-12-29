import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Admin name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 40,
      match: [/^[a-z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'developer_admin'],
      default: 'admin',
      immutable: true,
    },
    displayRole: {
      type: String,
      enum: ['Admin', 'Developer Admin'],
      default: 'Admin',
      immutable: true,
    },
    // Account kind enforces at most ONE primary admin and at most ONE hidden developer admin
    accountKind: {
      type: String,
      enum: ['primary_admin', 'developer_admin'],
      default: 'primary_admin',
      immutable: true,
    },
    // Legacy singleton field kept nullable for backward compatibility with existing docs
    singletonKey: {
      type: String,
      default: null,
    },
    // Backend-enforced invisibility: hidden developer admin is never returned to default admin
    isHidden: {
      type: Boolean,
      default: false,
      immutable: true,
    },
    // Protected account cannot be modified/deleted/reset by default admin
    protectedAccount: {
      type: Boolean,
      default: false,
      immutable: true,
    },
    // Incremented on logout/password change/reset to immediately revoke prior JWTs
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastFailedLoginAt: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    resetTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    resetTokenExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
    collection: 'admins',
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.resetTokenHash;
        delete ret.resetTokenExpiresAt;
        delete ret.singletonKey;
        delete ret.accountKind;
        delete ret.isHidden;
        delete ret.protectedAccount;
        delete ret.tokenVersion;
        return ret;
      },
    },
  }
);

// Enforce at most ONE default primary admin AND at most ONE hidden developer admin
adminSchema.index(
  { accountKind: 1 },
  {
    name: 'unique_primary_admin',
    unique: true,
    partialFilterExpression: { accountKind: 'primary_admin' },
  }
);
adminSchema.index(
  { accountKind: 1 },
  {
    name: 'unique_developer_admin',
    unique: true,
    partialFilterExpression: { accountKind: 'developer_admin' },
  }
);

adminSchema.methods.isLocked = function () {
  return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

adminSchema.methods.changedPasswordAfter = function (jwtIssuedAtSeconds) {
  if (!this.passwordChangedAt) return false;
  const changedTimestampSeconds = Math.floor(this.passwordChangedAt.getTime() / 1000);
  return changedTimestampSeconds > jwtIssuedAtSeconds;
};

export const Admin = mongoose.model('Admin', adminSchema);
