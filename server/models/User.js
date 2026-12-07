import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import crypto from "crypto";

export const ROLES = ["admin", "organizer", "viewer"];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: "viewer" },

    // Optional profile fields.
    bio: { type: String, trim: true, default: "", maxlength: 500 },
    avatarUrl: { type: String, trim: true, default: "" },

    // Pending organizer-role request (viewer asking to become organizer).
    organizerRequest: {
      type: String,
      enum: ["none", "pending", "approved", "rejected"],
      default: "none",
    },

    // Password reset: a hashed token and its expiry. Never store the raw token.
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpires: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function (password) {
  this.passwordHash = await bcrypt.hash(password, 10);
};

userSchema.methods.verifyPassword = function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

// Generates a password-reset token. Returns the raw token (emailed to the
// user); only its SHA-256 hash is persisted, so a DB leak cannot be used to
// reset passwords. Token is valid for one hour.
userSchema.methods.createResetToken = function () {
  const raw = crypto.randomBytes(32).toString("hex");
  this.resetTokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  this.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
  return raw;
};

userSchema.methods.clearResetToken = function () {
  this.resetTokenHash = null;
  this.resetTokenExpires = null;
};

// Hashes a candidate raw token the same way for comparison.
userSchema.statics.hashResetToken = function (raw) {
  return crypto.createHash("sha256").update(raw).digest("hex");
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.resetTokenHash;
  delete obj.resetTokenExpires;
  delete obj.__v;
  return obj;
};

export default mongoose.model("User", userSchema);
