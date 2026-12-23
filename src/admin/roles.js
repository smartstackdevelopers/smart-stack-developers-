/* Same table as server/src/roles.js: hides what a role cannot open (the API enforces it). */
export const ROLES = ['super_admin', 'admin', 'hr', 'editor', 'sales'];
export const ROLE_LABELS = { super_admin: 'Super Admin', admin: 'Admin', hr: 'HR / Recruiter', editor: 'Content Editor', sales: 'Sales' };
const M = ['super_admin', 'admin'];
export const ACCESS = {
  dashboard: ROLES, enquiries: [...M, 'sales'], marketing: [...M, 'sales'], clients: [...M, 'sales'], billing: M,
  analytics: [...M, 'sales', 'editor'], seo: [...M, 'editor'], reviews: [...M, 'sales', 'editor'], jobs: [...M, 'hr'], applications: [...M, 'hr'],
  posts: [...M, 'editor'], projects: [...M, 'editor'], media: [...M, 'editor', 'hr'], users: M, audit: M, settings: M,
  partners: [...M, 'sales'], partner_finance: M,
};
export const can = (user, section) => Boolean(user && ACCESS[section]?.includes(user.role));
