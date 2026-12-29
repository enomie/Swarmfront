import { createBudgets } from '../measure/vendor/budgets';
import { BUDGET } from './config';

/** the limits the measurements are judged by */
export const budgets = createBudgets(BUDGET);
