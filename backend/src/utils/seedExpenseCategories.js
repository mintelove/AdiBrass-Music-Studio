import { ExpenseCategory } from '../models/ExpenseCategory.js';
import { normalizeText } from './phone.js';
import { logger } from './logger.js';

export const INITIAL_EXPENSE_CATEGORIES = [
  { name: 'Studio Rent', description: 'Monthly studio facility rent.' },
  { name: 'Electricity', description: 'Power and utility bills.' },
  { name: 'Internet', description: 'Broadband and studio connectivity.' },
  { name: 'Equipment Purchase', description: 'Microphones, interfaces, monitors, cables.' },
  { name: 'Equipment Maintenance', description: 'Repair, calibration, and servicing.' },
  { name: 'Instrument Purchase', description: 'Studio guitars, keyboards, brass, percussion.' },
  { name: 'Software and Plugins', description: 'DAW licenses, VST plugins, cloud storage.' },
  { name: 'Employee Payment', description: 'Session musicians, engineers, staff.' },
  { name: 'Marketing', description: 'Advertising, branding, social promotion.' },
  { name: 'Transportation', description: 'Travel and equipment transport.' },
  { name: 'Food and Refreshments', description: 'Session hospitality and water/coffee.' },
  { name: 'Studio Furniture', description: 'Chairs, desks, acoustic treatment.' },
  { name: 'Other', description: 'Miscellaneous studio operating costs.' },
];

export async function seedInitialExpenseCategories() {
  try {
    let inserted = 0;
    for (const cat of INITIAL_EXPENSE_CATEGORIES) {
      const normalizedName = normalizeText(cat.name);
      const res = await ExpenseCategory.updateOne(
        { normalizedName },
        {
          $setOnInsert: {
            name: cat.name,
            normalizedName,
            description: cat.description,
            status: 'Active',
            isSeeded: true,
          },
        },
        { upsert: true }
      );
      if (res.upsertedCount > 0) inserted += 1;
    }
    if (inserted > 0) {
      logger.info(`Seeded ${inserted} initial expense category(ies) into MongoDB`);
    }
  } catch (err) {
    logger.error('Failed to seed initial expense categories', { reason: err.message });
  }
}
