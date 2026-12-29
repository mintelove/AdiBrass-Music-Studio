import { StudioSettings } from '../models/StudioSettings.js';
import { logActivity } from '../services/auditService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getSettings = asyncHandler(async (_req, res) => {
  let settings = await StudioSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = await StudioSettings.create({ key: 'global' });
  }
  return res.status(200).json({
    success: true,
    data: { settings: settings.toJSON() },
  });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const settings = await StudioSettings.findOneAndUpdate(
    { key: 'global' },
    {
      $set: {
        ...data,
        updatedBy: req.admin?.username || 'admin',
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  await logActivity({
    req,
    action: 'settings_updated',
    module: 'settings',
    targetId: 'global',
    changes: { updatedKeys: Object.keys(data) },
    details: 'System settings updated',
  });

  return res.status(200).json({
    success: true,
    message: 'Studio system settings saved.',
    data: { settings: settings.toJSON() },
  });
});
