import type { PaymentMethod } from '../../api/types'

/** What staff can choose. Online payments are recorded by the payment gateway only. */
export const offlineMethods: PaymentMethod[] = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']
