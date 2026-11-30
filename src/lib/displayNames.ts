// Display names: turns the ids in the app state into the names the UI shows, so every
// component names employees, customers and jobs the same way.
import type { AppState, CustomerId, EmployeeId, Job } from './domain/types';
import { formatShortDate, strings } from './uiText';

export interface DisplayNames {
  employee: (employeeId: EmployeeId) => string;
  customer: (customerId: CustomerId) => string;
  /** E.g. "Virtanen Mon 5 Oct AM". */
  job: (job: Job) => string;
}

/** Unknown ids are shown as they are, so a broken reference stays visible. */
export function displayNamesOf(state: AppState): DisplayNames {
  const employeeNames = new Map(state.employees.map((employee) => [employee.id, employee.name]));
  const customerNames = new Map(state.customers.map((customer) => [customer.id, customer.name]));
  const customer = (customerId: CustomerId) => customerNames.get(customerId) ?? customerId;
  return {
    employee: (employeeId) => employeeNames.get(employeeId) ?? employeeId,
    customer,
    job: (job) => strings.jobLabel(customer(job.customerId), formatShortDate(job.date), job.slot),
  };
}
