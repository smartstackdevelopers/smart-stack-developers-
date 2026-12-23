/* Default texts for the Privacy, Cookie and Security policy pages. They describe what this
   website and its admin really do. Edited versions saved in the admin (Settings → Legal pages)
   replace them. Written in the simple format: ## heading, - bullet, [link](url). */

export const LEGAL_UPDATED = '2026-12-23';

export const LEGAL_PAGES = {
  privacy: {
    path: '/privacy',
    title: 'Privacy Policy',
    seo: 'How Smart Stack Developers Ltd collects, uses and protects personal data from enquiries, bookings, job applications, the newsletter and client work.',
  },
  cookies: {
    path: '/cookies',
    title: 'Cookie Policy',
    seo: 'This website uses no advertising or tracking cookies. Visits are counted without cookies. The only cookie is a sign-in cookie for staff in the admin area.',
  },
  security: {
    path: '/security',
    title: 'Security Policy',
    seo: 'How Smart Stack Developers protects the data on this website and its admin, and how to report a security problem to us.',
  },
};

export const LEGAL_DEFAULTS = {
  privacy: `## Who we are
Smart Stack Developers Ltd ("we", "us") is a company registered in England and Wales, company number 16757913, at 86-90 Paul Street, London EC2A 4NE. We are the controller of the personal data described here. For anything about your data, email [info@smartstackdevelopers.com](mailto:info@smartstackdevelopers.com).

## What we collect and why
- Enquiries and proposals: your name, email, phone, the service you are interested in, your budget, your message and whether you asked for an NDA. We use them to reply and to prepare a proposal. Lawful basis: steps you asked for before a possible contract, and our legitimate interest in answering business enquiries.
- Strategy call bookings: your name, email, company, phone, the topic and the time you chose. We use them to hold the call. Lawful basis: steps you asked for before a possible contract.
- Job applications: your name, contact details, location, the links you add, your CV and your note. We use them only to assess your application. Lawful basis: steps you asked for before a possible contract, and our legitimate interest in hiring.
- Newsletter: your email, your name if you give it, when you confirmed, which emails we sent you and which links in them you opened. Lawful basis: your consent, given by pressing the confirm link. You can withdraw it at any time with the unsubscribe link in every email.
- WhatsApp updates and call reminders: if you tick the WhatsApp box on a form, we keep your phone number, your name, when and how you agreed, and which messages we sent you. A member of our team sends each message by hand through WhatsApp (run by Meta). A call reminder is sent only for that call. Lawful basis: your consent. Reply STOP, or tell us, and we stop at once.
- Business contacts: when we write to businesses we have a real reason to contact, we keep a work email, a name, the company and its website. Lawful basis: our legitimate interest in telling businesses about our services. Every email has a one-click unsubscribe link and we stop at once.
- Clients: contact and billing details, quotes, invoices, project updates and files we share with you. Lawful basis: our contract with you, and our legal duty to keep accounting records.
- Reviews: your name, role, company, rating and words, only if you send a review and agree that we may show it. Lawful basis: your consent.
- Website visits: we count visits without cookies. We record the page, the site that sent you and whether the device is a phone or a computer. To count unique visitors we make a one-way code from your IP address and browser details mixed with a secret that changes every day. We do not store your IP address with it, and the codes are deleted after two days, so a visit cannot be linked to you.
- Security records: we keep the IP address that sent a form and a log of staff actions in the admin, to stop abuse and to investigate problems.

## Who we share it with
We do not sell personal data. We use these providers to run the website and our work, under contracts that require them to protect it:
- Vercel (hosting of this website)
- Hostinger (our server and database)
- Resend (sending email)
- Namecheap (our company mailbox)

Photos on this website are loaded from Unsplash, and some project pages show videos from YouTube (privacy-enhanced mode) or Vimeo. These services receive your IP address when they send the image or video to your browser.

Where a provider handles data outside the UK, we rely on UK adequacy regulations or the UK International Data Transfer Agreement or Addendum.

## How long we keep it
- Enquiries and bookings: up to 24 months after our last contact, unless you become a client.
- Job applications: up to 12 months after the role is filled, unless you ask us to delete them sooner.
- WhatsApp: until you say stop. We then keep your number marked "stopped", so we never message you again.
- Newsletter and business contacts: until you unsubscribe. We then keep only your email address on a "do not contact" list, so we never write to you again.
- Client records: 6 years after the end of the financial year they relate to, as UK accounting law requires.
- Visit statistics: daily totals only. The visitor codes are deleted after two days.

## Your rights
You can ask us for a copy of your data, to correct it, to delete it, to limit or object to its use, or to receive it in a portable format. Where we rely on consent, you can withdraw it at any time. Email [info@smartstackdevelopers.com](mailto:info@smartstackdevelopers.com) and we will reply within one month.

If you are unhappy with how we handle your data, you can complain to the Information Commissioner's Office at [ico.org.uk](https://ico.org.uk) or on 0303 123 1113. We would appreciate the chance to put things right first.

## Changes
We update this policy when what we do with data changes. The date at the top shows the latest version.`,

  cookies: `## The short version
This website does not use advertising, tracking or analytics cookies, so we do not ask you to accept any.

## How we count visits without cookies
We count page visits on our own server. Nothing is stored on your device. See the [Privacy Policy](/privacy) for how unique visitors are counted without identifying anyone.

## The one cookie we use
- ss_admin: a sign-in cookie set only when a member of our team signs in to the admin area. It keeps them signed in for up to 10 hours, cannot be read by page scripts, and is strictly necessary for the admin to work. Visitors to the public website never receive it.

## Content from other services
- Photos on this website come from Unsplash. Loading an image does not set cookies on this website.
- Some project pages show demo videos. YouTube videos use YouTube's privacy-enhanced mode. Vimeo, and YouTube once you press play, may set their own cookies. Their policies apply: [YouTube](https://policies.google.com/technologies/cookies) and [Vimeo](https://vimeo.com/cookie_policy).

## Your choices
You can block or delete cookies in your browser settings at any time. Blocking them does not affect the public website.

## Questions
Email [info@smartstackdevelopers.com](mailto:info@smartstackdevelopers.com).`,

  // added to the Cookie Policy while Google Analytics is switched on in the admin
  ga4: `## Google Analytics (only if you accept)
If you press Accept on the cookie question, we load Google Analytics 4 to see how visitors find and use this website. It sets these cookies:
- _ga: tells visits from different browsers apart. Kept for 2 years.
- _ga_<ID>: keeps the state of your current visit. Kept for 2 years.

Google Analytics is run by Google Ireland Limited, which processes the data for us. Data may be transferred to the United States under Google's standard contractual clauses. Read [how Google uses data from sites that use its services](https://policies.google.com/technologies/partner-sites).

If you press Reject, or your browser sends Do Not Track or Global Privacy Control, Google Analytics is never loaded. You can change your choice at any time with "Cookie settings" at the bottom of every page.`,

  security: `## How we protect this website and your data
- Every page and form uses an encrypted connection (HTTPS), and browsers are told to always use it.
- Staff sign in to the admin with their own account. Passwords are stored only as strong one-way hashes, accounts lock after repeated wrong passwords, and 2-step verification with an authenticator app is available to every account.
- Each person sees only the parts of the admin their role needs, and every change is recorded in an activity log.
- CVs and client files are kept outside the public website and can only be downloaded by signed-in staff (client files also by the client, through their private link).
- Uploaded images are re-processed before use, which strips anything hidden inside the file.
- Stored secrets, such as email account keys, are encrypted.
- Forms are protected against spam and repeated attempts.
- The database is backed up every day, and backups are kept for 14 days.

## Reporting a security problem
If you think you have found a security weakness in this website, please email [info@smartstackdevelopers.com](mailto:info@smartstackdevelopers.com) with "Security" in the subject. Tell us what you found and how to see it. We will reply within 3 business days and keep you updated while we fix it.

Please do not access or change data that is not yours, do not disrupt the service, and give us a fair time to fix the problem before telling anyone else. We will not take action against anyone who reports a problem in good faith and follows these rules.

## Client projects
For the software we build for clients, security measures are agreed in each project and covered in our proposal and contract.`,
};
