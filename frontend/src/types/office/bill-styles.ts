import type { BillStyleSpec } from 'types/core/bill-style';

/** Admin: what is sent to create or change a bill style. */
export interface BillStyleInput { name: string; description: string; spec: BillStyleSpec }
