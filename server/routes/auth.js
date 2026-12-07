import { Router } from "express";
import { body } from "express-validator";
import User, { ROLES } from "../models/User.js";
import { validate } from "../middleware/validate.js";
import { signToken, requireAuth, requireRole } from "../middleware/auth.js";
import { sendEmail, isEmailConfigured } from "../services/email.js";
import { recordAudit } from "../services/audit.js";

const router = Router();

router.post(
  "/register",
  body("name").trim().notEmpty().withMessage("Name is required"),
  body("email").isEmail().withMessage("Valid email is required"),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  body("role").optional().isIn(ROLES).withMessage("Invalid role"),
  validate,
  async (req, res, next) => {
    try {
      const { name, email, password, role } = req.body;
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(409).json({ message: "Email already registered" });
      }
      const user = new User({
        name,
        email,
        // First user becomes admin; otherwise self-signup is viewer only.
        role: (await User.estimatedDocumentCount()) === 0 ? "admin" : "viewer",
      });
      await user.setPassword(password);
      await user.save();
      const token = signToken(user);
      res.status(201).json({ user, token });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/login",
  body("email").isEmail(),
  body("password").notEmpty(),
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user || !(await user.verifyPassword(password))) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      const token = signToken(user);
      res.json({ user, token });
    } catch (err) {
      next(err);
    }
  }
);

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// Update own profile (name, bio, avatarUrl). Email and role are not editable
// here on purpose — email changes and role grants go through dedicated flows.
router.put(
  "/profile",
  requireAuth,
  body("name").optional().trim().notEmpty().withMessage("Name cannot be empty"),
  body("bio").optional().isLength({ max: 500 }).withMessage("Bio too long"),
  body("avatarUrl").optional().trim().isString(),
  validate,
  async (req, res, next) => {
    try {
      const user = req.user;
      if (req.body.name !== undefined) user.name = req.body.name;
      if (req.body.bio !== undefined) user.bio = req.body.bio;
      if (req.body.avatarUrl !== undefined) user.avatarUrl = req.body.avatarUrl;
      await user.save();
      await recordAudit({
        actor: user,
        action: "user.profile_updated",
        resourceType: "user",
        resourceId: user._id,
      });
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

// Change own password (requires current password).
router.put(
  "/password",
  requireAuth,
  body("currentPassword").notEmpty().withMessage("Current password is required"),
  body("newPassword")
    .isLength({ min: 6 })
    .withMessage("New password must be at least 6 characters"),
  validate,
  async (req, res, next) => {
    try {
      const user = req.user;
      if (!(await user.verifyPassword(req.body.currentPassword))) {
        return res.status(401).json({ message: "Current password is incorrect" });
      }
      await user.setPassword(req.body.newPassword);
      await user.save();
      await recordAudit({
        actor: user,
        action: "user.password_changed",
        resourceType: "user",
        resourceId: user._id,
      });
      res.json({ message: "Password updated" });
    } catch (err) {
      next(err);
    }
  }
);

// Request a password reset. Always responds 200 regardless of whether the email
// exists, to avoid leaking which addresses are registered.
router.post(
  "/forgot-password",
  body("email").isEmail().withMessage("Valid email is required"),
  validate,
  async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.body.email.toLowerCase() }).select(
        "+resetTokenHash +resetTokenExpires"
      );
      if (user) {
        const rawToken = user.createResetToken();
        await user.save();
        const base = process.env.CLIENT_URL || "http://localhost:5173";
        const link = `${base}/reset-password?token=${rawToken}&email=${encodeURIComponent(
          user.email
        )}`;
        await sendEmail({
          to: user.email,
          subject: "Reset your Winora password",
          text: `Reset your password using this link (valid for 1 hour):\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
        });
        await recordAudit({
          actor: user,
          action: "user.password_reset_requested",
          resourceType: "user",
          resourceId: user._id,
        });
      }
      res.json({
        message: "If that email is registered, a reset link has been sent.",
        emailConfigured: isEmailConfigured(),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Complete a password reset using the emailed token.
router.post(
  "/reset-password",
  body("email").isEmail(),
  body("token").notEmpty().withMessage("Reset token is required"),
  body("newPassword")
    .isLength({ min: 6 })
    .withMessage("New password must be at least 6 characters"),
  validate,
  async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.body.email.toLowerCase() }).select(
        "+resetTokenHash +resetTokenExpires"
      );
      const tokenHash = User.hashResetToken(req.body.token);
      if (
        !user ||
        !user.resetTokenHash ||
        user.resetTokenHash !== tokenHash ||
        !user.resetTokenExpires ||
        user.resetTokenExpires.getTime() < Date.now()
      ) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }
      await user.setPassword(req.body.newPassword);
      user.clearResetToken();
      await user.save();
      await recordAudit({
        actor: user,
        action: "user.password_reset_completed",
        resourceType: "user",
        resourceId: user._id,
      });
      const token = signToken(user);
      res.json({ user, token });
    } catch (err) {
      next(err);
    }
  }
);

// A viewer requests to be promoted to organizer. Admins act on it below.
router.post("/request-organizer", requireAuth, async (req, res, next) => {
  try {
    const user = req.user;
    if (user.role !== "viewer") {
      return res
        .status(400)
        .json({ message: "Only viewers can request the organizer role" });
    }
    if (user.organizerRequest === "pending") {
      return res.status(409).json({ message: "A request is already pending" });
    }
    user.organizerRequest = "pending";
    await user.save();
    await recordAudit({
      actor: user,
      action: "user.organizer_requested",
      resourceType: "user",
      resourceId: user._id,
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Admin: list pending organizer requests.
router.get(
  "/organizer-requests",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const users = await User.find({ organizerRequest: "pending" }).sort({
        updatedAt: -1,
      });
      res.json({ users });
    } catch (err) {
      next(err);
    }
  }
);

// Admin: approve or reject an organizer request.
router.put(
  "/organizer-requests/:userId",
  requireAuth,
  requireRole("admin"),
  body("decision").isIn(["approve", "reject"]).withMessage("Invalid decision"),
  validate,
  async (req, res, next) => {
    try {
      const target = await User.findById(req.params.userId);
      if (!target) return res.status(404).json({ message: "User not found" });
      if (target.organizerRequest !== "pending") {
        return res.status(400).json({ message: "No pending request for this user" });
      }
      if (req.body.decision === "approve") {
        target.role = "organizer";
        target.organizerRequest = "approved";
      } else {
        target.organizerRequest = "rejected";
      }
      await target.save();
      await recordAudit({
        actor: req.user,
        action: `user.organizer_${req.body.decision}d`,
        resourceType: "user",
        resourceId: target._id,
        meta: { decision: req.body.decision },
      });
      res.json({ user: target });
    } catch (err) {
      next(err);
    }
  }
);

// Admin: list all users (for management screens).
router.get("/users", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// Admin: change a user's role directly.
router.put(
  "/users/:userId/role",
  requireAuth,
  requireRole("admin"),
  body("role").isIn(ROLES).withMessage("Invalid role"),
  validate,
  async (req, res, next) => {
    try {
      const target = await User.findById(req.params.userId);
      if (!target) return res.status(404).json({ message: "User not found" });
      if (String(target._id) === String(req.user._id)) {
        return res.status(400).json({ message: "You cannot change your own role" });
      }
      const previous = target.role;
      target.role = req.body.role;
      await target.save();
      await recordAudit({
        actor: req.user,
        action: "user.role_changed",
        resourceType: "user",
        resourceId: target._id,
        meta: { from: previous, to: target.role },
      });
      res.json({ user: target });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
