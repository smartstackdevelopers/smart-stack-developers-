/* Who can open which part of the admin. The admin screens use the same table
   (src/admin/roles.js in the website) to hide what a person cannot use. */
export const ROLES = ['super_admin', 'admin', 'hr', 'editor', 'sales'];

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  hr: 'HR / Recruiter',
  editor: 'Content Editor',
  sales: 'Sales',
};

const ALL = ROLES;
const MANAGERS = ['super_admin', 'admin'];
export const ACCESS = {
  dashboard: ALL,
  enquiries: [...MANAGERS, 'sales'],
  marketing: [...MANAGERS, 'sales'],
  clients: [...MANAGERS, 'sales'],
  billing: MANAGERS,
  analytics: [...MANAGERS, 'sales', 'editor'],
  seo: [...MANAGERS, 'editor'],
  reviews: [...MANAGERS, 'sales', 'editor'],
  jobs: [...MANAGERS, 'hr'],
  applications: [...MANAGERS, 'hr'],
  posts: [...MANAGERS, 'editor'],
  projects: [...MANAGERS, 'editor'],
  media: [...MANAGERS, 'editor', 'hr'],
  users: MANAGERS,
  audit: MANAGERS,
  settings: MANAGERS,
  // commission-based marketers: applications, leads, resources, tickets / money (projects, payments, commissions, payouts, fraud log)
  partners: [...MANAGERS, 'sales'],
  partner_finance: MANAGERS,
};

export const can = (role, section) => Boolean(ACCESS[section]?.includes(role));
