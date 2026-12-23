/* Names and colours shared by the marketer dashboard and the admin's Marketers screens
   (the same lists as server/src/partners.js). */
export const LEAD_LABELS = { new: 'New', under_review: 'Under review', contacted: 'Contacted', qualified: 'Qualified', meeting: 'Meeting scheduled', proposal: 'Proposal sent', negotiation: 'Negotiation', won: 'Won', lost: 'Lost', rejected: 'Rejected' };
export const LEAD_TONE = { new: 'blue', under_review: 'amber', contacted: 'violet', qualified: 'teal', meeting: 'teal', proposal: 'amber', negotiation: 'violet', won: 'green', lost: 'gray', rejected: 'red' };
export const PROJECT_LABELS = { pending: 'Pending', approved: 'Approved', in_progress: 'In progress', on_hold: 'On hold', completed: 'Completed', cancelled: 'Cancelled' };
export const MARKETER_LABELS = { pending: 'Pending review', info_requested: 'Info requested', approved: 'Approved', rejected: 'Rejected', suspended: 'Suspended' };
export const MARKETER_TONE = { pending: 'amber', info_requested: 'violet', approved: 'green', rejected: 'gray', suspended: 'red' };
export const TICKET_CATEGORIES = ['Account', 'Leads', 'Commission', 'Payouts', 'Marketing materials', 'Technical problem', 'Other'];
export const CURRENCIES = ['GBP', 'USD', 'EUR'];
export const KIND = { payment: 'Client payment', refund: 'Refund', adjustment: 'Adjustment' };
export const money = (n, cur = 'GBP') => new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur }).format(Number(n) || 0);
export const rateLabel = (type, rate, cur = 'GBP') => (type === 'fixed' ? `${money(rate, cur)} fixed` : `${Number(rate)}%`);
export const fileSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
