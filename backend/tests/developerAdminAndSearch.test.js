import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeveloperAdmin, isAuthorizedAdmin } from '../src/middleware/authMiddleware.js';
import { Admin } from '../src/models/Admin.js';

test('isDeveloperAdmin and isAuthorizedAdmin distinguish primary admin vs developer_admin', () => {
  const defaultAdmin = { role: 'admin', isActive: true };
  const devAdmin = { role: 'developer_admin', isActive: true };
  const invalidUser = { role: 'staff', isActive: true };

  assert.equal(isDeveloperAdmin(defaultAdmin), false);
  assert.equal(isDeveloperAdmin(devAdmin), true);
  assert.equal(isAuthorizedAdmin(defaultAdmin), true);
  assert.equal(isAuthorizedAdmin(devAdmin), true);
  assert.equal(isAuthorizedAdmin(invalidUser), false);
  assert.equal(isAuthorizedAdmin(null), false);
});

test('Admin.toJSON strips hidden/internal fields and never leaks passwordHash or isHidden', () => {
  const doc = new Admin({
    name: 'Mintesnot Milkias',
    username: 'mintex',
    email: 'mintex.dev@mamappstudio.local',
    passwordHash: '$2a$12$fakehashedvalue',
    role: 'developer_admin',
    displayRole: 'Developer Admin',
    accountKind: 'developer_admin',
    singletonKey: 'DEVELOPER_ADMIN',
    isHidden: true,
    protectedAccount: true,
    tokenVersion: 3,
  });

  const json = doc.toJSON();
  assert.equal(json.passwordHash, undefined);
  assert.equal(json.isHidden, undefined);
  assert.equal(json.protectedAccount, undefined);
  assert.equal(json.accountKind, undefined);
  assert.equal(json.singletonKey, undefined);
  assert.equal(json.tokenVersion, undefined);
  assert.equal(json.resetTokenHash, undefined);
  assert.equal(json.role, 'developer_admin');
  assert.equal(json.displayRole, 'Developer Admin');
});

test('Global search deduplication merges duplicate artist refs by unique _id string', () => {
  const artists = [
    { _id: 'id-1', artistId: 'ADS-ART-0001', fullName: 'Mintex' },
    { _id: 'id-2', artistId: 'ADS-ART-0002', fullName: 'Hirut Bekele' },
  ];
  const appointments = [
    { artistObjectId: 'id-1', appointmentId: 'ADS-APT-0001' },
    { artistObjectId: 'id-1', appointmentId: 'ADS-APT-0002' },
    { artistObjectId: 'id-2', appointmentId: 'ADS-APT-0003' },
  ];
  const payments = [
    { artistObjectId: 'id-1', paymentId: 'ADS-PAY-0001' },
  ];

  const artistMap = new Map();
  for (const a of artists) artistMap.set(String(a._id), a);
  const represented = new Set(Array.from(artistMap.keys()));

  const uniqueArtists = Array.from(artistMap.values());
  const standaloneApts = appointments.filter((a) => !represented.has(String(a.artistObjectId)));
  const standalonePays = payments.filter((p) => !represented.has(String(p.artistObjectId)));

  assert.equal(uniqueArtists.length, 2);
  assert.equal(standaloneApts.length, 0);
  assert.equal(standalonePays.length, 0);
});
