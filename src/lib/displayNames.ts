// Display names: turns the ids in the app state into the names the UI shows, so every
// component names employees, customers and jobs the same way.
import { jobsOfSubject, offerRequestById } from './domain/offerRequests';
import type { AppState, CustomerId, EmployeeId, Job, OfferRequestId, Order } from './domain/types';
import { formatDate, formatList, formatShortDate, strings, type EventLogNames } from './uiText';

export interface DisplayNames extends EventLogNames {
  employee: (employeeId: EmployeeId) => string;
  customer: (customerId: CustomerId) => string;
  /** E.g. "Virtanen Mon 5 Oct AM". */
  job: (job: Job) => string;
  /** E.g. "Cover for Tommi, Fri 16 Oct 2026". */
  offerRequest: (requestId: OfferRequestId) => string;
  /** E.g. "Leena and Anna". */
  employeeList: (employeeIds: readonly EmployeeId[]) => string;
  /** E.g. "Kokkonen Wed 21 Oct PM". */
  order: (order: Order) => string;
}

/** The two letters on an employee's avatar; two, because Leena and Laura share an L. */
export function initialsOf(name: string): string {
  return name.slice(0, 2);
}

/** Unknown ids are shown as they are, so a broken reference stays visible. */
export function displayNamesOf(state: AppState): DisplayNames {
  const employeeNames = new Map(state.employees.map((employee) => [employee.id, employee.name]));
  const customerNames = new Map(state.customers.map((customer) => [customer.id, customer.name]));
  const customer = (customerId: CustomerId) => customerNames.get(customerId) ?? customerId;
  const employee = (employeeId: EmployeeId) => employeeNames.get(employeeId) ?? employeeId;
  return {
    employee,
    customer,
    job: (job) => strings.jobLabel(customer(job.customerId), formatShortDate(job.date), job.slot),
    offerRequest: (requestId) => {
      const request = offerRequestById(state, requestId);
      const date = formatDate(request.subject.date);
      if (request.subject.kind === 'sick_cover') {
        return strings.offerRequestTitle.sickCover(
          employee(request.subject.absentEmployeeId),
          date,
        );
      }
      const customers = jobsOfSubject(state, request.subject).map((job) =>
        customer(job.customerId),
      );
      return strings.offerRequestTitle.extraWork(formatList(customers), date);
    },
    employeeList: (employeeIds) => formatList(employeeIds.map(employee)),
    order: (order) =>
      strings.jobLabel(customer(order.customerId), formatShortDate(order.date), order.slot),
  };
}
