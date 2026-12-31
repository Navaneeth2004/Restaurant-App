import { request } from '../http';
import type { Customer, CustomerInput, CustomerLedger, ReceiveInput } from 'types/customers/customers';

export const searchCustomers = (q: string, signal?: AbortSignal) => request<Customer[]>(`/customers?q=${encodeURIComponent(q)}`, { signal });

export const createCustomer = (input: CustomerInput) => request<Customer>('/customers', { method: 'POST', json: input });

export const updateCustomer = (id: number, input: CustomerInput) => request<Customer>(`/customers/${id}`, { method: 'PATCH', json: input });

export const customerLedger = (id: number, signal?: AbortSignal) => request<CustomerLedger>(`/customers/${id}/ledger`, { signal });

/** Money handed over (dues paid or an advance). An admin's or a supervisor's PIN approves it. */
export const receiveMoney = (id: number, input: ReceiveInput) => request<Customer>(`/customers/${id}/receive`, { method: 'POST', json: input });
