/* Article and service detail content, taken from the company's own site
   smartstackdevelopers.com (blog and service pages). Generated, then kept by hand.
   Paragraph links are written as [text](url). */

export const ARTICLE_BODIES = {
 "ai-automation-uk-sme-guide": {
  "seoTitle": "AI Automation for SMEs: 2026 Buyer Guide | Smart Stack Developers",
  "desc": "A practical guide to choosing, scoping, and governing AI automation, including data protection, security, costs, suppliers, and launch checks.",
  "blocks": [
   [
    "p",
    "AI automation is worth buying when it removes a defined operational bottleneck, has a named owner and can be checked against a clear standard. Start with one repetitive, high-volume workflow where errors are recoverable. Do not start with a company-wide chatbot or an instruction to “add AI”. A useful first project might classify incoming enquiries, draft replies for human approval, extract fields from routine documents or assemble internal reports."
   ],
   [
    "p",
    "The buying decision should combine commercial value, data protection, security and day-to-day usability. A convincing demonstration is not enough: ask how the system behaves with incomplete inputs, unusual cases and service outages."
   ],
   [
    "h2",
    "Which process should you automate first?"
   ],
   [
    "p",
    "Choose a process that staff can explain from beginning to end. Map the trigger, inputs, decisions, systems touched, output and exceptions. If nobody owns the current process, automation will usually make its ambiguity faster rather than make it better."
   ],
   [
    "p",
    "Score candidate workflows against five questions:"
   ],
   [
    "ol",
    [
     "How much repeated manual effort does the process create?",
     "Are inputs sufficiently consistent to test?",
     "Can a person verify the result before harm occurs?",
     "Is there a measurable baseline, such as handling time or rework?",
     "Can the workflow be paused and completed manually?"
    ]
   ],
   [
    "p",
    "Avoid using a first pilot for decisions with serious legal, financial, employment or safety consequences. Automated decision-making and profiling can create additional UK GDPR obligations. The [ICO guidance on AI and data protection](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/artificial-intelligence/) is a sensible starting point when personal data is involved."
   ],
   [
    "h2",
    "What should a good discovery phase produce?"
   ],
   [
    "p",
    "A paid discovery should end with decisions, not a slide deck of possibilities. Expect a process map, prioritised use case, data inventory, integration map, risk register, success measures, prototype plan and delivery estimate. It should identify which actions remain human-approved and what evidence will be logged."
   ],
   [
    "p",
    "Define acceptance criteria in ordinary language. For example: the system extracts the required fields, cites the source document, flags uncertainty, never sends externally without approval and records who approved the action. Test criteria should include invalid files, conflicting instructions, missing data and duplicate submissions."
   ],
   [
    "h2",
    "How should an SME handle data and privacy?"
   ],
   [
    "p",
    "First establish what information enters the system, where it is sent, how long it is retained and whether a supplier uses it to improve shared models. Record the lawful basis for processing personal data and provide appropriate privacy information. Minimise the data supplied: an automation rarely needs every field available in a CRM."
   ],
   [
    "p",
    "A data protection impact assessment may be required where processing is likely to create high risk. The ICO provides guidance and a [DPIA process](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/data-protection-impact-assessments/). Seek specialist advice for your circumstances rather than treating a supplier’s standard terms as compliance."
   ],
   [
    "p",
    "Your contract and architecture should answer:"
   ],
   [
    "ul",
    [
     "Which organisation is controller, processor or sub-processor?",
     "In which countries is data processed and stored?",
     "What retention and deletion controls are available?",
     "Can authorised staff inspect and correct outputs?",
     "How are incidents reported and investigated?",
     "What happens to data and configurations when the contract ends?"
    ]
   ],
   [
    "h2",
    "What security questions should you ask?"
   ],
   [
    "p",
    "AI does not replace ordinary cyber security. Require separate user accounts, least-privilege access, multi-factor authentication where supported, encrypted transport, protected secrets, audit logs, dependency updates and tested backups. Integrations should receive only the permissions needed for their task."
   ],
   [
    "p",
    "Ask the supplier to explain prompt-injection risks, malicious file handling and how untrusted content is separated from system instructions. The [NCSC guidance on secure AI system development](https://www.ncsc.gov.uk/collection/guidelines-secure-ai-system-development) covers secure design, development, deployment and operation. The NCSC’s [Cyber Essentials guidance](https://www.ncsc.gov.uk/cyberessentials/overview) also provides a practical baseline for common technical controls."
   ],
   [
    "h2",
    "How much should AI automation cost?"
   ],
   [
    "p",
    "Treat any range as a planning estimate that requires a scoped quote. A narrow prototype may be planned in the low thousands of pounds, while a production workflow with several integrations, security controls, a management interface and ongoing support can move into tens of thousands. Complex platforms can cost more."
   ],
   [
    "p",
    "The important variables are discovery effort, number and quality of integrations, data preparation, user interface needs, model usage, testing, assurance, hosting, monitoring and support. Compare total ownership cost, not only build cost. Include usage charges, maintenance, supplier subscriptions, staff review time and the cost of switching."
   ],
   [
    "p",
    "Request a staged proposal with assumptions and exit points. A fixed price is meaningful only when scope and acceptance tests are clear. Where uncertainty is material, fund discovery first and price delivery from its evidence."
   ],
   [
    "h2",
    "How do you evaluate an AI supplier?"
   ],
   [
    "p",
    "Ask for a live walkthrough of a comparable workflow and its failure handling, but do not expect access to another client’s confidential system. The supplier should be able to discuss trade-offs rather than promise perfect accuracy."
   ],
   [
    "h3",
    "Supplier checklist"
   ],
   [
    "ul",
    [
     "Defines the business baseline and success measure before building",
     "Explains model, hosting and integration choices in plain English",
     "Documents data flows, sub-processors and retention",
     "Includes human review and a manual fallback",
     "Tests ordinary, edge and hostile inputs",
     "Provides logs, monitoring and incident ownership",
     "States what your business owns and can export",
     "Separates one-off fees from recurring costs",
     "Includes support response expectations and change control"
    ]
   ],
   [
    "h2",
    "What should happen before launch?"
   ],
   [
    "p",
    "Run a controlled pilot with representative users and real-world examples that have been lawfully prepared. Compare results with the agreed baseline. Review false positives and false negatives separately because their business consequences differ."
   ],
   [
    "p",
    "Before release, assign a process owner, technical owner and incident contact. Set thresholds for escalation, usage limits and a kill switch. Train staff on what the system can and cannot do. Schedule an early review after launch, then regular checks for changed inputs, model behaviour, costs and user workarounds."
   ],
   [
    "h2",
    "Frequently asked questions"
   ],
   [
    "h3",
    "Does an SME need its own AI model?"
   ],
   [
    "p",
    "Usually not. Many useful automations combine a managed model with your rules, approved knowledge and existing systems. Dedicated hosting may be justified by security, performance or contractual requirements, but it adds operational work."
   ],
   [
    "h3",
    "Can AI send customer messages automatically?"
   ],
   [
    "p",
    "It can, but start with human approval. Move to limited automatic sending only after testing, monitoring and clear rules for sensitive or uncertain cases."
   ],
   [
    "h3",
    "Who owns an AI automation?"
   ],
   [
    "p",
    "Contract terms differ. Specify ownership and licences for source code, prompts, workflows, documentation, data and generated outputs. Also require practical export and transition arrangements."
   ],
   [
    "h3",
    "How quickly can a pilot launch?"
   ],
   [
    "p",
    "A contained pilot may take weeks, but integration access, data quality, approvals and testing often determine the schedule. A supplier should confirm timing only after scoping."
   ],
   [
    "h2",
    "Sources"
   ],
   [
    "ul",
    [
     "[ICO: Artificial intelligence and data protection](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/artificial-intelligence/)",
     "[ICO: Data protection impact assessments](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/data-protection-impact-assessments/)",
     "[NCSC: Guidelines for secure AI system development](https://www.ncsc.gov.uk/collection/guidelines-secure-ai-system-development)",
     "[GOV.UK: AI regulation white paper](https://www.gov.uk/government/publications/ai-regulation-a-pro-innovation-approach)"
    ]
   ]
  ],
  "faqs": [
   [
    "Does an SME need its own AI model?",
    "Usually not. Many useful automations combine a managed model with your rules, approved knowledge and existing systems. Dedicated hosting may be justified by security, performance or contractual requirements, but it adds operational work."
   ],
   [
    "Can AI send customer messages automatically?",
    "It can, but start with human approval. Move to limited automatic sending only after testing, monitoring and clear rules for sensitive or uncertain cases."
   ],
   [
    "Who owns an AI automation?",
    "Contract terms differ. Specify ownership and licences for source code, prompts, workflows, documentation, data and generated outputs. Also require practical export and transition arrangements."
   ],
   [
    "How quickly can a pilot launch?",
    "A contained pilot may take weeks, but integration access, data quality, approvals and testing often determine the schedule. A supplier should confirm timing only after scoping."
   ]
  ]
 },
 "website-development-cost-uk": {
  "seoTitle": "Website Development Cost: 2026 Planning Guide | Smart Stack Developers",
  "desc": "Plan a website budget with realistic estimate bands, scope variables, supplier questions, accessibility, security, and total ownership costs.",
  "blocks": [
   [
    "p",
    "A UK business website can require anything from a few thousand pounds for a focused brochure site to tens of thousands for a bespoke, content-rich or integrated platform. Those are planning estimates, not market prices or quotations. The reliable number comes from a scoped quote covering pages, content, design, functionality, integrations, migration, accessibility, testing and post-launch support."
   ],
   [
    "p",
    "Budget should follow the job the website must do. A five-page credibility site, a lead-generation site with a CMS and an account portal are different products even if all three are called “a website”."
   ],
   [
    "h2",
    "What outcome are you buying?"
   ],
   [
    "p",
    "Write a one-page brief before asking for prices. Name the audiences, their priority tasks and the business action you want them to take. Include current problems, required launch date, internal decision-makers and any immovable technical or regulatory constraints."
   ],
   [
    "p",
    "Useful success measures might include qualified enquiry completion, successful recruitment applications, reduced support requests or the proportion of important pages that meet agreed performance and accessibility checks. Traffic alone does not show that a site is useful."
   ],
   [
    "p",
    "Separate requirements into must-have for launch, should-have soon and later possibilities. This lets suppliers propose a credible first release without quietly removing essentials."
   ],
   [
    "h2",
    "What planning ranges are reasonable?"
   ],
   [
    "p",
    "For early budgeting only, a template-led brochure website might sit around £2,000–£7,000; a custom marketing website with research, tailored design, CMS, migration and careful testing might sit around £7,000–£25,000; and a complex site with accounts, substantial integrations, multilingual content or bespoke application behaviour may start around £25,000 and rise materially."
   ],
   [
    "p",
    "These are broad planning bands, exclude or include VAT depending on the supplier, and require a scoped quote. They are not a tariff. Geography alone does not determine cost, and a higher quote is not automatically better."
   ],
   [
    "p",
    "Ask every supplier to state:"
   ],
   [
    "ul",
    [
     "Deliverables and excluded work",
     "Number of templates or page types, not merely page count",
     "Content writing, entry and migration responsibilities",
     "Revision and approval process",
     "Third-party licence and usage charges",
     "Hosting, maintenance and support costs",
     "Assumptions about integrations and supplied data",
     "Acceptance criteria and warranty period"
    ]
   ],
   [
    "h2",
    "Which variables change the quote most?"
   ],
   [
    "p",
    "Content is a frequent hidden cost. Rewriting service pages, sourcing evidence, obtaining photography, producing case studies and migrating years of articles can exceed the effort of coding the templates. Decide who writes, reviews and enters each item."
   ],
   [
    "p",
    "Custom interaction and integrations also increase discovery and testing. A CRM form that creates records, assigns consent and handles failures needs more work than an email form. Ecommerce adds products, tax, fulfilment, payment, refunds and transactional communications. Membership adds identity, permissions, account recovery and personal-data controls."
   ],
   [
    "p",
    "Other variables include stakeholder count, legacy quality, multilingual workflows, design originality, analytics, cookie controls, search, calculators and external approval requirements."
   ],
   [
    "h2",
    "Should you choose a template or custom build?"
   ],
   [
    "p",
    "A good template can suit a small organisation with standard content and a limited budget. Check whether it supports your content structure, brand, accessibility and performance without many plugins or overrides. “Customised” may mean colours applied to a standard theme, so ask what is actually unique."
   ],
   [
    "p",
    "A custom design is useful where differentiation, complex journeys or a scalable component system matters. Bespoke functionality is justified when standard products cannot support a valuable process. Custom should not mean undocumented or dependent on one developer."
   ],
   [
    "p",
    "Choose the least complex approach that meets the validated need and leaves a sensible route for change."
   ],
   [
    "h2",
    "What quality standards belong in the brief?"
   ],
   [
    "p",
    "Accessibility should be planned from research through content and testing, not added at the end. Use [WCAG 2.2](https://www.w3.org/TR/WCAG22/) as the technical reference and state the intended conformance level. Automated checks help but do not replace keyboard, screen-reader and human review. Public-sector organisations have specific UK accessibility duties; [GOV.UK accessibility requirements](https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps) explain that context."
   ],
   [
    "p",
    "Require secure development, supported dependencies, backups and a clear patching owner. The [NCSC guidance for small organisations](https://www.ncsc.gov.uk/collection/small-business-guide) provides a practical security baseline."
   ],
   [
    "p",
    "For search, insist on crawlable content, meaningful page titles, redirects for changed URLs, a sitemap and measurement setup. Google’s [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) describes durable fundamentals without promising rankings."
   ],
   [
    "h2",
    "What are the ongoing costs?"
   ],
   [
    "p",
    "Launch is the start of ownership. Annual budgeting may include domain renewal, hosting, CDN, premium software, analytics or consent tools, security updates, backups, monitoring, content changes, accessibility reviews and support. Ecommerce and high-traffic services may add transaction or usage fees."
   ],
   [
    "p",
    "Ask for a three-year ownership view. Clarify whether support is a retainer, prepaid allowance or time and materials. Define response targets separately from resolution times. Ensure your organisation controls the domain and has administrative access to hosting, source code, analytics and third-party accounts."
   ],
   [
    "p",
    "Beware a low build price tied to an unclear proprietary subscription or no migration route. Equally, do not pay for enterprise infrastructure a small brochure site does not need."
   ],
   [
    "h2",
    "How should quotes be compared?"
   ],
   [
    "p",
    "Create a comparison against your brief, not a single price column. One proposal may include research, copy support and migration while another assumes finished content and an approved design. Resolve those differences before selection."
   ],
   [
    "h3",
    "Quote review checklist"
   ],
   [
    "ul",
    [
     "Scope maps to priority user journeys",
     "Content ownership and migration are explicit",
     "Mobile, browser and device coverage is defined",
     "Accessibility target and testing method are stated",
     "Performance, analytics and SEO foundations are included",
     "Security, backups and update ownership are clear",
     "Source code and account ownership are documented",
     "Milestones depend on tangible deliverables",
     "Change requests have an agreed process",
     "Recurring fees and exit arrangements are visible"
    ]
   ],
   [
    "h2",
    "What should happen before work starts?"
   ],
   [
    "p",
    "Confirm one accountable client lead and a realistic review timetable. Give the supplier access to analytics, brand assets, existing content and subject experts. Identify legal review needs early."
   ],
   [
    "p",
    "Agree how acceptance works. Rather than “modern and fast”, specify supported journeys, content types and measurable checks. Keep a written decision log. If discovery reveals major uncertainty, re-scope before committing the entire build budget."
   ],
   [
    "h2",
    "Frequently asked questions"
   ],
   [
    "h3",
    "How long does a business website take?"
   ],
   [
    "p",
    "A focused site can take several weeks; a substantial custom site can take months. Content readiness, feedback and integrations often control the timetable. Request a schedule based on your actual scope."
   ],
   [
    "h3",
    "Is hosting included in website development?"
   ],
   [
    "p",
    "Sometimes. Ask who contracts with the host, what environments and backups are included, and how charges can change with usage."
   ],
   [
    "h3",
    "Do I need an ongoing maintenance plan?"
   ],
   [
    "p",
    "Someone must own updates, monitoring and recovery. That may be your team, a supplier or both. The responsibility matters more than the label."
   ],
   [
    "h3",
    "Can a supplier guarantee Google rankings?"
   ],
   [
    "p",
    "No supplier controls organic rankings. Buy sound technical foundations, useful content and transparent measurement, not guaranteed positions."
   ],
   [
    "h2",
    "Sources"
   ],
   [
    "ul",
    [
     "[W3C: Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)",
     "[GOV.UK: Accessibility requirements for public-sector websites and apps](https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps)",
     "[Google Search Central: SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)",
     "[NCSC: Small Business Guide](https://www.ncsc.gov.uk/collection/small-business-guide)"
    ]
   ]
  ],
  "faqs": [
   [
    "How long does a business website take?",
    "A focused site can take several weeks; a substantial custom site can take months. Content readiness, feedback and integrations often control the timetable. Request a schedule based on your actual scope."
   ],
   [
    "Is hosting included in website development?",
    "Sometimes. Ask who contracts with the host, what environments and backups are included, and how charges can change with usage."
   ],
   [
    "Do I need an ongoing maintenance plan?",
    "Someone must own updates, monitoring and recovery. That may be your team, a supplier or both. The responsibility matters more than the label."
   ],
   [
    "Can a supplier guarantee Google rankings?",
    "No supplier controls organic rankings. Buy sound technical foundations, useful content and transparent measurement, not guaranteed positions."
   ]
  ]
 },
 "bespoke-software-vs-saas": {
  "seoTitle": "Bespoke Software vs SaaS: Buyer Guide 2026 | Smart Stack Developers",
  "desc": "Compare bespoke software and SaaS using process fit, cost, ownership, security, integration, exit risk, and a practical decision checklist.",
  "blocks": [
   [
    "p",
    "Choose SaaS when your process is common, the product fits without damaging workarounds and speed matters more than uniqueness. Choose bespoke software when a distinctive or complex process creates meaningful value, existing products cannot support it economically and you can fund long-term ownership. Many UK businesses should use a hybrid: proven SaaS for commodity functions, integrations between systems and custom software only around the part that differentiates them."
   ],
   [
    "p",
    "The decision is not “cheap subscription versus expensive build”. Compare whole-life cost, process fit, delivery risk, data control, change speed and exit options over a realistic period."
   ],
   [
    "h2",
    "Is the process genuinely distinctive?"
   ],
   [
    "p",
    "Payroll, email, video calls and standard bookkeeping are rarely sensible bespoke builds. Mature products spread compliance, security and product development costs across many customers. Your team benefits from established workflows and updates."
   ],
   [
    "p",
    "Custom software becomes plausible when the process itself is a source of advantage or when fragmented tools create material delay, rekeying and errors. Examples include specialist quoting, field operations, customer self-service tied to unusual rules or an internal workflow across several legacy systems."
   ],
   [
    "p",
    "Document the process before choosing technology. Remove unnecessary approvals and duplicated steps first. Otherwise you may spend money preserving a poor workflow in code."
   ],
   [
    "h2",
    "How do you test SaaS fit?"
   ],
   [
    "p",
    "Run a time-boxed trial with representative users and realistic scenarios. Demonstrations tend to follow the product’s best path; trials expose permissions, reporting, imports and exceptions."
   ],
   [
    "p",
    "Build a requirements matrix with four levels: essential, high value, optional and excluded. Test essential requirements directly. Record where the product needs configuration, another subscription, an integration or a manual workaround. A minor workaround used twice a year differs from one affecting every order."
   ],
   [
    "p",
    "Check:"
   ],
   [
    "ul",
    [
     "Role and permission granularity",
     "Import, export and deletion methods",
     "API coverage and usage limits",
     "Audit history and reporting",
     "UK-relevant tax, currency or address needs",
     "Accessibility and mobile use",
     "Support hours and incident communication",
     "Product roadmap dependence",
     "Contract renewal and price-change terms"
    ]
   ],
   [
    "p",
    "Avoid selecting primarily by feature count. Unused features can increase complexity and training."
   ],
   [
    "h2",
    "When does bespoke software make commercial sense?"
   ],
   [
    "p",
    "Build a simple value case. Estimate current handling effort, delay, avoidable rework, lost opportunities and supplier costs. Then describe the change a first release can create. Use ranges where evidence is uncertain and avoid treating every saved minute as cash automatically returned to the business."
   ],
   [
    "p",
    "A bespoke project should have an executive owner, operational product owner and regular access to end users. It also needs a budget beyond first launch. Software requires monitoring, support, security maintenance, dependency updates and iterative improvement."
   ],
   [
    "p",
    "Start with the smallest end-to-end release that creates value. A narrow working workflow gives better evidence than a year-long attempt to replace every system simultaneously."
   ],
   [
    "h2",
    "How should costs be compared?"
   ],
   [
    "p",
    "For SaaS, model licence tiers, user growth, implementation, configuration, migration, integrations, training, support and likely add-ons. Include the operational cost of workarounds and future export."
   ],
   [
    "p",
    "For bespoke software, early planning might range from tens of thousands of pounds for a focused application to substantially more for a multi-role platform with complex integrations and assurance requirements. This is only a planning frame and requires a scoped quote. Delivery cost depends on discovery, workflows, roles, interfaces, migration, integrations, security, testing and support."
   ],
   [
    "p",
    "Compare three- to five-year scenarios and make assumptions visible. Do not assume the custom system has no ongoing cost after launch or that SaaS subscription prices remain unchanged. Use sensitivity cases for user growth, change demand and integration complexity."
   ],
   [
    "h2",
    "Who controls the data and intellectual property?"
   ],
   [
    "p",
    "With either route, identify the controller and processors for personal data, where data is held, applicable retention and how data subjects’ rights are supported. The [ICO accountability framework](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/) helps organisations structure governance."
   ],
   [
    "p",
    "For SaaS, inspect export formats, API access and deletion after termination. An export that cannot recreate relationships or attachments may not be a practical exit route."
   ],
   [
    "p",
    "For bespoke work, the contract should address ownership or licensing of source code, pre-existing components, documentation, designs, infrastructure and deployment scripts. Your desired commercial position must be explicit; paying for development does not by itself answer every intellectual-property question. Obtain legal advice for the agreement."
   ],
   [
    "h2",
    "Which security questions matter?"
   ],
   [
    "p",
    "Security depends on implementation and operation, not whether a product is custom or subscribed. A SaaS provider may have a mature security team, while a poorly configured account can still expose data. A custom system gives design control but leaves you responsible for funding controls and maintenance."
   ],
   [
    "p",
    "Review authentication, multi-factor support, least privilege, encryption, logging, backup recovery, vulnerability management, incident reporting and supplier access. The [NCSC Software Security Code of Practice](https://www.gov.uk/government/publications/software-security-code-of-practice) sets out principles for secure software products. For cloud services, use the [NCSC cloud security principles](https://www.ncsc.gov.uk/collection/cloud/the-cloud-security-principles) to structure due diligence."
   ],
   [
    "p",
    "Risk should determine the depth of assurance. A public brochure tool and a system holding sensitive client records should not receive identical procurement checks."
   ],
   [
    "h2",
    "Could integration be the better answer?"
   ],
   [
    "p",
    "Often. Connecting existing systems can remove duplicate entry while retaining mature capabilities. Integration still requires ownership: APIs change, credentials expire, records conflict and failures need monitoring."
   ],
   [
    "p",
    "Consider a lightweight custom layer that coordinates SaaS products, provides a single task view or enforces business rules. This can reduce initial scope, but test the total subscriptions and dependencies. A chain of five products is not automatically simpler than one tailored system."
   ],
   [
    "h2",
    "Decision checklist"
   ],
   [
    "ul",
    [
     "The target process is documented and simplified",
     "Essential requirements have been tested, not assumed",
     "Workaround frequency and impact are understood",
     "Three- to five-year cost assumptions are visible",
     "Data flow, retention and exit are documented",
     "Security assurance matches business risk",
     "Integration limits and failure ownership are known",
     "Bespoke ownership and licensing terms are explicit",
     "A named product owner has time to participate",
     "The first release has measurable acceptance criteria"
    ]
   ],
   [
    "h2",
    "Frequently asked questions"
   ],
   [
    "h3",
    "Is bespoke software always more flexible?"
   ],
   [
    "p",
    "It can be changed to fit your priorities, but every change requires design, delivery and maintenance. Flexibility depends on architecture, documentation and continued capability."
   ],
   [
    "h3",
    "Is SaaS always faster to launch?"
   ],
   [
    "p",
    "Usually for standard needs, but migration, configuration, procurement and integration can still take time. Validate with a trial and implementation plan."
   ],
   [
    "h3",
    "Can we switch from SaaS to bespoke later?"
   ],
   [
    "p",
    "Yes, if data can be exported and the transition is planned. Preserve clean data, documented processes and integration knowledge from the start."
   ],
   [
    "h3",
    "Should we build an MVP?"
   ],
   [
    "p",
    "Build a minimum viable product only when it tests a commercial or operational assumption. It still needs adequate security, privacy and reliability for its users."
   ],
   [
    "h2",
    "Sources"
   ],
   [
    "ul",
    [
     "[ICO: Accountability and governance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/)",
     "[GOV.UK: Software Security Code of Practice](https://www.gov.uk/government/publications/software-security-code-of-practice)",
     "[NCSC: Cloud security principles](https://www.ncsc.gov.uk/collection/cloud/the-cloud-security-principles)",
     "[CMA: Buying online as a business](https://www.gov.uk/government/publications/buying-online-as-a-business)"
    ]
   ]
  ],
  "faqs": [
   [
    "Is bespoke software always more flexible?",
    "It can be changed to fit your priorities, but every change requires design, delivery and maintenance. Flexibility depends on architecture, documentation and continued capability."
   ],
   [
    "Is SaaS always faster to launch?",
    "Usually for standard needs, but migration, configuration, procurement and integration can still take time. Validate with a trial and implementation plan."
   ],
   [
    "Can we switch from SaaS to bespoke later?",
    "Yes, if data can be exported and the transition is planned. Preserve clean data, documented processes and integration knowledge from the start."
   ],
   [
    "Should we build an MVP?",
    "Build a minimum viable product only when it tests a commercial or operational assumption. It still needs adequate security, privacy and reliability for its users."
   ]
  ]
 },
 "seo-aeo-geo-uk-business-guide": {
  "seoTitle": "SEO, AEO and GEO: 2026 Search Guide | Smart Stack Developers",
  "desc": "A practical guide to SEO, answer-engine optimisation, and generative-engine visibility, grounded in helpful content and technical basics.",
  "blocks": [
   [
    "p",
    "UK businesses do not need three disconnected strategies for SEO, answer engines and generative search. They need accessible, crawlable pages that answer genuine customer questions, demonstrate first-hand expertise, identify the business clearly and earn trustworthy references. SEO remains the foundation. AEO describes making answers easy to understand and reuse; GEO is a useful planning label for visibility in generative experiences, but neither creates a guaranteed placement."
   ],
   [
    "p",
    "Focus on helping a defined audience make a decision. Do not create near-duplicate pages for every keyword variation or promise that special formatting will force an AI system to cite you."
   ],
   [
    "h2",
    "What do SEO, AEO and GEO actually mean?"
   ],
   [
    "p",
    "Search engine optimisation improves how search systems discover, understand and present a site, while improving the experience after a person arrives. It includes technical access, information architecture, content, reputation and measurement."
   ],
   [
    "p",
    "Answer-engine optimisation emphasises direct, well-structured responses to questions. This can help conventional search features, voice interfaces and on-site search. Generative-engine optimisation is commonly used for efforts to make a brand and its information understandable in AI-generated responses."
   ],
   [
    "p",
    "These labels overlap. All benefit from accurate facts, clear entities, original evidence, descriptive headings and maintained pages. Search systems change, so base investment on assets customers value even when a particular result format disappears."
   ],
   [
    "h2",
    "What should you fix first?"
   ],
   [
    "p",
    "Start with indexability and user journeys. Confirm important pages return a successful response, are linked internally, work without blocked resources and have unique titles and main headings. Remove accidental no-index instructions, redirect obsolete URLs and submit a sitemap through Search Console where appropriate."
   ],
   [
    "p",
    "Use [Google Search Central’s SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) as a baseline. Google’s documentation explains that meeting requirements does not guarantee crawling, indexing or serving, so forecasts should be framed as scenarios rather than promises."
   ],
   [
    "p",
    "Improve speed where it affects users, but do not reduce SEO to one performance score. Navigation, mobile layout, readability and accessibility affect whether visitors can complete tasks. Use [WCAG 2.2](https://www.w3.org/TR/WCAG22/) to guide accessible structure and interaction."
   ],
   [
    "h2",
    "How do you build content around buyer questions?"
   ],
   [
    "p",
    "Interview sales, support and delivery teams. Collect the questions customers ask before purchase, objections that delay decisions and terminology customers use. Group them by intent: understanding a problem, comparing approaches, estimating cost, assessing risk and selecting a supplier."
   ],
   [
    "p",
    "For each priority topic, publish the best page for the task. Open with a qualified answer, then explain variables, trade-offs and next steps. Include who the advice is for, author or reviewer information, dates and a clear way to contact the business."
   ],
   [
    "p",
    "Originality does not require a surprising opinion. Useful original material includes a process diagram, decision checklist, anonymised lessons, worked example, policy explanation or data from your own properly described research. Never invent experience or statistics."
   ],
   [
    "h3",
    "Content quality checklist"
   ],
   [
    "ul",
    [
     "Answers the main question near the start",
     "Distinguishes facts, estimates and opinions",
     "Explains UK-specific context where relevant",
     "Names the author or accountable organisation",
     "Links claims to authoritative primary sources",
     "Uses descriptive headings and meaningful link text",
     "Includes practical steps, limitations and edge cases",
     "Has a review date and an owner",
     "Avoids repetitive keyword variants"
    ]
   ],
   [
    "h2",
    "What helps answer and generative systems understand a page?"
   ],
   [
    "p",
    "Use plain sentences, logical headings, concise definitions and consistent names for organisations, products and places. Tables can help comparisons when genuinely needed, but ordinary prose and lists are often more accessible. Add structured data only when it accurately represents visible content and follows the applicable specification."
   ],
   [
    "p",
    "Google’s [structured data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) make clear that correct markup does not guarantee a rich result. Do not mark ordinary marketing copy as reviews, FAQs or other types merely to seek enhanced display."
   ],
   [
    "p",
    "Support important claims with primary sources. Make your organisation’s address, service area, contact routes, policies and credentials consistent. For local discovery, maintain accurate business listings and useful location information rather than mass-producing thin town pages."
   ],
   [
    "p",
    "There is no dependable hidden file, prompt or schema that guarantees inclusion in generated answers. Make content technically available and worth citing, then measure observable results."
   ],
   [
    "h2",
    "How should regulated or sensitive topics be handled?"
   ],
   [
    "p",
    "Health, finance, legal and safety content demands stronger review. Identify qualified reviewers, describe limitations and link to official guidance. Avoid presenting general content as personalised advice."
   ],
   [
    "p",
    "If analytics, forms or personalisation process personal data, provide appropriate transparency and controls. The [ICO guide to data protection](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/) is the primary UK reference. Search visibility does not override privacy, consumer protection or advertising rules."
   ],
   [
    "p",
    "The CMA’s [guidance on online reviews](https://www.gov.uk/government/publications/online-reviews-and-endorsements-advice-for-businesses) is relevant when publishing testimonials or incentivised endorsements. Do not create fake reviews or conceal incentives."
   ],
   [
    "h2",
    "How do you earn credible mentions?"
   ],
   [
    "p",
    "Create something another organisation has a reason to reference: a useful tool, clear policy explainer, original dataset, local resource, technical library or expert contribution. Then conduct targeted outreach to relevant journalists, associations, partners and resource owners."
   ],
   [
    "p",
    "Avoid buying bulk links, exchanging links at scale or placing low-quality guest articles. These create little customer value and can conflict with search-engine spam policies. Digital PR should be truthful and proportionate; a mention without a link can still build awareness."
   ],
   [
    "h2",
    "What should you measure?"
   ],
   [
    "p",
    "Track business outcomes alongside search indicators. Useful measures include qualified leads, assisted conversions, calls, sign-ups and revenue where attribution is appropriate. Search Console can show queries, pages, countries and device patterns, while analytics can show on-site journeys subject to your consent setup."
   ],
   [
    "p",
    "For answer and generative visibility, maintain a small set of representative questions and manually review whether the brand appears, the context and whether cited pages receive visits. Results can vary by system, user and time, so do not report a single prompt test as market share."
   ],
   [
    "p",
    "Record branded search interest, referral traffic from identifiable AI services, citations discovered and conversions. Treat absent referral data cautiously because platforms and browsers do not always pass complete information."
   ],
   [
    "h2",
    "A 90-day practical plan"
   ],
   [
    "h3",
    "Days 1–30"
   ],
   [
    "ul",
    [
     "Confirm indexability, analytics and conversion events",
     "Fix critical crawling, redirect and canonical issues",
     "Interview customer-facing teams",
     "Map priority questions to existing pages",
     "Select pages needing expert review"
    ]
   ],
   [
    "h3",
    "Days 31–60"
   ],
   [
    "ul",
    [
     "Improve the highest-value service and comparison pages",
     "Publish two or three genuinely useful buyer resources",
     "Add author, review date and primary references",
     "Improve internal links and navigation",
     "Correct structured data that does not match visible content"
    ]
   ],
   [
    "h3",
    "Days 61–90"
   ],
   [
    "ul",
    [
     "Promote the strongest resource to relevant organisations",
     "Review queries, leads and user behaviour",
     "Test representative answer-engine questions",
     "Update weak or overlapping pages",
     "Set a quarterly content review schedule"
    ]
   ],
   [
    "h2",
    "Frequently asked questions"
   ],
   [
    "h3",
    "Is GEO replacing SEO?"
   ],
   [
    "p",
    "No. Generative discovery changes some interfaces, but crawlability, useful content and credible references remain foundational. Build for customers across several discovery routes."
   ],
   [
    "h3",
    "Should every page contain an FAQ?"
   ],
   [
    "p",
    "No. Include FAQs only when they answer real follow-up questions more clearly than the main body. Repeated generic FAQs add noise."
   ],
   [
    "h3",
    "Can schema guarantee an AI citation?"
   ],
   [
    "p",
    "No. Structured data can clarify eligible page information, but no standard markup guarantees a rich result or generative citation."
   ],
   [
    "h3",
    "How long will results take?"
   ],
   [
    "p",
    "Timing varies with technical condition, competition, demand, content quality and promotion. Ask for leading indicators and scenario-based expectations, not a guaranteed deadline."
   ],
   [
    "h2",
    "Sources"
   ],
   [
    "ul",
    [
     "[Google Search Central: SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)",
     "[Google Search Central: Structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)",
     "[W3C: Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)",
     "[ICO: Data protection guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/)",
     "[CMA: Online reviews and endorsements](https://www.gov.uk/government/publications/online-reviews-and-endorsements-advice-for-businesses)"
    ]
   ]
  ],
  "faqs": [
   [
    "Is GEO replacing SEO?",
    "No. Generative discovery changes some interfaces, but crawlability, useful content and credible references remain foundational. Build for customers across several discovery routes."
   ],
   [
    "Should every page contain an FAQ?",
    "No. Include FAQs only when they answer real follow-up questions more clearly than the main body. Repeated generic FAQs add noise."
   ],
   [
    "Can schema guarantee an AI citation?",
    "No. Structured data can clarify eligible page information, but no standard markup guarantees a rich result or generative citation."
   ],
   [
    "How long will results take?",
    "Timing varies with technical condition, competition, demand, content quality and promotion. Ask for leading indicators and scenario-based expectations, not a guaranteed deadline."
   ]
  ]
 },
 "digital-marketing-social-media-cost-uk": {
  "seoTitle": "Digital Marketing and Social Media Cost 2026 | Smart Stack Developers",
  "desc": "Plan a digital marketing budget with scoped estimate ranges, channel variables, ad spend, measurement, consumer rules, and supplier questions.",
  "blocks": [
   [
    "p",
    "A small UK business might plan from roughly £1,000–£3,000 per month for a focused retained marketing service, while a broader programme involving strategy, frequent original content, several channels, paid-media management and detailed reporting can require £3,000–£10,000 or more per month. Advertising spend, major production, website work and specialist tools may be separate. These are planning estimates only; every business needs a scoped quote based on goals, channels, volume, complexity and internal contribution."
   ],
   [
    "p",
    "Do not buy a number of posts in isolation. Buy an accountable plan connecting audience, message, distribution, response handling and measurement."
   ],
   [
    "h2",
    "What are you trying to achieve?"
   ],
   [
    "p",
    "Choose one primary commercial objective for the next planning period: qualified enquiries, online sales, event attendance, recruitment, retention or awareness in a defined audience. Different goals require different channels and evidence."
   ],
   [
    "p",
    "Describe the audience using buying situation and needs, not only age or job title. What triggers action? Who influences the decision? What evidence reduces risk? What prevents conversion after someone clicks?"
   ],
   [
    "p",
    "Set a baseline before work begins. Record current lead sources, conversion definitions, average sales cycle and known data gaps. Avoid promising exact revenue from channels where tracking is partial or the sale occurs offline."
   ],
   [
    "h2",
    "What do common service levels include?"
   ],
   [
    "p",
    "A light-touch arrangement may cover one or two channels, a monthly content plan, supplied assets, scheduling, basic community handling and a short report. It suits a business with a clear proposition and staff who can provide expertise quickly."
   ],
   [
    "p",
    "A mid-level programme may add channel strategy, original copy and design, regular video editing, campaign planning, paid-media management, landing-page advice and deeper optimisation. A comprehensive programme may involve research, photography or video production, several specialists, conversion work, marketing automation and executive reporting."
   ],
   [
    "p",
    "Price depends on output and responsibility. Four expert interviews turned into useful content may be more valuable and labour-intensive than twenty generic posts. Ask how research, approvals, revisions and comments are handled."
   ],
   [
    "h2",
    "How should you budget for paid media?"
   ],
   [
    "p",
    "Separate media spend from management fees and creative production. Media spend goes to the platform; management covers setup, targeting, testing, monitoring and reporting. Creative covers copy, design, photography, video or landing pages."
   ],
   [
    "p",
    "An early test budget must be large enough to produce useful evidence for the audience and sales cycle, but there is no universal minimum. The supplier should explain the assumptions behind its recommendation, likely learning period and stop conditions. Treat forecasts as scenarios, not guarantees."
   ],
   [
    "p",
    "Confirm who owns advertising accounts, pixels, audiences, creative files and historic data. Your organisation should normally retain administrative control and grant the supplier appropriate access. Set spending limits and require approval for material changes."
   ],
   [
    "h2",
    "Which variables move the cost?"
   ],
   [
    "p",
    "The main variables are channel count, publishing frequency, format, research depth, on-location production, community-management hours, response expectations, paid-campaign complexity, languages, regulated claims, stakeholder approvals and reporting."
   ],
   [
    "p",
    "Hidden effort often appears in:"
   ],
   [
    "ul",
    [
     "Chasing internal experts and approvals",
     "Reworking weak source material",
     "Moderating evenings or weekends",
     "Producing accessible captions and transcripts",
     "Adapting creative for several placements",
     "Building landing pages and tracking",
     "Cleaning CRM data",
     "Responding to sensitive complaints"
    ]
   ],
   [
    "p",
    "Decide what your team will supply and by when. A lower retainer that assumes finished photography and same-day approvals is not comparable with a full-service proposal."
   ],
   [
    "h2",
    "What legal and platform responsibilities matter?"
   ],
   [
    "p",
    "Marketing claims should be truthful, clear and capable of substantiation. The [CMA Green Claims Code](https://www.gov.uk/government/publications/green-claims-code-making-environmental-claims) is relevant to environmental claims, while the CMA’s [online reviews guidance](https://www.gov.uk/government/publications/online-reviews-and-endorsements-advice-for-businesses) addresses reviews and endorsements. Sector-specific advertising rules may also apply."
   ],
   [
    "p",
    "Paid, gifted or otherwise incentivised endorsements must be appropriately disclosed. Do not ask a supplier to manufacture reviews, conceal sponsorship or imitate customers."
   ],
   [
    "p",
    "Direct marketing and tracking can involve UK GDPR and the Privacy and Electronic Communications Regulations. The [ICO direct marketing guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/) explains responsibilities across email, messages and online advertising. Obtain advice for your campaign and technology rather than copying another site’s consent setup."
   ],
   [
    "h2",
    "What should good reporting contain?"
   ],
   [
    "p",
    "A useful report answers what happened, why it may have happened, what was learned and what changes next. It distinguishes platform-reported results from verified business outcomes and notes tracking limitations."
   ],
   [
    "p",
    "Agree a small measurement hierarchy:"
   ],
   [
    "ol",
    [
     "Business outcomes, such as accepted leads or sales",
     "Conversion actions, such as completed forms or calls",
     "Quality indicators, such as landing-page engagement",
     "Distribution indicators, such as reach or impressions"
    ]
   ],
   [
    "p",
    "Follower count and engagement rate can provide context but should not replace commercial measures. Avoid combining unlike platform metrics into a misleading total."
   ],
   [
    "p",
    "Where feasible, use consistent campaign naming, CRM source capture and call tracking with suitable privacy controls. Review lead quality with sales staff, because an advertising platform cannot know whether an enquiry became a suitable opportunity unless reliable data is returned."
   ],
   [
    "h2",
    "How do you compare suppliers?"
   ],
   [
    "p",
    "Ask each supplier to respond to the same brief and budget context. Look for clear choices and exclusions. A proposal listing every channel without prioritisation is not necessarily comprehensive; it may be unfocused."
   ],
   [
    "p",
    "Request examples of process and reporting, not confidential client data or unverified performance claims. Meet the people who will do the work. Clarify whether senior staff shown during the pitch remain involved."
   ],
   [
    "h3",
    "Supplier checklist"
   ],
   [
    "ul",
    [
     "Connects channel choices to a defined audience and goal",
     "States monthly deliverables and responsibilities",
     "Separates retainer, media, production and software costs",
     "Explains assumptions behind forecasts",
     "Gives your business account ownership and access",
     "Defines approval and escalation workflows",
     "Describes comment and complaint handling",
     "Understands disclosure, privacy and claim substantiation",
     "Reports lead quality and limitations",
     "Includes notice periods and handover deliverables"
    ]
   ],
   [
    "h2",
    "How can you control spend without reducing quality?"
   ],
   [
    "p",
    "Narrow the audience and channel mix. Build one strong source asset, such as an expert guide or customer interview, then adapt it honestly for suitable formats. Batch approvals and production. Give the supplier prompt access to subject experts."
   ],
   [
    "p",
    "Use a three-month test plan with hypotheses and decision points, while recognising longer sales cycles. Stop low-value activity rather than adding channels. Preserve a small experimentation allowance so every pound is not committed to repeating last month."
   ],
   [
    "p",
    "Do not cut accessibility. Captions, readable contrast, alt text and clear landing pages improve access and reduce avoidable friction. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) provides the core web accessibility standard."
   ],
   [
    "h2",
    "Frequently asked questions"
   ],
   [
    "h3",
    "Is advertising spend included in an agency retainer?"
   ],
   [
    "p",
    "Often it is separate, but contracts vary. Ask for a line-by-line view of media, management, creative, tools and VAT."
   ],
   [
    "h3",
    "How many social posts should we publish?"
   ],
   [
    "p",
    "There is no universal number. Choose a sustainable frequency that supports useful content and timely responses on the channels your audience actually uses."
   ],
   [
    "h3",
    "Should a small business use every platform?"
   ],
   [
    "p",
    "Usually not. Start where customers research, discuss or buy, and where your team can maintain quality. Expand only with a reason and capacity."
   ],
   [
    "h3",
    "Can an agency guarantee leads?"
   ],
   [
    "p",
    "It can commit to work, controls and optimisation, but cannot guarantee customer behaviour. Require transparent assumptions, measures and stop conditions."
   ],
   [
    "h2",
    "Sources"
   ],
   [
    "ul",
    [
     "[ICO: Direct marketing and electronic communications](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/)",
     "[CMA: Green Claims Code](https://www.gov.uk/government/publications/green-claims-code-making-environmental-claims)",
     "[CMA: Online reviews and endorsements](https://www.gov.uk/government/publications/online-reviews-and-endorsements-advice-for-businesses)",
     "[Ofcom: Online safety information for industry](https://www.ofcom.org.uk/online-safety/)",
     "[W3C: Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)"
    ]
   ]
  ],
  "faqs": [
   [
    "Is advertising spend included in an agency retainer?",
    "Often it is separate, but contracts vary. Ask for a line-by-line view of media, management, creative, tools and VAT."
   ],
   [
    "How many social posts should we publish?",
    "There is no universal number. Choose a sustainable frequency that supports useful content and timely responses on the channels your audience actually uses."
   ],
   [
    "Should a small business use every platform?",
    "Usually not. Start where customers research, discuss or buy, and where your team can maintain quality. Expand only with a reason and capacity."
   ],
   [
    "Can an agency guarantee leads?",
    "It can commit to work, controls and optimisation, but cannot guarantee customer behaviour. Require transparent assumptions, measures and stop conditions."
   ]
  ]
 },
 "software-testing-qa-launch-checklist": {
  "seoTitle": "Software Testing and QA Launch Checklist 2026 | Smart Stack Developers",
  "desc": "Use this practical QA launch checklist for web and software releases, covering risk, functionality, accessibility, security, data, recovery, and go-live.",
  "blocks": [
   [
    "p",
    "A release is ready when its highest-risk user journeys have objective evidence, known defects have accountable decisions, production recovery has been rehearsed and the team can detect problems after launch. “All tickets complete” is not a quality standard. Start from business risk, test critical paths and exceptions, then make a documented go/no-go decision."
   ],
   [
    "p",
    "This checklist fits websites and business software, but it is not a substitute for specialist safety, financial, medical or regulatory assurance. Scale the depth of testing to the harm a failure could cause."
   ],
   [
    "h2",
    "What should be agreed before testing starts?"
   ],
   [
    "p",
    "Define the release scope, intended users, supported environments and acceptance criteria. Every requirement should be testable. Replace “easy to use” with named tasks users must complete; replace “loads quickly” with agreed measures, conditions and thresholds."
   ],
   [
    "p",
    "Identify risks in a short workshop with product, engineering, operations, support and subject experts. Consider financial loss, data exposure, exclusion, legal non-compliance, damaged records, interrupted operations and reputational harm. Rank likelihood and impact, then assign deeper testing to the largest risks."
   ],
   [
    "p",
    "Prepare:"
   ],
   [
    "ul",
    [
     "A release owner with go/no-go authority",
     "A list of changed components and dependencies",
     "Representative test accounts and permitted test data",
     "A stable test environment close enough to production",
     "Entry and exit criteria for each test phase",
     "A defect severity model and triage schedule",
     "A trace from critical requirements to test evidence"
    ]
   ],
   [
    "h2",
    "Have the critical user journeys been tested?"
   ],
   [
    "p",
    "Test complete journeys, not only individual screens. For an ecommerce service that means finding an item, checking availability, paying, receiving confirmation, handling a failed payment and viewing the order internally. For a lead form it includes validation, consent, delivery to the correct team, CRM creation, notifications and failure handling."
   ],
   [
    "p",
    "Test as each relevant role, including unauthenticated, standard, manager and administrator users. Confirm that changing a URL or request does not grant access to another user’s records."
   ],
   [
    "p",
    "Cover valid, invalid, empty, duplicate, delayed and unusually large inputs. Check interrupted sessions and retries. A friendly error should tell users what happened, preserve safe input and offer a next step without exposing technical details."
   ],
   [
    "p",
    "Run regression tests across areas touched indirectly. A shared account component change can affect sign-in, checkout and profile management. Automation is valuable for stable, repeated checks, while exploratory testing is better at discovering unexpected interactions. Use both where risk justifies them."
   ],
   [
    "h2",
    "Is accessibility part of acceptance?"
   ],
   [
    "p",
    "Accessibility is a release requirement, not a final visual check. Set the target against [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and test representative journeys with keyboard-only navigation, visible focus, zoom, high contrast and screen-reader use. Confirm labels, instructions, errors and status messages are programmatically available."
   ],
   [
    "p",
    "Automated tools find some patterns but cannot judge whether alternative text is useful, focus order is logical or a task is understandable. Include disabled users in research and testing where possible."
   ],
   [
    "p",
    "Check documents, videos and third-party widgets as well as page templates. Captions, transcripts and accessible document formats need owners. Public-sector bodies should also review the [UK accessibility requirements for public-sector websites and apps](https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps)."
   ],
   [
    "h2",
    "Have security and privacy checks been completed?"
   ],
   [
    "p",
    "Confirm authentication, authorisation, session expiry, password reset and multi-factor flows. Test that permissions are enforced by the server, not merely hidden in the interface. Review secrets, dependency findings, security headers, logging and rate controls according to the service risk."
   ],
   [
    "p",
    "Use secure, synthetic or appropriately controlled test data. Production personal data should not be copied casually into development environments. Verify privacy notices, retention behaviour, exports, corrections and deletion workflows where applicable. The [ICO data protection guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/) provides the UK framework."
   ],
   [
    "p",
    "The [NCSC secure development and deployment guidance](https://www.ncsc.gov.uk/collection/developers-collection) covers secure design, development and operation. Higher-risk systems may need independent penetration testing, but a penetration test does not replace secure engineering or functional QA."
   ],
   [
    "h3",
    "Security and privacy checklist"
   ],
   [
    "ul",
    [
     "No secrets are stored in client code or logs",
     "Users can access only authorised records and actions",
     "Sensitive data is protected in transit and at rest as designed",
     "Logs avoid unnecessary personal or secret values",
     "Backups are encrypted, retained and restorable",
     "Dependencies and infrastructure are supported and patched",
     "Consent and preference changes reach connected systems",
     "Incident contacts and escalation routes are current"
    ]
   ],
   [
    "h2",
    "Are integrations and data migrations trustworthy?"
   ],
   [
    "p",
    "For each integration, test normal responses, invalid credentials, rate limits, timeouts, duplicates, partial failures and recovery. Confirm retries are safe. A retried payment or order request must not silently create duplicates."
   ],
   [
    "p",
    "Reconcile migrated data using counts plus sampled records and business totals. Check relationships, attachments, dates, currencies, encoding and permissions. Document transformations and rejected records. Obtain business-owner sign-off rather than relying solely on a successful import message."
   ],
   [
    "p",
    "Test scheduled jobs around time zones, daylight-saving changes, month-end and empty queues where relevant. Confirm alerts fire when jobs fail and identify who responds."
   ],
   [
    "h2",
    "Is performance acceptable under realistic conditions?"
   ],
   [
    "p",
    "Measure important journeys on representative devices and networks, not only a developer laptop. Test expected concurrency and plausible peaks. Include third-party scripts, realistic data volumes and cold starts."
   ],
   [
    "p",
    "For public web pages, Core Web Vitals can provide useful user-experience indicators; Google documents the measures in its [web vitals guidance](https://developers.google.com/search/docs/appearance/core-web-vitals). They are not a complete performance or business acceptance test."
   ],
   [
    "p",
    "Observe server response, database queries, asset delivery and client interaction. Define what happens when capacity is exceeded: queue, degrade a non-critical feature or return a controlled error. Performance fixes after launch can be expensive when architecture is already constrained."
   ],
   [
    "h2",
    "Can the team deploy and recover?"
   ],
   [
    "p",
    "Write the deployment plan as a sequence with owners, expected durations and verification points. Include database changes, cache handling, feature flags, third-party configuration and communication. Avoid combining unrelated risky changes simply because they share a date."
   ],
   [
    "p",
    "Define rollback honestly. Some database or external-system changes cannot be reversed by redeploying old code. In those cases, prepare forward fixes, backups or compensating procedures. Rehearse restoration and record how long it actually takes."
   ],
   [
    "h3",
    "Launch-day checklist"
   ],
   [
    "ul",
    [
     "Scope and known-defect list are frozen and reviewed",
     "Production configuration has independent verification",
     "Backup or recovery point is confirmed",
     "Deployment and rollback owners are present",
     "Status, support and supplier contacts are ready",
     "Smoke tests cover every critical journey",
     "Monitoring dashboards and alerts are active",
     "Analytics and audit events are verified",
     "Customer communication is approved if needed",
     "Go/no-go decision and rationale are recorded"
    ]
   ],
   [
    "h2",
    "What should be monitored after launch?"
   ],
   [
    "p",
    "Watch technical health and user outcomes. Monitor error rates, latency, queue depth, failed jobs, payment or submission success, authentication failures and support contacts. Compare with a known baseline and define alert thresholds before release."
   ],
   [
    "p",
    "Run production smoke tests immediately after deployment without damaging real data. Review logs for unexpected personal information. Keep the delivery team available during the agreed observation window and avoid declaring success after only a homepage check."
   ],
   [
    "p",
    "Schedule a review after enough real usage has occurred. Record incidents, near misses, user confusion and manual workarounds. Feed lessons into automated tests, documentation and the next release checklist."
   ],
   [
    "h2",
    "How should defects affect the launch decision?"
   ],
   [
    "p",
    "Severity should reflect impact and recoverability, not how dramatic a screenshot looks. A cosmetic defect on a rarely used page differs from silent corruption of customer records. Consider affected users, workaround quality, detectability and duration."
   ],
   [
    "p",
    "Every accepted defect needs an owner, rationale and review date. Do not relabel a release-blocking defect as minor merely to meet a deadline. Equally, zero known defects is not a realistic universal gate; make explicit, risk-based decisions."
   ],
   [
    "h2",
    "Frequently asked questions"
   ],
   [
    "h3",
    "Is automated testing enough?"
   ],
   [
    "p",
    "No. Automation is excellent for repeatable checks, but exploratory, accessibility, usability and operational testing require human judgement. Choose the mix by risk."
   ],
   [
    "h3",
    "Who should sign off a release?"
   ],
   [
    "p",
    "An accountable business or product owner should make the decision using evidence from engineering, QA, security and operations. QA informs readiness; it should not own every business risk."
   ],
   [
    "h3",
    "When should penetration testing happen?"
   ],
   [
    "p",
    "Allow time to fix and retest findings before launch. Scope it around system risk and major architectural changes, and confirm that the tester can safely assess the intended environment."
   ],
   [
    "h3",
    "Should testing stop after launch?"
   ],
   [
    "p",
    "No. Production monitoring, incident learning, dependency maintenance and regression testing continue throughout the service life."
   ],
   [
    "h2",
    "Sources"
   ],
   [
    "ul",
    [
     "[W3C: Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)",
     "[GOV.UK: Public-sector website and app accessibility](https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps)",
     "[NCSC: Developers collection](https://www.ncsc.gov.uk/collection/developers-collection)",
     "[ICO: Data protection guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/)",
     "[Google Search Central: Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals)"
    ]
   ]
  ],
  "faqs": [
   [
    "Is automated testing enough?",
    "No. Automation is excellent for repeatable checks, but exploratory, accessibility, usability and operational testing require human judgement. Choose the mix by risk."
   ],
   [
    "Who should sign off a release?",
    "An accountable business or product owner should make the decision using evidence from engineering, QA, security and operations. QA informs readiness; it should not own every business risk."
   ],
   [
    "When should penetration testing happen?",
    "Allow time to fix and retest findings before launch. Scope it around system risk and major architectural changes, and confirm that the tester can safely assess the intended environment."
   ],
   [
    "Should testing stop after launch?",
    "No. Production monitoring, incident learning, dependency maintenance and regression testing continue throughout the service life."
   ]
  ]
 }
};

export const SERVICE_DETAILS = {
 "ai": {
  "seoTitle": "AI Automation & Development | Smart Stack Developers",
  "desc": "AI automation and custom AI development for businesses worldwide, delivered from London. Integrate tools, reduce admin, and improve workflows.",
  "local": "Based in London, we deliver AI automation for clients worldwide. Discovery, workshops, implementation, and support run remotely. In-person London sessions are available when a project needs them.",
  "useCases": [
   [
    "Operations and admin automation",
    "Connect forms, inboxes, documents, and business systems to route work, draft responses, extract information, and keep people in control of exceptions."
   ],
   [
    "Internal knowledge assistants",
    "Create permission-aware tools that help teams find and use approved company information without searching across disconnected sources."
   ],
   [
    "Customer service support",
    "Assist service teams with triage, summaries, suggested replies, and escalation while retaining human review for sensitive or uncertain cases."
   ]
  ],
  "route": "Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.",
  "process": [
   [
    "Find the valuable workflow",
    "We map the current process, users, systems, risks, and measurable business objective before selecting an AI approach."
   ],
   [
    "Prototype and evaluate",
    "We test representative inputs, define expected behaviour, and validate quality, cost, latency, privacy, and failure handling."
   ],
   [
    "Integrate and improve",
    "We connect the solution to your tools, add monitoring and human checkpoints, document it, and refine it using real operational feedback."
   ]
  ],
  "sectors": [
   "Professional services",
   "Financial services",
   "Healthcare operations",
   "Retail and ecommerce",
   "Property",
   "Logistics",
   "Technology"
  ],
  "faqs": [
   [
    "Which business processes are suitable for AI automation?",
    "Good candidates are repetitive, information-heavy workflows with clear inputs, outputs, and escalation rules. We first check whether conventional automation would be simpler and use AI only where it adds practical value."
   ],
   [
    "Can you integrate AI with our existing software?",
    "Usually, yes. We assess available APIs, authentication, data formats, permissions, and operational constraints before recommending an integration design."
   ],
   [
    "How do you manage AI accuracy and risk?",
    "We use scoped tasks, representative evaluations, structured outputs, access controls, logging, human review, and fallback paths appropriate to the use case. No AI system is treated as infallible."
   ],
   [
    "Do you work with organisations outside the UK?",
    "Yes. We serve clients worldwide from London, using remote workshops and delivery as standard and agreeing in-person sessions when useful."
   ]
  ]
 },
 "web": {
  "seoTitle": "Website Development | Smart Stack Developers",
  "desc": "Custom website development for businesses worldwide, delivered from London. Fast, accessible, SEO-ready websites with clear journeys and manageable content.",
  "local": "Based in London, we deliver website projects for clients worldwide. Discovery, reviews, and stakeholder sessions run online. London workshops are available when useful.",
  "useCases": [
   [
    "Lead-generation websites",
    "Turn a complex offer into clear service pages, useful proof, focused calls to action, and enquiry journeys that work across devices."
   ],
   [
    "Website redesigns and migrations",
    "Modernise design and technology while planning redirects, content migration, analytics, accessibility, and organic-search continuity."
   ],
   [
    "Product and campaign sites",
    "Build flexible web experiences for product launches, campaigns, resources, or customer education with reusable content components."
   ]
  ],
  "route": "Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.",
  "process": [
   [
    "Discovery and content structure",
    "We define audiences, goals, journeys, requirements, and an information architecture before committing to page design."
   ],
   [
    "Design and development",
    "We create responsive interfaces and reusable components, then integrate content management, forms, analytics, and required services."
   ],
   [
    "Quality assurance and launch",
    "We test browsers, devices, accessibility, performance, forms, metadata, and redirects before supporting a controlled release."
   ]
  ],
  "sectors": [
   "Professional services",
   "Technology",
   "Education",
   "Healthcare",
   "Property",
   "Hospitality",
   "Retail and ecommerce"
  ],
  "faqs": [
   [
    "Can you redesign our existing website?",
    "Yes. We can review the current site, preserve useful content and search equity, improve the structure and experience, and plan a staged migration where appropriate."
   ],
   [
    "Will the website be editable by our team?",
    "It can be. We select or integrate a content management approach around your publishing needs and provide sensible editing controls and documentation."
   ],
   [
    "Are SEO and accessibility included?",
    "Technical SEO foundations and accessibility are part of our development approach. The exact scope, including content optimisation, migration support, and formal accessibility testing, is agreed for each project."
   ],
   [
    "Can you support distributed teams remotely?",
    "Yes. Our London-based team uses remote workshops, shared prototypes, and structured reviews so stakeholders in any timezone can participate."
   ]
  ]
 },
 "software": {
  "seoTitle": "Custom Software Development | Smart Stack Developers",
  "desc": "Bespoke software development for organisations worldwide, delivered from London. Internal tools, portals, integrations, and digital products.",
  "local": "Based in London, we deliver custom software for clients worldwide. Product discovery, design, engineering, and stakeholder reviews run online. London sessions are available when closer collaboration helps.",
  "useCases": [
   [
    "Internal operations tools",
    "Replace spreadsheets and fragmented hand-offs with role-based workflows, shared records, approvals, reporting, and audit-friendly activity."
   ],
   [
    "Customer and partner portals",
    "Give external users a secure place to submit information, manage requests, access documents, and track progress."
   ],
   [
    "Digital products and platforms",
    "Take a new product from validated scope to maintainable production software, including core journeys, administration, and integrations."
   ]
  ],
  "route": "Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.",
  "process": [
   [
    "Product discovery",
    "We clarify users, business rules, constraints, risks, and priorities, then shape a deliverable roadmap around the smallest useful release."
   ],
   [
    "Iterative engineering",
    "Design and development progress in reviewable increments, with automated checks, working demonstrations, and decisions documented."
   ],
   [
    "Release and ownership",
    "We prepare environments, monitoring, documentation, and handover, then provide an agreed route for support and further development."
   ]
  ],
  "sectors": [
   "Professional services",
   "Financial services",
   "Healthcare",
   "Logistics",
   "Property",
   "Retail",
   "Technology"
  ],
  "faqs": [
   [
    "When is bespoke software better than an off-the-shelf product?",
    "It makes sense when your workflows, integration needs, customer experience, or ownership requirements create lasting value that standard software cannot provide. We will say when configuration or integration is the better route."
   ],
   [
    "Can you modernise or extend existing software?",
    "Yes. We can assess the codebase, architecture, dependencies, data, and release process, then recommend incremental improvement or replacement based on evidence."
   ],
   [
    "Who owns the software and source code?",
    "Our standard project approach supports client ownership of the bespoke codebase, subject to the agreed contract and any clearly identified third-party or open-source components."
   ],
   [
    "How do you work with distributed teams?",
    "We use remote product rituals, shared documentation, and regular demonstrations from London, making delivery practical for stakeholders in any timezone."
   ]
  ]
 },
 "seo": {
  "seoTitle": "SEO & Answer Engine Optimisation | Smart Stack Developers",
  "desc": "Technical SEO, content strategy, and answer engine optimisation for businesses worldwide, delivered from London with clear priorities and useful reporting.",
  "local": "Based in London, we provide SEO and answer engine optimisation for clients worldwide. Audits, content workshops, implementation, and reporting run remotely. We avoid repetitive city pages and artificial local relevance.",
  "useCases": [
   [
    "Technical SEO improvement",
    "Identify and prioritise issues affecting crawling, indexing, rendering, internal linking, structured data, performance, and site migrations."
   ],
   [
    "Service-led content strategy",
    "Map genuine customer questions and search intent to commercially relevant pages, supporting resources, and a coherent internal-linking structure."
   ],
   [
    "Answer engine optimisation",
    "Make important information clear, attributable, structured, and easy for people and answer systems to interpret while keeping content useful to human readers."
   ]
  ],
  "route": "Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.",
  "process": [
   [
    "Audit demand and visibility",
    "We review technical signals, search demand, existing content, competitors, analytics, and conversion paths to find material opportunities."
   ],
   [
    "Prioritise and implement",
    "Recommendations are ranked by likely value, effort, and dependency, then delivered with your team or implemented within an agreed scope."
   ],
   [
    "Measure and refine",
    "We monitor indexing, visibility, engagement, and relevant conversions, using the evidence to update technical and content priorities."
   ]
  ],
  "sectors": [
   "Professional services",
   "Technology",
   "Healthcare",
   "Education",
   "Property",
   "Retail and ecommerce",
   "Travel and hospitality"
  ],
  "faqs": [
   [
    "What is the difference between SEO and AEO?",
    "SEO improves visibility in search results; answer engine optimisation also helps content be clearly interpreted and referenced in AI-assisted answers. They share foundations such as technical accessibility, useful content, strong structure, and credible sources."
   ],
   [
    "Can you guarantee rankings or inclusion in AI answers?",
    "No responsible provider can guarantee either. Search and answer systems are controlled by third parties. We focus on defensible improvements to technical quality, relevance, clarity, authority signals, and measurement."
   ],
   [
    "Do you create location pages for every city?",
    "Not by default. We recommend location content only where a business has a real local offering and useful local information. Worldwide services should be represented honestly rather than through duplicated doorway pages."
   ],
   [
    "Can you work with our developers and writers?",
    "Yes. We can provide prioritised technical tickets, content briefs, templates, reviews, and implementation guidance that fit your existing workflow."
   ]
  ]
 },
 "marketing": {
  "seoTitle": "Digital Marketing & Social Media | Smart Stack Developers",
  "desc": "Digital marketing and social media support for organisations worldwide, delivered from London. Content planning, campaigns, paid media, and reporting.",
  "local": "Based in London, we manage digital marketing and social media for clients worldwide. Planning, approvals, campaign management, and reporting run through collaborative online workflows.",
  "useCases": [
   [
    "Ongoing social media management",
    "Create channel roles, content themes, calendars, production workflows, community guidance, and approval processes that a team can sustain."
   ],
   [
    "Integrated campaign delivery",
    "Coordinate landing pages, organic content, email, paid media, creative variants, tracking, and follow-up around a focused proposition."
   ],
   [
    "Paid media improvement",
    "Review targeting, account structure, creative, landing-page alignment, conversion tracking, and budget allocation to support better decisions."
   ]
  ],
  "route": "Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.",
  "process": [
   [
    "Strategy and baseline",
    "We define audiences, positioning, channels, current performance, tracking quality, constraints, and the outcomes marketing should support."
   ],
   [
    "Plan and produce",
    "We build a practical campaign or content plan, create channel-appropriate assets, and establish an efficient review and approval rhythm."
   ],
   [
    "Publish, learn, and adapt",
    "Activity is monitored against agreed indicators, with reporting that explains what happened and what should change next."
   ]
  ],
  "sectors": [
   "Professional services",
   "Technology",
   "Retail and ecommerce",
   "Property",
   "Hospitality",
   "Education",
   "Creative businesses"
  ],
  "faqs": [
   [
    "Which digital marketing channels should we use?",
    "That depends on where your audience researches and buys, your sales cycle, content capability, budget, and measurement. We recommend a focused channel mix rather than being active everywhere."
   ],
   [
    "Do you manage both organic and paid social media?",
    "Yes. We can support strategy, content, publishing workflows, paid campaigns, and reporting. Scope depends on the platforms and level of community management required."
   ],
   [
    "How do you measure marketing performance?",
    "We agree useful indicators for each stage of the journey, validate tracking, and connect channel measures with meaningful actions such as qualified enquiries, purchases, or sales conversations where data allows."
   ],
   [
    "Can you market a business worldwide from London?",
    "Yes. Digital delivery works across borders. Campaign targeting and messaging are based on genuine audience and service relevance, not generic duplicated location copy."
   ]
  ]
 },
 "qa": {
  "seoTitle": "Software QA & Testing | Smart Stack Developers",
  "desc": "Independent website and software QA for teams worldwide, delivered from London. Manual, exploratory, regression, and automated testing with clear bug reports.",
  "local": "Based in London, we deliver QA and software testing for clients worldwide. We work remotely with product, design, and engineering teams, joining existing tools and release routines.",
  "useCases": [
   [
    "Pre-launch website and app QA",
    "Check critical journeys, forms, content, responsive layouts, browser behaviour, permissions, integrations, and common failure conditions before release."
   ],
   [
    "Regression testing",
    "Build repeatable coverage around important workflows so changes can be assessed consistently across releases and environments."
   ],
   [
    "Test automation foundations",
    "Automate stable, high-value checks and integrate them into development workflows while retaining manual exploration where human judgement matters."
   ]
  ],
  "route": "Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.",
  "process": [
   [
    "Define risks and coverage",
    "We learn the product, users, environments, release scope, and highest-impact failure modes, then agree a proportionate test plan."
   ],
   [
    "Test and document",
    "We execute planned and exploratory testing, recording reproducible steps, evidence, environment details, severity, and expected behaviour."
   ],
   [
    "Retest and report",
    "We verify fixes, run relevant regression checks, communicate residual risks, and leave reusable test assets where included."
   ]
  ],
  "sectors": [
   "Software and SaaS",
   "Financial services",
   "Healthcare",
   "Retail and ecommerce",
   "Education",
   "Logistics",
   "Professional services"
  ],
  "faqs": [
   [
    "What types of software testing do you provide?",
    "Depending on scope, we provide functional, exploratory, regression, cross-browser, responsive, integration, usability-focused, and automated testing for websites and software."
   ],
   [
    "Can you test a product built by another team?",
    "Yes. Independent testing can complement an internal or external development team. We agree access, environments, requirements, communication channels, and defect handling before starting."
   ],
   [
    "Does QA guarantee bug-free software?",
    "No. Testing reduces uncertainty and finds evidence of defects; it cannot prove that no defects exist. We prioritise coverage around user impact, technical risk, and release context."
   ],
   [
    "Can you fit into our current release process?",
    "Yes. We can work with your issue tracker, staging environments, acceptance criteria, ceremonies, and release schedule, whether your team is local or distributed internationally."
   ]
  ]
 },
 "brand": {
  "seoTitle": "Brand & Print Design | Smart Stack Developers",
  "desc": "Brand and print design for organisations worldwide, delivered from London. Identity systems, stationery, sales collateral, and print-ready artwork.",
  "local": "Based in London, we provide brand and print design for clients worldwide. Briefing, creative reviews, artwork approval, and supplier hand-off run remotely. London meetings and print coordination are available when useful.",
  "useCases": [
   [
    "Brand identity refinement",
    "Clarify visual direction, typography, colour, imagery, and core applications so teams and suppliers can use the identity consistently."
   ],
   [
    "Sales and presentation materials",
    "Design coherent pitch decks, proposals, one-pagers, brochures, and event collateral around the information your audience needs."
   ],
   [
    "Business stationery and print",
    "Prepare business cards, letterheads, folders, signage, or other materials with correct specifications and production-ready files."
   ]
  ],
  "route": "Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.",
  "process": [
   [
    "Brief and audit",
    "We review your audience, objectives, existing identity, required formats, content, production constraints, and examples of real-world use."
   ],
   [
    "Develop the design",
    "We establish a focused creative direction, apply it to priority materials, and refine the work through structured feedback."
   ],
   [
    "Prepare and hand over",
    "We create agreed file formats, production artwork, and usage guidance, checking specifications with the selected printer where included."
   ]
  ],
  "sectors": [
   "Professional services",
   "Technology",
   "Property",
   "Hospitality",
   "Retail",
   "Education",
   "Creative businesses"
  ],
  "faqs": [
   [
    "Can you work with our existing brand guidelines?",
    "Yes. We can extend an established identity into new print and digital materials, resolving gaps while respecting the existing system."
   ],
   [
    "Do you arrange printing as well as design?",
    "We can prepare print-ready artwork and, where agreed, liaise with a chosen printer on specifications and proofs. Printing, delivery, and supplier costs are scoped separately."
   ],
   [
    "What files will we receive?",
    "Deliverables depend on the project and may include print PDFs, presentation templates, image assets, and editable source files, with formats agreed before work begins."
   ],
   [
    "Can you support organisations outside the UK?",
    "Yes. We serve clients worldwide using remote briefing and review tools, and coordinate production according to the chosen supplier and delivery requirements."
   ]
  ]
 }
};
