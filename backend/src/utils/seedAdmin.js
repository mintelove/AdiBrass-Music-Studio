import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Admin } from '../models/Admin.js';
import { hashPassword } from '../services/authService.js';
import { logger } from './logger.js';

function validateInitialPassword(password) {
  if (!password || password.length < 8) {
    return 'INITIAL_ADMIN_PASSWORD must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'INITIAL_ADMIN_PASSWORD must include uppercase, lowercase, and numeric characters.';
  }
  return null;
}

async function seedAdmin() {
  const { name, username, email, password } = env.initialAdmin;

  if (!name || !username || !email || !password) {
    logger.error(
      'Missing initial admin environment variables. Set INITIAL_ADMIN_NAME, INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_EMAIL, and INITIAL_ADMIN_PASSWORD in backend/.env before running seed:admin.'
    );
    process.exit(1);
  }

  const passwordError = validateInitialPassword(password);
  if (passwordError) {
    logger.error(passwordError);
    process.exit(1);
  }

  const connected = await connectDatabase({ scheduleOnFailure: false });
  if (!connected) {
    logger.error('Cannot seed Admin: MongoDB Atlas connection failed. Check MONGODB_URI and Network Access.');
    process.exit(1);
  }

  try {
    const shouldUpdate = process.argv.includes('--update');

    // Hard check: NEVER create a second primary admin account (ignores hidden developer_admin)
    const primaryQuery = { accountKind: { $ne: 'developer_admin' }, isHidden: { $ne: true } };
    const totalAdmins = await Admin.countDocuments(primaryQuery);
    if (totalAdmins > 0) {
      const existing = await Admin.findOne(primaryQuery);
      if (!shouldUpdate) {
        logger.info(
          `Single-admin account already exists (username: ${existing.username}, email: ${existing.email}). Refusing to create additional accounts. Pass --update to safely update its credentials.`
        );
        return;
      }

      if (totalAdmins > 1) {
        logger.error(
          `Found ${totalAdmins} Admin records — expected strictly 1. Refusing to modify until reconciled.`
        );
        process.exitCode = 1;
        return;
      }

      const passwordHash = await hashPassword(password);
      existing.name = name;
      existing.username = username;
      existing.email = email;
      existing.passwordHash = passwordHash;
      existing.isActive = true;
      existing.failedLoginAttempts = 0;
      existing.lockUntil = null;
      existing.passwordChangedAt = new Date();
      existing.resetTokenHash = null;
      existing.resetTokenExpiresAt = null;
      existing.tokenVersion = (existing.tokenVersion || 0) + 1;
      await existing.save();

      logger.info(
        `Existing single-Admin account updated successfully (id: ${existing._id.toString()}, username: ${existing.username}).`
      );
      return;
    }

    const passwordHash = await hashPassword(password);
    const admin = await Admin.create({
      name,
      username,
      email,
      passwordHash,
      role: 'admin',
      singletonKey: 'PRIMARY_ADMIN',
      tokenVersion: 0,
      isActive: true,
      passwordChangedAt: new Date(),
    });

    logger.info(
      `Initial Admin account created successfully (id: ${admin._id.toString()}, username: ${admin.username}).`
    );
  } finally {
    await disconnectDatabase();
  }
}

seedAdmin().catch((err) => {
  logger.error('Failed to seed Admin account', { reason: err.message });
  process.exit(1);
});
