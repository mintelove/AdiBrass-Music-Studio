import mongoose from 'mongoose';

const artistSchema = new mongoose.Schema(
  {
    artistId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    fullName: {
      type: String,
      required: [true, 'Artist full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    normalizedFullName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    normalizedPhoneNumber: {
      type: String,
      required: true,
      trim: true,
    },
    secondaryPhoneNumber: {
      type: String,
      default: '',
      trim: true,
    },
    normalizedSecondaryPhoneNumber: {
      type: String,
      default: '',
      trim: true,
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', ''],
      default: '',
    },
    email: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    city: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80,
    },
    preferredLanguage: {
      type: String,
      default: '',
      trim: true,
      maxlength: 60,
    },
    preferredGenreId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicGenre',
      default: null,
    },
    preferredGenre: {
      type: String,
      required: [true, 'Preferred music genre is required'],
      trim: true,
      maxlength: 80,
    },
    profilePicture: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1500,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'Archived'],
      default: 'Active',
    },
    registrationDate: {
      type: Date,
      default: null,
    },
    originalRegistrationDate: {
      type: Date,
      default: null,
    },
    registrationDateHistory: {
      type: [
        new mongoose.Schema(
          {
            previousDate: { type: Date, default: null },
            newDate: { type: Date, required: true },
            changedBy: { type: String, default: 'admin', trim: true },
            changedAt: { type: Date, default: Date.now },
            note: { type: String, default: '', trim: true, maxlength: 300 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'artists',
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Unique phone only among non-deleted artists so archived/soft-deleted artists don't block recovery
artistSchema.index(
  { normalizedPhoneNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { deletedAt: null },
  }
);
artistSchema.index({ normalizedFullName: 1, deletedAt: 1 });
artistSchema.index({ deletedAt: 1, createdAt: -1 });
artistSchema.index({ preferredGenreId: 1 });

export const Artist = mongoose.model('Artist', artistSchema);
