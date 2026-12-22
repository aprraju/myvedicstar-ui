import { type Sign, signOrder } from '@myvedicstar/contracts';

/** The contract's sign key for a sign name as charts carry it ("Aries"), or null for anything else. */
export function signKey(name: string | undefined): Sign | null {
  const lower = name?.toLowerCase();
  return signOrder.find((sign) => sign === lower) ?? null;
}
