// Domain types shared by all domain modules. Pure data: no behaviour, no framework imports.

/** A cleaning slot: AM is 08:00–12:00, PM is 13:00–17:00. */
export type Slot = 'AM' | 'PM';

/** Employment contract as a percentage of full time. */
export type ContractPct = 100 | 80 | 60;
