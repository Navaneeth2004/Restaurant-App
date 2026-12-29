/** `kot_enabled`: the kitchen uses printed tickets; `kot_off`: comma list of ticket kinds switched off for it. (SQLite integers, not booleans.) */
export interface Kitchen { id: number; name: string; is_main: 0 | 1; kot_enabled: 0 | 1; kot_off: string }
