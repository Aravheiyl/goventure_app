import { AccountType, apiCreateAccount, apiGetAccount, apiListAccounts, NewStaffAccount } from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Admin-only: stat counts + the filtered/searched account list. */
export async function listAccounts(params?: { role?: 'all' | AccountType; search?: string }) {
  const token = await getStoredToken();
  return apiListAccounts(token, params);
}

/** Admin-only: one account's full profile + recent activity. */
export async function getAccount(id: number, type: AccountType) {
  const token = await getStoredToken();
  const { account } = await apiGetAccount(token, id, type);
  return account;
}

/** Admin-only: creates a new admin/staff account. */
export async function createAccount(params: NewStaffAccount) {
  const token = await getStoredToken();
  return apiCreateAccount(token, params);
}
