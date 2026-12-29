import '../src/config/env.js';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Admin } from '../src/models/Admin.js';
import { hashPassword } from '../src/services/authService.js';

/**
 * Idempotent provisioning script for the hidden protected Developer Admin account.
 * Usage:
 *   DEV_ADMIN_PASSWORD="..." node scripts/seed-developer-admin.js
 *
 * Security notes:
 * - Never prints plaintext passwords to stdout/stderr/logs.
 * - Never creates duplicate developer_admin accounts.
 * - Preserves the existing default primary Admin account untouched.
 */
async function main() {
  const username = String(process.env.DEV_ADMIN_USERNAME || 'Mintex').trim().toLowerCase();
  const password = String(process.env.DEV_ADMIN_PASSWORD || '').trim();
  const name = String(process.env.DEV_ADMIN_NAME || 'Mintesnot Milkias').trim();
  const email = String(process.env.DEV_ADMIN_EMAIL || 'mintex.dev@mamappstudio.local')
    .trim()
    .toLowerCase();

  if (!password || password.length < 8) {
    console.error('DEV_ADMIN_PASSWORD env var (min 8 chars) is required.');
    process.exit(1);
  }

  try {
    await connectDatabase();

    // Safely remove legacy singletonKey_1 unique index if present so both
    // primary_admin and developer_admin coexist with partial unique indexes on accountKind.
    try {
      const indexes = await Admin.collection.indexes();
      const legacy = indexes.find((idx) => idx.name === 'singletonKey_1' && idx.unique);
      if (legacy) {
        await Admin.collection.dropIndex('singletonKey_1');
        console.log('Dropped legacy singletonKey_1 unique index.');
      }
    } catch {
      // Index may already be removed
    }

    // Ensure existing default admin document carries accountKind='primary_admin'
    await Admin.collection.updateMany(
      { role: 'admin', accountKind: { $exists: false } },
      { $set: { accountKind: 'primary_admin', displayRole: 'Admin', isHidden: false, protectedAccount: false } }
    );

    const passwordHash = await hashPassword(password);

    const existingDev = await Admin.findOne({
      $or: [{ accountKind: 'developer_admin' }, { role: 'developer_admin' }, { username }],
    }).select('+passwordHash');

    if (existingDev) {
      await Admin.collection.updateOne(
        { _id: existingDev._id },
        {
          $set: {
            name,
            username,
            email,
            passwordHash,
            role: 'developer_admin',
            displayRole: 'Developer Admin',
            accountKind: 'developer_admin',
            singletonKey: 'DEVELOPER_ADMIN',
            isHidden: true,
            protectedAccount: true,
            isActive: true,
            failedLoginAttempts: 0,
            lockUntil: null,
            passwordChangedAt: new Date(),
          },
        }
      );
      console.log(`Updated existing hidden Developer Admin account (username: ${existingDev.username}).`);
    } else {
      await Admin.collection.insertOne({
        name,
        username,
        email,
        passwordHash,
        role: 'developer_admin',
        displayRole: 'Developer Admin',
        accountKind: 'developer_admin',
        singletonKey: 'DEVELOPER_ADMIN',
        isHidden: true,
        protectedAccount: true,
        tokenVersion: 0,
        isActive: true,
        failedLoginAttempts: 0,
        lockUntil: null,
        lastLoginAt: null,
        lastFailedLoginAt: null,
        passwordChangedAt: new Date(),
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      console.log(`Provisioned hidden Developer Admin account (username: ${username}).`);
    }

    const counts = {
      visibleAdmins: await Admin.countDocuments({ isHidden: { $ne: true } }),
      hiddenDevAdmins: await Admin.countDocuments({ role: 'developer_admin', isHidden: true }),
    };
    console.log('Account counts:', JSON.stringify(counts));
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('Developer Admin provisioning failed:', err.message);
    try {
      await mongoose.disconnect();
    } catch {
      // ignore
    }
    process.exit(1);
  }
}

void main();
